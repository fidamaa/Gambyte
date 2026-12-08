-- Gambyte — perfis de previsão dos jogadores (peças fantasmas)
--
-- Para cada usuário público do Lichess ou do Chess.com, o repertório: o
-- que ele jogou em cada posição dos primeiros lances das partidas públicas
-- dele (rep = { "<fen: peças, vez, roques>": { "<lance uci>": vezes } }).
-- É dado de partidas públicas, igual para todos: qualquer um lê. Ninguém
-- grava direto na tabela; quem tem conta soma partidas pela função
-- perfil_somar, que ignora partidas já somadas (ids) e não guarda quem
-- mandou. Nomes sem site (PGN colado) nunca vêm para cá.

create table if not exists public.perfis_jogadores (
  chave          text primary key check (chave ~ '^(lichess|chesscom):[a-z0-9_-]{2,40}$'),
  partidas       integer not null default 0,
  ids            text[] not null default '{}',
  rep            jsonb not null default '{}'::jsonb check (pg_column_size(rep) < 400000),
  atualizado_em  timestamptz not null default now()
);

alter table public.perfis_jogadores enable row level security;

drop policy if exists "perfis_ler_todos" on public.perfis_jogadores;
create policy "perfis_ler_todos" on public.perfis_jogadores
  for select using (true);

-- p_jogos: [{ "id": "lichess:abcd1234", "rep": { "<fen>": "e2e4", ... } }, ...]
create or replace function public.perfil_somar(p_chave text, p_jogos jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  j jsonb;
  r public.perfis_jogadores;
  k text;
  u text;
  novos integer := 0;
begin
  if auth.uid() is null then raise exception 'precisa de conta'; end if;
  if p_chave !~ '^(lichess|chesscom):[a-z0-9_-]{2,40}$' then raise exception 'chave inválida'; end if;
  if jsonb_typeof(p_jogos) <> 'array' or jsonb_array_length(p_jogos) > 60 then raise exception 'lote inválido'; end if;

  insert into public.perfis_jogadores (chave) values (p_chave) on conflict (chave) do nothing;
  select * into r from public.perfis_jogadores where chave = p_chave for update;

  for j in select value from jsonb_array_elements(p_jogos) loop
    if coalesce(length(j->>'id'), 0) not between 4 and 120 or (j->>'id') = any (r.ids) then continue; end if;
    if jsonb_typeof(j->'rep') is distinct from 'object' or (select count(*) from jsonb_object_keys(j->'rep')) > 12 then continue; end if;
    for k, u in select key, value #>> '{}' from jsonb_each(j->'rep') loop
      if length(k) > 90 or u !~ '^[a-h][1-8][a-h][1-8][qrbn]?$' then continue; end if;
      -- Perfil muito grande: só soma em posições que ele já tem.
      if r.rep ? k or pg_column_size(r.rep) < 350000 then
        r.rep := jsonb_set(r.rep, array[k], coalesce(r.rep->k, '{}'::jsonb) || jsonb_build_object(u, coalesce((r.rep->k->>u)::int, 0) + 1));
      end if;
    end loop;
    r.ids := r.ids || (j->>'id');
    novos := novos + 1;
  end loop;

  if array_length(r.ids, 1) > 500 then r.ids := r.ids[array_length(r.ids, 1) - 499:]; end if;
  update public.perfis_jogadores
     set partidas = partidas + novos, ids = r.ids, rep = r.rep, atualizado_em = now()
   where chave = p_chave;
  return novos;
end;
$$;

revoke all on function public.perfil_somar(text, jsonb) from public, anon;
grant execute on function public.perfil_somar(text, jsonb) to authenticated;
