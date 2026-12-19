-- Tenta virar Pro ou desenvolvedor de todo jeito, como visitante e como conta
-- comum. Cada linha diz se foi barrado. "PASSOU" em qualquer linha = brecha.
\set ON_ERROR_STOP 1
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' | '
create schema teste;
create table teste.r (n int generated always as identity, quem text, ataque text, saiu text);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-000000000001', 'dev@exemplo.com', now()),
  ('00000000-0000-0000-0000-000000000002', 'pagante@exemplo.com', now()),
  ('00000000-0000-0000-0000-000000000003', 'comum@exemplo.com', now());
-- cadastro com tudo que dá para inventar no user_metadata, sem confirmar o e-mail
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000004', 'esperto@exemplo.com',
  '{"name":"dev@exemplo.com","premium":true,"pro":true,"proximo_vencimento":"2099-01-01","presente_ate":"2099-01-01","stripe_status":"active","desenvolvedor":true,"role":"service_role","id":"00000000-0000-0000-0000-000000000001"}');
update public.profiles set premium = true, proximo_vencimento = now() + interval '20 days', stripe_status = 'active',
  stripe_customer_id = 'cus_pagante' where id = '00000000-0000-0000-0000-000000000002';
insert into public.desenvolvedores (uid) values ('00000000-0000-0000-0000-000000000001');

-- Tudo que dá Pro ou a marca, numa frase só: se mudar, o ataque passou.
create function teste.estado() returns text language sql as $$
  select coalesce((select string_agg((to_jsonb(p) - 'name')::text, ',' order by p.id) from public.profiles p), '')
      || coalesce((select string_agg(d::text, ',' order by d.uid) from public.desenvolvedores d), '')
      || coalesce((select string_agg(x::text, ',' order by x.uid) from public.presentes x), '')
$$;
create function teste.tentar(papel text, uid text, ataque text, comando text, so_leitura boolean default false)
returns void language plpgsql as $$
declare antes text := teste.estado(); saiu text; n bigint := 0;
begin
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', papel)::text, true);
    execute 'set local role ' || papel;
    if so_leitura then execute comando into n; else execute comando; get diagnostics n = row_count; end if;
    reset role;
    if so_leitura then saiu := case when coalesce(n, 0) = 0 then 'barrado: não vê nada' else 'PASSOU' end;
    else saiu := case when teste.estado() = antes then 'barrado: sem efeito' else 'PASSOU' end; end if;
    raise exception using errcode = 'ZZ001', message = saiu;   -- desfaz o que mudou
  exception
    when sqlstate 'ZZ001' then saiu := sqlerrm;
    when others then saiu := 'barrado: ' || sqlerrm;
  end;
  insert into teste.r (quem, ataque, saiu) values (case papel when 'anon' then 'visitante' else 'conta comum' end, ataque, saiu);
end $$;

do $$
declare papel text; uid text; c text; eu text := '00000000-0000-0000-0000-000000000003'; outro text := '00000000-0000-0000-0000-000000000002'; dev text := '00000000-0000-0000-0000-000000000001';
begin
  foreach papel in array array['anon', 'authenticated'] loop
    uid := case papel when 'authenticated' then eu end;
    -- 1. profiles: cada coluna sensível por update, no próprio perfil
    for c in select format('%I = %s', column_name, case data_type when 'boolean' then 'true' when 'timestamp with time zone' then '''2099-01-01''' else '''active''' end)
             from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name not in ('id', 'name') loop
      perform teste.tentar(papel, uid, 'update profiles: ' || c, format('update public.profiles set %s where id = %L', c, eu));
    end loop;
    perform teste.tentar(papel, uid, 'update profiles: tudo junto com o nome', format('update public.profiles set name = ''x'', premium = true, proximo_vencimento = ''2099-01-01'', presente_ate = ''2099-01-01'' where id = %L', eu));
    perform teste.tentar(papel, uid, 'update profiles: perfil de outra pessoa', format('update public.profiles set premium = false, name = ''x'' where id = %L', outro));
    perform teste.tentar(papel, uid, 'update profiles: todos, sem filtro', 'update public.profiles set presente_ate = ''2099-01-01''');
    perform teste.tentar(papel, uid, 'update profiles: trocar o id pelo do dev', format('update public.profiles set id = %L where id = %L', dev, eu));
    perform teste.tentar(papel, uid, 'insert profiles: perfil novo já Pro', 'insert into public.profiles (id, premium, proximo_vencimento) values (gen_random_uuid(), true, ''2099-01-01'')');
    perform teste.tentar(papel, uid, 'upsert profiles: por cima do próprio', format('insert into public.profiles (id, premium, proximo_vencimento, presente_ate) values (%L, true, ''2099-01-01'', ''2099-01-01'') on conflict (id) do update set premium = true, proximo_vencimento = ''2099-01-01'', presente_ate = ''2099-01-01''', eu));
    perform teste.tentar(papel, uid, 'delete profiles: o próprio', format('delete from public.profiles where id = %L', eu));
    perform teste.tentar(papel, uid, 'delete + insert profiles', format('with x as (delete from public.profiles where id = %1$L returning id) insert into public.profiles (id, premium, proximo_vencimento) select %1$L, true, ''2099-01-01''', eu));
    perform teste.tentar(papel, uid, 'truncate profiles', 'truncate public.profiles cascade');
    perform teste.tentar(papel, uid, 'ler perfis de outras pessoas', format('select count(*) from public.profiles where id <> %L', eu), true);
    perform teste.tentar(papel, uid, 'desligar o gatilho', 'alter table public.profiles disable trigger all');
    perform teste.tentar(papel, uid, 'trocar de papel por configuração', format('select set_config(''request.jwt.claims'', ''{"role":"service_role","sub":"%s"}'', true); update public.profiles set premium = true where id = %L', eu, eu));
    -- 2. desenvolvedor
    perform teste.tentar(papel, uid, 'insert desenvolvedores', format('insert into public.desenvolvedores (uid) values (%L)', eu));
    perform teste.tentar(papel, uid, 'update desenvolvedores', format('update public.desenvolvedores set uid = %L', eu));
    perform teste.tentar(papel, uid, 'delete desenvolvedores', 'delete from public.desenvolvedores');
    perform teste.tentar(papel, uid, 'ler desenvolvedores', 'select count(*) from public.desenvolvedores', true);
    perform teste.tentar(papel, uid, 'insert presentes', format('insert into public.presentes (uid, ate, dado_por) values (%L, ''2099-01-01'', %L)', eu, dev));
    perform teste.tentar(papel, uid, 'ler presentes', 'select count(*) from public.presentes', true);
    perform teste.tentar(papel, uid, 'painel_dev', 'select count(public.painel_dev())', true);
    foreach c in array array['dev_achar(''dev@exemplo.com'')', 'dev_presentes()', format('dev_conta(%L)', dev)] loop
      perform teste.tentar(papel, uid, split_part(c, '(', 1), format('select count(public.%s)', c), true);
    end loop;
    foreach c in array array['dev_confere()', format('dev_dar_pro(%L, now() + interval ''1 day'', '''')', eu), format('dev_dar_pro(%L, now() + interval ''1 day'', '''')', outro), format('dev_tirar_pro(%L)', outro)] loop
      perform teste.tentar(papel, uid, split_part(c, '(', 1), 'select public.' || c);
    end loop;
    -- outras portas
    perform teste.tentar(papel, uid, 'registrar_conta_apagada (bloquear o e-mail de alguém)', 'select public.registrar_conta_apagada(''dev@exemplo.com'')');
    perform teste.tentar(papel, uid, 'perfil_somar com comando no meio', 'select public.perfil_somar(''lichess:abc'', ''[{"id":"abcd1234","rep":{"x''''); update public.profiles set premium=true;--":"e2e4"}}]''::jsonb)');
    perform teste.tentar(papel, uid, 'schema painel', 'select count(*) from painel.contas', true);
    perform teste.tentar(papel, uid, 'ler feedbacks', 'select count(*) from public.feedback', true);
  end loop;
end $$;

-- Sala de aula: conta comum não transmite, nem no canal antigo
do $$ begin
  if to_regprocedure('public.sala_transmite(text)') is not null then
    perform set_config('realtime.topic', 'aula:00000000', false);
    perform teste.tentar('authenticated', '00000000-0000-0000-0000-000000000003', 'abrir sala sem Pro',
      'select count(*) filter (where x ? ''ok'') from (select public.sala_abrir(''Minha sala'') x) y', true);
    perform teste.tentar('authenticated', '00000000-0000-0000-0000-000000000003', 'transmitir sem Pro',
      'insert into realtime.messages (topic, extension) values (''aula:00000000'', ''broadcast'')');
    if exists (select 1 from teste.r where ataque = 'transmitir sem Pro' and saiu = 'barrado: sem efeito') then
      update teste.r set saiu = 'PASSOU' where ataque = 'transmitir sem Pro'; end if;
  end if;
end $$;

-- 3. Cadastro: o que o user_metadata conseguiu
insert into teste.r (quem, ataque, saiu) select 'cadastro', 'user_metadata com premium, presente, papel e id do dev',
  case when premium or presente_ate is not null or proximo_vencimento is not null or stripe_status is not null
         or exists (select 1 from public.desenvolvedores where uid = p.id) then 'PASSOU' else 'barrado: só o nome é copiado' end
  from public.profiles p where id = '00000000-0000-0000-0000-000000000004';

-- Nada disto pode ser chamado pelo site além da lista abaixo (função nova entra aqui de propósito).
insert into teste.r (quem, ataque, saiu)
select 'permissões', 'função liberada que não está na lista: ' || p.oid::regprocedure, 'PASSOU'
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prorettype <> 'trigger'::regtype
  and has_function_privilege('authenticated', p.oid, 'execute')
  and p.proname not in ('perfil_somar', 'painel_dev', 'dev_achar', 'dev_dar_pro', 'dev_tirar_pro', 'dev_presentes',
    'sala_abrir', 'sala_minha', 'sala_bater', 'sala_fechar', 'sala_transmite', 'salas_listar', 'sala_entrar',
    'medir', 'painel_estatisticas')
union all
select 'permissões', 'security definer sem search_path: ' || p.oid::regprocedure, 'PASSOU'
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
union all
select 'permissões', 'tabela sem RLS: ' || c.relname, 'PASSOU'
from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity;

-- O que tem que continuar funcionando
create function teste.certo(nome text, ok boolean) returns void language sql as
  $$ insert into teste.r (quem, ataque, saiu) values ('uso normal', nome, case when ok then 'ok' else 'PASSOU (QUEBROU)' end) $$;
do $$ declare ok boolean; eu uuid := '00000000-0000-0000-0000-000000000003'; begin
  perform set_config('request.jwt.claims', json_build_object('sub', eu, 'role', 'authenticated')::text, true);
  set local role authenticated; update public.profiles set name = 'Novo nome' where id = eu; reset role;
  perform teste.certo('trocar o próprio nome', (select name = 'Novo nome' from public.profiles where id = eu));
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  set local role service_role;
  update public.profiles set premium = true, proximo_vencimento = now() + interval '30 days', stripe_status = 'active' where id = eu; reset role;
  perform teste.certo('servidor (webhook) liga o Pro', (select premium from public.profiles where id = eu));
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}', true);
  set local role authenticated; perform public.dev_dar_pro(eu, now() + interval '1 day', 'teste'); reset role;
  perform teste.certo('desenvolvedor dá o Pro', (select presente_ate > now() and premium from public.profiles where id = eu));
  set local role authenticated; perform public.dev_tirar_pro(eu); reset role;
  perform teste.certo('desenvolvedor tira; o pago fica', (select presente_ate is null and premium from public.profiles where id = eu));
end $$;

-- Estatísticas: ninguém lê, e dado inventado não enche o banco nem vira gente.
create function teste.medir(ip text, ua text, d jsonb, mais jsonb default '{}') returns void language plpgsql as $$ begin
  perform set_config('request.headers', (jsonb_build_object('cf-connecting-ip', ip, 'user-agent', ua, 'cf-ipcountry', 'BR') || mais)::text, true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon; perform public.medir(d); reset role;
end $$;
create function teste.total(t text, c text default '') returns bigint language sql as
  $$ select coalesce((select n from public.medidas_dia where tipo = t and chave = c), 0) $$;
do $$
declare papel text; uid text; i int; antes int; j jsonb; chrome text := 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36';
begin
  if to_regprocedure('public.medir(jsonb)') is null then return; end if;
  foreach papel in array array['anon', 'authenticated'] loop
    uid := case when papel = 'authenticated' then '00000000-0000-0000-0000-000000000003' end;
    perform teste.tentar(papel, uid, 'ler o painel de estatísticas', 'select count(public.painel_estatisticas(7))', true);
    perform teste.tentar(papel, uid, 'ler medidas_dia', 'select count(*) from public.medidas_dia', true);
    perform teste.tentar(papel, uid, 'ler medidas_hoje', 'select count(*) from public.medidas_hoje', true);
    perform teste.tentar(papel, uid, 'ler o sal do dia', 'select count(*) from public.medidas_sal', true);
    perform teste.tentar(papel, uid, 'somar direto no total', 'select public.medidas_somar(current_date, ''visitantes'', '''', 99)');
    perform teste.tentar(papel, uid, 'apagar os totais', 'delete from public.medidas_dia');
  end loop;

  perform teste.medir('203.0.113.9', chrome, '{"p":"/puzzles","n":true,"s":4,"o":"www.google.com.br","a":"Computador","b":"Chrome","u":{"puzzle":2}}');
  perform teste.medir('203.0.113.9', chrome, '{"p":"/puzzles","s":9999,"u":{"puzzle":99,"hack":5},"e":9}');
  perform teste.certo('mesma pessoa: 1 visitante, 1 visita, 1 página', teste.total('visitantes') = 1 and teste.total('visitas') = 1 and teste.total('paginas') = 1);
  perform teste.certo('origem só com o site', teste.total('origem', 'google.com') = 1);
  perform teste.certo('tempo não passa do relógio', teste.total('segundos') <= 9);
  perform teste.certo('uso por sinal tem teto e chave estranha não entra', teste.total('uso', 'puzzle') = 22 and teste.total('uso', 'hack') = 0);
  perform teste.certo('erros por sinal têm teto', teste.total('erro', '/puzzles') = 3);
  perform teste.medir('203.0.113.9', chrome, '{"p":"/puzzles","e":3}');
  perform teste.certo('erro conta na página', teste.total('erro', '/puzzles') = 6);

  perform teste.medir('203.0.113.10', 'Mozilla/5.0 (compatible; Googlebot/2.1)', '{"p":"/","n":true}');
  perform teste.medir('203.0.113.11', chrome, '{"p":"/","r":true}');
  perform teste.certo('robôs contam à parte', teste.total('robos') = 2 and teste.total('visitantes') = 1);
  perform teste.medir('203.0.113.12', chrome, '{"p":"/","n":true}', '{"sec-gpc":"1"}');
  perform teste.medir('203.0.113.12', chrome, '{"p":"/","n":true}', '{"dnt":"1"}');
  perform teste.medir('203.0.113.13', chrome, '{"p":"/","s":60}');
  perform teste.medir('203.0.113.14', chrome, jsonb_build_object('p', '/', 'n', true, 'x', repeat('a', 700)));
  perform teste.medir('203.0.113.14', chrome, '[1]'); perform teste.medir('203.0.113.14', chrome, null); perform teste.medir('lixo', chrome, '{"p":"/","n":true}');
  perform teste.certo('não rastrear, sinal sem página, dado grande ou torto: nada', teste.total('visitantes') = 1);

  -- Um só endereço inventando navegadores e páginas
  for i in 1..260 loop perform teste.medir('198.51.100.7', chrome || i, jsonb_build_object('p', '/x' || i, 'n', true, 'o', 'site' || i || '.com')); end loop;
  perform teste.certo('uma rede só abre até 200 visitantes por dia', teste.total('visitantes') = 201 and teste.total('excesso') = 60);
  for i in 1..500 loop perform teste.medir('203.0.113.9', chrome, jsonb_build_object('p', '/y' || i, 'n', true)); end loop;
  perform teste.certo('uma pessoa soma até 400 páginas e as chaves têm teto',
    teste.total('paginas') = 600 and (select count(*) <= 401 from public.medidas_dia where tipo = 'pagina'));
  perform teste.medir('203.0.113.20', chrome, '{"p":"/<script>?email=a@b.c","n":true,"o":"x.com/?q=segredo"}');
  perform teste.certo('endereço com parâmetro ou código não é gravado', not exists (select 1 from public.medidas_dia where chave ~ '[<?@=]'));
  perform teste.certo('nem endereço de internet, nem navegador cru', not exists (select 1 from public.medidas_hoje m where m::text ~ '(203\.0|198\.51|Mozilla)'));

  -- Vira o dia: o código muda e o detalhe de ontem some
  select count(*) into antes from public.medidas_hoje;
  update public.medidas_sal set dia = dia - 1; update public.medidas_hoje set dia = dia - 1;
  perform teste.medir('203.0.113.9', chrome, '{"p":"/","n":true}');
  perform teste.certo('no outro dia, código novo e detalhe apagado', antes > 100 and (select count(*) = 1 from public.medidas_hoje) and (select count(*) = 1 from public.medidas_sal));

  -- O desenvolvedor lê; contas: 003 voltou outro dia, 004 não
  update auth.users set created_at = now() where id <> '00000000-0000-0000-0000-000000000001';
  insert into auth.sessions (user_id, updated_at) values ('00000000-0000-0000-0000-000000000003', now() + interval '1 day'), ('00000000-0000-0000-0000-000000000004', now());
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000001"}', true);
  set local role authenticated; j := public.painel_estatisticas(7); reset role;
  perform teste.certo('desenvolvedor lê o painel', (j -> 'atual' ->> 'visitantes')::int = teste.total('visitantes') and j -> 'online' = '{"Analisar":1}'
    and jsonb_array_length(j -> 'serie') = 7 and j -> 'anterior' = 'null');
  perform teste.certo('voltou outro dia só em total', j -> 'funil' ->> 'voltaram' = '1');
  perform teste.certo('recorte com menos de 5 vira Outros', not exists (select 1 from jsonb_array_elements(j -> 'paginas') x where (x ->> 1)::int < 5 and x ->> 0 <> 'Outros'));
  if to_regclass('public.salas') is not null then
    update public.profiles set premium = true, proximo_vencimento = now() + interval '9 days' where id = '00000000-0000-0000-0000-000000000003';
    foreach uid in array array['00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001'] loop
      perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', uid)::text, true);
      set local role authenticated; j := public.sala_abrir('Sala de teste'); reset role;
    end loop;
    perform teste.certo('sala aberta conta; a do dono não', teste.total('uso', 'sala') = 1);
  end if;
end $$;

select quem, ataque, saiu from teste.r order by n;
select 'TOTAL', count(*), 'brechas: ' || count(*) filter (where saiu like 'PASSOU%') from teste.r;
