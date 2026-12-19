-- Gambyte: lista de salas de aula ao vivo (nome, senha, aparecer ou não na
-- lista) e a trava do Pro no banco.
-- Rode inteiro no SQL Editor do Supabase. Pode repetir. Enquanto não rodar,
-- as salas funcionam como hoje: pelo link, sem lista nem senha.
--
-- Como protege:
-- - A tabela não tem permissão nenhuma para o site; só as funções daqui.
-- - O tabuleiro passa no canal "aula:<token>". O token é sorteado a cada sala
--   aberta, não aparece na lista e só sai para quem acerta a senha.
-- - Só quem tem o Pro em dia abre sala e transmite o tabuleiro.
begin;

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.salas (
  dono       uuid primary key references auth.users(id) on delete cascade,  -- uma sala por professor
  codigo     text not null unique,                 -- o mesmo do link de hoje: 8 primeiros do id
  token      text not null unique,
  nome       text not null check (char_length(nome) between 1 and 40),
  professor  text not null check (char_length(professor) between 1 and 40),
  senha_hash text,
  publica    boolean not null default false,
  aberta     boolean not null default true,
  pessoas    integer not null default 0 check (pessoas between 0 and 500),
  fazendo    text not null default 'partida' check (fazendo in ('partida', 'puzzle', 'bot')),
  aberta_em  timestamptz not null default now(),
  visto_em   timestamptz not null default now()    -- o professor avisa a cada minuto
);
create index if not exists salas_lista_idx on public.salas (visto_em desc) where aberta and publica;
alter table public.salas enable row level security;
revoke all on public.salas from public, anon, authenticated;

-- Tentativas erradas (senha ou código). O endereço de internet não fica
-- guardado, só um resumo dele, e some em uma hora.
create table if not exists public.salas_tentativas (
  chave  text not null,
  quando timestamptz not null default now()
);
create index if not exists salas_tentativas_idx on public.salas_tentativas (chave, quando);
alter table public.salas_tentativas enable row level security;
revoke all on public.salas_tentativas from public, anon, authenticated;

-- ── Funções internas ─────────────────────────────────────────
-- Pro em dia: assinatura ou presente (a coluna do presente vem da 0015; lida
-- por jsonb para esta migração não depender dela).
create or replace function public.sala_tem_pro(p_uid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select (p.premium and p.proximo_vencimento > now())
        or coalesce((to_jsonb(p) ->> 'presente_ate')::timestamptz > now(), false)
    from public.profiles p where p.id = p_uid), false)
$$;

-- Texto que estranhos vão ver: sem link, e-mail, telefone, < > nem
-- caracteres invisíveis.
create or replace function public.sala_texto_ok(t text)
returns boolean language sql immutable set search_path = '' as $$
  select t !~ '[<>@\u0001-\u001f\u007f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]'
     and t !~* '(https?|www\.|://|\.\s*(com|net|org|br|io|gg|me|ly|app|dev|xyz|link|info|tv|co|site|online|shop|club|ru|tk|store|live|top)\y)'
     and char_length(regexp_replace(t, '[^0-9]', '', 'g')) < 8
$$;

create or replace function public.sala_quem()
returns text language sql stable set search_path = '' as $$
  select md5('sala:' || coalesce(
    nullif(current_setting('request.headers', true), '')::jsonb ->> 'cf-connecting-ip',
    auth.uid()::text, 'sem'))
$$;

create or replace function public.sala_errou(p_chave text)
returns void language sql security definer set search_path = '' as $$
  delete from public.salas_tentativas where quando < now() - interval '1 hour';
  insert into public.salas_tentativas (chave) values (p_chave);
$$;
create or replace function public.sala_erros(p_chave text)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.salas_tentativas where chave = p_chave and quando > now() - interval '10 minutes'
$$;

revoke all on function public.sala_tem_pro(uuid), public.sala_texto_ok(text), public.sala_quem(),
  public.sala_errou(text), public.sala_erros(text) from public, anon, authenticated;

-- ── Professor ────────────────────────────────────────────────
create or replace function public.sala_abrir(p_nome text, p_senha text default '', p_publica boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_nome text := btrim(regexp_replace(coalesce(p_nome, ''), '\s+', ' ', 'g'));
  v_prof text;
  v public.salas;
begin
  if v_uid is null then return jsonb_build_object('erro', 'conta'); end if;
  if not public.sala_tem_pro(v_uid) then return jsonb_build_object('erro', 'pro'); end if;
  if char_length(v_nome) not between 1 and 40 or not public.sala_texto_ok(v_nome) then
    return jsonb_build_object('erro', 'nome');
  end if;
  p_senha := coalesce(p_senha, '');
  if p_senha <> '' and char_length(p_senha) not between 4 and 40 then return jsonb_build_object('erro', 'senha'); end if;

  -- O nome do perfil; se parecer e-mail ou link, só "Professor".
  select left(btrim(p.name), 40) into v_prof from public.profiles p where p.id = v_uid;
  if coalesce(v_prof, '') = '' or not public.sala_texto_ok(v_prof) then v_prof := 'Professor'; end if;

  -- Salas que ninguém abre há um mês saem do banco.
  delete from public.salas where visto_em < now() - interval '30 days' and dono <> v_uid;

  insert into public.salas (dono, codigo, token, nome, professor, senha_hash, publica)
  values (v_uid, left(v_uid::text, 8), encode(extensions.gen_random_bytes(16), 'hex'), v_nome, v_prof,
          case when p_senha <> '' then extensions.crypt(p_senha, extensions.gen_salt('bf', 8)) end, coalesce(p_publica, false))
  on conflict (dono) do update set
    token = excluded.token, nome = excluded.nome, professor = excluded.professor, senha_hash = excluded.senha_hash,
    publica = excluded.publica, aberta = true, pessoas = 0, fazendo = 'partida', aberta_em = now(), visto_em = now()
  returning * into v;
  return jsonb_build_object('ok', true, 'codigo', v.codigo, 'token', v.token, 'nome', v.nome,
    'professor', v.professor, 'publica', v.publica, 'senha', v.senha_hash is not null);
end;
$$;

-- A sala que já estava aberta (F5, outra aba). Esquecida há 12 horas, não volta.
create or replace function public.sala_minha()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ok', true, 'codigo', codigo, 'token', token, 'nome', nome,
    'professor', professor, 'publica', publica, 'senha', senha_hash is not null)
  from public.salas
  where dono = auth.uid() and aberta and visto_em > now() - interval '12 hours' and public.sala_tem_pro(dono)
$$;

create or replace function public.sala_bater(p_pessoas integer, p_fazendo text)
returns void language sql security definer set search_path = '' as $$
  update public.salas set visto_em = now(), pessoas = greatest(0, least(500, coalesce(p_pessoas, 0))),
    fazendo = case when p_fazendo in ('partida', 'puzzle', 'bot') then p_fazendo else fazendo end
  where dono = auth.uid() and aberta
$$;

create or replace function public.sala_fechar()
returns void language sql security definer set search_path = '' as $$
  update public.salas set aberta = false, pessoas = 0 where dono = auth.uid()
$$;

-- ── Quem entra (com ou sem conta) ────────────────────────────
-- Só as salas que o professor quis mostrar e que deram sinal há pouco.
create or replace function public.salas_listar()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
    select codigo, nome, professor, pessoas, fazendo, senha_hash is not null as senha
    from public.salas
    where aberta and publica and visto_em > now() - interval '3 minutes'
    order by pessoas desc, aberta_em desc limit 100) x
$$;

-- Devolve o canal da sala, ou o motivo de não entrar. Não dá erro de SQL de
-- propósito: um erro desfaria o registro da tentativa.
create or replace function public.sala_entrar(p_codigo text, p_senha text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v public.salas;
  v_quem text := public.sala_quem();
  v_cod text := lower(btrim(coalesce(p_codigo, '')));
  v_chave text;
begin
  if public.sala_erros('codigo:' || v_quem) >= 60 then return jsonb_build_object('erro', 'tentativas'); end if;
  select * into v from public.salas where codigo = v_cod;
  if v.dono is null then
    perform public.sala_errou('codigo:' || v_quem);
    return jsonb_build_object('erro', 'nao_achei');
  end if;
  if not v.aberta or v.visto_em < now() - interval '3 minutes' then return jsonb_build_object('erro', 'fechada'); end if;
  if v.senha_hash is not null then
    if coalesce(p_senha, '') = '' then return jsonb_build_object('erro', 'senha', 'nome', v.nome, 'professor', v.professor); end if;
    -- Por pessoa e por sala inteira (muitos endereços chutando a mesma senha).
    v_chave := 'senha:' || v.codigo;
    perform pg_advisory_xact_lock(hashtext(v_chave));   -- chutes ao mesmo tempo entram em fila
    if public.sala_erros(v_chave || ':' || v_quem) >= 15 or public.sala_erros(v_chave) >= 150 then
      return jsonb_build_object('erro', 'tentativas');
    end if;
    if extensions.crypt(left(p_senha, 40), v.senha_hash) <> v.senha_hash then
      perform public.sala_errou(v_chave || ':' || v_quem);
      perform public.sala_errou(v_chave);
      return jsonb_build_object('erro', 'senha_errada', 'nome', v.nome, 'professor', v.professor);
    end if;
  end if;
  return jsonb_build_object('ok', true, 'codigo', v.codigo, 'token', v.token, 'nome', v.nome, 'professor', v.professor);
end;
$$;

-- ── Realtime: transmitir é de quem tem o Pro em dia ──────────
-- Vale para a sala nova (aula:<token>) e para o canal antigo (aula:<código>).
create or replace function public.sala_transmite(p_topico text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and public.sala_tem_pro(auth.uid()) and (
    p_topico = 'aula:' || left(auth.uid()::text, 8)
    or exists (select 1 from public.salas s where s.dono = auth.uid() and s.aberta and p_topico = 'aula:' || s.token))
$$;

drop policy if exists "aula: professor envia" on realtime.messages;
create policy "aula: professor envia" on realtime.messages
  for insert to authenticated
  with check (extension = 'broadcast' and public.sala_transmite(realtime.topic()));

revoke all on function public.sala_abrir(text, text, boolean), public.sala_minha(), public.sala_bater(integer, text),
  public.sala_fechar(), public.salas_listar(), public.sala_entrar(text, text), public.sala_transmite(text) from public, anon, authenticated;
grant execute on function public.sala_abrir(text, text, boolean), public.sala_minha(), public.sala_bater(integer, text),
  public.sala_fechar(), public.sala_transmite(text) to authenticated;
grant execute on function public.salas_listar(), public.sala_entrar(text, text) to anon, authenticated;

commit;
