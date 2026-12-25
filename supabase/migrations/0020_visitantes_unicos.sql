-- Gambyte: visitantes únicos no período, sem repetir quem voltou em outro dia.
-- Rode no SQL Editor do Supabase depois da 0018. Pode repetir: não apaga nenhum
-- número já contado. Rode antes de publicar o site com a contagem nova.
--
-- Como funciona: o navegador guarda só a data da última visita e, na primeira
-- página do dia, manda há quantos dias ela foi. Aqui fica só a soma por dia
-- (tipo 'unico', chave = dias desde a anterior, 0 = nenhuma). No período que
-- começa em S conta quem não tinha visita anterior ou a tinha antes de S.
--
-- Para desfazer: rode a 0018 de novo (ela traz de volta as duas funções).
begin;

alter table public.medidas_hoje add column if not exists unicos integer not null default 0;

create or replace function public.medidas_unicos(p_de date, p_ate date)
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum(n), 0)::bigint from public.medidas_dia
  where tipo = 'unico' and dia between p_de and p_ate
    and (chave = '0' or dia - case when chave ~ '^\d{1,3}$' then chave::integer else 0 end < p_de)
$$;
revoke all on function public.medidas_unicos(date, date) from public, anon, authenticated;

-- Igual à da 0018, mais o bloco "Visitante do período".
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
  dia_v  date;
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
    delete from public.medidas_dia where dia < hoje - interval '25 months' and tipo <> 'unico_inicio';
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
  -- Visitante do período: na primeira página do dia, o navegador diz há quantos dias
  -- foi a visita anterior (0 = nenhuma). Só a soma do dia é gravada. 's' = navegador
  -- que não guarda nada: vale uma vez por código do dia.
  if dados -> 'n' = 'true'::jsonb and (dados ->> 'v' ~ '^\d{1,4}$' or (dados ->> 'v' = 's' and novo)) then
    if (select sum(unicos) from public.medidas_hoje where rede = v.rede) >= 200 then
      perform public.medidas_somar(hoje, 'excesso', '', 1);
    else
      -- Perto da meia-noite vale o dia do aparelho, que é o que ele guardou.
      dia_v := case dados ->> 'h'
        when ((now() - interval '10 minutes') at time zone 'America/Sao_Paulo')::date::text then ((now() - interval '10 minutes') at time zone 'America/Sao_Paulo')::date
        when ((now() + interval '10 minutes') at time zone 'America/Sao_Paulo')::date::text then ((now() + interval '10 minutes') at time zone 'America/Sao_Paulo')::date
        else hoje end;
      insert into public.medidas_dia (dia, tipo, chave, n) select hoje, 'unico_inicio', '', extract(epoch from now())::bigint
        where not exists (select 1 from public.medidas_dia where tipo = 'unico_inicio') on conflict do nothing;
      -- 401 chaves possíveis (0 a 400): nunca cai em "Outros". Exato para períodos de até 400 dias.
      perform public.medidas_somar(dia_v, 'unico', case when dados ->> 'v' = 's' then '0' else least((dados ->> 'v')::integer, 400)::text end, 1, 402);
      v.unicos := v.unicos + 1;
    end if;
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
    chamadas = chamadas + 1, paginas = v.paginas, usos = v.usos, unicos = v.unicos where codigo = v_cod;
end;
$$;

-- Igual à da 0018, mais "unicos", o terceiro valor de cada dia da série e o
-- funil começando junto com a contagem nova.
create or replace function public.painel_estatisticas(p_dias integer default 7)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  hoje   date := (now() at time zone 'America/Sao_Paulo')::date;
  d      integer := case when p_dias in (1, 7, 30) then p_dias else 7 end;
  ini    date;
  desde  date;
  ini_ts timestamptz;
  voltou bigint;
  inicio timestamptz;   -- quando a contagem por período começou
  dia_u  date;
  r      jsonb;
begin
  perform public.dev_confere();
  ini := hoje - (d - 1);
  select min(dia) into desde from public.medidas_dia where tipo <> 'unico_inicio';
  select to_timestamp(min(n)) into inicio from public.medidas_dia where tipo = 'unico_inicio';
  dia_u := (inicio at time zone 'America/Sao_Paulo')::date;
  -- O funil compara visitas com contas do mesmo intervalo: não começa antes da contagem.
  ini_ts := greatest(greatest(ini, coalesce(desde, hoje))::timestamp at time zone 'America/Sao_Paulo', inicio);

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
    -- "parcial": o período pega o dia em que a contagem começou, ou dias antes dele.
    'unicos', case when inicio is null then '{}'::jsonb else jsonb_build_object('desde', dia_u, 'parcial', ini <= dia_u,
                'n', public.medidas_unicos(ini, hoje),
                'anterior', case when dia_u < ini - d then public.medidas_unicos(ini - d, ini - 1) end) end,
    'serie', (select jsonb_agg(jsonb_build_array(x::date,
                case when x::date >= desde then public.medidas_totais(x::date, x::date) end,
                case when x::date > dia_u then public.medidas_unicos(x::date, x::date) end) order by x)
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

commit;
