-- Gambyte — rating dos puzzles guardado na conta
--
-- Uma linha por conta com o mesmo objeto que o navegador guarda em
-- "gambyte_puzzles:<uid>" (rating, contagens, histórico, temas e puzzles
-- já vistos). Com isso o rating é o mesmo em qualquer aparelho em que a
-- pessoa entrar. Cada pessoa só vê, grava e apaga a própria linha.

create table if not exists public.puzzles_conta (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  estado         jsonb not null check (pg_column_size(estado) < 200000),
  atualizado_em  timestamptz not null default now()
);

alter table public.puzzles_conta enable row level security;

create policy "puzzles_select_own" on public.puzzles_conta
  for select using (auth.uid() = user_id);
create policy "puzzles_insert_own" on public.puzzles_conta
  for insert with check (auth.uid() = user_id);
create policy "puzzles_update_own" on public.puzzles_conta
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "puzzles_delete_own" on public.puzzles_conta
  for delete using (auth.uid() = user_id);
