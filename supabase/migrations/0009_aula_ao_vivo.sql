-- Sala de aula ao vivo (/aula), sem tabela: canal privado do Realtime
-- "aula:<código>", em que o código são os 8 primeiros caracteres do id de
-- quem ensina. Quem assiste (logado ou não) recebe os lances e aparece na
-- contagem (presence); só o dono da sala envia o tabuleiro (broadcast).

create policy "aula: assistir" on realtime.messages
  for select to anon, authenticated
  using (realtime.topic() like 'aula:%' and extension in ('broadcast', 'presence'));

create policy "aula: aparecer na sala" on realtime.messages
  for insert to anon, authenticated
  with check (realtime.topic() like 'aula:%' and extension = 'presence');

create policy "aula: professor envia" on realtime.messages
  for insert to authenticated
  with check (extension = 'broadcast' and realtime.topic() = 'aula:' || left((select auth.uid())::text, 8));
