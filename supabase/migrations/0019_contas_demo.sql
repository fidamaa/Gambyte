-- Gambyte: contas de demonstração (criadas pelo dono, no painel do desenvolvedor).
-- Rode no SQL Editor do Supabase depois da 0018. Pode repetir. Não cria nenhuma
-- conta e não mexe em conta que já existe. Para desfazer: supabase/desfazer/0019_contas_demo.sql.
--
-- Uma conta é de demonstração quando está em contas_demo E tem demo = true em
-- app_metadata, que só o servidor escreve. As travas abaixo olham essa marca.
begin;

-- Para antes de mudar qualquer coisa se o banco não deixar fazer o que vem depois.
do $$ begin
  if not (has_table_privilege(current_user, 'auth.users', 'update') and has_table_privilege(current_user, 'auth.sessions', 'select, delete'))
     or to_regprocedure('extensions.crypt(text, text)') is null then
    raise exception 'Parei sem mudar nada: falta permissão em auth.users ou auth.sessions, ou a extensão pgcrypto.';
  end if;
end $$;

create table if not exists public.contas_demo (
  uid        uuid primary key references auth.users(id) on delete cascade,
  criada_por uuid not null,
  criada_em  timestamptz not null default now()
);
alter table public.contas_demo enable row level security;
revoke all on public.contas_demo from public, anon, authenticated;
grant select on public.contas_demo to service_role;

-- ── Trava do login: várias pessoas usam a mesma senha, então ninguém que entrou
-- pode trocar senha, e-mail, nome ou foto, nem falando direto com o Supabase.
-- O "when" do gatilho faz a função nem ser chamada para as outras contas.
-- Ela só devolve o valor antigo, sem dar erro: um erro aqui impediria de entrar.
-- As datas de envio ficam no futuro (demo_registrar): o Supabase recusa mandar
-- e-mail de senha ou de troca para um endereço que não recebe nada.
create or replace function public.demo_trava()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('gambyte.demo_servidor', true), '') <> 'sim' then
    new.email                    := old.email;
    new.phone                    := old.phone;
    new.encrypted_password       := old.encrypted_password;
    new.raw_user_meta_data       := old.raw_user_meta_data;
    new.recovery_sent_at         := old.recovery_sent_at;
    new.email_change_sent_at     := old.email_change_sent_at;
    new.reauthentication_sent_at := old.reauthentication_sent_at;
  end if;
  return new;
end;
$$;
drop trigger if exists demo_trava on auth.users;
create trigger demo_trava before update on auth.users
  for each row when (old.raw_app_meta_data ->> 'demo' = 'true')
  execute function public.demo_trava();

-- O nome do perfil não muda e nada do que a pessoa faz é guardado na conta:
-- partidas, puzzles, aberturas e sequência ficam só no aparelho dela.
drop policy if exists "demo_nao_muda" on public.profiles;
create policy "demo_nao_muda" on public.profiles as restrictive for update to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'demo', '') <> 'true');
do $$ declare t text; begin
  foreach t in array array['partidas_analisadas', 'puzzles_conta', 'aberturas_conta', 'sequencia_conta'] loop
    execute format('drop policy if exists "demo_nao_guarda" on public.%I', t);
    execute format('create policy "demo_nao_guarda" on public.%I as restrictive for insert to authenticated
      with check (coalesce(auth.jwt() -> ''app_metadata'' ->> ''demo'', '''') <> ''true'')', t);
  end loop;
end $$;

-- ── Só o servidor chama (função contas-demo, que confere o desenvolvedor) ──

-- Marca a conta recém-criada e dá o Pro até a data. O prazo é o presente_ate.
create or replace function public.demo_registrar(p_uid uuid, p_ate timestamptz, p_dev uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.desenvolvedores d where d.uid = p_dev) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if p_ate is null or p_ate <= now() or p_ate > now() + interval '366 days' then raise exception 'data inválida'; end if;
  lock table public.contas_demo in share row exclusive mode;   -- dois cliques juntos não passam do limite
  if (select count(*) from public.contas_demo c join public.profiles p on p.id = c.uid where p.presente_ate > now()) >= 30 then
    raise exception 'demo_limite';
  end if;
  -- Só conta criada agora, já com a marca: nunca transforma uma conta comum.
  perform set_config('gambyte.demo_servidor', 'sim', true);
  update auth.users set recovery_sent_at = '2100-01-01', email_change_sent_at = '2100-01-01', reauthentication_sent_at = '2100-01-01'
  where id = p_uid and raw_app_meta_data ->> 'demo' = 'true' and created_at > now() - interval '5 minutes';
  if not found then raise exception 'conta inválida'; end if;
  perform set_config('gambyte.demo_servidor', '', true);
  update public.profiles set presente_ate = p_ate where id = p_uid;
  insert into public.contas_demo (uid, criada_por) values (p_uid, p_dev);
end;
$$;

-- Troca a senha e encerra as sessões abertas com a antiga.
create or replace function public.demo_senha(p_uid uuid, p_senha text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.contas_demo where uid = p_uid) then raise exception 'conta inválida'; end if;
  if coalesce(length(p_senha), 0) < 12 then raise exception 'senha curta'; end if;
  perform set_config('gambyte.demo_servidor', 'sim', true);
  update auth.users set encrypted_password = extensions.crypt(p_senha, extensions.gen_salt('bf', 10)) where id = p_uid;
  perform set_config('gambyte.demo_servidor', '', true);
  delete from auth.sessions where user_id = p_uid;
end;
$$;

create or replace function public.demo_lista()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.uid, 'nome', p.name, 'email', u.email, 'criada', c.criada_em, 'ate', p.presente_ate,
    'acesso', greatest(u.last_sign_in_at, (select max(s.updated_at) from auth.sessions s where s.user_id = c.uid))
  ) order by c.criada_em desc), '[]'::jsonb)
  from public.contas_demo c join auth.users u on u.id = c.uid join public.profiles p on p.id = c.uid
$$;

revoke all on function public.demo_trava(), public.demo_registrar(uuid, timestamptz, uuid),
  public.demo_senha(uuid, text), public.demo_lista() from public, anon, authenticated;
grant execute on function public.demo_registrar(uuid, timestamptz, uuid), public.demo_senha(uuid, text),
  public.demo_lista() to service_role;

commit;

-- Conferência: tem que aparecer uma linha com "OK" em tudo.
select
  case when (select count(*) from pg_trigger where tgname = 'demo_trava' and tgqual is not null) = 1 then 'OK' else 'FALTA' end as trava_do_login,
  case when (select count(*) from pg_policies where policyname in ('demo_nao_muda', 'demo_nao_guarda') and permissive = 'RESTRICTIVE') = 5 then 'OK' else 'FALTA' end as dados,
  case when not has_table_privilege('authenticated', 'public.contas_demo', 'select')
        and not has_function_privilege('authenticated', 'public.demo_senha(uuid, text)', 'execute')
        and not has_function_privilege('anon', 'public.demo_registrar(uuid, timestamptz, uuid)', 'execute')
        and has_function_privilege('service_role', 'public.demo_lista()', 'execute') then 'OK' else 'FALTA' end as so_o_servidor,
  case when not exists (select 1 from auth.users u where u.raw_app_meta_data ->> 'demo' = 'true'
        and not exists (select 1 from public.contas_demo c where c.uid = u.id)) then 'OK' else 'FALTA' end as nenhuma_conta_comum_marcada;
