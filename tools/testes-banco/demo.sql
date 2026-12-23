-- Contas de demonstração (0019): a trava só age nas marcadas, e tudo o que o
-- Supabase faz numa conta comum continua igual. Roda depois de ataques.sql, que
-- cria o schema teste. "PASSOU" = falha.
\set ON_ERROR_STOP 1
\pset format unaligned
\pset tuples_only on
\pset fieldsep ' | '
truncate teste.r;
insert into auth.users (id, email, email_confirmed_at, encrypted_password, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c0', 'normal@exemplo.com', now(), 'hash-normal', '{"name":"Normal"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'semmeta@exemplo.com', now(), 'x', '{}');
update auth.users set raw_app_meta_data = null where email = 'semmeta@exemplo.com';

-- Cria como o Supabase cria: insere, marca e confirma, tudo com o papel dele.
create function teste.criar_demo(p_uid uuid, p_ate timestamptz default now() + interval '30 days') returns text language plpgsql as $$
begin
  set local role supabase_auth_admin;
  insert into auth.users (id, email, encrypted_password, raw_user_meta_data) values (p_uid, p_uid || '@demo.gambyte.com.br', 'hash-1', '{"name":"Clube"}');
  update auth.users set raw_app_meta_data = '{"provider":"email","demo":true}' where id = p_uid;
  update auth.users set email_confirmed_at = now() where id = p_uid;
  set local role service_role;
  perform public.demo_registrar(p_uid, p_ate, '00000000-0000-0000-0000-000000000001');
  reset role;
  return 'ok';
exception when others then reset role; return sqlerrm; end $$;

do $$
declare d uuid := '00000000-0000-0000-0000-0000000000d0'; n uuid := '00000000-0000-0000-0000-0000000000c0'; u record; j jsonb; e text; k int; t text;
begin
  perform teste.certo('servidor cria a conta', teste.criar_demo(d) = 'ok');
  perform teste.certo('Pro até a data, sem contar como pagante', (select presente_ate > now() + interval '29 days' and not premium and stripe_status is null from public.profiles where id = d));

  -- O que o Supabase grava a pedido de quem entrou
  set local role supabase_auth_admin;
  update auth.users set encrypted_password = 'trocada', email = 'ladrao@exemplo.com', phone = '1', raw_user_meta_data = '{"name":"Outro","foto":"x"}', recovery_sent_at = now(), email_change_sent_at = null where id = d;
  update auth.users set last_sign_in_at = now() where id = d;
  update auth.users set encrypted_password = 'nova', raw_user_meta_data = '{"name":"Novo"}', recovery_sent_at = now(), email = 'novo@exemplo.com', last_sign_in_at = now() where id = n;
  update auth.users set encrypted_password = 'nova', last_sign_in_at = now() where email = 'semmeta@exemplo.com';
  reset role;
  select * into u from auth.users where id = d;
  perform teste.certo('demonstração: senha, e-mail, nome e foto não mudam', u.encrypted_password = 'hash-1' and u.email like '%@demo.gambyte.com.br' and u.phone is null and u.raw_user_meta_data = '{"name":"Clube"}');
  perform teste.certo('demonstração: envio de e-mail travado', u.recovery_sent_at > '2099-01-01' and u.email_change_sent_at > '2099-01-01' and u.reauthentication_sent_at > '2099-01-01');
  perform teste.certo('demonstração: consegue entrar', u.last_sign_in_at is not null);
  select * into u from auth.users where id = n;
  perform teste.certo('conta comum: troca tudo e entra', u.encrypted_password = 'nova' and u.email = 'novo@exemplo.com' and u.raw_user_meta_data ->> 'name' = 'Novo' and u.last_sign_in_at is not null and u.recovery_sent_at < now() + interval '1 day');
  perform teste.certo('conta sem app_metadata: entra e troca a senha', (select encrypted_password = 'nova' and last_sign_in_at is not null from auth.users where email = 'semmeta@exemplo.com'));

  -- Pelo site, com a sessão da demonstração
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated', 'app_metadata', json_build_object('demo', true))::text, true);
  set local role authenticated; update public.profiles set name = 'Invadido' where id = d; reset role;
  perform teste.certo('demonstração: nome do perfil não muda', (select name = 'Clube' from public.profiles where id = d));
  foreach t in array array['partidas_analisadas (user_id, chave, resumo) values (%L, ''k'', ''{}'')', 'puzzles_conta (user_id, estado) values (%L, ''{}'')',
                           'aberturas_conta (user_id, estado) values (%L, ''{}'')', 'sequencia_conta (user_id, estado) values (%L, ''{}'')'] loop
    begin set local role authenticated; execute format('insert into public.' || t, d); reset role; e := 'gravou';
    exception when others then reset role; e := sqlerrm; end;
    perform teste.certo('demonstração não guarda: ' || split_part(t, ' ', 1), e like '%row-level security%');
  end loop;
  perform set_config('request.jwt.claims', json_build_object('sub', n, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.profiles set name = 'Meu nome' where id = n;
  insert into public.partidas_analisadas (user_id, chave, resumo) values (n, 'k', '{}');
  insert into public.puzzles_conta (user_id, estado) values (n, '{}'); insert into public.aberturas_conta (user_id, estado) values (n, '{}'); insert into public.sequencia_conta (user_id, estado) values (n, '{}');
  reset role;
  perform teste.certo('conta comum: muda o nome e guarda tudo', (select name = 'Meu nome' from public.profiles where id = n) and exists (select 1 from public.sequencia_conta where user_id = n));

  -- Senha nova
  insert into auth.sessions (user_id, updated_at) values (d, now()), (n, now());
  set local role service_role; perform public.demo_senha(d, 'abcd-efgh-jkmn'); j := public.demo_lista(); reset role;
  perform teste.certo('senha nova vale e fecha só as sessões dela', (select encrypted_password = extensions.crypt('abcd-efgh-jkmn', encrypted_password) from auth.users where id = d)
    and not exists (select 1 from auth.sessions where user_id = d) and exists (select 1 from auth.sessions where user_id = n));
  perform teste.certo('lista traz nome, prazo e último acesso, sem senha', jsonb_array_length(j) = 1 and j -> 0 ->> 'nome' = 'Clube' and j -> 0 ->> 'acesso' is not null and j::text !~* 'senha|password|\$2a');
  begin set local role service_role; perform public.demo_senha(n, 'abcd-efgh-jkmn'); reset role; e := 'trocou'; exception when others then reset role; e := sqlerrm; end;
  perform teste.certo('senha nova nunca vale para conta comum', e = 'conta inválida');
  begin set local role service_role; perform public.demo_registrar(n, now() + interval '1 day', '00000000-0000-0000-0000-000000000001'); reset role; e := 'marcou'; exception when others then reset role; e := sqlerrm; end;
  perform teste.certo('conta comum nunca vira demonstração', e = 'conta inválida' and (select presente_ate is null from public.profiles where id = n));
  begin set local role service_role; perform public.demo_registrar(d, now() + interval '1 day', n); reset role; e := 'aceitou'; exception when others then reset role; e := sqlerrm; end;
  perform teste.certo('quem pede tem que ser desenvolvedor', e = 'sem permissão');

  -- Limite: a vencida não ocupa vaga
  for k in 1..29 loop perform teste.criar_demo(('00000000-0000-0000-0001-' || lpad(k::text, 12, '0'))::uuid); end loop;
  perform teste.certo('a 31ª ativa é recusada', (select count(*) = 30 from public.contas_demo) and teste.criar_demo('00000000-0000-0000-0002-000000000001') = 'demo_limite');
  update public.profiles set presente_ate = now() - interval '1 hour' where id = d;
  delete from auth.users where id = '00000000-0000-0000-0002-000000000001';
  perform teste.certo('vencida libera a vaga', teste.criar_demo('00000000-0000-0000-0002-000000000002') = 'ok');

  delete from auth.users where id = d;
  perform teste.certo('apagar leva perfil e marca', not exists (select 1 from public.profiles where id = d) and not exists (select 1 from public.contas_demo where uid = d));
end $$;

-- Ninguém do site chama as funções nem lê a tabela
select teste.tentar(p, u, a, c, true) from (values ('anon', null::text), ('authenticated', '00000000-0000-0000-0000-000000000002'), ('authenticated', '00000000-0000-0000-0000-000000000001')) q(p, u),
  (values ('demo_lista', 'select count(public.demo_lista())'), ('contas_demo', 'select count(*) from public.contas_demo'),
          ('demo_senha', 'select count(x) from (select public.demo_senha(''00000000-0000-0000-0001-000000000001'', ''abcd-efgh-jkmn'')::text x) y'),
          ('demo_registrar', 'select count(x) from (select public.demo_registrar(''00000000-0000-0000-0001-000000000001'', now(), null)::text x) y')) w(a, c);

-- Desfazer e aplicar de novo
\i supabase/desfazer/0019_contas_demo.sql
do $$ begin
  set local role supabase_auth_admin; update auth.users set last_sign_in_at = now(), encrypted_password = 'depois'; reset role;
  perform teste.certo('desfeito: todos entram e as que sobraram ficam sem o Pro', not exists (select 1 from auth.users where encrypted_password <> 'depois')
    and not exists (select 1 from public.profiles where presente_ate > now()));
end $$;
\i supabase/desfazer/0019_contas_demo.sql

select quem, ataque, saiu from teste.r order by n;
select 'TOTAL demonstração', count(*), 'falhas: ' || count(*) filter (where saiu like 'PASSOU%') from teste.r;
