-- Gambyte — sequência de dias de treino guardada na conta
--
-- Uma linha por conta com o mesmo objeto que o navegador guarda em
-- "gambyte_sequencia" ({u: último dia de treino, n: dias seguidos,
-- rec: recorde}). Cada pessoa só vê, grava e apaga a própria linha.

create table if not exists public.sequencia_conta (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  estado         jsonb not null check (pg_column_size(estado) < 2000),
  atualizado_em  timestamptz not null default now()
);

alter table public.sequencia_conta enable row level security;

create policy "sequencia_select_own" on public.sequencia_conta
  for select using (auth.uid() = user_id);
create policy "sequencia_insert_own" on public.sequencia_conta
  for insert with check (auth.uid() = user_id);
create policy "sequencia_update_own" on public.sequencia_conta
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "sequencia_delete_own" on public.sequencia_conta
  for delete using (auth.uid() = user_id);

-- Mesmas travas da 0013: quem não tem conta não toca na tabela.
revoke all on public.sequencia_conta from anon;
revoke truncate, references, trigger on public.sequencia_conta from authenticated;
