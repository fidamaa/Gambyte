-- Gambyte: conta de desenvolvedor (dono do site), números do site e Pro dado
-- de presente por um prazo.
-- Rode no SQL Editor do Supabase. Pode repetir. Não marca ninguém: isso é
-- feito à parte, com o e-mail da conta (arquivo fora do git).
begin;

-- Pro de presente: até quando vale (ver mais abaixo).
alter table public.profiles add column if not exists presente_ate timestamptz;

-- Quem é desenvolvedor. Tabela à parte, sem nenhuma permissão para o site:
-- ninguém consegue se marcar, ler nem alterar pelo navegador.
create table if not exists public.desenvolvedores (
  uid           uuid primary key references auth.users(id) on delete cascade,
  premium_antes boolean not null default false,
  ativado_antes timestamptz,
  vence_antes   timestamptz,
  criado_em     timestamptz not null default now()
);
alter table public.desenvolvedores enable row level security;
revoke all on public.desenvolvedores from anon, authenticated;

-- Só totais, e só para quem está na tabela acima; para os outros, devolve nulo.
create or replace function public.painel_dev()
returns jsonb language sql stable security definer set search_path = '' as $$
  with hoje as (
    select (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') as ini
  )
  select case when exists (select 1 from public.desenvolvedores d where d.uid = auth.uid()) then
    jsonb_build_object(
      'contas',           (select count(*) from auth.users),
      'presentes',        (select count(*) from public.profiles p where p.presente_ate > now()),
      'contas_hoje',      (select count(*) from auth.users, hoje where created_at >= hoje.ini),
      'contas_7d',        (select count(*) from auth.users where created_at >= now() - interval '7 days'),
      'pro',              (select count(*) from public.profiles p where p.premium and p.proximo_vencimento > now()
                             and p.id not in (select uid from public.desenvolvedores)),
      'assinaturas',      (select count(*) from public.profiles p where p.stripe_status in ('active','trialing','past_due')),
      'partidas',         (select count(*) from public.partidas_analisadas),
      'partidas_7d',      (select count(*) from public.partidas_analisadas where criado_em >= now() - interval '7 days'),
      'com_puzzles',      (select count(*) from public.puzzles_conta),
      'feedbacks',        (select count(*) from public.feedback),
      'feedbacks_7d',     (select count(*) from public.feedback where criado >= now() - interval '7 days')
    )
  end
$$;
revoke all on function public.painel_dev() from public, anon;
grant execute on function public.painel_dev() to authenticated;

-- ── Pro de presente ──────────────────────────────────────────
-- Fica separado da assinatura: coluna própria no perfil (só o dono da conta lê,
-- ninguém muda pelo site) e o registro de quem deu numa tabela fechada. O
-- webhook do Stripe não mexe em nenhum dos dois. Vence sozinho pela data.

-- Sem isto, a política de "editar o próprio perfil" deixaria a pessoa se dar
-- o presente. current_user é 'authenticated' numa gravação direta pelo site e
-- o dono da função nas funções abaixo (por isso NÃO é security definer).
create or replace function public.profiles_protege_presente()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then new.presente_ate := old.presente_ate; end if;
  return new;
end;
$$;
drop trigger if exists trg_profiles_presente on public.profiles;
create trigger trg_profiles_presente before update on public.profiles
  for each row execute function public.profiles_protege_presente();

create table if not exists public.presentes (
  uid     uuid primary key references auth.users(id) on delete cascade,
  ate     timestamptz not null,
  nota    text not null default '' check (char_length(nota) <= 120),
  dado_por uuid not null,
  dado_em timestamptz not null default now()
);
alter table public.presentes enable row level security;
revoke all on public.presentes from anon, authenticated;

create or replace function public.dev_confere()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.desenvolvedores d where d.uid = auth.uid()) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.dev_confere() from public, anon, authenticated;

-- O mínimo para reconhecer uma conta: nome e o começo do e-mail.
create or replace function public.dev_conta(p_uid uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', u.id,
    'nome', coalesce(p.name, ''),
    'email', left(u.email, 3) || '•••@' || split_part(u.email, '@', 2),
    'criada', u.created_at,
    'assinante', coalesce(p.stripe_status in ('active','trialing','past_due') and p.cancelado_em is null, false),
    'presente_ate', p.presente_ate)
  from auth.users u join public.profiles p on p.id = u.id
  where u.id = p_uid
$$;
revoke all on function public.dev_conta(uuid) from public, anon, authenticated;

-- Procura pelo e-mail (com @) ou pelo nome, que precisa ser de uma conta só.
create or replace function public.dev_achar(p_quem text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_ids uuid[]; q text := lower(btrim(p_quem));
begin
  perform public.dev_confere();
  select array_agg(u.id) into v_ids
  from auth.users u join public.profiles p on p.id = u.id
  where u.email_confirmed_at is not null
    and case when position('@' in q) > 0 then lower(u.email) = q else lower(btrim(p.name)) = q end;
  if v_ids is null then return jsonb_build_object('erro', 'nao_achei'); end if;
  if array_length(v_ids, 1) > 1 then return jsonb_build_object('erro', 'varias'); end if;
  return public.dev_conta(v_ids[1]);
end;
$$;

create or replace function public.dev_dar_pro(p_uid uuid, p_ate timestamptz, p_nota text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.dev_confere();
  if p_ate is null or p_ate <= now() or p_ate > now() + interval '10 years' then
    raise exception 'data inválida';
  end if;
  update public.profiles set presente_ate = p_ate where id = p_uid;
  if not found then raise exception 'conta não encontrada'; end if;
  insert into public.presentes (uid, ate, nota, dado_por)
  values (p_uid, p_ate, left(coalesce(p_nota, ''), 120), auth.uid())
  on conflict (uid) do update set ate = excluded.ate, nota = excluded.nota, dado_por = excluded.dado_por, dado_em = now();
end;
$$;

create or replace function public.dev_tirar_pro(p_uid uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.dev_confere();
  update public.profiles set presente_ate = null where id = p_uid;
  delete from public.presentes where uid = p_uid;
end;
$$;

create or replace function public.dev_presentes()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.dev_confere();
  return coalesce((select jsonb_agg(public.dev_conta(x.uid) || jsonb_build_object('ate', x.ate, 'nota', x.nota, 'dado_em', x.dado_em) order by x.ate desc)
                   from public.presentes x), '[]'::jsonb);
end;
$$;

revoke all on function public.dev_achar(text), public.dev_dar_pro(uuid, timestamptz, text),
  public.dev_tirar_pro(uuid), public.dev_presentes() from public, anon;
grant execute on function public.dev_achar(text), public.dev_dar_pro(uuid, timestamptz, text),
  public.dev_tirar_pro(uuid), public.dev_presentes() to authenticated;

commit;
