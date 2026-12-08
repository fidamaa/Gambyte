-- Sala de aula ao vivo: quem assiste pode PEDIR um lance pelo canal
-- "aula:<código>:mesa". Quem ensina recebe, confere se aquele aluno está
-- liberado para mexer e se o lance é legal, e só então joga no próprio
-- tabuleiro (que é o que todos veem pelo canal "aula:<código>").
create policy "aula: alunos pedem lance" on realtime.messages
  for insert to anon, authenticated
  with check (extension = 'broadcast' and realtime.topic() like 'aula:%:mesa');
