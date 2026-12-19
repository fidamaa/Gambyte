-- Gambyte: conta de desenvolvedor (dono do site) e números do site.
-- Rode no SQL Editor do Supabase. Pode repetir. Não marca ninguém: isso é
-- feito à parte, com o e-mail da conta (arquivo fora do git).
begin;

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

commit;
