-- Gambyte: segunda trava do Pro. Rode no SQL Editor do Supabase. Pode repetir.
--
-- Até aqui, só um gatilho impedia a pessoa de mudar o próprio Pro. Agora a
-- permissão também: pelo site, a conta só consegue mudar o próprio NOME. Se um
-- gatilho for apagado ou uma coluna nova for criada, ela já nasce trancada.
-- As funções do servidor (service_role) e o SQL Editor não mudam.
begin;

revoke all on public.profiles from anon;
revoke insert, update, delete, truncate, references, trigger on public.profiles from authenticated;
grant update (name) on public.profiles to authenticated;

revoke all on public.pagamentos from anon;
revoke insert, update, delete, truncate, references, trigger on public.pagamentos from authenticated;

-- O Supabase dá estas por padrão em toda tabela; o site não usa nenhuma.
do $$ declare t regclass; begin
  for t in select c.oid from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
             and pg_has_role(current_user, c.relowner, 'usage') loop
    execute format('revoke truncate, references, trigger on %s from anon, authenticated', t);
  end loop;
end $$;

commit;
