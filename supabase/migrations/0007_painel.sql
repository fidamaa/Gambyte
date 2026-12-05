-- Gambyte — painel de leitura para o dono do site
--
-- Visões prontas para ler no Supabase (Table Editor > troque o schema
-- "public" por "painel"). Horários em horário de Brasília. Não mostram
-- senha nem nada de pagamento além do status. O schema "painel" não é
-- exposto pela API do site: só quem entra no painel do Supabase vê.
begin;

create schema if not exists painel;
revoke all on schema painel from public, anon, authenticated;

-- Uma linha por conta, as mais recentes em cima.
create or replace view painel.contas as
select
  u.email,
  coalesce(pr.name, u.raw_user_meta_data->>'name')                      as nome,
  (u.created_at at time zone 'America/Sao_Paulo')::timestamp(0)         as conta_criada,
  (u.last_sign_in_at at time zone 'America/Sao_Paulo')::timestamp(0)    as ultimo_login,
  u.email_confirmed_at is not null                                      as email_confirmado,
  case when pr.premium then 'Pro' else 'Grátis' end                     as plano,
  pr.stripe_status                                                      as assinatura,
  (select count(*) from public.partidas_analisadas p where p.user_id = u.id)  as partidas_na_conta,
  (select (max(p.criado_em) at time zone 'America/Sao_Paulo')::timestamp(0)
     from public.partidas_analisadas p where p.user_id = u.id)          as ultima_partida_guardada,
  (select count(*) from public.feedback f where f.uid = u.id)           as feedbacks,
  coalesce(u.raw_app_meta_data->>'provider', 'email')                   as entrou_por,
  u.id                                                                  as user_id
from auth.users u
left join public.profiles pr on pr.id = u.id
order by u.created_at desc;

-- Uma linha por partida guardada, as mais recentes em cima.
create or replace view painel.partidas as
select
  (p.criado_em at time zone 'America/Sao_Paulo')::timestamp(0)  as guardada_em,
  u.email                                                       as conta,
  p.resumo->>'data'                                             as data_da_partida,
  p.resumo->>'fonte'                                            as site,
  p.resumo->'w'->>'nome'                                        as brancas,
  (p.resumo->'w'->>'elo')::int                                  as elo_brancas,
  (p.resumo->'w'->>'acc')::numeric                              as precisao_brancas,
  p.resumo->'b'->>'nome'                                        as pretas,
  (p.resumo->'b'->>'elo')::int                                  as elo_pretas,
  (p.resumo->'b'->>'acc')::numeric                              as precisao_pretas,
  nullif(concat_ws(': ', nullif(p.resumo->>'abNome',''), nullif(p.resumo->>'abVar','')), '') as abertura,
  (p.resumo->>'plies')::int                                     as meios_lances,
  p.resumo->>'gameId'                                           as link,
  p.user_id
from public.partidas_analisadas p
join auth.users u on u.id = p.user_id
order by p.criado_em desc;

-- Feedbacks com a conta de quem mandou (quando estava logado).
create or replace view painel.feedbacks as
select
  (f.criado at time zone 'America/Sao_Paulo')::timestamp(0) as enviado_em,
  f.tipo, f.texto, f.pagina, f.contato,
  u.email as conta,
  f.aparelho
from public.feedback f
left join auth.users u on u.id = f.uid
order by f.criado desc;

revoke all on all tables in schema painel from public, anon, authenticated;

commit;
