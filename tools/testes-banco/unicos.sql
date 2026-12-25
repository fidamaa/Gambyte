-- Visitantes únicos no período (0020): a conta bate com a contagem real, e valor
-- inventado não a estraga. Roda depois de ataques.sql, no mesmo banco descartável.
truncate teste.r, public.medidas_dia, public.medidas_hoje, public.medidas_sal;
create table teste.v (b int, dia date);
-- O dia de hoje vira ontem: anda tudo um dia para trás (em dois passos, por causa da chave primária).
create function teste.virar() returns void language sql as $$
  update public.medidas_dia set dia = dia - 1001; update public.medidas_dia set dia = dia + 1000;
  update public.medidas_sal set dia = dia - 1; update public.medidas_hoje set dia = dia - 1;
  update teste.v set dia = dia - 1 $$;
-- Faz o que o medir.js faz: só a primeira página do dia leva "v".
create function teste.visita(b_ int, ip text) returns void language plpgsql as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; antes date;
begin
  select max(dia) into antes from teste.v where b = b_;
  perform teste.medir(ip, 'Mozilla/5.0 Chrome/140', case when antes = hoje then '{"p":"/","n":true}'::jsonb
    else jsonb_build_object('p', '/', 'n', true, 'h', hoje, 'v', coalesce(hoje - antes, 0)) end);
  if antes is distinct from hoje then insert into teste.v values (b_, hoje); end if;
end $$;
create function teste.reais(de date, ate date) returns bigint language sql as
  $$ select count(distinct b) from teste.v where dia between de and ate $$;

do $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; j jsonb; i int; k int; chrome text := 'Mozilla/5.0 Chrome/140';
  dev text := '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}';
begin
  -- À mão: dia 1 = A B · dia 2 = A · dia 3 = B C · dia 4 = A (duas páginas) C
  perform teste.visita(1, '203.0.113.1'); perform teste.visita(2, '203.0.113.2'); perform teste.virar();
  perform teste.visita(1, '198.51.100.1'); perform teste.virar();     -- A mudou de rede: continua sendo um só
  perform teste.visita(2, '203.0.113.2'); perform teste.visita(3, '203.0.113.2'); perform teste.virar();  -- B e C na mesma rede e navegador igual
  perform teste.visita(1, '203.0.113.1'); perform teste.visita(1, '203.0.113.1'); perform teste.visita(3, '203.0.113.2');
  perform teste.certo('à mão: último dia = 2 (A C)', public.medidas_unicos(hoje, hoje) = 2);
  perform teste.certo('à mão: 2 dias = 3 (A B C)', public.medidas_unicos(hoje - 1, hoje) = 3);
  perform teste.certo('à mão: 3 dias = 3', public.medidas_unicos(hoje - 2, hoje) = 3);
  perform teste.certo('à mão: 4 dias = 3, e não 7, a soma dos dias', public.medidas_unicos(hoje - 3, hoje) = 3
    and (select sum(n) from public.medidas_dia where tipo = 'unico') = 7);
  perform teste.certo('à mão: só os dias 1 e 2 = 2 (A B)', public.medidas_unicos(hoje - 3, hoje - 2) = 2);
  perform teste.certo('nada liga a data da visita ao código do dia', not exists (select 1 from information_schema.columns
    where table_name = 'medidas_hoje' and column_name not in ('codigo', 'dia', 'rede', 'visto', 'area', 'chamadas', 'paginas', 'usos', 'unicos')));

  -- Sorteio: 40 navegadores em 35 dias, todos os períodos possíveis contra a contagem real
  truncate teste.v, public.medidas_dia, public.medidas_hoje, public.medidas_sal; perform setseed(0.42);
  for i in 1..35 loop
    if i > 1 then perform teste.virar(); end if;
    for k in 1..40 loop if random() < 0.25 then perform teste.visita(k, '203.0.113.' || (random() * 5)::int); end if; end loop;
  end loop;
  perform teste.certo('sorteio: os 630 períodos batem', (select count(*) = 630 and bool_and(public.medidas_unicos(hoje - a, hoje - b) = teste.reais(hoje - a, hoje - b))
    from generate_series(0, 34) a, generate_series(0, 34) b where b <= a));

  -- Painel: começou há 34 dias; 7 dias tem período anterior inteiro, 30 não tem
  update public.medidas_dia set n = extract(epoch from now() - interval '34 days') where tipo = 'unico_inicio';
  perform set_config('request.jwt.claims', dev, true); set local role authenticated; j := public.painel_estatisticas(7); reset role;
  perform teste.certo('painel de 7 dias', (j -> 'unicos' ->> 'n')::int = teste.reais(hoje - 6, hoje) and (j -> 'unicos' ->> 'anterior')::int = teste.reais(hoje - 13, hoje - 7)
    and j -> 'unicos' ->> 'parcial' = 'false' and (j -> 'serie' -> 6 ->> 2)::int = teste.reais(hoje, hoje));
  set local role authenticated; j := public.painel_estatisticas(30); reset role;
  perform teste.certo('painel de 30 dias, sem inventar o anterior', (j -> 'unicos' ->> 'n')::int = teste.reais(hoje - 29, hoje) and j -> 'unicos' -> 'anterior' = 'null');
  update public.medidas_dia set n = extract(epoch from now() - interval '3 days') where tipo = 'unico_inicio';
  update auth.users set created_at = now() - interval '5 days'; update auth.users set created_at = now() - interval '1 day' where id = '00000000-0000-0000-0000-000000000004';
  set local role authenticated; j := public.painel_estatisticas(7); reset role;
  perform teste.certo('período que pega dias de antes avisa, e o funil começa junto', j -> 'unicos' ->> 'parcial' = 'true' and j -> 'funil' ->> 'contas' = '1');

  -- Valor inventado, navegador sem armazenamento, site antigo e quem pede para não contar
  truncate public.medidas_dia, public.medidas_hoje, public.medidas_sal;
  set local role authenticated; j := public.painel_estatisticas(7); reset role;
  perform teste.certo('antes da primeira visita o painel abre', j -> 'unicos' = '{}');
  perform teste.medir('203.0.113.1', chrome, '{"p":"/","n":true}');
  perform teste.medir('203.0.113.1', chrome, '{"p":"/","n":true,"v":"-3"}'); perform teste.medir('203.0.113.1', chrome, '{"p":"/","n":true,"v":"1; drop"}');
  perform teste.medir('203.0.113.1', chrome, '{"p":"/","n":true,"v":{"a":1}}'); perform teste.medir('203.0.113.1', chrome, '{"p":"/","v":0}');
  perform teste.medir('203.0.113.3', chrome, '{"p":"/","n":true,"v":0}', '{"dnt":"1"}');
  perform teste.certo('valor torto, sem página nova, site antigo ou "não rastrear": não conta', teste.total('unico', '0') = 0 and public.medidas_unicos(hoje, hoje) = 0);
  perform teste.medir('203.0.113.4', chrome, '{"p":"/","n":true,"v":"s"}'); perform teste.medir('203.0.113.4', chrome, '{"p":"/","n":true,"v":"s"}');
  perform teste.certo('sem armazenamento: uma vez no dia', public.medidas_unicos(hoje, hoje) = 1);
  perform teste.medir('203.0.113.5', chrome, '{"p":"/","n":true,"v":9999,"h":"2001-01-01"}');
  perform teste.certo('intervalo enorme e relógio errado: conta hoje, na última chave', (select n = 1 from public.medidas_dia where tipo = 'unico' and chave = '400' and dia = hoje));
  for i in 1..450 loop perform teste.medir('203.0.113.' || (6 + i % 3), chrome, jsonb_build_object('p', '/', 'n', true, 'v', i)); end loop;
  perform teste.certo('chaves demais nunca viram "Outros"', teste.total('unico', 'Outros') = 0 and (select count(*) <= 401 from public.medidas_dia where tipo = 'unico'));
  for i in 1..300 loop perform teste.medir('198.51.100.9', chrome, '{"p":"/","n":true,"v":0}'); end loop;
  perform teste.certo('uma rede só soma até 200 por dia', teste.total('unico', '0') = 201);
  select count(*) into i from public.medidas_dia where dia not in (hoje);
  perform teste.certo('nada caiu em outro dia', i = 0);
end $$;

-- Virada da meia-noite, com um relógio de mentira dentro da função
create table teste.relogio (t timestamptz); insert into teste.relogio values (now());
create function teste.agora() returns timestamptz language sql stable as $$ select t from teste.relogio $$;
do $$ begin execute replace(pg_get_functiondef('public.medir(jsonb)'::regprocedure), 'now()', 'teste.agora()'); end $$;
do $$
declare chrome text := 'Mozilla/5.0 Chrome/140';
begin
  truncate public.medidas_dia, public.medidas_hoje, public.medidas_sal;
  update teste.relogio set t = '2026-03-11 00:00:02-03';   -- saiu do aparelho no dia 10 e chegou no dia 11
  perform teste.medir('203.0.113.1', chrome, '{"p":"/","n":true,"v":0,"h":"2026-03-10"}');
  perform teste.medir('203.0.113.1', chrome, '{"p":"/","n":true,"v":1,"h":"2026-03-11"}');   -- outra aba, já no dia 11
  perform teste.certo('virada do dia: 1 em cada dia e 1 nos dois', public.medidas_unicos('2026-03-10', '2026-03-10') = 1
    and public.medidas_unicos('2026-03-11', '2026-03-11') = 1 and public.medidas_unicos('2026-03-10', '2026-03-11') = 1);
  update teste.relogio set t = '2026-03-11 23:57:00-03';   -- relógio do aparelho adiantado
  perform teste.medir('203.0.113.2', chrome, '{"p":"/","n":true,"v":0,"h":"2026-03-12"}');
  perform teste.certo('relógio adiantado perto da meia-noite: vale o dia do aparelho', public.medidas_unicos('2026-03-12', '2026-03-12') = 1);
  update teste.relogio set t = '2026-03-12 15:00:00-03';
  perform teste.medir('203.0.113.3', chrome, '{"p":"/","n":true,"v":0,"h":"2026-03-11"}');
  perform teste.certo('fora da meia-noite, data de outro dia não vale', public.medidas_unicos('2026-03-11', '2026-03-11') = 1 and public.medidas_unicos('2026-03-12', '2026-03-12') = 2);
end $$;
select ataque, saiu from teste.r order by n;
select 'ÚNICOS', count(*), 'falhas: ' || count(*) filter (where saiu like 'PASSOU%') from teste.r;
