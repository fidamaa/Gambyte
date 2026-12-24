/* Ramos do Treino de aberturas: as respostas do adversário que completam as
   linhas de tools/aberturas.mjs. As linhas que começam igual dividem o tronco,
   e a página monta a árvore sozinha.

   # id | nome          linha nova; id que já existe em aberturas.mjs: a linha dele fica mais comprida
   # id | nome | erro   "e se ele errar assim?": o lance do adversário é ruim (fica fora do Jogar)
   e4 e5 Nf3 {frase}    a frase vem depois do lance: nos lances de quem treina, o porquê; nos do
                        adversário, o que ele quer. Escreva uma vez só: a mesma posição reaproveita.
                      daqui em diante a linha sai da base ECO (conferida no motor e em partidas de
                        mestres). O build recusa posição fora da base sem esta marca. */
export const RAMOS = {
italiana: `
# giuoco-piano | Giuoco Piano com c3 e d4
e4 e5 Nf3 Nc6 {Defende e5 desenvolvendo: o que quase todos jogam.} Bc4 Bc5 {Copia o seu bispo e também mira f2: é o Giuoco Piano, o jogo lento.} c3 Nf6 {Ataca e4 e se desenvolve: a melhor resposta.} d4 exd4 {Troca no centro, a única boa resposta.} cxd4 Bb4+ Bd2 / Bxd2+ {Troca os bispos e tira a pressão.} Nbxd2 {Retoma desenvolvendo: o cavalo de d2 defende e4.} d5 {Ataca o centro antes que ele avance.} exd5 {Troca em d5 e deixa o cavalo preto exposto no meio.} Nxd5 Qb3 {Ataca o cavalo de d5 pela segunda vez e pressiona b7.}
# giuoco-nxe4 | Giuoco Piano: ele toma em e4
e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 {Toma o peão de e4, que ficou sem defesa.} Bxb4 {Toma o bispo: o cavalo de c6 tem que retomar.} Nxb4 Bxf7+ {Entrega o bispo para tirar o rei do lugar; a peça volta em dois lances.} Kxf7 Qb3+ {Xeque e ataque ao cavalo de b4: a peça volta.}
# giuoco-bb6 | Ele recua o bispo em vez de trocar | erro
e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 / Bb6 {Recua em vez de trocar em d4 e perde o peão de e5.} dxe5 {Toma o peão e ataca o cavalo de f6.} Nxe4 Qd5 {Duas ameaças: mate em f7 e o cavalo de e4.}
# pianissimo | Giuoco Pianissimo (d3)
e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 {A resposta mais natural: segura e5 e abre o bispo de c8.} O-O a5 {Ganha espaço e impede b4.} / Re1 {Defende e4 mais uma vez e libera f1 para o cavalo de b1.} O-O h3 {Impede ...Bg4, que cravaria o cavalo de f3.}
# pianissimo-a6 | Pianissimo com ...a6
e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 a6 {Abre a casa a7 para o bispo de c5.} / O-O {Rei seguro primeiro; o centro pode esperar.} d6 a4 {Ganha espaço e impede ...b5.} Ba7 Re1 {Apoia e4 e prepara Nbd2 e Nf1.}
# pianissimo-d5 | Pianissimo com ...d5
e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 / O-O {Roca antes e guarda a chance de jogar ...d5 de uma vez.} O-O {Roca também: com a torre em e1, e5 vira alvo.} d5 {Abre o centro num lance só.} exd5 {Troca, e o peão de e5 perde o apoio do peão d.} Nxd5 Re1 {Pressiona e5, que agora depende das peças.}
# dois-cavalos | Dois Cavalos com Ng5
e4 e5 Nf3 Nc6 Bc4 Nf6 {Ataca e4 em vez de copiar o seu bispo: é a Defesa dos Dois Cavalos.} Ng5 d5 {Fecha a diagonal do bispo: a única defesa sólida de f7.} exd5 Na5 {Ataca o seu bispo e entrega um peão por iniciativa.} Bb5+ c6 {Cobre com o peão e ganha tempo contra o bispo.} dxc6 bxc6 Be2 h6 Nf3 e4 Ne5
# dois-cavalos-bd7 | Dois Cavalos: ele cobre com ...Bd7
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ / Bd7 {Cobre com o bispo, sem enfraquecer os peões.} Qe2 {Defende o bispo de b5 e ataca e5.} Be7 Nc3 {Defende d5: o peão a mais continua com você.}
# ulvestad | Dois Cavalos: contra-ataque ...b5
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 b5 {Ataca o bispo na hora: é a Variante Ulvestad.} Bf1 {O recuo estranho é o melhor: em f1 o bispo defende g2 e segue atacando b5.} / Nd4 c3 {Ataca o cavalo, que não tem uma boa casa para voltar.} Nxd5 cxd4 {Toma o cavalo; a dama preta vai tomar o seu em g5.} Qxg5 Bxb5+ {Ganha o peão de b5 com xeque e tira o rei preto do roque.}
# fritz | Dois Cavalos: ele salta para d4
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nd4 {O cavalo vai para d4: é a Variante Fritz.} c3 {Ataca o cavalo e pergunta para onde ele vai.} b5 Bf1 {Recua para f1, onde defende g2 e continua atacando b5.}
# fegatello | Ele toma em d5: Fegatello | erro
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 {Parece natural, mas deixa f7 sem resposta.} Nxf7 {Sacrifica o cavalo para puxar o rei: é o ataque Fegatello.} Kxf7 Qf3+ {Xeque e ataque ao cavalo de d5 ao mesmo tempo.} Ke6 Nc3 {Terceiro ataque ao cavalo cravado; o rei preto ficou no meio do tabuleiro.}
# traxler | Ele ignora f7: Traxler
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 {Ignora a ameaça e mira f2: é o contra-ataque Traxler.} Bxf7+ {Tome com o bispo: tomar com o cavalo abre o ataque ...Bxf2+.} Ke7 / Bb3 {Recua com um peão a mais, e o rei preto já não roca.}
# cavalos-d3-be7 | Dois Cavalos com d3 e ...Be7
e4 e5 Nf3 Nc6 Bc4 Nf6 d3 {O caminho calmo: defende e4 e evita a teoria de Ng5.} Be7 {Desenvolve sem se expor: a escolha mais sólida.} / O-O {Rei seguro antes de abrir o centro.} O-O Re1 {Reforça e4 e libera f1 para o cavalo de b1.} d6 c3 {Dá uma casa de recuo ao bispo e prepara d4.}
# cavalos-d3-bc5 | Dois Cavalos com d3 e ...Bc5
e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 {Volta ao Giuoco Pianissimo por outra ordem.} c3 {Prepara d4 e abre c2 para o bispo.} d6 O-O
# cavalos-d3-h6 | Dois Cavalos com d3 e ...h6
e4 e5 Nf3 Nc6 Bc4 Nf6 d3 h6 {Tira a casa g5 do seu cavalo e do seu bispo.} O-O {Rei seguro: ...h6 gastou um tempo, aproveite para se desenvolver.} d6 / c3 {Prepara d4, agora com o rei fora do centro.}
# evans | Gambito Evans
e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 {Aceita o peão, o que quase todos fazem.} c3 Ba5 {O recuo mais jogado: mantém a cravada do peão de c3.} d4 exd4 O-O
# evans-be7 | Evans: o bispo volta para e7
e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Be7 {Volta para perto do rei: seguro, mas lento.} d4 {Ocupa o centro inteiro com os tempos que o gambito ganhou.} Na5 / Nxe5 {Recupera o peão, e o cavalo de e5 ainda mira f7.}
# evans-bb6 | Evans recusado
e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bb6 {Recusa o peão e mantém o bispo na diagonal.} a4 {Ganha espaço e ameaça a5, atacando o bispo.} a6 Nc3 {Desenvolve e prepara Nd5, contra o bispo de b6.}
# hungara | Defesa Húngara (...Be7)
e4 e5 Nf3 Nc6 Bc4 Be7 {Evita Ng5, mas deixa você tomar o centro.} d4 {Ocupa o centro enquanto as pretas jogam na defesa.} exd4 / Nxd4 {Cavalo no centro e mais espaço para as suas peças.} Nf6 Nc3 {Defende e4 e termina de armar o centro.}
# tres-d6 | Ele joga ...d6
e4 e5 Nf3 Nc6 Bc4 d6 {Segura e5 e tranca o próprio bispo de f8.} / d4 {Abra o centro: suas peças saem mais rápido que as dele.} exd4 Nxd4 {Cavalo no centro, com mais espaço para você.} Nf6 Nc3 {Defende e4 e desenvolve a terceira peça.}
# blackburne | A armadilha ...Nd4 | erro
e4 e5 Nf3 Nc6 Bc4 Nd4 {Oferece e5 de isca: se Nxe5, vem ...Qg5 atacando o cavalo e g2.} / Nxd4 {Troque o cavalo e não tome em e5: a armadilha acaba aqui.} exd4 O-O {Roque e jogue: você tem mais peças prontas e ele, peões dobrados.}
# tres-h6 | Ele gasta um lance com ...h6
e4 e5 Nf3 Nc6 Bc4 h6 {Evita Ng5, mas não desenvolve nenhuma peça.} / d4 {Castigue a perda de tempo abrindo o centro já.} exd4 Nxd4 {Cavalo no centro, com vantagem de desenvolvimento.} Nf6 Nc3 {Defende e4 e já são três peças em jogo contra duas.}
# petrov | Petrov: ele ataca e4
e4 e5 Nf3 Nf6 {Em vez de defender e5, ataca e4: é a Petrov.} Nxe5 {Tome: é o caminho principal.} d6 {Expulsa o cavalo antes de retomar em e4.} Nf3 {Recua para a melhor casa.} Nxe4 d4 {Ocupa o centro e abre o bispo de c1.} d5 Bd3 {Desenvolve atacando o cavalo de e4.}
# petrov-nxe4 | Petrov: ele retoma na hora | erro
e4 e5 Nf3 Nf6 Nxe5 Nxe4 {Retoma cedo demais: antes era preciso ...d6.} Qe2 {Ataca o cavalo, com o rei preto atrás dele na coluna e.} / Nf6 Nc6+ {Xeque descoberto da dama, e o cavalo ataca a dama preta.}
# philidor | Philidor: ele defende com ...d6
e4 e5 Nf3 d6 {Defende e5 com o peão: é a Philidor.} d4 {Abra o centro: as pretas estão apertadas.} exd4 Nxd4 {Cavalo no centro e mais espaço.} Nf6 Nc3 {Defende e4 e desenvolve.}
# damiano | Ele defende com ...f6 | erro
e4 e5 Nf3 f6 {Defende e5 abrindo a diagonal do próprio rei.} Nxe5 {O sacrifício funciona porque o rei preto ficou exposto.} fxe5 Qh5+ {Xeque pela diagonal que ...f6 abriu.} / Ke7 Qxe5+ {Toma o peão com outro xeque.} Kf7 Bc4+ {Entra o bispo, sempre com xeque: o rei não para.}
`,

londres: `
# contra-d5 | Contra ...c5 com ...e6 e ...Bd6
d4 d5 {Ocupa o centro também: a resposta mais direta.} Nf3 Nf6 Bf4 c5 {Ataca d4 pelo lado: a resposta mais comum dos mestres.} e3 Nc6 {Mais uma peça sobre d4.} Nbd2 e6 {Fecha o próprio bispo de c8 para apoiar d5.} c3 / Bd6 {Quer trocar o seu melhor bispo.} Bg3 {Recua: se ele trocar, você retoma com o peão h e abre a coluna.} O-O Bd3 {O bispo mira h7 e prepara Ne5.}
# d5-cxd4-nh5 | Contra ...cxd4 e ...Nh5
d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 e6 c3 / cxd4 {Troca em d4 e abre a coluna c.} exd4 {Retome com o peão e: a coluna e fica aberta para a torre.} Nh5 {Caça o bispo de f4.} Be3 {Sai do ataque e fica na diagonal: o cavalo de h5 está na borda.} Bd6 Bd3 {Desenvolve mirando h7.}
# d5-be7 | Contra ...e6 e ...Be7
d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 e6 c3 / Be7 {Desenvolve sem oferecer a troca de bispos.} Ne5 {A casa-chave do Londres: o cavalo fica apoiado por d4 e f4.} O-O Bd3 {Bispo, cavalo e dama apontam para o roque preto.}
# d5-cxd4 | Contra a troca cedo em d4
d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 / cxd4 {Abre o centro antes de c3.} exd4 {Retome com o peão e: a coluna e fica aberta para as suas peças.} Bf5 c3 {Segura d4 e dá c2 à dama.} e6 Qb3 {Ataca b7, que o bispo deixou ao sair de c8.}
# d5-nh5 | Contra ...Nh5
d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 / Nh5 {Vai atrás do seu bispo com o cavalo.} dxc5 {Aproveite o tempo: o cavalo está na borda, tome o peão.} Nxf4 exf4 {Retoma com o peão e ganha o controle de e5.}
# d5-bg4 | Contra ...Bg4
d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 / Bg4 {Crava o cavalo de f3 na dama.} c3 {Segura d4 e abre caminho para a dama.} e6 Qb3 {Sai da cravada atacando b7, que o bispo abandonou.}
# contra-qb6 | Contra ...Qb6 (Peão Envenenado)
d4 d5 Nf3 Nf6 Bf4 c5 e3 Qb6 {Ataca b2, a casa que o bispo de c1 deixou.} Nc3 {Desenvolve e deixa b2 como isca: se a dama tomar o peão, Nb5 ameaça Nc7+ e a dama preta corre perigo.} / c4 {Não toma a isca e ganha espaço.} Rb1 {Defende b2 e prepara b3 para abrir a coluna b.}
# qb6-b2 | Ele toma o peão de b2 | erro
d4 d5 Nf3 Nf6 Bf4 c5 e3 Qb6 Nc3 / Qxb2 {Toma a isca e se afasta da defesa de c7.} Nb5 {Ameaça Nc7+, atacando rei e torre.} Na6 a3 {Tira a casa b4 da dama: ela fica sem volta fácil.}
# d5-e6 | Contra ...e6 e ...Bd6
d4 d5 Nf3 Nf6 Bf4 e6 {Fecha o centro e prepara o bispo de f8.} / e3 {Completa a base do Londres.} Bd6 {Oferece a troca do bispo de f4.} Bg3 {Recua e deixa a troca para ele: assim a coluna h pode abrir para você.} O-O {Roca e mantém a tensão entre os bispos.} Bd3 {Mira h7 e deixa Ne5 no ar.} c5 c3 {Fecha a pirâmide: c3, d4 e e3.}
# d5-e6-troca | Ele troca os bispos em g3
d4 d5 Nf3 Nf6 Bf4 e6 / e3 Bd6 Bg3 Bxg3 {Troca e entrega a coluna h.} hxg3 {Retome sempre com o peão h: a torre de h1 já está atacando h7.}
# d5-e6-c5 | Contra ...e6 e ...c5
d4 d5 Nf3 Nf6 Bf4 e6 / e3 c5 {Ataca d4 antes de tirar o cavalo.} Nbd2 {Desenvolve e guarda c3 para o peão.} Qb6 Rb1 {Defende b2 sem mover a estrutura.}
# d5-bf5 | Contra ...Bf5
d4 d5 Nf3 Nf6 Bf4 / Bf5 {Copia a sua ideia: bispo para fora antes de ...e6.} e3 {Abre o bispo de f1, que vai disputar a diagonal.} e6 Bd3 {Ofereça a troca: esse é o melhor bispo dele.} Bxd3 Qxd3 {Retoma com a dama no centro e prepara e4.}
# nf6-d5 | 1...Nf6 e depois ...d5
d4 Nf6 {O cavalo vem antes do peão: ele ainda não mostrou o plano.} Nf3 d5 {Volta às mesmas posições de 1...d5.} Bf4 e6 / e3
# nf6-e6-b6 | Contra ...e6 e ...b6
d4 Nf6 Nf3 e6 {Flexível: pode vir ...b6, ...d5 ou ...c5.} Bf4 {O bispo sai antes de e3, como sempre no Londres.} / b6 {O outro bispo vai para b7, mirando e4.} e3 {Apoia d4 e abre a saída do bispo de f1.} Bb7 Bd3 {Disputa e4 com o bispo de b7.} Be7 h3 {Guarda h2 para o bispo, caso venha ...Nh5.}
# nf6-e6-c5 | Contra ...e6 e ...c5
d4 Nf6 Nf3 e6 Bf4 / c5 {Ataca d4 na hora.} e3 {Apoia d4 e abre o bispo de f1.} cxd4 exd4 {Retome com o peão e: a coluna e abre para a torre.}
# contra-g6 | Contra o fianqueto (...g6)
d4 Nf6 Nf3 g6 {O bispo vai para g7: é a formação da Índia do Rei.} Bf4 Bg7 e3 d6 {Prepara ...e5 contra o seu bispo.} h3 c5 {Ataca d4 pelo flanco.} Be2
# g6-d6-oo | Contra ...g6, ...d6 e roque
d4 Nf6 Nf3 g6 Bf4 Bg7 e3 d6 h3 / O-O {Roca primeiro e decide o plano depois.} Be2 Nbd7 {Apoia o avanço ...e5.} O-O {Rei seguro antes de o centro abrir.}
# g6-oo | Contra ...g6 e roque
d4 Nf6 Nf3 g6 Bf4 Bg7 e3 / O-O {Roca antes de mexer no centro.} Be2 {Desenvolve e prepara o roque.} d6 h3 {Dá a casa h2 ao bispo antes de ...Nh5 ou ...e5.}
`,

siciliana: `
# najdorf-be3 | Najdorf, Ataque Inglês (Be3)
e4 c5 Nf3 {O lance normal: prepara d4.} d6 d4 {Abre o centro: é a Siciliana Aberta.} cxd4 Nxd4 {Retoma com o cavalo, como em quase toda partida.} Nf6 Nc3 {Defende e4: o lance de quase todas as partidas.} a6 Be3 {Ataque Inglês: vai jogar f3, Qd2 e rocar grande.} e5 Nb3 {O recuo mais comum.} Be6 f3 {Prepara Qd2, O-O-O e g4.} / h5 {Freia g4, o avanço que toca o ataque das brancas.} Qd2 Nbd7 {Desenvolve sem tirar o bispo de e6 da defesa de d5.}
# najdorf-be3-nf3 | Najdorf com Be3 e recuo a f3
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 / Nf3 {Recua para f3 e mira e5.} Be7 {Prepara o roque e defende d6.} Bc4 O-O {Rei seguro antes de decidir o resto.}
# najdorf-bg5 | Najdorf com Bg5
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 {Prende o cavalo de f6: a linha mais aguda.} e6 f4 {Ganha espaço e ameaça e5.} Be7 Qf3 Qc7 {Defende b7, vigia c4 e tira a dama da mira do bispo.} O-O-O Nbd7 {Protege f6 e prepara ...b5.}
# najdorf-bg5-qf3 | Najdorf com Bg5 e Qf3
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 / Qf3 {Prepara o roque grande sem gastar f4.} Be7 {Desfaz a cravada do cavalo.} O-O-O Qc7 {Põe a dama na coluna semiaberta, contra o rei de c1.}
# najdorf-be2 | Najdorf com Be2
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 {A linha calma: roca pequeno e joga no centro.} e5 {Expulsa o cavalo e ganha espaço.} Nb3 Be7 {Prepara o roque e segura d6.} O-O O-O {Os dois reis seguros: a briga é pela casa d5.} / Be3 Be6 {Vigia d5, a casa que ...e5 deixou.}
# najdorf-h3 | Najdorf com h3
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 h3 {Prepara g4 sem deixar ...Ng4.} / e5 {Reage no centro antes do ataque pelo lado.} Nb3 Be7 {Desenvolve e deixa o roque pronto.} g4 h6 {Freia g5, que expulsaria o cavalo de f6.}
# najdorf-bc4 | Najdorf com Bc4
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bc4 {Mira f7: o lance preferido de Fischer.} e6 {Fecha a diagonal do bispo.} Bb3 b5 {Ganha espaço e abre b7 para o bispo.} / O-O Be7 {Falta só o roque; não tenha pressa de tomar em e4.}
# dragao | Dragão, Ataque Iugoslavo
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 {Começo do Ataque Iugoslavo.} Bg7 f3 O-O Qd2 Nc6 O-O-O {Roca grande para atacar com h4 e g4.} / d5 {Responda no centro: ataque de lado se rebate no meio.} exd5 Nxd5 {Retoma com o cavalo, e o bispo de g7 fica com a diagonal livre.}
# dragao-bc4 | Dragão com Bc4
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 {Impede ...d5 e mira f7.} Bd7 {Desenvolve e libera c8 para a torre.} O-O-O Rc8 {A torre entra na coluna c, na direção do rei branco.}
# dragao-be2 | Dragão com Be2
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be2 {Variante Clássica: roca pequeno, sem atacar o seu rei.} Bg7 {O bispo do Dragão entra na grande diagonal.} O-O O-O {Rei seguro.} Be3 Nc6 {Pressiona d4 junto com o bispo de g7.}
# sveshnikov | Sveshnikov
e4 c5 Nf3 Nc6 d4 {Abre o centro: é a Siciliana Aberta.} cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 {Quer trocar o cavalo que defende d5.} a6 Na3 b5 Nd5 {Ocupa a casa que ...e5 enfraqueceu.} / Be7 {Desfaz a cravada do cavalo de f6.} Bxf6 Bxf6 {O par de bispos compensa o cavalo forte de d5.} c3 O-O {Rei seguro; depois vem ...Bg5 ou ...Ne7 contra d5.}
# sveshnikov-bxf6 | Sveshnikov com Bxf6
e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5 Bxf6 {Troca e dobra os seus peões.} gxf6 {Retome com o peão: com a dama, Nd5 ganharia tempo.} Nd5 f5 {Usa o peão dobrado para atacar e4.}
# sveshnikov-nd5 | Sveshnikov com Nd5
e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 / Nd5 {Ocupa d5 já e troca os cavalos.} Nxd5 {Troca a peça que ocupou d5.} exd5 Nb8 {O cavalo volta para ir a d7, longe do peão de d5.} a4 Be7 {Desenvolve e prepara o roque.}
# rossolimo | Rossolimo: Bb5 com roque
e4 c5 Nf3 Nc6 Bb5 {Evita a Siciliana Aberta: é a Rossolimo.} g6 {O bispo vai para g7, e trocar em c6 já não incomoda tanto.} O-O {Desenvolve e guarda a troca em c6.} Bg7 {Controla d4 e e5.} Re1 e5 {Impede e5 das brancas e fixa o centro.}
# rossolimo-bxc6 | Rossolimo com Bxc6
e4 c5 Nf3 Nc6 Bb5 g6 / Bxc6 {Troca na hora e dobra os seus peões.} dxc6 {Retome com o peão d: abre a dama e o bispo de c8.} d3 Bg7 {O par de bispos quer posições abertas.} h3 Nf6 {Desenvolve, e o roque vem em seguida.}
# d6-qxd4 | Ele retoma com a dama
e4 c5 Nf3 d6 d4 cxd4 Qxd4 {Põe a dama no centro cedo.} Nc6 {Ataca a dama e se desenvolve com tempo.} Bb5 / Bd7 {Desfaz a cravada: agora a dama está atacada de verdade.} Bxc6 Bxc6 {Fica com o par de bispos, e o de c6 mira e4.}
# moscou | Moscou: Bb5+ e roque
e4 c5 Nf3 d6 Bb5+ {Xeque para trocar os bispos: é a Variante Moscou.} Bd7 Bxd7+ Qxd7 O-O {Roca e joga simples.} Nc6 {Vai para a casa que a dama deixou livre.} c3 Nf6 {Ataca e4 antes que d4 venha.}
# moscou-c4 | Moscou: Bb5+ e c4
e4 c5 Nf3 d6 Bb5+ Bd7 Bxd7+ Qxd7 c4 {Arma um bloqueio em d5, com peões em c4 e e4.} / Nc6 {Vigia d4, a casa que c4 deixou fraca.} Nc3 g6 {O bispo de g7 vai mirar d4.}
# d6-bc4 | Ele joga Bc4 no terceiro lance
e4 c5 Nf3 d6 / Bc4 {Mira f7 sem abrir o centro.} Nf6 {Ataca e4 na hora.} d3 e6 {Fecha a diagonal: o bispo de c4 fica olhando para um muro.}
# d6-c3 | Ele prepara d4 com c3
e4 c5 Nf3 d6 c3 {Quer jogar d4 e retomar com o peão.} Nf6 {Ataca e4: sem a casa c3, o cavalo não o defende.} Be2 / g6 {Fianqueto: o bispo de g7 vai pressionar d4.}
# alapin | Alapin: d4 e Nf3
e4 c5 c3 {Quer jogar d4 e retomar com o peão: é a Alapin.} Nf6 e5 Nd5 d4 {Forma o centro.} cxd4 / Nf3 {Não tem pressa de retomar.} Nc6 {Desenvolve e pressiona d4 e e5.} cxd4 d6 {Ataca a ponta da cadeia: o peão de e5.} Bc4 Nb6 {Sai do ataque e ataca o bispo.}
# alapin-cxd4 | Alapin: ele retoma já
e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 / cxd4 {Retoma na hora.} d6 {Ataca e5 antes que o centro se firme.} Nf3 Nc6 {Mais uma peça contra d4 e e5.}
# alapin-nf3 | Alapin com Nf3 antes de d4
e4 c5 c3 Nf6 e5 Nd5 Nf3 {Desenvolve primeiro e guarda d4.} Nc6 {Pressiona e5.} Bc4 Nb6 {Tira o cavalo do ataque com ganho de tempo sobre o bispo.} Bb3 c4 {Ganha espaço e empurra o bispo.}
# alapin-bc4 | Alapin com Bc4
e4 c5 c3 Nf6 e5 Nd5 / Bc4 {Ataca o cavalo de d5.} Nb6 {Tira o cavalo do ataque e ataca o bispo.} Bb3 c4 {Empurra o bispo e abre c5 para as suas peças.} Bc2 Nc6 {Desenvolve atacando e5.}
# nc3-bb5 | 2.Nc3 com Bb5
e4 c5 Nc3 {Desenvolve e adia d4.} Nc6 {Vigia d4 e e5.} / Bb5 {Ameaça trocar em c6.} Nd4 {O cavalo salta para o centro e ataca o bispo.} Nf3 e6 {Apoia ...d5 e abre o bispo de f8.}
# nc3-nf3 | 2.Nc3 e volta à Aberta
e4 c5 Nc3 Nc6 Nf3 {Pode voltar à Siciliana Aberta com d4.} / g6 {Prepara o bispo em g7, mirando d4.} d4 cxd4 {Troca o peão de flanco pelo peão central.} Nxd4 Bg7 {Pressiona o cavalo de d4 junto com o de c6.}
# grandprix | Ataque Grand Prix (f4)
e4 c5 Nc3 Nc6 f4 {Ataque Grand Prix: quer f5 e a dama em h4.} g6 {O bispo de g7 segura as casas escuras.} Nf3 Bg7 {Fianqueto pronto: o bispo olha para d4 e e5.} Bc4 e6 {Fecha a diagonal do bispo e prepara ...d5.}
# fechada | Siciliana Fechada (g3)
e4 c5 Nc3 Nc6 g3 {Siciliana Fechada: joga devagar, com Bg2 e d3.} g6 {Copia o plano: em g7 o bispo domina d4.} Bg2 Bg7 {Os dois bispos ficam frente a frente na diagonal.} d3 d6 {Abre o bispo de c8 e segura e5.} f4 / e6 {Prepara ...Nge7 e segura o avanço f5.}
# morra | Gambito Morra
e4 c5 d4 {Oferece um peão para se desenvolver rápido.} cxd4 {Aceite: o peão de flanco vale menos que o do centro.} c3 {Gambito Morra.} dxc3 {Aceite: com calma, o peão a mais conta.} Nxc3 Nc6 {Desenvolve e segura e5.} Nf3 d6 {Tira a casa e5 das brancas.} Bc4 e6 {Fecha a diagonal do bispo antes que ele olhe para f7.} O-O / Nf6 {Desenvolve e prepara o roque.} Qe2 Be7 {Falta só rocar; o peão a mais continua com você.}
# e5-cedo | Ele avança e5 cedo demais | erro
e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 / e5 {Ataca o cavalo, mas larga o cavalo de d4 e o peão.} dxe5 {Toma o peão atacando o cavalo de d4.} Nf3 Qxd1+ {Tira o rei branco do roque.} Kxd1 Nc6 {Segura o peão a mais e se desenvolve.}
# dois-bc4 | Ele joga 2.Bc4
e4 c5 Bc4 {Comum entre iniciantes: mira f7, mas um peão basta para fechar.} / e6 {Fecha a diagonal e prepara ...d5 contra o bispo.} Nf3 d5 {Ataca o bispo e ganha o centro.} exd5 exd5 {Retoma ganhando mais um tempo sobre o bispo.}
`,

'caro-kann': `
# classica | Variante Clássica (Bf5)
e4 c6 d4 {Ocupa o centro: o que quase todos jogam.} d5 Nc3 {Defende e4 e mantém a tensão.} dxe4 Nxe4 Bf5 Ng3 {Ataca o bispo: a resposta normal.} Bg6 h4 {Ameaça h5 para prender o bispo.} h6 Nf3 Nd7 h5 Bh7 Bd3 {Troca o seu bispo ativo.} Bxd3 {Troca: o bispo já cumpriu a missão dele.} Qxd3 e6 {Estrutura firme, sem peça presa atrás dos peões.}
# classica-nf3 | Clássica sem h4
e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 / Nf3 {Desenvolve sem perseguir o bispo.} Nd7 {Impede Ne5, que atacaria o bispo de g6.} Bd3 Bxd3 {Troca as peças ativas das brancas.} Qxd3 e6 {Abre o bispo de f8 e deixa o centro firme.}
# classica-nc5 | Clássica com Nc5
e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 / Nc5 {Ataca b7, que o seu bispo deixou.} b6 {Defende b7 expulsando o cavalo.} Nb3 e6 {Desenvolve com calma: o cavalo branco perdeu tempo.}
# nd2 | Com Nd2 em vez de Nc3
e4 c6 d4 d5 Nd2 {Mesma ideia de Nc3, sem tapar o peão c.} dxe4 {Troca no centro, como na Clássica.} Nxe4 Bf5 Ng3 Bg6
# avanco | Avanço com Nf3 (Short)
e4 c6 d4 d5 e5 {Fecha o centro e ganha espaço: é o Avanço, o mais jogado.} Bf5 Nf3 {Desenvolve com calma: é o Sistema Short.} / e6 {Com o bispo já fora, fecha a cadeia de peões.} Be2 Nd7 {Desenvolve e prepara ...c5, o golpe contra o centro.} O-O Ne7 {Vai para f5 ou g6 sem trancar o bispo de f8 por muito tempo.}
# avanco-h4 | Avanço com h4
e4 c6 d4 d5 e5 Bf5 h4 {Quer g4 e h5 para prender o bispo: o mais comum entre mestres.} / h5 {Trava g4. Cuidado: ...e6 aqui perderia o bispo para g4 e h5.} Bd3 Bxd3 {Troca o bispo antes que ele vire alvo.} Qxd3 Qa5+ {Xeque que atrapalha o desenvolvimento das brancas.} Nd2 e6 {Fecha o centro; depois vem ...c5.}
# avanco-nd2 | Avanço com Nd2
e4 c6 d4 d5 e5 Bf5 / Nd2 {O cavalo vai para b3 e freia ...c5.} e6 {Fecha a cadeia com o bispo já fora.} Nb3 Nd7 {Apoia ...c5 mesmo assim.} Nf3 Ne7 {Prepara ...Ng6 e o roque.}
# avanco-g4 | Avanço com g4
e4 c6 d4 d5 e5 Bf5 g4 {Ataca o bispo na hora.} / Be4 {Provoca f3, que enfraquece o rei branco.} f3 Bg6 {Volta para a diagonal, e agora g3 e h4 são casas fracas.} e6 Qd6 {Melhor que tomar: ameaça ...Qg3+, e o peão de e6 cai depois.}
# avanco-bd3 | Avanço com Bd3
e4 c6 d4 d5 e5 Bf5 / Bd3 {Oferece logo a troca de bispos.} Bxd3 {Aceite: some o melhor bispo das brancas.} Qxd3 e6 {Fecha a cadeia sem nenhuma peça ruim.} Ne2 c5 {O golpe temático contra d4.}
# panov | Ataque Panov
e4 c6 d4 d5 exd5 {Troca no centro.} cxd5 c4 {Pressiona d5: é o Ataque Panov.} Nf6 Nc3 e6 Nf3 Bb4 / cxd5 Nxd5 {Retoma com o cavalo e deixa o peão de d4 sozinho.} Bd2 Nc6 {Ataca d4, o peão isolado: é o seu alvo.}
# troca | Troca com Bd3
e4 c6 d4 d5 exd5 cxd5 Bd3 {Impede ...Bf5 e joga simples.} Nc6 c3 Nf6 Bf4 {Desenvolve e controla e5.} / Bg4 {O bispo sai para fora da cadeia.} Qb3 Qd7 {Defende b7 e mantém o bispo ativo.}
# troca-h3 | Troca com h3
e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 / h3 {Tira g4 do seu bispo.} g6 {Muda de plano: agora o bispo vai a f5 com apoio.} Nf3 Bf5 {Oferece a troca do bispo bom das brancas.}
# troca-nf3 | Troca com Nf3
e4 c6 d4 d5 exd5 cxd5 Nf3 {Desenvolve e deixa f5 livre para o seu bispo.} Nc6 {Pressiona d4.} / c3 Bf5 {Aproveite: ele não jogou Bd3, a diagonal é sua.}
# fantasia | Variante Fantasia (f3)
e4 c6 d4 d5 f3 {Segura e4 com o peão: é a Variante Fantasia.} / e6 {Sólido: não abre a coluna f para as brancas.} Nc3 Bb4 {Prende o cavalo que defende e4.}
# avanca-bd3 | Ele defende e4 com o bispo
e4 c6 d4 d5 Bd3 {Defende e4 com o bispo, que vira alvo.} / dxe4 {Troque: o bispo tem que retomar no centro.} Bxe4 Nf6 {Desenvolve atacando o bispo: um tempo de graça.}
# dois-cavalos | Dois Cavalos (Nf3 e Nc3)
e4 c6 Nf3 {Desenvolve antes de ocupar o centro.} d5 {O plano não muda: desafie e4.} Nc3 {Variante dos Dois Cavalos.} Bg4 {Prende o cavalo de f3 na dama.} h3 Bxf3 {Troca sem perder tempo; depois feche o centro com ...e6.} / Qxf3 e6 {Centro firme e desenvolvimento fácil.}
# nf3-d3 | Com Nf3 e d3
e4 c6 Nf3 d5 d3 {Joga devagar, sem abrir o centro.} dxe4 {Troca e leva a um final sem damas.} dxe4 Qxd1+ {O rei branco perde o roque.} Kxd1 / Nf6 {Ataca e4 e se desenvolve: jogo fácil.}
# nc3 | Com 2.Nc3
e4 c6 Nc3 {Desenvolve primeiro; costuma virar os Dois Cavalos.} d5 {Desafia e4, como sempre.} Nf3 Bg4 h3 Bxf3 / Qxf3 e6
# dois-bc4 | Ele joga 2.Bc4
e4 c6 Bc4 {Mira f7, mas o seu próximo lance já é ...d5.} d5 {Ataca o bispo e o peão ao mesmo tempo.} / exd5 cxd5 {Retoma atacando o bispo outra vez: o centro é seu.} Bb5+ Nc6 {Cobre desenvolvendo; o bispo já jogou duas vezes.}
`,
};
