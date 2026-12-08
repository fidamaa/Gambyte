-- Gambyte — progresso do Treino de aberturas guardado na conta
--
-- Uma linha por conta com o mesmo objeto que o navegador guarda em
-- "gambyte_aberturas:<uid>" (agenda de revisão de cada variante). Assim o
-- progresso é o mesmo em qualquer aparelho. Cada pessoa só vê, grava e
-- apaga a própria linha.

create table if not exists public.aberturas_conta (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  estado         jsonb not null check (pg_column_size(estado) < 100000),
  atualizado_em  timestamptz not null default now()
);

alter table public.aberturas_conta enable row level security;

create policy "aberturas_select_own" on public.aberturas_conta
  for select using (auth.uid() = user_id);
create policy "aberturas_insert_own" on public.aberturas_conta
  for insert with check (auth.uid() = user_id);
create policy "aberturas_update_own" on public.aberturas_conta
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "aberturas_delete_own" on public.aberturas_conta
  for delete using (auth.uid() = user_id);
