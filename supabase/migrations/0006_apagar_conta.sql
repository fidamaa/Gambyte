-- Gambyte — apagar a conta
--
-- A própria pessoa apaga a conta pela página "Minha conta" (Edge Function
-- apagar-conta). Para ninguém ficar apagando e recriando a conta sem parar
-- (cada cadastro manda um e-mail de confirmação), o mesmo e-mail fica 7 dias
-- sem poder criar conta nova. Guardamos só o hash do e-mail, nunca o e-mail,
-- e cada registro some depois de 30 dias.
begin;

create table if not exists public.contas_apagadas (
  email_hash  text primary key,
  apagada_em  timestamptz not null default now()
);
alter table public.contas_apagadas enable row level security;
revoke all on public.contas_apagadas from anon, authenticated;

create or replace function public.email_hash(e text)
returns text
language sql
immutable
set search_path = ''
as $$ select encode(extensions.digest(lower(trim(e)), 'sha256'), 'hex') $$;
revoke execute on function public.email_hash(text) from public, anon, authenticated;

-- Cadastro com e-mail apagado há menos de 7 dias: recusado.
create or replace function public.bloquear_email_apagado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null and exists (
    select 1 from public.contas_apagadas
    where email_hash = public.email_hash(new.email)
      and apagada_em > now() - interval '7 days'
  ) then
    raise exception 'conta_apagada_recente' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.bloquear_email_apagado() from public, anon, authenticated;

drop trigger if exists bloquear_email_apagado on auth.users;
create trigger bloquear_email_apagado
  before insert on auth.users
  for each row execute function public.bloquear_email_apagado();

-- Chamada só pela Edge Function (service_role): registra o e-mail e limpa
-- os registros com mais de 30 dias.
create or replace function public.registrar_conta_apagada(p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.contas_apagadas where apagada_em < now() - interval '30 days';
  insert into public.contas_apagadas (email_hash) values (public.email_hash(p_email))
    on conflict (email_hash) do update set apagada_em = now();
$$;
revoke execute on function public.registrar_conta_apagada(text) from public, anon, authenticated;
grant execute on function public.registrar_conta_apagada(text) to service_role;

commit;
