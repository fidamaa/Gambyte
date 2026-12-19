\set ON_ERROR_STOP on
insert into auth.users(id,email,raw_user_meta_data) values
 ('aaaaaaaa-0000-4000-8000-000000000001','pro@teste.invalid','{"name":"Ana Pro"}'),
 ('bbbbbbbb-0000-4000-8000-000000000002','free@teste.invalid','{"name":"Bia"}'),
 ('cccccccc-0000-4000-8000-000000000003','pres@teste.invalid','{"name":"pres@teste.com"}'),
 ('dddddddd-0000-4000-8000-000000000004','venc@teste.invalid','{"name":"Davi"}');
update public.profiles set premium=true, proximo_vencimento=now()+interval '5 days' where id::text like 'aaaa%';
update public.profiles set premium=true, proximo_vencimento=now()-interval '1 day' where id::text like 'dddd%';
update public.profiles set presente_ate=now()+interval '5 days' where id::text like 'cccc%';
create function pg_temp.vira(u text, papel text default 'authenticated') returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub',u,false); perform set_config('role',papel,false); end $$;
create function pg_temp.espera(nome text, ok boolean) returns void language plpgsql as $$ begin if ok is not true then raise exception 'FALHOU: %',nome; end if; raise notice 'ok  %',nome; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
do $$ declare r jsonb; t1 text; t2 text; i int; u_a text:='aaaaaaaa-0000-4000-8000-000000000001'; begin
 perform pg_temp.vira('bbbbbbbb-0000-4000-8000-000000000002');
 perform pg_temp.espera('sem Pro não cria', public.sala_abrir('x')->>'erro'='pro');
 perform pg_temp.vira('dddddddd-0000-4000-8000-000000000004');
 perform pg_temp.espera('Pro vencido não cria', public.sala_abrir('x')->>'erro'='pro');
 perform pg_temp.vira('cccccccc-0000-4000-8000-000000000003');
 r:=public.sala_abrir('Turma de sábado');
 perform pg_temp.espera('Pro de presente cria', (r->>'ok')::bool);
 perform pg_temp.espera('nome que é e-mail vira Professor', r->>'professor'='Professor');
 perform pg_temp.vira(u_a);
 foreach t1 in array array['visite www.x.y','golpe.com','aula https://a','me chama 11 98888-7777','<b>oi</b>','', repeat('a',41), E'oi\u202eabc','a@b.c','t.me/abc'] loop
   perform pg_temp.espera('nome recusado: '||left(t1,15), public.sala_abrir(t1)->>'erro'='nome'); end loop;
 foreach t1 in array array['Finais: 1.Cf3 e 1.e4','Aula do Prof. Ana','Turma 2026, 19h','Mate em 2!'] loop
   perform pg_temp.espera('nome aceito: '||t1, (public.sala_abrir(t1)->>'ok')::bool); end loop;
 perform pg_temp.espera('senha curta', public.sala_abrir('a','123')->>'erro'='senha');
 r:=public.sala_abrir('Com senha','segredo',false); t1:=r->>'token';
 perform pg_temp.espera('código é o do link', r->>'codigo'='aaaaaaaa');
 perform pg_temp.espera('minha sala volta no F5', public.sala_minha()->>'token'=t1);
 perform pg_temp.vira('','anon');
 perform pg_temp.espera('sala não listada por padrão', public.salas_listar()='[]'::jsonb);
 perform pg_temp.espera('pede senha', public.sala_entrar('aaaaaaaa')->>'erro'='senha');
 perform set_config('request.headers','{"cf-connecting-ip":"1.1.1.1"}',false);
 perform pg_temp.espera('senha errada', public.sala_entrar('aaaaaaaa','xxxx')->>'erro'='senha_errada');
 perform pg_temp.espera('senha errada não dá token', not (public.sala_entrar('aaaaaaaa','xxxx') ? 'token'));
 perform pg_temp.espera('senha certa', public.sala_entrar(' AAAAAAAA ','segredo')->>'token'=t1);
 for i in 1..14 loop r:=public.sala_entrar('aaaaaaaa','errada'); end loop;
 perform pg_temp.espera('trava depois de 15', public.sala_entrar('aaaaaaaa','segredo')->>'erro'='tentativas');
 perform set_config('request.headers','{"cf-connecting-ip":"2.2.2.2"}',false);
 perform pg_temp.espera('outra pessoa ainda entra', (public.sala_entrar('aaaaaaaa','segredo')->>'ok')::bool);
 for i in 1..60 loop r:=public.sala_entrar('0000000'||(i%10)); end loop;
 perform pg_temp.espera('trava quem chuta códigos', public.sala_entrar('00000000')->>'erro'='tentativas');
 perform set_config('request.headers','{}',false);
 perform pg_temp.vira(u_a); r:=public.sala_abrir('Aberta','segredo',true); t2:=r->>'token';
 perform pg_temp.espera('token novo a cada sala', t1<>t2);
 perform public.sala_bater(7,'bot');
 perform pg_temp.vira('','anon'); r:=public.salas_listar();
 perform pg_temp.espera('lista: campos certos e cadeado', r->0 = jsonb_build_object('codigo','aaaaaaaa','nome','Aberta','professor','Ana Pro','pessoas',7,'fazendo','bot','senha',true));
 perform pg_temp.espera('lista não tem token, senha nem e-mail', r::text !~ 'token|hash|teste.invalid|segredo' and position(t2 in r::text)=0);
 begin perform 1 from public.salas; raise exception 'FALHOU: anon lê a tabela'; exception when insufficient_privilege then raise notice 'ok  tabela fechada'; end;
 begin perform public.sala_abrir('x'); raise exception 'FALHOU: anon abre sala'; exception when insufficient_privilege then raise notice 'ok  anon não abre sala'; end;
 begin perform public.sala_erros('x'); raise exception 'FALHOU: função interna'; exception when insufficient_privilege then raise notice 'ok  função interna fechada'; end;
 -- Realtime
 perform pg_temp.vira(u_a); perform set_config('realtime.topic','aula:'||t2,false); insert into realtime.messages(extension) values('broadcast'); raise notice 'ok  dono transmite na sala nova';
 perform set_config('realtime.topic','aula:aaaaaaaa',false); insert into realtime.messages(extension) values('broadcast'); raise notice 'ok  dono transmite no canal antigo';
 foreach t1 in array array['bbbbbbbb-0000-4000-8000-000000000002','cccccccc-0000-4000-8000-000000000003'] loop
  perform pg_temp.vira(t1); perform set_config('realtime.topic','aula:'||t2,false);
  begin insert into realtime.messages(extension) values('broadcast'); raise exception 'FALHOU: outro transmite'; exception when insufficient_privilege then raise notice 'ok  outro não transmite'; end; end loop;
 perform pg_temp.vira('bbbbbbbb-0000-4000-8000-000000000002'); perform set_config('realtime.topic','aula:bbbbbbbb',false);
 begin insert into realtime.messages(extension) values('broadcast'); raise exception 'FALHOU: sem Pro transmite'; exception when insufficient_privilege then raise notice 'ok  sem Pro não transmite nem no antigo'; end;
 perform pg_temp.vira('','anon'); perform set_config('realtime.topic','aula:'||t2,false);
 insert into realtime.messages(extension) values('presence'); raise notice 'ok  aluno sem conta aparece';
 perform set_config('realtime.topic','aula:'||t2||':mesa',false); insert into realtime.messages(extension) values('broadcast'); raise notice 'ok  aluno sem conta pede lance';
 perform pg_temp.vira('','postgres'); update public.salas set visto_em=now()-interval '4 minutes';
 perform pg_temp.vira('','anon'); perform pg_temp.espera('abandonada some da lista', public.salas_listar()='[]'::jsonb);
 perform pg_temp.espera('abandonada não deixa entrar', public.sala_entrar('aaaaaaaa','segredo')->>'erro'='fechada');
 perform pg_temp.vira(u_a); perform public.sala_bater(1,'lixo'); perform pg_temp.espera('professor volta com a mesma sala', public.sala_minha()->>'token'=t2);
 perform public.sala_fechar(); perform pg_temp.espera('fechada não volta', public.sala_minha() is null);
 perform pg_temp.vira('','postgres'); perform pg_temp.espera('senha só embaralhada', (select senha_hash like '$2%' from public.salas where codigo='aaaaaaaa'));
end $$;
