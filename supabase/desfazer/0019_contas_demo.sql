-- Gambyte: desfaz a 0019 (contas de demonstração). Pode repetir.
-- Antes, apague as contas de demonstração pelo painel. As que sobrarem perdem o
-- Pro e viram contas grátis comuns; as contas dos usuários não mudam.
--
-- Emergência (alguém não consegue entrar): esta linha sozinha já tira a trava do login.
drop trigger if exists demo_trava on auth.users;

begin;
drop policy if exists "demo_nao_muda" on public.profiles;
drop policy if exists "demo_nao_guarda" on public.partidas_analisadas;
drop policy if exists "demo_nao_guarda" on public.puzzles_conta;
drop policy if exists "demo_nao_guarda" on public.aberturas_conta;
drop policy if exists "demo_nao_guarda" on public.sequencia_conta;
do $$ begin
  if to_regclass('public.contas_demo') is not null then
    update public.profiles set presente_ate = null where id in (select uid from public.contas_demo);
  end if;
end $$;
drop function if exists public.demo_registrar(uuid, timestamptz, uuid);
drop function if exists public.demo_senha(uuid, text);
drop function if exists public.demo_lista();
drop function if exists public.demo_trava();
drop table if exists public.contas_demo;
commit;

select case when to_regclass('public.contas_demo') is null
  and not exists (select 1 from pg_trigger where tgname = 'demo_trava') then 'OK: desfeito' else 'FALTA' end as resultado;
