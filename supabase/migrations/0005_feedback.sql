-- Feedback do site: qualquer visitante pode ENVIAR (gostei, erro, sugestão);
-- ninguém lê pelo site. O dono lê no painel do Supabase (Table Editor).
begin;

create table if not exists public.feedback (
  id         bigint generated always as identity primary key,
  criado     timestamptz not null default now(),
  tipo       text not null check (tipo in ('gostei', 'erro', 'sugestao')),
  texto      text not null default '' check (char_length(texto) <= 2000),
  pagina     text not null default '' check (char_length(pagina) <= 300),
  aparelho   text not null default '' check (char_length(aparelho) <= 300),
  contato    text not null default '' check (char_length(contato) <= 200),
  uid        uuid default auth.uid()
);

alter table public.feedback enable row level security;

revoke all on public.feedback from anon, authenticated;
grant insert (tipo, texto, pagina, aparelho, contato) on public.feedback to anon, authenticated;

drop policy if exists "feedback_insert" on public.feedback;
create policy "feedback_insert" on public.feedback
  for insert to anon, authenticated
  with check (uid is null or uid = auth.uid());

commit;
