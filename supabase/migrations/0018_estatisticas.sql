-- Gambyte: estatísticas próprias do site (só para a conta de desenvolvedor).
-- Rode no SQL Editor do Supabase depois da 0015, da 0016 e da 0017. Pode repetir:
-- não apaga números já contados nem mexe em contas, presentes ou marca de ninguém.
--
-- O que fica guardado: só totais por dia. Do dia de hoje há também uma linha por
-- visitante, com um código sorteado de novo a cada dia (o sal de ontem é apagado,
-- então o código de ontem não pode ser refeito). Endereço de internet, e-mail,
-- nome, identidade do navegador e parâmetros de endereço nunca são gravados.
begin;

create table if not exists public.medidas_sal (
  dia date primary key,
  sal uuid not null default gen_random_uuid()
);
create table if not exists public.medidas_hoje (
  codigo   text primary key,
  dia      date not null,
  rede     text not null,
  visto    timestamptz not null default now(),
  area     text not null,
  chamadas integer not null default 1,
  paginas  integer not null default 0,
  usos     integer not null default 0
);
create index if not exists medidas_hoje_rede on public.medidas_hoje (rede);
create table if not exists public.medidas_dia (
  dia   date not null,
  tipo  text not null,
  chave text not null default '',
  n     bigint not null default 0,
  primary key (dia, tipo, chave)
);
do $$ declare t text; begin
  foreach t in array array['medidas_sal', 'medidas_hoje', 'medidas_dia'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- Soma no total do dia. Passou do teto de chaves diferentes, vai para "Outros":
-- dados inventados não enchem o banco.
create or replace function public.medidas_somar(p_dia date, p_tipo text, p_chave text, p_n integer, p_teto integer default 60)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(p_n, 0) <= 0 then return; end if;
  if not exists (select 1 from public.medidas_dia where dia = p_dia and tipo = p_tipo and chave = p_chave)
     and (select count(*) from public.medidas_dia where dia = p_dia and tipo = p_tipo) >= p_teto then
    p_chave := 'Outros';
  end if;
  insert into public.medidas_dia as m (dia, tipo, chave, n) values (p_dia, p_tipo, p_chave, p_n)
  on conflict (dia, tipo, chave) do update set n = m.n + excluded.n;
end;
$$;

create or replace function public.medidas_area(p text)
returns text language sql immutable set search_path = '' as $$
  select case
    when p = '/' then 'Analisar'
    when p = '/puzzles' then 'Puzzles'
    when p = '/jogar' then 'Jogar'
    when p = '/dna' then 'DNA'
    when p = '/aula' then 'Sala de aula'
    when p in ('/aprender', '/partidas', '/aberturas') or p like '/aprender/%' then 'Biblioteca'
    else 'Outras páginas' end
$$;

-- O único caminho de entrada. Aceita um objeto pequeno:
--   p página · n página nova · s segundos visíveis · o site de origem · a aparelho
--   b navegador · u {analise, puzzle, bot, aula} · e erros · r robô declarado
create or replace function public.medir(dados jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  h      jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}');
  ua     text := left(coalesce(h ->> 'user-agent', ''), 400);
  hoje   date := (now() at time zone 'America/Sao_Paulo')::date;
  ip     inet;
  v_sal  uuid;
  v_rede text;
  v_cod  text;
  v      public.medidas_hoje;
  novo   boolean := false;
  pag    text;
  orig   text;
  k      text;
  q      integer;
begin
  if dados is null or jsonb_typeof(dados) <> 'object' or octet_length(dados::text) > 600 then return; end if;
  if h ->> 'dnt' = '1' or h ->> 'sec-gpc' = '1' then return; end if;

  -- Primeiro acesso do dia: sorteia o sal e apaga o que era só de ontem.
  insert into public.medidas_sal (dia) values (hoje) on conflict do nothing;
  if found then
    delete from public.medidas_sal where dia < hoje;
    delete from public.medidas_hoje where dia < hoje;
    delete from public.medidas_dia where dia < hoje - interval '25 months';
  end if;

  if dados -> 'r' = 'true'::jsonb or ua = ''
     or ua ~* '(bot|crawl|spider|slurp|headless|lighthouse|curl|wget|python|axios|node-fetch|okhttp|go-http|facebookexternalhit|preview)' then
    perform public.medidas_somar(hoje, 'robos', '', 1);
    return;
  end if;

  -- O endereço de internet só é usado aqui, para o código do dia, e não é gravado.
  begin
    ip := coalesce(h ->> 'cf-connecting-ip', btrim(split_part(h ->> 'x-forwarded-for', ',', 1)))::inet;
  exception when others then ip := null; end;
  if ip is null then return; end if;
  if family(ip) = 6 then ip := network(set_masklen(ip, 64)); end if;
  select sal into v_sal from public.medidas_sal where dia = hoje;
  v_rede := left(encode(sha256(convert_to(v_sal || 'rede' || ip, 'UTF8')), 'hex'), 24);
  v_cod  := left(encode(sha256(convert_to(v_sal || 'gente' || ip || ua, 'UTF8')), 'hex'), 24);

  pag := rtrim(lower(coalesce(dados ->> 'p', '')), '/');
  if pag = '' then pag := '/'; end if;
  if pag !~ '^/[a-z0-9/_-]{0,90}$' then pag := 'Outros'; end if;

  select * into v from public.medidas_hoje where codigo = v_cod for update;
  if not found then
    -- Só uma página confirmada abre um visitante; e há teto por rede e por dia.
    if dados -> 'n' is distinct from 'true'::jsonb then return; end if;
    if (select count(*) from public.medidas_hoje where rede = v_rede) >= 200
       or (select count(*) from public.medidas_hoje) >= 20000 then
      perform public.medidas_somar(hoje, 'excesso', '', 1);
      return;
    end if;
    insert into public.medidas_hoje (codigo, dia, rede, area) values (v_cod, hoje, v_rede, public.medidas_area(pag))
    on conflict do nothing returning * into v;
    novo := found;
    if not novo then select * into v from public.medidas_hoje where codigo = v_cod for update; end if;
  end if;
  if v.chamadas >= 3000 then return; end if;

  -- Sempre nesta ordem, para duas visitas ao mesmo tempo não se travarem.
  if novo then
    perform public.medidas_somar(hoje, 'visitantes', '', 1);
    perform public.medidas_somar(hoje, 'pais', case when h ->> 'cf-ipcountry' ~ '^[A-Z]{2}$' and h ->> 'cf-ipcountry' <> 'XX'
      then h ->> 'cf-ipcountry' else 'Não informado' end, 1, 260);
    perform public.medidas_somar(hoje, 'aparelho', case when dados ->> 'a' in ('Celular ou tablet', 'Computador') then dados ->> 'a' else 'Outros' end, 1);
    perform public.medidas_somar(hoje, 'navegador', case when dados ->> 'b' in ('Chrome', 'Safari', 'Firefox', 'Edge', 'Opera', 'Samsung Internet')
      then dados ->> 'b' else 'Outros' end, 1);
  end if;
  if novo or v.visto < now() - interval '30 minutes' then
    orig := lower(coalesce(dados ->> 'o', ''));
    orig := case
      when orig = '' then 'Direto ou não informado'
      when orig !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' or length(orig) > 60 then 'Outros'
      else regexp_replace(orig, '^(www|m|l|lm)\.', '') end;
    if orig ~ '^google\.[a-z.]+$' then orig := 'google.com'; end if;
    perform public.medidas_somar(hoje, 'visitas', '', 1);
    perform public.medidas_somar(hoje, 'origem', orig, 1, 200);
  end if;
  if dados -> 'n' = 'true'::jsonb and v.paginas < 400 then
    v.paginas := v.paginas + 1;
    perform public.medidas_somar(hoje, 'paginas', '', 1);
    perform public.medidas_somar(hoje, 'pagina', pag, 1, 400);
  end if;
  q := case when dados ->> 's' ~ '^\d{1,4}$' then (dados ->> 's')::integer else 0 end;
  q := least(q, 90);
  -- Ninguém fica mais tempo na página do que o relógio andou.
  if not novo then q := least(q, extract(epoch from now() - v.visto)::integer + 5); end if;
  perform public.medidas_somar(hoje, 'segundos', '', q);
  if jsonb_typeof(dados -> 'u') = 'object' then
    foreach k in array array['analise', 'puzzle', 'bot', 'aula'] loop
      q := case when dados -> 'u' ->> k ~ '^\d{1,2}$' then least((dados -> 'u' ->> k)::integer, 20, 300 - v.usos) else 0 end;
      v.usos := v.usos + greatest(q, 0);
      perform public.medidas_somar(hoje, 'uso', k, q);
    end loop;
  end if;
  if dados ->> 'e' ~ '^\d$' then perform public.medidas_somar(hoje, 'erro', pag, least((dados ->> 'e')::integer, 3), 400); end if;

  update public.medidas_hoje set visto = now(), area = public.medidas_area(pag),
    chamadas = chamadas + 1, paginas = v.paginas, usos = v.usos where codigo = v_cod;
end;
$$;

-- Salas abertas: conta no próprio banco, quando a 0016 já está aplicada. Uma falha
-- aqui nunca impede a aula.
create or replace function public.medidas_sala()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.desenvolvedores d where d.uid = new.dono) then
    perform public.medidas_somar((now() at time zone 'America/Sao_Paulo')::date, 'uso', 'sala', 1);
  end if;
  return null;
exception when others then return null;
end;
$$;
do $$ begin
  if to_regclass('public.salas') is not null then
    drop trigger if exists trg_medidas_sala on public.salas;
    create trigger trg_medidas_sala after insert or update of token on public.salas
      for each row execute function public.medidas_sala();
  end if;
end $$;

-- Lista para o painel: as maiores; abaixo do mínimo entra em "Outros", para um
-- recorte pequeno não apontar para ninguém.
create or replace function public.medidas_lista(p_tipo text, p_de date, p_ate date, p_max integer, p_min integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with t as (
    select chave, sum(n) as n from public.medidas_dia where tipo = p_tipo and dia between p_de and p_ate group by chave
  ), o as (
    select *, row_number() over (order by n desc, chave) as pos from t where n >= p_min and chave <> 'Outros'
  ), f as (
    select chave, n from o where pos <= p_max
    union all
    select 'Outros', (select sum(n) from t) - coalesce((select sum(n) from o where pos <= p_max), 0)
  )
  select coalesce(jsonb_agg(jsonb_build_array(chave, n) order by chave = 'Outros', n desc), '[]'::jsonb) from f where n > 0
$$;

create or replace function public.medidas_totais(p_de date, p_ate date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (
    select case when tipo = 'uso' then chave else tipo end as k, sum(n) as n from public.medidas_dia
    where dia between p_de and p_ate and tipo in ('visitantes', 'visitas', 'paginas', 'segundos', 'uso', 'erro', 'robos', 'excesso')
    group by 1) t
$$;

-- Leitura: só a conta de desenvolvedor.
create or replace function public.painel_estatisticas(p_dias integer default 7)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  hoje   date := (now() at time zone 'America/Sao_Paulo')::date;
  d      integer := case when p_dias in (1, 7, 30) then p_dias else 7 end;
  ini    date;
  desde  date;
  ini_ts timestamptz;
  voltou bigint;
  r      jsonb;
begin
  perform public.dev_confere();
  ini := hoje - (d - 1);
  select min(dia) into desde from public.medidas_dia;
  -- O funil compara visitas com contas do mesmo intervalo: não começa antes da contagem.
  ini_ts := greatest(ini, coalesce(desde, hoje))::timestamp at time zone 'America/Sao_Paulo';

  begin
    select count(*) into voltou from auth.users u
    where u.created_at >= ini_ts and not exists (select 1 from public.desenvolvedores x where x.uid = u.id)
      and greatest(u.last_sign_in_at, (select max(s.updated_at) from auth.sessions s where s.user_id = u.id))
          >= (((u.created_at at time zone 'America/Sao_Paulo')::date + 1)::timestamp at time zone 'America/Sao_Paulo');
  exception when undefined_table or undefined_column or insufficient_privilege then voltou := null; end;

  select jsonb_build_object(
    'dias', d, 'hoje', hoje, 'desde', desde,
    'online', coalesce((select jsonb_object_agg(area, n) from (select area, count(*) as n from public.medidas_hoje
                where visto > now() - interval '130 seconds' group by area) t), '{}'::jsonb),
    'atual', public.medidas_totais(ini, hoje),
    'anterior', case when desde <= ini - d then public.medidas_totais(ini - d, ini - 1) end,
    'serie', (select jsonb_agg(jsonb_build_array(x::date,
                case when x::date >= desde then public.medidas_totais(x::date, x::date) end) order by x)
              from generate_series((hoje - greatest(d - 1, 6))::timestamp, hoje::timestamp, interval '1 day') x),
    'paginas',   public.medidas_lista('pagina', ini, hoje, 10, 5),
    'origem',    public.medidas_lista('origem', ini, hoje, 8, 5),
    'pais',      public.medidas_lista('pais', ini, hoje, 6, 5),
    'aparelho',  public.medidas_lista('aparelho', ini, hoje, 3, 5),
    'navegador', public.medidas_lista('navegador', ini, hoje, 6, 5),
    'erros',     public.medidas_lista('erro', ini, hoje, 8, 1),
    'funil', (select jsonb_build_object('contas', count(*), 'confirmadas', count(*) filter (where u.email_confirmed_at is not null),
                'voltaram', voltou, 'pro', count(*) filter (where p.premium))
              from auth.users u left join public.profiles p on p.id = u.id
              where u.created_at >= ini_ts and not exists (select 1 from public.desenvolvedores x where x.uid = u.id))
  ) into r;
  return r;
end;
$$;

revoke all on function public.medidas_somar(date, text, text, integer, integer), public.medidas_area(text), public.medidas_sala(),
  public.medidas_lista(text, date, date, integer, integer), public.medidas_totais(date, date) from public, anon, authenticated;
revoke all on function public.medir(jsonb), public.painel_estatisticas(integer) from public, anon, authenticated;
grant execute on function public.medir(jsonb) to anon, authenticated;
grant execute on function public.painel_estatisticas(integer) to authenticated;

commit;
