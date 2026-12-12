-- Gambyte: tira permissões que ninguém usa e limita o tamanho do nome.
-- As tabelas já eram protegidas por RLS (cada um só vê o que é seu); isto é
-- uma segunda trava. Rode no SQL Editor do Supabase. Pode repetir.

-- Quem não tem conta não precisa tocar nestas tabelas.
revoke all on public.partidas_analisadas, public.puzzles_conta, public.aberturas_conta from anon;
-- Quem tem conta só lê, grava e apaga as próprias linhas.
revoke truncate, references, trigger on public.partidas_analisadas, public.puzzles_conta, public.aberturas_conta from authenticated;

-- Função interna de gatilho: não precisa ser chamada de fora.
revoke execute on function public.partidas_analisadas_teto() from public, anon, authenticated;

-- Nome da conta: no cadastro, corta em 80; depois, não passa disso.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data->>'name', ''), 80))
  on conflict (id) do nothing;
  return new;
end;
$$;
alter table public.profiles drop constraint if exists profiles_name_tamanho;
alter table public.profiles add constraint profiles_name_tamanho check (char_length(name) <= 80);
