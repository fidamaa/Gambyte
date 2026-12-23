-- Imita o que o Supabase já traz pronto, com as MESMAS permissões folgadas que
-- ele dá por padrão a anon e authenticated. Só para o Postgres local do teste.
do $$ begin
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
exception when duplicate_object then null; end $$;
create schema extensions; create extension pgcrypto with schema extensions;
create schema auth; create schema realtime;
create table auth.users (
  id uuid primary key default gen_random_uuid(), email text unique, created_at timestamptz default now(),
  email_confirmed_at timestamptz, last_sign_in_at timestamptz,
  raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}',
  phone text, encrypted_password text, recovery_sent_at timestamptz, email_change_sent_at timestamptz, reauthentication_sent_at timestamptz);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as
  $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' $$;
create function auth.jwt() returns jsonb language sql stable as
  $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
create table realtime.messages (id bigint generated always as identity, topic text, extension text, payload jsonb);
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql stable as $$ select current_setting('realtime.topic', true) $$;
grant usage on schema public, auth, extensions, realtime to anon, authenticated, service_role;
grant execute on all functions in schema auth, realtime to anon, authenticated, service_role;
grant select, insert on realtime.messages to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, updated_at timestamptz);
-- O login do Supabase grava em auth.users com este papel, não com o postgres.
do $$ begin create role supabase_auth_admin nologin bypassrls; exception when duplicate_object then null; end $$;
grant usage on schema auth to supabase_auth_admin; grant all on all tables in schema auth to supabase_auth_admin;
