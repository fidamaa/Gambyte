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
  espanhola: `
# ~
e4 e5 Nf3 Nc6 {Defende e5 desenvolvendo: o que quase todos jogam.} Bb5 a6 {Pergunta ao bispo para onde ele vai: a resposta de quase sempre.} Ba4 Nf6 {Ataca e4 desenvolvendo.} O-O Be7 {Prepara o roque: o caminho mais jogado.} Re1 b5 Bb3 d6 {Segura e5 e abre o bispo de c8: é a Fechada.}
# ~
e4 e5 Nf3 Nc6 Bb5 Nf6 {Ataca e4 em vez de expulsar o bispo: é a Defesa Berlim.}
# ~
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 {Toma o peão: é a Variante Aberta.} d4 b5 {Expulsa o bispo antes de fechar com ...d5.}
# ~
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O {Roca antes de ...d6 e deixa no ar o ...d5 do Marshall.} c3 d5 {É o Marshall: um peão pelo ataque ao rei.}
# ~
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 {Ataca o bispo e abre caminho para ...c5: é a Chigorin.}
# petrov | Petrov: ele ataca e4
e4 e5 Nf3 Nf6 {Em vez de defender e5, ataca e4: é a Petrov.} Nxe5 {Tome: é o caminho principal.} d6 {Expulsa o cavalo antes de retomar em e4.} Nf3 {Recue; o peão de e4 volta para ele, mas você ganha tempo no centro.} Nxe4 d4 {Abre linhas e prepara Bd3, contra o cavalo de e4.} d5 Bd3 {Ataca o cavalo de e4.}
# steinitz | Steinitz: ele defende com ...d6
e4 e5 Nf3 Nc6 Bb5 d6 {Defende e5, mas tranca o próprio bispo de f8.} d4 {Abre o centro enquanto as pretas estão apertadas.} Bd7 Nc3 {Desenvolve e defende e4.} Nf6 O-O {Rei seguro: agora d4 e e4 pressionam de verdade.}
# tres-bc5 | Clássica: ele joga ...Bc5
e4 e5 Nf3 Nc6 Bb5 Bc5 {Põe o bispo na diagonal de f2.} c3 {Prepara d4, que vai atacar esse bispo.} / Nf6 d4 {Ataca o bispo de c5 e o peão de e5 de uma vez.}
# steinitz-adiada | Steinitz adiada
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 {Segura e5; se quiser, joga ...b5 depois.} c3 {Prepara d4 e abre a casa c2 para o bispo.} Bd7 d4 {Ocupa o centro com dois peões.}
# b5-cedo | Ele joga ...b5 logo
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O b5 {Expulsa o bispo já, para jogar ...Bb7 ou ...Bc5.} Bb3 {Recua para a diagonal que mira f7.} Bc5 / c3 {Prepara d4, que ataca o bispo de c5.} d6 a4 {Ataca a cadeia de peões das pretas em b5.}
# o-o-d6 | Roque e ...d6
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O d6 {Segura e5 antes de rocar.} / c3 {Prepara d4 e abre a casa c2 para o bispo.} Bd7 d4 {Ocupa o centro: e5 está sob pressão.}
# o-o-bc5 | Roque e ...Bc5
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Bc5 {Bispo ativo, mirando f2.} / c3 {Prepara d4 ganhando tempo contra o bispo.} b5 Bb3 {Recua e segue mirando f7.}
# aberta-be7 | Aberta com ...Be7
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 Be7 {Deixa ...b5 para depois e corre para rocar.} Re1 {Ataca o cavalo de e4, que está sem apoio.} b5 / Rxe4 {Tome o cavalo: o bispo de a4 cai, mas você fica com a peça de e4.}
# marshall-d6 | Roque preto e depois ...d6
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d6 {Desiste do Marshall e volta para a Fechada.} h3 {Impede ...Bg4 antes de você jogar d4.}
# breyer | Breyer: o cavalo volta para b8
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 {Leva o cavalo para d7, onde defende e5 sem travar o peão c.} d4 {Ocupe o centro enquanto o cavalo dá a volta.} Nbd7 Nbd2 {Começa o caminho do cavalo até f1 e g3.}
# zaitsev | Zaitsev: ...Bb7
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Bb7 {Mira e4 e prepara ...Re8.} d4 {Ocupa o centro.} Re8 Nbd2 {Defende e4 mais uma vez e segue para f1.}
# troca | Variante da Troca
e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O Bg4 {Crava o cavalo que ataca e5.} h3 {Pergunta ao bispo o que ele quer.} h5 / d3 {Não tome em g4: a coluna h se abriria contra o seu rei. Firme e4.}
# troca-qf6 | Troca com ...Qf6
e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O / Qf6 {Defende e5 com a dama.} d4 {Abre o centro contra a dama exposta.} exd4 Bg5 {Desenvolve atacando a dama.}
# troca-f6 | Troca com ...f6
e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 {Segura e5 com o peão.} / d4 {Troca o centro: sem peças, os seus peões valem mais.} exd4 Nxd4 {Retoma com o cavalo no centro.}
# troca-bd6 | Troca com ...Bd6
e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O Bd6 {Defende e5 desenvolvendo.} / d4 {Abre o centro logo.} exd4 Qxd4 {Retoma com a dama e ataca g7.}
`,
  escocesa: `
# ~
e4 e5 Nf3 Nc6 {Defende e5 desenvolvendo.} d4 exd4 Nxd4 Bc5 {Ataca o cavalo de d4 e mira f2.}
# ~
e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 {Desenvolve atacando e4.} e5 d5 {A melhor resposta: ataca o bispo no meio da confusão.} Bb5 Ne4 {O cavalo ocupa a casa forte do centro.}
# mieses | Mieses (...Nf6)
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 {Ataca e4 desenvolvendo.} Nxc6 bxc6 e5 / Qe7 {Ataca e5, o peão que incomoda o cavalo.} Qe2 {Defende e5 e mantém o cavalo atacado.} Nd5 c4 {Expulsa o cavalo do centro.}
# petrov | Petrov: ele ataca e4
e4 e5 Nf3 Nf6 {Em vez de defender e5, ataca e4: é a Petrov.} d4 {Siga com o seu plano: abrir o centro.} Nxe4 Bd3 {Ataca o cavalo de e4.} d5 Nxe5 {Recupera o peão com o cavalo no centro.}
# qf6 | Ele joga ...Qf6
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 / Qf6 {Ataca d4 com a dama.} Be3 {Defende o cavalo de d4 desenvolvendo.} Bc5 c3 {Dá mais um apoio a d4.}
# bb4 | Ele joga ...Bb4+
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bb4+ {Xeque para atrapalhar o seu desenvolvimento.} / c3 {Cubra com o peão, que ataca o bispo.} Bc5 Be3 {Defende d4: o xeque só ajudou você.}
# qh4 | Ele ataca e4 com a dama
e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 {Ataca e4 cedo com a dama.} Nc3 {Defende e4 e se desenvolve.} Bb4 / Be2 {Deixa e4 em troca de tempo: a dama preta vai correr.}
# gambito-bc5 | Gambito com ...Bc5
e4 e5 Nf3 Nc6 d4 exd4 Bc4 Bc5 {Defende d4 e mira f2.} / c3 {Ataca d4 mais uma vez: agora é uma Italiana.} Nf6 cxd4 {Retoma e fica com dois peões no centro.}
# gambito-bb4 | Gambito com ...Bb4+
e4 e5 Nf3 Nc6 d4 exd4 Bc4 Bb4+ {Xeque para segurar o peão.} c3 {Oferece mais um peão para abrir linhas.} dxc3 O-O {Rei seguro; as linhas abertas são suas.}
# gambito-ne4 | Gambito com ...Ne4
e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 e5 / Ne4 {Foge para o centro, sem apoio.} Qe2 {Ataca o cavalo solto.} Nc5 O-O {Rei seguro antes de recuperar o peão.}
# gambito-ng4 | Gambito com ...Ng4
e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 e5 Ng4 {Ataca e5 e f2.} / O-O {Rei seguro: se ele abrir o centro, a coluna e é sua.} d6 exd6 {Troca e abre a coluna e.} Bxd6 Re1+ {Xeque com a torre já no jogo.}
# gambito-nd7 | Gambito com ...Nd7
e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 e5 d5 Bb5 / Nd7 {Volta e ataca e5.} O-O {Rei seguro: d4 pode esperar.}
`,
  'gambito-da-dama': `
# ~
d4 d5 {Ocupa o centro.} c4 e6 {Defende d5 com o peão: é o Gambito da Dama Recusado.} Nc3 Nf6 {Desenvolve e defende d5: o mais comum.} Bg5 Be7 {Desfaz a cravada.}
# ~
d4 d5 c4 dxc4 {Toma o peão: é o Aceito.} Nf3 Nf6 {Impede e4.} e3 e6 {Abre o bispo de f8.} Bxc4 c5 {Ataca o seu centro.}
# ~
d4 d5 c4 c6 {Defende d5 sem trancar o bispo de c8: é a Eslava.} Nf3 Nf6 Nc3 dxc4 {Toma agora e ameaça ...b5.} a4 Bf5 {O bispo sai antes de ...e6.}
# ~
d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 {Desfaz a cravada.}
# nf6-e6 | Ele começa com ...Nf6 e ...e6
d4 Nf6 {Impede e4 e esconde o plano.} c4 {Ganha espaço e controla d5.} e6 {Prepara ...d5 ou ...Bb4.} Nc3 {Prepara e4.} d5 {Volta para o Gambito da Dama Recusado.} cxd5 {Troca e define os peões do centro.} exd5 Bg5 {Crava o cavalo que defende d5.}
# nimzo | Nimzo-Índia: ...Bb4
d4 Nf6 c4 e6 Nc3 Bb4 {Crava o cavalo e impede e4: é a Nimzo-Índia.} e3 {Firma d4 e abre o bispo de f1.} O-O Bd3 {Desenvolve mirando h7.} d5 Nf3 {Completa o desenvolvimento antes de rocar.}
# india-do-rei | Índia do Rei: ...g6
d4 Nf6 c4 g6 {Prepara o bispo em g7.} Nc3 {Prepara e4.} Bg7 {Deixa você tomar o centro para atacá-lo depois.} e4 {Tome o centro inteiro.} d6 Nf3 {Desenvolve e apoia d4.} O-O Be2 {Prepara o roque.}
# grunfeld | Grünfeld: ...g6 e ...d5
d4 Nf6 c4 g6 Nc3 d5 {Ataca o centro na hora: é a Grünfeld.} cxd5 {Tome o peão.} Nxd5 e4 {Ocupa o centro atacando o cavalo de d5.} Nxc3 bxc3 {Retoma e reforça d4.}
# be7 | Recusado com ...Be7
d4 d5 c4 e6 Nc3 Be7 {Evita a cravada e espera.} / cxd5 {Troca e define os peões do centro.} exd5 Bf4 {O bispo sai antes de e3.}
# semi | Recusado com ...c6
d4 d5 c4 e6 Nc3 c6 {Segura d5 com dois peões.} e3 {Defende c4 com o bispo.} Nf6 Nf3 {Desenvolve: é a Semi-Eslava.}
# tarrasch | Tarrasch: ...c5
d4 d5 c4 e6 Nc3 c5 {Contesta o centro na hora: é a Tarrasch.} cxd5 {Troca para deixar um peão preto isolado.} exd5 Nf3 {Controla d4, a casa à frente desse peão.} Nc6 g3 {O bispo vai para g2 pressionar d5.}
# bg5-dxc4 | Ortodoxa com ...dxc4
d4 d5 c4 e6 Nc3 Nf6 Bg5 / dxc4 {Toma o peão e larga o centro.} e4 {Ocupe o centro: a ameaça é e5, contra o cavalo cravado.}
# elefante | A armadilha do ...Nbd7
d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 {Parece largar d5, mas é armadilha.} e3 {Não tome duas vezes em d5: depois de Nxd5, ...Nxd5 e ...Bb4+ ganham uma peça.}
# bg5-bb4 | Ortodoxa com ...Bb4
d4 d5 c4 e6 Nc3 Nf6 Bg5 / Bb4 {Crava o seu cavalo também.} cxd5 {Define o centro.} exd5 e3 {Abre caminho para Bd3.}
# orto-h6 | Ortodoxa com ...h6 cedo
d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 h6 {Pergunta ao bispo.} Bh4 {Mantém a cravada.} O-O Nf3 {Completa o desenvolvimento do lado do rei.}
# orto-nbd7 | Ortodoxa com ...Nbd7
d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O {Roca: o mais natural.} Nf3 Nbd7 {Defende f6 e prepara ...c5.} Rc1 {Torre na coluna que vai se abrir.} c6 Bd3 {Desenvolve mirando h7.}
# ortodoxa | Recusado, Variante Ortodoxa
d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 {Pergunta ao bispo.} Bh4 b6 {Prepara ...Bb7: é a Tartakower.} cxd5 {Troca antes que o bispo chegue a b7.} Nxd5 Bxe7 {Troca o bispo que segurava as casas escuras.} Qxe7 Nxd5 {Deixa as pretas com peões mais fixos.} exd5 Rc1 {Torre na coluna aberta, contra c7.}
# troca-c6 | Troca com ...c6
d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 {Firma d5.} / e3 {Abre caminho para Bd3.} Be7 {Desfaz a cravada.} Bd3 {Toma a diagonal antes de ...Bf5.}
# troca-bf5 | Troca: ele joga ...Bf5
d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 / e3 Bf5 {Quer trocar os bispos de casas claras.} Qf3 {Ataca o bispo de f5 e aumenta a pressão em f6.} Bg6 Bxf6 {Estraga os peões do rei preto.}
# troca-bb4 | Troca com ...Bb4
d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 / Bb4 {Crava o cavalo de c3.} e3 {Abre o bispo de f1.} h6 Bh4 {Mantém a cravada em f6.}
# aceito-a6 | Aceito com ...a6
d4 d5 c4 dxc4 Nf3 a6 {Prepara ...b5 para segurar o peão.} e3 {Ataca c4 com o bispo.} b5 / a4 {Bata na cadeia antes que ela se firme.}
# aceito-b5 | Ele tenta segurar o peão com ...b5
d4 d5 c4 dxc4 Nf3 b5 {Quer ficar com o peão.} / a4 {Ataca a base: a cadeia não aguenta.} c6 e3 {Agora c4 também está na mira do bispo.}
# aceito-bg4 | Aceito com ...Bg4
d4 d5 c4 dxc4 Nf3 Nf6 e3 Bg4 {Crava o cavalo.} / Bxc4 {Recupera o peão.} e6 h3 {Pergunta ao bispo.} Bh5 Nc3 {Desenvolve e prepara e4.}
# aceito-e6-a6 | Aceito com ...e6 e ...a6
d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 / a6 {Prepara ...b5.} O-O {Rei seguro.} b5 Bd3 {Recua mirando h7 e apoiando e4.}
# eslava-e6 | Semi-Eslava: ...c6 e ...e6
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 {Firma d5 de vez: é a Semi-Eslava.} e3 {Defende c4 com o bispo.} Nbd7 Bd3 {Desenvolve e prepara e4.}
# eslava-a6 | Eslava com ...a6
d4 d5 c4 c6 Nf3 Nf6 Nc3 a6 {Prepara ...b5.} e3 {Defende c4.} / b5 b3 {Mantém o peão em c4 bem apoiado.}
# eslava-a4-e6 | Eslava: ...e6 depois de a4
d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 e6 {Quer jogar ...c5 ou ...Bb4.} / e3 {Ataca c4 com o bispo.} c5 Bxc4 {Recupera o peão desenvolvendo.}
# albin | Contragambito Albin: ...e5
d4 d5 c4 e5 {Dá um peão por espaço: é o Albin.} dxe5 {Aceite.} d4 Nf3 {Ataca d4. Não jogue e3 já: ...Bb4+ e ...dxe3 são uma armadilha.} Nc6 g3 {O bispo vai para g2, a melhor casa aqui.}
# chigorin | Chigorin: ...Nc6
d4 d5 c4 Nc6 {Ataca d4 com o cavalo: é a Chigorin.} Nc3 {Aumenta a pressão em d5.} dxc4 Nf3 {Defende d4 antes de recuperar o peão.}
`,
  catala: `
# ~
d4 Nf6 {Impede e4 e esconde o plano.} c4 e6 {Prepara ...d5.} g3 d5 {Ocupa o centro: é a Catalã.} Bg2 dxc4 {Toma o peão: é a Catalã Aberta.} Nf3 Nc6 {Pressiona d4.}
# ~
d4 Nf6 c4 e6 g3 d5 Bg2 Be7 {Mantém d5 e prepara o roque.} Nf3 O-O O-O Nbd7 {Apoia ...c5 ou ...e5.}
# d5 | Ele começa com ...d5
d4 d5 {Ocupa o centro.} c4 {Ataca d5.} e6 Nf3 {Desenvolve; o fianqueto vem em seguida.} Nf6 g3 {Prepara Bg2: voltou para a Catalã.} Be7 Bg2 {O bispo mira d5 e b7.}
# g6 | Ele joga ...g6
d4 Nf6 c4 g6 {Também vai de fianqueto.} g3 {Mantenha o seu esquema.} Bg7 Bg2 {O bispo olha para o centro e para b7.} O-O Nc3 {Controla e4 e d5.}
# bb4-cedo | Xeque em b4 no terceiro lance
d4 Nf6 c4 e6 g3 Bb4+ {Xeque para trocar peças.} Bd2 {Cubra oferecendo a troca, sem estragar os peões.} Be7 Bg2 {Segue o plano: o bispo de d2 já saiu.}
# c5-cedo | Ele joga ...c5
d4 Nf6 c4 e6 g3 c5 {Ataca d4.} / Nf3 {Defende d4 e mantém a tensão.} cxd4 Nxd4 {Retoma com o cavalo no centro.}
# bg2-bb4 | Xeque em b4 depois de Bg2
d4 Nf6 c4 e6 g3 d5 Bg2 / Bb4+ {Tira o seu bispo da melhor casa.} Bd2 {Cubra sem estragar os peões.} Be7 Nf3 {Desenvolve e prepara o roque.}
# aberta-a6 | Aberta com ...a6
d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 / a6 {Quer ...b5 para segurar c4.} O-O {Sem pressa: o bispo de g2 já trabalha.} Nc6 e3 {Firma d4 e prepara a volta do peão.}
# aberta-bb4 | Aberta com ...Bb4+
d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 / Bb4+ {Xeque que ganha um tempo.} Bd2 {Cobre e oferece a troca.} a5 Qc2 {Ataca c4 com a dama.}
# aberta-c5 | Aberta com ...c5
d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 / c5 {Ataca d4 na hora.} O-O {Rei seguro antes de abrir o centro.} Nc6 Qa4 {Crava o cavalo de c6 e mira c4.}
# fechada-dxc4 | Fechada: ele toma em c4
d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 {Toma depois do roque: a resposta principal.} / Qc2 {Vai recuperar c4.} a6 a4 {Impede ...b5.}
# fechada-c6 | Fechada com ...c6
d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O c6 {Firma d5 e bloqueia o seu bispo.} Qc2 {Defende c4 e prepara e4.} b6 Nbd2 {Mais um apoio para e4.}
# fechada-a5 | Fechada com ...a5
d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O / a5 {Ganha espaço e freia b4.} Qc2 {Defende c4 e prepara e4.}
`,
  inglesa: `
# ~
c4 e5 {Toma o centro: é uma Siciliana de cores trocadas.} Nc3 Nf6 {Desenvolve e olha para d5.} Nf3 Nc6 {Defende e5.} g3 d5 {Abre o centro.}
# ~
c4 e5 Nc3 Nf6 Nf3 Nc6 g3 Bb4 {Mira o cavalo de c3.}
# ~
c4 c5 {Copia o seu lance: é a Simétrica.} Nc3 Nc6 {Desenvolve e olha para d4.}
# ~
c4 Nf6 {Desenvolve e espera.} Nc3 e6 {Prepara ...d5 ou ...Bb4.} e4 d5 {Enfrenta o seu centro.}
# e6 | Ele joga ...e6
c4 e6 {Prepara ...d5.} Nf3 {Mantém tudo flexível.} d5 g3 {O bispo de g2 vai pressionar d5.} Nf6 Bg2 {Mira d5 e a ala da dama.}
# c6 | Ele joga ...c6
c4 c6 {Quer ...d5, como na Eslava.} e4 {Tome o centro antes.} d5 exd5 {Troca no centro.} cxd5 d4 {Firma o centro: agora parece o Panov da Caro-Kann.}
# g6 | Ele joga ...g6
c4 g6 {Prepara o bispo em g7.} Nc3 {Controla d5.} Bg7 g3 {Faça o seu próprio fianqueto.} / d6 Bg2 {Os bispos se medem: o seu domina d5.}
# e5-bb4 | ...e5 com ...Bb4 cedo
c4 e5 Nc3 Bb4 {Quer trocar pelo cavalo de c3.} / Nd5 {Evita a troca e ataca o bispo.} Be7 d4 {Abre o centro com o cavalo em d5.}
# e5-nc6 | ...e5 com ...Nc6
c4 e5 Nc3 Nc6 {Defende e5 antes de tudo.} g3 {O bispo vai dominar d5 a partir de g2.} g6 Bg2 {Mira d5.} Bg7 d3 {Firme: agora Nf3 e o roque.}
# e4 | ...Nf6 com ...e4
c4 e5 Nc3 Nf6 Nf3 e4 {Avança contra o seu cavalo.} Ng5 {Ataca e4, que ficou longe dos amigos.}
# nd4 | ...Nd4
c4 e5 Nc3 Nf6 Nf3 Nc6 g3 / Nd4 {Convida à troca de cavalos.} Bg2 {Não tome em d4: deixe ele gastar o tempo.} Nxf3+ Bxf3 {Retoma e fica com o bispo forte.}
# sim-nf6 | Simétrica com ...Nf6
c4 c5 Nc3 Nf6 {Prepara ...d5.} g3 {Prepara Bg2, contra d5.} d5 cxd5 {Abre a diagonal do seu bispo.} Nxd5 Bg2 {Ataca o cavalo de d5.}
# nf6-e5 | ...Nf6 e depois ...e5
c4 Nf6 Nc3 e5 {Volta para a Siciliana Invertida.} Nf3 {Ataca e5.}
# nf6-g6 | ...Nf6 com ...g6
c4 Nf6 Nc3 g6 {Prepara o bispo em g7.} / e4 {Tome o centro e dificulte ...d5.} d6 d4 {Centro completo: agora é a Índia do Rei.}
# nf6-c5 | ...Nf6 com ...c5
c4 Nf6 Nc3 c5 {Entra na Simétrica.} g3 {O bispo vai para g2, contra d5.}
# mikenas-c5 | Mikenas com ...c5
c4 Nf6 Nc3 e6 e4 c5 {Impede d4.} e5 {Expulsa o cavalo.} Ng8 / Nf3 {Desenvolve: ele voltou para casa e você está na frente.}
`,
  reti: `
# ~
Nf3 d5 {Ocupa o centro.} c4 d4 {Avança e ganha espaço.}
# ~
Nf3 d5 c4 c6 {Firma d5.}
# ~
Nf3 d5 g3 Nf6 {Desenvolve sem mostrar o plano.} Bg2 e6 {Monta uma barreira contra o seu bispo.}
# ~
e4 e6 {É a Francesa.} d3 d5 {Ocupa o centro.}
# nf6 | Ele joga ...Nf6
Nf3 Nf6 {Espera para ver o seu plano.} g3 {Prepara Bg2.} g6 {Copia o esquema.} Bg2 {O bispo olha para o centro.} Bg7 O-O {Rei seguro; o centro você escolhe depois.}
# nf6-d5 | ...Nf6 e depois ...d5
Nf3 Nf6 g3 d5 {Ocupa o centro.} Bg2 {Mira d5.} e6 O-O {Rei seguro antes de c4.}
# c5 | Ele joga ...c5
Nf3 c5 {Toma espaço, à moda da Siciliana.} c4 {Controla d5 e evita a Siciliana.} Nc6 g3 {Prepara Bg2.} g6 Bg2 {Mira d5 e a ala da dama.}
# c4-e6 | c4 contra ...e6
Nf3 d5 c4 e6 {Defende d5 com o peão.} g3 {Prepara Bg2, contra d5.} Nf6 Bg2 {Mais pressão sobre d5.}
# c4-dxc4 | Ele toma em c4
Nf3 d5 c4 dxc4 {Toma o peão.} e3 {Ataca c4 com o bispo.} / Nf6 Bxc4 {Recupera o peão desenvolvendo.}
# g3-c5 | g3 contra ...c5
Nf3 d5 g3 c5 {Ocupa o centro com dois peões.} Bg2 {Mira d5.} Nc6 d4 {Bata no centro: é uma Grünfeld de cores trocadas.}
# g3-bg4 | g3 contra ...Bg4
Nf3 d5 g3 Bg4 {Bispo fora antes de ...e6.} Bg2 {Mira d5 e defende f3.} Nd7 / c4 {Ataca d5.}
# bg2-c6 | Bg2 contra ...c6
Nf3 d5 g3 Nf6 Bg2 c6 {Barreira contra o bispo de g2.} O-O {Rei seguro.} Bg4 / d3 {Prepara Nbd2 e o avanço e4.}
# kia-c5 | Índio do Rei contra ...c5
e4 e6 d3 / c5 {Deixa ...d5 para depois.} Nf3 {Mesmo plano, sem pressa.} Nc6 g3 {Prepara Bg2.}
`,
  'contra-a-siciliana': `
# ~
e4 c5 c3 d5 {Ataca e4 na hora, já que o seu cavalo não pode ir a c3.} exd5 Qxd5 {Retoma: a dama fica bem no centro porque Nc3 não existe.} d4 Nc6 {Pressiona d4.}
# ~
e4 c5 c3 Nf6 {Ataca e4, que o cavalo não pode defender de c3.} e5 Nd5 Nf3 Nc6 {Ataca e5.}
# ~
e4 c5 d4 cxd4 c3 dxc3 {Aceita o gambito.} Nxc3 Nc6 Nf3 d6 {Segura e5.}
# ~
e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 {Fecha a diagonal do bispo de c4.}
# ~
e4 c5 Nc3 Nc6 {Controla d4.} g3 g6
# ~
e4 c5 Nf3 Nc6 {Controla d4.} Bb5 g6 {Prepara o bispo em g7.}
# morra-nf6 | Morra recusado com ...Nf6
e4 c5 d4 cxd4 c3 Nf6 {Recusa o peão e ataca e4.} / e5 {Expulsa o cavalo.} Nd5 Nf3 {Desenvolve; d4 volta em seguida.}
# morra-d3 | Morra recusado com ...d3
e4 c5 d4 cxd4 c3 d3 {Devolve o peão para não abrir linhas.} / Bxd3 {Retoma desenvolvendo.} Nc6 c4 {Segura d5: você ficou com mais espaço.}
# alapin-e6 | Alapin contra ...e6
e4 c5 c3 / e6 {Prepara ...d5 com apoio.} d4 {Ocupa o centro com dois peões.} d5 e5 {Fecha: virou o Avanço da Francesa.}
# alapin-d5-nf6 | Alapin contra ...d5 e ...Nf6
e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 {Desenvolve antes de atacar d4: o mais comum.} Nf3 {Defende d4.} e6 / Bd3 {Desenvolve e prepara o roque.}
# alapin-gambito | Ele não retoma em d5
e4 c5 c3 d5 exd5 Nf6 {Deixa o peão para depois.} / d4 {Ocupe o centro, sem se prender ao peão de d5.}
# alapin-nf6 | Alapin contra ...Nf6
e4 c5 c3 Nf6 e5 Nd5 Nf3 Nc6 Bc4 Nb6 Bb3 c4 {Fecha a diagonal do bispo.} Bc2 {O bispo acha outra diagonal, contra h7.} Qc7 Qe2 {Defende e5, atacado duas vezes.}
# alapin-nf6-d6 | Alapin: ...Nf6 com ...d6
e4 c5 c3 Nf6 e5 Nd5 Nf3 / d6 {Ataca a ponta de e5: a resposta mais comum.} Bc4 {Ataca o cavalo de d5.} Nb6 Bb3 {Recua e segue mirando f7.}
# alapin-nf6-e6 | Alapin: ...Nf6 com ...e6
e4 c5 c3 Nf6 e5 Nd5 Nf3 e6 {Firma o cavalo de d5.} d4 {Ocupa o centro.} / cxd4 cxd4 {Retoma: dois peões no centro.}
# nc3-d6 | Contra ...d6: Grand Prix
e4 c5 Nc3 d6 {Prepara ...g6 ou ...Nf6.} f4 {Ganha espaço para atacar o rei.} / g6 Nf3 {Desenvolve e olha para e5 e g5.} Bg7 Bc4 {Mira f7.}
# nc3-e6 | Contra ...e6
e4 c5 Nc3 e6 {Quer jogar ...d5.} g3 {Prepara Bg2, contra d5.} d5 / exd5 {Abre a diagonal do seu futuro bispo.} exd5 Bg2 {Pressiona d5.}
# nc3-a6 | Contra ...a6
e4 c5 Nc3 / a6 {Prepara ...b5.} g3 {Siga com a Fechada.} b5 Bg2 {A diagonal longa responde a ...Bb7.} Bb7 d3 {Firma e4.}
# moscou | Contra ...d6: Moscou
e4 c5 Nf3 d6 {Prepara ...Nf6: o lance mais comum.} Bb5+ {Xeque que evita a teoria da Aberta.} Bd7 Bxd7+ {Troca o seu bispo pelo melhor bispo dele.} Qxd7 O-O {Rei seguro antes de c3 e d4.}
# nf3-e6 | Contra ...e6: volta à Alapin
e4 c5 Nf3 e6 {Abre o bispo de f8 e prepara ...d5.} c3 {Prepara d4.} d5 / e5 {Fecha e ganha espaço, como no Avanço da Francesa.}
# ross-e6 | Rossolimo contra ...e6
e4 c5 Nf3 Nc6 Bb5 / e6 {Quer ...Nge7 para evitar peões dobrados.} O-O {Rei seguro.} Nge7 c3 {Prepara d4.}
# ross-d6 | Rossolimo contra ...d6
e4 c5 Nf3 Nc6 Bb5 d6 {Abre o bispo de c8.} / Bxc6+ {Estrague os peões dele.} bxc6 O-O {Rei seguro: os peões dobrados ficam para o jogo todo.}
# ross-nf6 | Rossolimo contra ...Nf6
e4 c5 Nf3 Nc6 Bb5 / Nf6 {Ataca e4.} Nc3 {Defende e4 desenvolvendo.} Qc7 O-O {Rei seguro.}
`,
  vienense: `
# ~
e4 e5 Nc3 Nf6 {A resposta principal: briga por e4 e d5.} f4 d5 {A melhor resposta: ataca o centro no centro.} fxe5 Nxe4 Nf3 Bg4 {Crava o cavalo.}
# ~
e4 e5 Nc3 Nc6 {Defende e5 e espera.}
# ~
e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 d3 Qh4+ {Xeque que complica tudo.}
# ~
e4 e5 Nc3 Nf6 Bc4 Nxe4 {Toma o peão contando com ...d5.}
# bc5 | Ele joga ...Bc5
e4 e5 Nc3 Bc5 {Bispo ativo, mirando f2.} / Nf3 {Ataca e5.} d6 d4 {Abre o centro atacando o bispo.} exd4 Nxd4 {Retoma com o cavalo no centro.}
# f4-exf4 | Gambito: ele toma em f4 | erro
e4 e5 Nc3 Nf6 f4 / exf4 {Toma e deixa e5 livre para você.} e5 {Expulsa o cavalo, que não tem casa boa.} Ng8 Nf3 {Desenvolve: ele voltou para casa e você está na frente.}
# f4-d6 | Gambito: ele defende com ...d6
e4 e5 Nc3 Nf6 f4 / d6 {Defende e5, mas tranca o bispo de f8.} Nf3 {Desenvolve e aumenta a pressão em e5.}
# f4-nc6 | Gambito: ele joga ...Nc6 | erro
e4 e5 Nc3 Nf6 f4 / Nc6 {Defende e5, mas os cavalos viram alvo.} fxe5 {Tome.} Nxe5 d4 {Expulsa o cavalo e toma o centro inteiro.}
# nf3-be7 | Gambito com ...Be7
e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 {Prepara o roque.} / d4 {Apoia e5.} O-O Bd3 {Ataca o cavalo de e4.}
# nf3-bc5 | Gambito com ...Bc5
e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 / Bc5 {Mira f2.} d4 {Fecha a diagonal atacando o bispo.} Bb4 Bd2 {Desfaz a cravada.}
# d3-nxc3 | Gambito com d3: ele troca em c3
e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 d3 / Nxc3 {Troca antes de perder tempo.} bxc3 {Retoma e reforça o centro.} d4 Bb2 {Defende c3 e pressiona d4.}
# bc4-bb4 | Bc4: ...Nc6 e ...Bb4
e4 e5 Nc3 Nf6 Bc4 Nc6 {Defende e5.} d3 {Firma e4.} Bb4 {Crava o cavalo de c3.} Ne2 {Apoia c3: não haverá peões dobrados.}
# bc4-na5 | Bc4: ele caça o bispo
e4 e5 Nc3 Nf6 Bc4 Nc6 d3 / Na5 {Quer trocar o cavalo pelo bispo.} Nge2 {Desenvolva e deixe a troca acontecer.} Nxc4 dxc4 {Retoma: o peão de c4 controla d5.}
# bc4-bc5 | Bc4 contra ...Bc5
e4 e5 Nc3 Nf6 Bc4 Bc5 {Copia o seu bispo.} d3 {Firma e4 e abre o bispo de c1.} / d6 Na4 {Vá atrás do bispo de c5.}
`,
  'gambito-do-rei': `
# ~
e4 e5 f4 exf4 {Aceita o peão.} Nf3 g5 {Segura f4 e ameaça ...g4.}
# ~
e4 e5 f4 Bc5 {Recusa e impede o roque mirando g1.}
# ~
e4 e5 f4 d5 {Contra-ataca no centro: é o Falkbeer.}
# ~
e4 e5 f4 exf4 Nf3 d6 {Prepara ...g5 sem temer Ne5: é a Fischer.}
# ~
e4 e5 f4 exf4 Nf3 d5 {Devolve o peão para se desenvolver.}
# nf6 | Aceito com ...Nf6
e4 e5 f4 exf4 Nf3 Nf6 {Ataca e4.} e5 {Expulsa o cavalo.} Nh5 / d4 {Ocupa o centro; o cavalo de h5 está na borda.}
# be7 | Aceito com ...Be7
e4 e5 f4 exf4 Nf3 Be7 {Quer dar xeque em h4: é a Cunningham.} Bc4 {Desenvolve e deixa f1 livre para o rei.} Nf6 / e5 {Expulsa o cavalo.}
# d6 | Recusado com ...d6
e4 e5 f4 / d6 {Defende e5, mas tranca o bispo de f8.} Nf3 {Aumenta a pressão em e5.} Nc6 Bb5 {Crava o defensor de e5.}
# qh4 | Ele dá xeque em h4
e4 e5 f4 Qh4+ {Xeque cedo com a dama.} g3 {Cubra atacando a dama.} Qe7 / Nf3 {Desenvolve: a dama só perdeu tempo.}
`,
  'quatro-cavalos': `
# ~
e4 e5 Nf3 Nc6 {Defende e5 desenvolvendo.} Nc3 Nf6 {Completa os quatro cavalos.} Bb5 Bb4 {Copia a sua cravada.}
# ~
e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Nd4 {Ataca o bispo de b5 e oferece um peão: é a Rubinstein.}
# ~
e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 {Troca no centro: a resposta de sempre.} Nxd4 Bb4 {Crava o cavalo e ataca e4.} Nxc6 bxc6 Bd3 d5 {Ataca e4 na hora.} exd5 O-O {Roca antes de retomar.}
# petrov | Ele começa pela Petrov
e4 e5 Nf3 Nf6 {Ataca e4 em vez de defender e5.} Nc3 {Defende e4 e convida para os Quatro Cavalos.} Nc6 Bb5 {Pressiona o defensor de e5.}
# tres-bc5 | Ele joga ...Bc5
e4 e5 Nf3 Nc6 Nc3 / Bc5 {Natural, mas permite um truque.} Nxe5 {Entregue o cavalo por um instante.} Nxe5 d4 {Garfo de peão: ataca e5 e c5 e recupera a peça.}
# g6 | Ele joga ...g6
e4 e5 Nf3 Nc6 Nc3 g6 {Prepara o bispo em g7.} d4 {Abre o centro antes.} exd4 / Nxd4 {Retoma com o cavalo no centro.}
# bb5-bd6 | Bb5 contra ...Bd6
e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 / Bd6 {Defende e5 de um jeito estranho, mas sólido.} O-O {Rei seguro.} O-O d3 {Firma e4 e abre o bispo de c1.}
# bb5-bc5 | Bb5 contra ...Bc5
e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bc5 {Mira f2, mas cai num truque.} O-O {Rei seguro primeiro.} O-O Nxe5 {Entregue o cavalo por um instante.} Nxe5 d4 {Garfo de peão: ataca e5 e c5.}
# d4-bb4 | d4: ele crava antes de trocar
e4 e5 Nf3 Nc6 Nc3 Nf6 d4 Bb4 {Crava em vez de trocar em d4.} Nxe5 {Tome o peão: e5 ficou sem defesa suficiente.}
# esc-bc5 | Escocesa com ...Bc5
e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 / Bc5 {Ataca o cavalo de d4.} Be3 {Defende d4 desenvolvendo.} Bb6 Qd2 {Prepara o roque grande.}
# esc-oo | Escocesa: ele roca antes de ...d5
e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 / O-O {Roca antes de abrir o centro.} O-O {Faça o mesmo.} d5 exd5 {Troca e abre linhas para os bispos.}
# esc-cxd5 | Escocesa: ele retoma com ...cxd5
e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5 exd5 / cxd5 {Retoma na hora.} O-O {Rei seguro.} O-O Bg5 {Crava o cavalo que defende d5.}
`,
  'abertura-do-bispo': `
# ~
e4 e5 Bc4 Nf6 {Ataca e4: a resposta principal.} d3 Nc6 {Defende e5.}
# ~
e4 e5 Bc4 Nf6 d4 exd4 {Toma o peão do gambito.} Nf3 d5 {Devolve o peão para se desenvolver.}
# bc5 | Ele joga ...Bc5
e4 e5 Bc4 Bc5 {Copia o seu bispo.} / Nf3 {Ataca e5: agora é a Italiana.} Nc6 c3 {Prepara d4.}
# nc6 | Ele joga ...Nc6
e4 e5 Bc4 Nc6 {Defende e5.} Nf3 {Entra na Italiana.} Nf6 d3 {Defende e4 com calma.}
# d3 | Com d3 e Nc3
e4 e5 Bc4 Nf6 d3 Nc6 Nc3 Bb4 {Crava o cavalo de c3.} Ne2 {Apoia c3: não haverá peões dobrados.}
# d3-na5 | Ele caça o bispo
e4 e5 Bc4 Nf6 d3 Nc6 Nc3 / Na5 {Quer trocar o cavalo pelo bispo.} Nge2 {Desenvolva e deixe a troca acontecer.} Nxc4 dxc4 {Retoma: o peão de c4 controla d5.}
# d3-c6 | Ele prepara ...d5
e4 e5 Bc4 Nf6 d3 c6 {Prepara ...d5 com apoio.} / Nf3 {Ataca e5.} d5 Bb3 {Recua e mantém a pressão em d5.} Bd6 exd5 {Abre a coluna e testa o centro dele.}
# d3-bc5 | Ele joga ...Bc5 depois de d3
e4 e5 Bc4 Nf6 d3 / Bc5 {Mira f2.} Nf3 {Ataca e5.} d6 c3 {Prepara d4 contra o bispo de c5.}
# d3-d5 | Ele avança ...d5 cedo
e4 e5 Bc4 Nf6 d3 / d5 {Abre o centro antes de se desenvolver.} exd5 {Tome.} Nxd5 Nf3 {Ataca e5, que ficou frouxo.}
# urusov-nxe4 | Urusov: ele toma em e4
e4 e5 Bc4 Nf6 d4 exd4 Nf3 Nxe4 {Aceita o segundo peão.} Qxd4 {Centraliza a dama atacando o cavalo.} / Nf6 Nc3 {Desenvolve e prepara Bg5.} Be7 Bg5 {Pressiona f6 e prepara o roque grande.}
# urusov-nc6 | Urusov: ele joga ...Nc6
e4 e5 Bc4 Nf6 d4 exd4 Nf3 Nc6 {Defende d4: virou a Dois Cavalos.} e5 {Expulsa o cavalo.} d5 Bb5 {Salva o bispo cravando o cavalo de c6.}
`,
  'gambito-dinamarques': `
# ~
e4 e5 d4 exd4 {Troca no centro: a resposta de sempre.} c3 dxc3 {Aceita o gambito.} Bc4 cxb2 {Toma o segundo peão.}
# ~
e4 e5 d4 exd4 Qxd4 Nc6 {Ganha um tempo contra a dama.} Qe3 Nf6 {Desenvolve atacando e4.}
# d6 | Ele defende com ...d6
e4 e5 d4 d6 {Defende e5 com o peão.} Nf3 {Aumenta a pressão em e5.} exd4 Nxd4 {Retoma com o cavalo no centro.}
# nc6 | Ele defende com ...Nc6
e4 e5 d4 Nc6 {Defende e5 com o cavalo.} dxe5 {Tome e tire o cavalo do lugar.} Nxe5 Nf3 {Desenvolve oferecendo a troca do cavalo de e5.}
# dinamarques | Gambito Dinamarquês
e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5 {Devolve um peão para se desenvolver: a melhor defesa.} / Bxd5 {Tome com o bispo.} Nf6 Bxf7+ {Truque: tira o rei da defesa da dama.} Kxf7 Qxd8 {Ganha a dama.} Bb4+ Qd2 {Devolve a dama e fica com material igual.}
# cxb2-d6 | Dinamarquês: ele fica com os peões
e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 / d6 {Fica com os dois peões e se defende.} Nf3 {Desenvolve: a sua vantagem é o tempo.}
# um-peao | Ele toma só um peão
e4 e5 d4 exd4 c3 dxc3 Bc4 / d6 {Recusa o segundo peão.} Nxc3 {Retoma desenvolvendo.} Nc6 Nf3 {Prepara o roque e a pressão em f7.}
# recusa-d5 | Ele responde com ...d5
e4 e5 d4 exd4 c3 d5 {A defesa mais sólida: abre o centro na hora.} / exd5 {Tome.} Qxd5 cxd4 {Retoma: o peão de d4 é isolado, mas dá espaço.} Nc6 Nf3 {Defende d4.} Bg4 Be2 {Desfaz a cravada.}
# recusa-d3 | Ele devolve com ...d3
e4 e5 d4 exd4 c3 / d3 {Devolve o peão para não abrir linhas.} Bxd3 {Retoma desenvolvendo.}
# dama-bb4 | Jogo do Centro com ...Bb4+
e4 e5 d4 exd4 Qxd4 Nc6 Qe3 Bb4+ {Xeque antes de desenvolver.} / Bd2 {Cobre e prepara o roque grande.} Bxd2+ Nxd2 {Retoma desenvolvendo.}
`,
  ponziani: `
# ~
e4 e5 Nf3 Nc6 {Defende e5 desenvolvendo.} c3 d5 {A resposta mais enérgica: ataca e4.}
# ~
e4 e5 Nf3 Nc6 c3 Nf6 {Ataca e4.}
# petrov | Ele joga a Petrov
e4 e5 Nf3 Nf6 {Em vez de defender e5, ataca e4.} Nxe5 {Tome: é o caminho principal.} d6 Nf3 {Recue; o peão de e4 volta para ele.} Nxe4 d4 {Ocupa o centro.}
# d5 | Contra ...d5
e4 e5 Nf3 Nc6 c3 d5 Qa4 f6 {Defende e5 com o peão.} / Bb5 {Crava e ataca o cavalo de c6.} Ne7 exd5 {Abre o centro com as pretas atrasadas.}
# d5-bd7 | Contra ...d5 e ...Bd7
e4 e5 Nf3 Nc6 c3 d5 Qa4 Bd7 {Solta a cravada e prepara um salto.} / exd5 {Tome.} Nd4 Qd1 {A dama volta: o ataque descoberto não pega nada.} Nxf3+ Qxf3 {Retoma com um peão a mais.}
# d5-dxe4 | Contra ...d5 e ...dxe4
e4 e5 Nf3 Nc6 c3 d5 Qa4 / dxe4 {Toma em e4 e larga e5.} Nxe5 {Ataca c6 pela segunda vez.} Qd5 Nxc6 {Troca o cavalo cravado.} bxc6 Bc4 {Desenvolve atacando a dama.}
# nf6-d4 | Contra ...Nf6: d4
e4 e5 Nf3 Nc6 c3 Nf6 d4 {O lance mais ativo: abre o centro.} Nxe4 {Toma o peão.} d5 {Expulsa o cavalo de c6.} / Ne7 Nxe5 {Recupera o peão.}
# nf6-d4-exd4 | d4: ele troca em d4
e4 e5 Nf3 Nc6 c3 Nf6 d4 / exd4 {Troca no centro.} e5 {Expulsa o cavalo.} Nd5 cxd4 {Retoma: dois peões no centro.}
# d6 | Ele joga ...d6
e4 e5 Nf3 Nc6 c3 / d6 {Defende e5, mas tranca o bispo de f8.} d4 {Ocupa o centro, como você queria.}
# bc5 | Ele joga ...Bc5
e4 e5 Nf3 Nc6 c3 / Bc5 {O bispo vira alvo de d4.} d4 {Ocupa o centro atacando o bispo.} exd4 cxd4 {Retoma: dois peões no centro.}
`,
  trompowsky: `
# ~
d4 Nf6 {Impede e4: a resposta mais comum.} Bg5 Ne4 {Ataca o bispo.} Bh4 d5 {Apoia o cavalo de e4.}
# ~
d4 Nf6 Bg5 c5 {Ataca d4.}
# ~
d4 Nf6 Nf3 e6 {Prepara ...d5 ou ...c5.} Bg5 d5 {Ocupa o centro.}
# ~
d4 d5 {Ocupa o centro.} Nf3 Nf6 e3 e6 {Firma d5.} Bd3 Bd6 {Mira h2 e controla e5.}
# bg5-d5 | Trompowsky contra ...d5
d4 Nf6 Bg5 / d5 {Ocupa o centro: a resposta mais comum.} Bxf6 {Dobra os peões pretos.} exf6 e3 {Firma d4 e abre o bispo de f1.}
# bg5-e6 | Trompowsky contra ...e6
d4 Nf6 Bg5 e6 {Evita os peões dobrados e deixa você ocupar o centro.} e4 {Aceite o convite.} / h6 Bxf6 {Troca: a dama vai ter que sair cedo.} Qxf6 Nf3 {Desenvolve com um centro forte.}
# bg5-g6 | Trompowsky contra ...g6
d4 Nf6 Bg5 / g6 {Quer o bispo em g7.} Bxf6 {Dobra os peões pretos.} exf6 e3 {Jogo calmo contra os peões dobrados.}
# bh4-c5 | ...Ne4 com ...c5
d4 Nf6 Bg5 Ne4 Bh4 / c5 {Ataca d4 na hora.} f3 {Expulsa o cavalo.} g5 fxe4 {Tome o cavalo: o bispo de h4 cai em troca.} gxh4 e3 {Firma d4 e abre a dama e o bispo.}
# torre-g6 | Torre contra ...g6
d4 Nf6 Nf3 g6 {Prepara o bispo em g7.} Bg5 {O bispo sai antes de e3.} Bg7 Nbd2 {Prepara e4.} / O-O c3 {Firma d4 contra o bispo de g7.}
# torre-d5 | Torre contra ...d5
d4 Nf6 Nf3 d5 {Ocupa o centro.} e3 {Vá para o Colle.} e6 Bd3 {Mira h7.}
# torre-h6 | Torre: ele pergunta com ...h6
d4 Nf6 Nf3 e6 Bg5 h6 {Pergunta ao bispo.} / Bxf6 {Troca para tomar o centro.} Qxf6 e4 {Centro inteiro em troca do par de bispos.}
# torre-c5 | Torre contra ...c5
d4 Nf6 Nf3 e6 Bg5 c5 {Ataca d4.} e3 {Firma d4.} / Be7 c3 {Mais apoio: d4 não cai.}
# colle-c5 | Colle contra ...c5
d4 d5 Nf3 Nf6 e3 c5 {Ataca d4 cedo.} / c3 {Firma d4.} Nc6 Nbd2 {Prepara e4.}
# colle-bf5 | Colle contra ...Bf5
d4 d5 Nf3 Nf6 e3 Bf5 {Tira do Colle a diagonal de h7.} / c4 {Mude de plano: ataque d5.} e6 Qb3 {Ataca b7, que o bispo deixou de defender.}
# colle-e6-c5 | Colle contra ...e6 e ...c5
d4 d5 Nf3 Nf6 e3 e6 Bd3 c5 {Ataca d4: a resposta mais comum.} b3 {Prepara Bb2, de olho em e5.} Nc6 O-O {Rei seguro.}
`,
  'blackmar-diemer': `
# ~
d4 d5 {Ocupa o centro.} e4 dxe4 {Aceita o peão.} Nc3 Nf6 {Defende e4.} f3 exf3 {Aceita tudo.} Nxf3 e6 {Abre o bispo de f8: é a Euwe.}
# ~
d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3 g6 {Bispo em g7 para proteger o rei: é a Bogoljubov.}
# nf6 | Ele começa com ...Nf6
d4 Nf6 {Impede e4.} Nc3 {Insiste em e4.} d5 e4 {Ofereça o peão assim mesmo.} dxe4 f3 {Abre a coluna f: voltou para o gambito.}
# recusa-e6 | Ele recusa com ...e6
d4 d5 e4 e6 {Recusa: é a Francesa.} Nc3 {Defende e4 e se desenvolve.}
# recusa-c6 | Ele recusa com ...c6
d4 d5 e4 c6 {Recusa: é a Caro-Kann.} Nc3 {Defende e4 e se desenvolve.}
# e5 | Ele devolve com ...e5
d4 d5 e4 dxe4 Nc3 e5 {Contra-ataca no centro.} Be3 {Defende d4 desenvolvendo.} / exd4 Qxd4 {Retoma: sem damas, você sai na frente no desenvolvimento.}
# f3-e3 | Ele devolve com ...e3
d4 d5 e4 dxe4 Nc3 Nf6 f3 e3 {Devolve o peão para não abrir a coluna f.} / Bxe3 {Retoma desenvolvendo.}
# bf5 | Contra ...Bf5
d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3 Bf5 {Bispo fora antes de ...e6.} Ne5 {Prepara g4 contra o bispo.} e6 g4 {Expulsa o bispo e ganha espaço.}
# bg4 | Contra ...Bg4
d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3 Bg4 {Crava o cavalo.} h3 {Pergunta ao bispo.} Bxf3 Qxf3 {Retoma mirando b7.} c6 Be3 {Defende d4 e prepara o roque grande.}
# c6 | Contra ...c6
d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3 c6 {Firme: controla d5.} / Bd3 {Desenvolve mirando h7.} Bg4 h3 {Pergunta ao bispo.}
`,
  francesa: `
# ~
e4 e6 d4 d5 e5 {Fecha o centro e ganha espaço: é o Avanço.} c5 c3 Nc6 Nf3 Qb6 Bd3 {Desenvolve mirando h7, mas deixa d4 na berlinda.}
# ~
e4 e6 d4 {Ocupa o centro: o que quase todos jogam.} d5 Nc3 {Defende e4 e mantém a tensão: o lance mais comum.} Bb4 e5 {Fecha o centro.} c5 a3 {Obriga o bispo a decidir.}
# ~
e4 e6 d4 d5 Nd2 {Defende e4 sem deixar a cravada em b4: é a Tarrasch.} c5 exd5 {Troca no centro.} Qxd5 Ngf3 {Defende d4 desenvolvendo.}
# ~
e4 e6 d4 d5 exd5 {Troca e abre o centro.} exd5 Nc3 {Ataca d5.}
# ~
e4 e6 d4 d5 Nc3 Nf6 Bg5 {Crava o cavalo.}
# kia | Contra o Ataque Índio do Rei
e4 e6 d3 {Evita a Francesa normal: quer Nd2, Ngf3 e g3.} d5 {Ocupe o centro.} Nd2 Nf6 {Desenvolve atacando e4.} Ngf3 c5 {Tome espaço na ala da dama.}
# avanco-a3 | Avanço com a3
e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 {Prepara b4.} / c4 {Trave b4: a casa b3 fica fraca.} Be2 Na5 {O cavalo vai para b3.}
# avanco-be2 | Avanço com Be2
e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 / Be2 {Desenvolve e prepara o roque.} cxd4 {Troca para fixar o alvo em d4.} cxd4 Nge7 {O cavalo vai para f5, contra d4.}
# winawer-ne2 | Winawer com Ne2
e4 e6 d4 d5 Nc3 Bb4 Ne2 {Evita os peões dobrados.} dxe4 {Tome o peão.} a3 Be7 {Guarde o bispo.} Nxe4 Nf6 {Desenvolve trocando o cavalo do centro.}
# winawer-exd5 | Winawer com exd5
e4 e6 d4 d5 Nc3 Bb4 exd5 {Troca no centro.} exd5 {Retoma e libera o bispo de c8.} Bd3 / Nc6 {Desenvolve atacando d4.}
# winawer-bd2 | Winawer com Bd2
e4 e6 d4 d5 Nc3 Bb4 e5 c5 Bd2 {Desfaz a cravada.} Ne7 {Desenvolve e prepara o roque.} / Nb5 Bxd2+ {Troca o bispo.} Qxd2 O-O {Rei seguro.}
# steinitz | Clássica com e5
e4 e6 d4 d5 Nc3 Nf6 e5 {Expulsa o cavalo: a resposta mais comum.} Nfd7 {Recua e prepara ...c5.} f4 c5 {Bata na base do centro.} Nf3 Nc6 {Mais pressão em d4.} Be3 / Be7 {Desenvolve e prepara o roque.}
# tarrasch-ngf3 | Tarrasch com Ngf3
e4 e6 d4 d5 Nd2 c5 Ngf3 {Desenvolve e deixa a troca para você.} / Nf6 {Ataca e4.} e5 Nfd7 {Recua e mira e5.} c3 Nc6 {Pressiona d4.}
# tarrasch-dxc5 | Tarrasch com dxc5
e4 e6 d4 d5 Nd2 c5 exd5 Qxd5 / dxc5 {Toma e simplifica.} Bxc5 {Retoma desenvolvendo.} Ngf3 Nf6 {Desenvolve e prepara o roque.}
# troca-nf3 | Troca com Nf3
e4 e6 d4 d5 exd5 exd5 Nf3 {Desenvolve: o mais comum.} / Nf6 {Desenvolve também: a posição é simétrica.} Bd3 Bd6 {O bispo mira h2.}
# troca-bd3 | Troca com Bd3
e4 e6 d4 d5 exd5 exd5 / Bd3 {Impede ...Bf5.} Nc6 {Ataca d4.} c3 Bd6 {Desenvolve mirando h2.}
# troca-c4 | Troca com c4
e4 e6 d4 d5 exd5 exd5 c4 {Ataca d5 e aceita um peão isolado.} / Nf6 {Defende d5.} Nc3 Bb4 {Crava o cavalo que ataca d5.}
`,
  escandinava: `
# ~
e4 d5 exd5 {Toma o peão: a resposta de sempre.} Qxd5 Nc3 {Ganha um tempo contra a dama.} Qa5 d4 {Ocupa o centro.} Nf6 Nf3 {Desenvolve.}
# ~
e4 d5 exd5 Nf6 d4 {Devolve o peão e toma o centro.} Nxd5 Nf3 {Desenvolve com calma.}
# e5 | Ele avança e5
e4 d5 / e5 {Foge da troca.} Bf5 {Bispo fora antes de ...e6: é uma Caro-Kann melhorada.} d4 e6 {Firma d5 com o bispo já do lado de fora.}
# nc3 | Ele defende com Nc3
e4 d5 Nc3 {Defende e4.} dxe4 {Tome.} Nxe4 / Nf6 {Desenvolve atacando o cavalo.} Nxf6+ exf6 {Retoma e abre o bispo de f8.}
# qxd5-nf3 | Nf3 em vez de Nc3
e4 d5 exd5 Qxd5 / Nf3 {Desenvolve sem atacar a dama.} Bg4 {Crava o cavalo.} Be2 Nc6 {Desenvolve e prepara o roque grande.}
# qxd5-d4 | d4 em vez de Nc3
e4 d5 exd5 Qxd5 / d4 {Ocupa o centro.} Nf6 {Desenvolve: a dama está bem em d5.} Nf3 Bg4 {Crava o cavalo que defende d4.}
# qa5-nf3 | ...Qa5 com Nf3 e Bc4
e4 d5 exd5 Qxd5 Nc3 Qa5 / Nf3 {Desenvolve antes de d4.} Nf6 {Controla e4 e d5.} Bc4 c6 {Dá uma saída à dama e controla d5.}
# qa5-bc4 | ...Qa5 com Bc4 cedo
e4 d5 exd5 Qxd5 Nc3 Qa5 / Bc4 {Mira f7.} Nf6 {Desenvolve.} d3 c6 {Dá uma saída à dama e controla d5.}
# qa5-d4-bc4 | ...Qa5 com d4 e Bc4
e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 / Bc4 {Mira f7.} c6 {Fecha a diagonal e dá uma saída à dama.} Bd2 Bf5 {Bispo fora antes de ...e6.}
# qa5-bd2 | ...Qa5 com Bd2
e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 / Bd2 {Prepara um ataque descoberto contra a dama.} c6 {Dá uma saída à dama.}
# nf6-c4 | ...Nf6: ele segura com c4
e4 d5 exd5 Nf6 c4 {Quer ficar com o peão.} c6 {Ofereça a troca para abrir o jogo.} / d4 cxd5 {Retoma: virou o Ataque Panov.} Nc3 e6 {Firma d5.}
# nf6-bb5 | ...Nf6: ele dá xeque
e4 d5 exd5 Nf6 / Bb5+ {Xeque para segurar o peão.} Bd7 {Cubra com o bispo.} Bc4 Bg4 {Ataca a dama e ganha tempo.} f3 Bf5 {O bispo acha outra diagonal.}
# nf6-d4-c4 | ...Nf6 com d4 e c4
e4 d5 exd5 Nf6 d4 Nxd5 c4 {Expulsa o cavalo.} / Nb6 {Recua atacando c4.} Nf3 g6 {O bispo vai para g7, contra d4.}
`,
  pirc: `
# ~
e4 d6 d4 {Ocupa o centro.} Nf6 Nc3 {Defende e4: o mais comum.} g6 f4 {Três peões no centro: é o Ataque Austríaco.}
# ~
e4 d6 d4 Nf6 Nc3 g6 Be3 {Prepara Qd2 e o roque grande.}
# ~
e4 d6 d4 Nf6 Nc3 g6 Nf3 {Desenvolve com calma: é a Clássica.} Bg7 Be2 {Prepara o roque.}
# ~
e4 g6 d4 {Ocupa o centro.} Bg7 Nc3 {Defende e4: o mais comum.} d6 Nf3 {Desenvolve com calma.}
# ~
e4 g6 d4 Bg7 Nc3 c6 f4 {Quer avançar e5.}
# bd3 | Pirc: ele defende com Bd3
e4 d6 d4 Nf6 / Bd3 {Defende e4 com o bispo.} e5 {Ocupe o centro agora.} c3 d5 {Abra o jogo: os peões dele estão no caminho.}
# f3 | Pirc: ele defende com f3
e4 d6 d4 Nf6 f3 {Defende e4 com o peão e tira f3 do cavalo.} / e5 {Ataca d4 na hora.} d5 Be7 {Desenvolve e prepara o roque.}
# bg5 | Pirc contra Bg5
e4 d6 d4 Nf6 Nc3 g6 Bg5 {Quer Qd2 e Bh6.} / Bg7 {Siga o plano.} Qd2 h6 {Pergunta ao bispo antes de Bh6.} Bh4 g5 {Expulsa o bispo.} Bg3 Nh5 {Vai trocar o bispo de g3.}
# classica-be3 | Pirc Clássica com Be3
e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 / Be3 {Prepara Qd2 e Bh6.} c6 {Prepara ...b5.} Qd2 b5 {Ganha espaço e ameaça ...b4.}
# classica-h3 | Pirc Clássica com h3
e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 h3 {Impede ...Bg4.} / O-O {Rei seguro.} Be3 c6 {Prepara ...b5.}
# moderna-nf3 | Moderna: Nf3 antes de Nc3
e4 g6 d4 Bg7 Nf3 {Desenvolve e guarda o peão c para depois.} d6 {Controla e5.} c3 / Nf6 {Ataca e4: virou uma Pirc.}
# moderna-c4 | Moderna com c4
e4 g6 d4 Bg7 c4 {Três peões no centro.} d6 {Controla e5.} Nc3 Nc6 {Ataca d4.} / Be3 e5 {Bata no centro.}
# moderna-be3 | Moderna com Be3
e4 g6 d4 Bg7 Nc3 d6 / Be3 {Prepara Qd2 e o roque grande: o mais comum.} a6 {Prepara ...b5.} Qd2 b5 {Ganha espaço antes do roque dele.}
# moderna-f4 | Moderna com f4
e4 g6 d4 Bg7 Nc3 d6 f4 {Quer avançar e5.} Nf6 {Entra na Pirc, atacando e4.} Nf3 O-O {Rei seguro.}
# gurg-nf3 | Gurgenidze com Nf3
e4 g6 d4 Bg7 Nc3 c6 Nf3 {Desenvolve em vez de avançar.} / d5 {Ataca e4.} h3 Nf6 {Mais pressão em e4.}
`,
  alekhine: `
# ~
e4 Nf6 e5 {Aceita o convite e persegue o cavalo.} Nd5 d4 {Ocupa o centro.} d6 Nf3 {Desenvolve com calma: é a Moderna.}
# ~
e4 Nf6 e5 Nd5 d4 d6 c4 {Persegue o cavalo de novo.} Nb6 f4 {Quatro peões no centro: ambicioso.}
# ~
e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 exd6 {Troca e fica com mais espaço.}
# nc3 | Ele defende com Nc3
e4 Nf6 Nc3 {Defende e4 em vez de avançar.} d5 {Ataca o centro.} exd5 / Nxd5 {Retoma com o cavalo no centro.} Bc4 Nb6 {Sai da troca atacando o bispo.}
# d3 | Ele defende com d3
e4 Nf6 d3 {Defende e4 com calma.} e5 {Tome a sua parte do centro.} / Nf3 Nc6 {Defende e5.}
# c4 | Ele persegue com c4 e c5
e4 Nf6 e5 Nd5 c4 {Persegue o cavalo na hora.} Nb6 {Recua atacando c4.} c5 Nd5 {Volta ao centro: os peões dele ficaram fracos.} Bc4 e6 {Firma o cavalo de d5.}
# nd5-nc3 | Ele troca com Nc3
e4 Nf6 e5 Nd5 Nc3 {Oferece a troca de cavalos.} / Nxc3 {Troque.} dxc3 d6 {Bata em e5.}
# exd6 | Ele troca em d6 logo
e4 Nf6 e5 Nd5 d4 d6 / exd6 {Troca antes de c4.} cxd6 {Retoma com o peão: sobra centro para você.} c4 Nb6 {Recua atacando c4.}
`,
  petrov: `
# ~
e4 e5 Nf3 {Ataca e5: a resposta de sempre.} Nf6 Nxe5 {Toma o peão: o caminho principal.} d6 Nf3 {Recua para a casa normal.} Nxe4 d4 {Ocupa o centro: o lance clássico.}
# ~
e4 e5 Nf3 Nf6 d4 {Abre o centro em vez de tomar.} Nxe4 Bd3 {Ataca o cavalo de e4.} d5 Nxe5 {Recupera o peão com o cavalo no centro.}
# nc3 | Ele joga Nc3
e4 e5 Nf3 Nf6 Nc3 {Defende e4 e convida para os Quatro Cavalos.} Nc6 {Defende e5.} Bb5 Nd4 {Ataca o bispo e oferece um peão: é a Rubinstein.} Ba4 / c6 {Prepara ...d6 e segura o centro.}
# bc4 | Ele joga Bc4
e4 e5 Nf3 Nf6 Bc4 {Oferece o peão de e4.} Nxe4 {Aceite.} Nc3 / Nxc3 {Troque o cavalo.} dxc3 f6 {Firma e5: ele tem jogo, você tem um peão a mais.}
# nc4 | Depois de ...d6, ele recua a c4
e4 e5 Nf3 Nf6 Nxe5 d6 Nc4 {Recuo raro: o cavalo olha para d6 e e3.} / Nxe4 {Recupera o peão.} d4 d5 {Ocupa o centro atacando o cavalo.}
# nd3 | Depois de ...d6, ele recua a d3
e4 e5 Nf3 Nf6 Nxe5 d6 Nd3 {Recuo moderno: tranca o próprio peão d.} / Nxe4 {Recupera o peão.} Qe2 Qe7 {Defende o cavalo sem medo da troca.}
# cochrane | Gambito Cochrane: ele entrega o cavalo
e4 e5 Nf3 Nf6 Nxe5 d6 Nxf7 {Entrega o cavalo por dois peões.} Kxf7 {Tome.} d4 / g6 {Abre a casa g7 para o rei.}
# nxe4-nc3 | Clássica com Nc3
e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Nc3 {Oferece a troca para se desenvolver rápido.} / Nxc3 {Troque.} dxc3 Be7 {Desenvolve e prepara o roque.} Be3 Nc6 {Desenvolve e controla d4.}
# nxe4-d3 | Clássica com d3
e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d3 {Expulsa o cavalo sem ambição.} / Nf6 {Recua.} d4 d5 {Posição simétrica e tranquila.}
# nxe4-qe2 | Clássica com Qe2
e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Qe2 {Crava o cavalo contra o rei.} / Qe7 {Defende o cavalo e propõe a troca de damas.} d3 Nf6 {Recua: as damas saem e o jogo fica calmo.}
# d4-dxe5 | d4 com dxe5
e4 e5 Nf3 Nf6 d4 Nxe4 / dxe5 {Toma e5.} d5 {Firma o cavalo de e4.} Nbd2 Nxd2 {Troque.} Bxd2 Be7 {Desenvolve e prepara o roque.}
# d4-bd3-dxe5 | d4 com Bd3 e dxe5
e4 e5 Nf3 Nf6 d4 Nxe4 Bd3 d5 / dxe5 {Toma com o peão.} Be7 {Desenvolve; o cavalo de e4 está bem apoiado.}
# nxe4-bd3 | Clássica com Bd3
e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Bd3 {Ataca o cavalo sem ocupar o centro.} / Nf6 {Recua: você já recuperou o peão.} O-O Be7 {Fecha a coluna e, e prepara o roque.}
`,
  philidor: `
# ~
e4 e5 Nf3 {Ataca e5: a resposta de sempre.} d6 d4 {Ataca e5 de novo: o lance principal.} Nf6 Nc3 {Defende e4.} Nbd7 Bc4 {Mira f7.} Be7 O-O {Roca: o mais natural.}
# ~
e4 e5 Nf3 d6 d4 exd4 Nxd4 {Retoma com o cavalo no centro.}
# bc4 | Ele joga Bc4 cedo
e4 e5 Nf3 d6 Bc4 {Mira f7 antes de d4.} Be7 {Impede Ng5 e prepara ...Nf6.} / d4 exd4 {Troca no centro.} Nxd4 Nf6 {Ataca e4 desenvolvendo.}
# nc3 | Ele joga Nc3 antes de d4
e4 e5 Nf3 d6 / Nc3 {Desenvolve antes de abrir o centro.} Nf6 {Desenvolve também.} d4 Nbd7 {Segura e5: é a Hanham.}
# hanham-dxe5 | Ele troca em e5
e4 e5 Nf3 d6 d4 Nf6 dxe5 {Toma e ataca o cavalo.} Nxe4 {Tome em e4.} Qd5 / Nc5 {O cavalo sai do ataque da dama.} Bg5 Be7 {Cubra e troque os bispos.}
# hanham-g4 | Hanham com g4
e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 g4 {Entrega um peão para abrir a coluna g.} / Nxg4 {Aceite.} Rg1 Ngf6 {Recua com um peão a mais e segura e5.}
# hanham-truque | Hanham: o truque em f7
e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 dxe5 {Prepara um sacrifício em f7.} dxe5 {Retome com o peão.} Bxf7+ {Entrega o bispo para caçar o rei.} / Kxf7 {Aceite.} Ng5+ Kg8 {Única casa boa: o rei escapa.} Ne6 Qe8 {Salva a dama; a torre de a8 pode cair.} Nxc7 Qg6 {Ataca g2 e e4: o contra-ataque vale a torre.}
# hanham-a4 | Hanham com a4
e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 / a4 {Impede ...b5.} O-O {Rei seguro.} O-O c6 {Controla d5 e abre c7 para a dama.}
# troca-qxd4 | Troca: ele retoma com a dama
e4 e5 Nf3 d6 d4 exd4 Qxd4 {Centraliza a dama.} / Nc6 {Ganhe tempo atacando a dama.} Bb5 Bd7 {Desfaz a cravada: a dama volta a estar atacada.} Bxc6 Bxc6 {Fica com o par de bispos.}
`,
  'dois-cavalos': `
# ~
e4 e5 Nf3 {Ataca e5.} Nc6 Bc4 {Mira f7: é a Italiana.} Nf6 Ng5 {Ataca f7 duas vezes.}
# ~
e4 e5 Nf3 Nc6 Bc4 Nf6 d4 {Abre o centro logo.} exd4 O-O {Oferece e4 para atacar na coluna e.}
# ~
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ {Dá xeque para salvar o bispo.} c6 dxc6 bxc6 Be2 {Recuo clássico.}
# d3 | Contra d3
e4 e5 Nf3 Nc6 Bc4 Nf6 d3 {Defende e4 com calma: o mais comum.} Be7 / O-O {Roca: a resposta mais comum.} O-O {Rei seguro.} Re1 d6 {Firma e5 e abre o bispo de c8.}
# d3-nc3 | Contra d3 e Nc3
e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 / Nc3 {Desenvolve antes de rocar.} d6 {Firma e5 e abre o bispo de c8.}
# nc3 | Ele defende com Nc3: o garfo
e4 e5 Nf3 Nc6 Bc4 Nf6 Nc3 {Defende e4, mas permite um truque.} Nxe4 {Entregue o cavalo por um instante.} Nxe4 d5 {Garfo de peão: ataca c4 e e4.} / Bd3 dxe4 {Recupera a peça.} Bxe4 Bd6 {Firma e5 e prepara o roque.}
# d4-e5 | d4 com e5
e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 e5 {Ataca o cavalo: a resposta mais comum.} d5 {Contra-ataca o bispo.} Bb5 Ne4 {O cavalo ocupa o centro.} Nxd4 / Bd7 {Desfaz a cravada em c6.}
# ng5-bd3 | Ng5 com Bd3
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 / Bd3 {Guarda e4 para o cavalo: a escolha mais comum.} Nd5 {Ameaça ...Qxg5 e centraliza.} Nf3 Bd6 {Defende e5.}
# ng5-qf3 | Ng5 com Qf3
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Qf3 {Defende o bispo por tática: depois de ...cxb5 vem Qxa8.} / Be7 {Desenvolva: a iniciativa vale mais que o peão.} Bxc6+ Nxc6 {Tome o bispo.} Qxc6+ Bd7 {Ganha tempo contra a dama.}
# ng5-d3 | Ng5 com d3
e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 d3 {Defende o bispo em vez de dar xeque.} h6 {Expulsa o cavalo.} Nf3 e4 {Avança atacando o cavalo de novo.} Qe2 Nxc4 {Troca o cavalo pelo bispo.}
`,
  'espanhola-pretas': `
# ~
e4 e5 Nf3 Nc6 Bb5 {Pressiona o defensor de e5: é a Espanhola.} Nf6 O-O {Deixa e4 no ar.} Nxe4 d4 {Abre o centro contra o rei no meio.} Nd6 Bxc6 {Troca e entra no Muro de Berlim.}
# ~
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 {Mantém a pressão: o mais comum.} Nf6 O-O {Roca: e4 está defendido por tática.} Be7 Re1 {Defende e4 de vez.} b5 Bb3 O-O c3 {Prepara d4 e permite o Marshall.}
# escocesa | Ele joga a Escocesa
e4 e5 Nf3 Nc6 d4 {Abre o centro: é a Escocesa.} exd4 {Troque.} Nxd4 Nf6 {Ataca e4.} Nxc6 bxc6 {Retoma e apoia ...d5.} e5 / Qe7 {Ataca e5.} Qe2 Nd5 {O cavalo vai para o centro.}
# italiana | Ele joga a Italiana
e4 e5 Nf3 Nc6 Bc4 {Mira f7: é a Italiana.} Nf6 {Ataca e4.} d3 Be7 {Desenvolve e prepara o roque.}
# quatro-cavalos | Ele joga Nc3
e4 e5 Nf3 Nc6 Nc3 {Vai para os Quatro Cavalos.} Nf6 {Ataca e4 desenvolvendo.} Bb5 Bb4 {Copia a cravada: sólido.}
# d3 | Berlim contra d3
e4 e5 Nf3 Nc6 Bb5 Nf6 d3 {Defende e4 e evita o Muro.} Bc5 / Bxc6 {Troca para depois atacar e5.} dxc6 {Retoma abrindo o bispo de c8.}
# d3-c3 | Berlim contra d3 e c3
e4 e5 Nf3 Nc6 Bb5 Nf6 d3 Bc5 / c3 {Prepara d4.} O-O {Rei seguro.} O-O d6 {Firma e5.}
# berlim-re1 | Berlim com Re1
e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 / Re1 {Recupera o peão sem riscos.} Nd6 {Recua atacando o bispo.} Nxe5 Be7 {Fecha a coluna e.} Bf1 Nxe5 {Simplifica.} Rxe5 O-O {Rei seguro: posição sólida.}
# berlim-dxe5 | Berlim: ele toma e5 antes
e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 dxe5 {Entrega o bispo por um instante.} / Nxb5 {Tome.} a4 Nbd4 {Devolva o cavalo do jeito certo.} Nxd4 d5 {Ocupa o centro.}
# troca | Variante da Troca
e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 {Troca para estragar os seus peões.} dxc6 {Retoma abrindo o bispo de c8.} O-O {Roca e agora sim ameaça e5.} Bg4 {Crava o cavalo que ataca e5.} h3 h5 {Deixa o bispo de isca: se ele tomar, a coluna h se abre.}
# troca-nxe5 | Troca: ele toma em e5
e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 / Nxe5 {Toma o peão, mas não fica com ele.} Qd4 {Ataca o cavalo e e4.} Nf3 Qxe4+ {Recupera o peão com xeque.}
# d3-fechada | Morphy com d3
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 d3 {Defende e4 sem rocar ainda.} / b5 {Expulsa o bispo.} Bb3 Bc5 {Bispo ativo, mirando f2.}
# be7-d3 | Fechada com d3
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 d3 {Jogo lento.} / b5 {Expulsa o bispo.} Bb3 d6 {Firma e5.}
# be7-bxc6 | Fechada: ele troca em c6
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Bxc6 {Troca atrasada: agora e5 parece solto.} / dxc6 {Retoma abrindo o bispo de c8.} d3 Nd7 {Defende e5.}
# anti-a4 | Anti-Marshall com a4
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O a4 {Evita o Marshall: a resposta mais comum.} / Bb7 {Desenvolve e defende a torre de a8.} d3 d6 {Firma e5.}
# anti-h3 | Anti-Marshall com h3
e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O / h3 {Evita o Marshall e impede ...Bg4.} Bb7 {Mira e4.} d3 d6 {Firma e5.}
`,
  'india-do-rei': `
# ~
d4 Nf6 c4 {Ganha espaço: o mais comum.} g6 Nc3 {Prepara e4.} Bg7 e4 {Toma o centro inteiro.} d6 Nf3 {Desenvolve: é a Clássica.} O-O Be2 {Prepara o roque.} e5 O-O {Roca e mantém a tensão no centro.}
# ~
d4 Nf6 c4 g6 g3 {Faz o próprio fianqueto: sólido.}
# ~
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 {Reforça e4 e prepara Be3 e Qd2: é a Sämisch.}
# ~
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 {Quatro peões no centro: ambicioso.}
# nf3 | Ele joga Nf3 e Bf4
d4 Nf6 Nf3 {Desenvolve antes de c4.} g6 {O mesmo plano serve.} Bf4 Bg7 {O bispo mira d4.} e3 / O-O {Rei seguro.} Be2 d6 {Controla e5 e prepara ...Nbd7.}
# averbakh | Ele joga Be2 e Bg5
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Be2 {Desenvolve sem mostrar o cavalo de g1.} O-O {Rei seguro.} Bg5 c5 {Bata no centro: ...e5 agora perderia um peão.} d5 e6 {Ataca d5.}
# makogonov | Ele joga h3
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 h3 {Controla g4 e prepara Be3.} O-O {Rei seguro.} Be3 / e5 {Bata no centro.} d5 a5 {Segura c5 para o cavalo.}
# petrosian | Clássica com d5
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 d5 {Fecha o centro antes de rocar.} a5 {Freia b4 e segura c5 para o cavalo.} / Bg5 h6 {Pergunta ao bispo.}
# gligoric | Clássica com Be3
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 Be3 {Mantém a tensão no centro.} / Ng4 {Ataca o bispo.} Bg5 f6 {Expulsa o bispo de novo.}
# troca | Clássica: ele troca em e5
d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 dxe5 {Troca e busca um final calmo.} / dxe5 {Retome.} Qxd8 Rxd8 {Retome com a torre.} Bg5 Re8 {Sai da cravada e defende e5.}
`,
  nimzo: `
# ~
d4 Nf6 c4 {Ganha espaço.} e6 Nc3 {Prepara e4 e permite a Nimzo.} Bb4 Qc2 {Evita os peões dobrados: é a Clássica.} O-O a3 {Pergunta ao bispo.}
# ~
d4 Nf6 c4 e6 Nc3 Bb4 e3 {Desenvolve com calma: o mais comum.} O-O Bd3 {Prepara o cavalo e o roque.} d5 Nf3 {Desenvolve e prepara o roque.}
# ~
d4 Nf6 c4 e6 Nc3 Bb4 a3 {Obriga você a decidir: é a Sämisch.}
# ~
d4 Nf6 c4 e6 Nc3 Bb4 f3 {Quer e4 com o centro inteiro.}
# nf3 | Ele evita a Nimzo com Nf3
d4 Nf6 c4 e6 Nf3 {Evita a cravada: a resposta mais comum.} d5 {Ocupe o centro: vira um Gambito da Dama Recusado.} Nc3 Be7 {Desenvolve e prepara o roque.}
# g3 | Ele joga a Catalã
d4 Nf6 c4 e6 g3 {Prepara Bg2: é a Catalã.} d5 {Ocupe o centro.} Bg2 Be7 {Desenvolve.} Nf3 O-O {Rei seguro.}
# tres-cavalos | Três Cavalos: Nf3
d4 Nf6 c4 e6 Nc3 Bb4 Nf3 {Desenvolve sem se preocupar com a cravada.} / O-O {Rei seguro.} e3 d5 {Ocupe o centro.}
# bg5 | Leningrado: Bg5
d4 Nf6 c4 e6 Nc3 Bb4 Bg5 {Crava o seu cavalo também.} h6 {Pergunta ao bispo.} Bh4 c5 {Bata no centro.}
# qc2-e4 | Clássica com e4
d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O / e4 {Toma o centro: hoje o mais comum.} d5 {Enfrente o centro na hora.} e5 Ne4 {O cavalo ocupa o centro.}
# qc2-nf3 | Clássica com Nf3
d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O / Nf3 {Desenvolve e guarda e4 para depois.} c5 {Bata em d4.} dxc5 Na6 {O cavalo retoma em c5.}
# e3-ne2 | Rubinstein com Ne2
d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Ne2 {Apoia c3 e prepara a3.} d5 {Ocupe o centro.} a3 / Be7 {Guarde o bispo: ele gastou lances.}
# e3-a3 | Rubinstein com a3
d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O a3 {Pergunta ao bispo.} Bxc3+ {Troque: os peões dele ficam dobrados.} bxc3 / c5 {Bata no centro.}
# e3-bd2 | Rubinstein com Bd2
d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O / Bd2 {Evita os peões dobrados.} d5 {Ocupe o centro.} Nf3 b6 {Prepara ...Bb7.}
# bd3-a3 | Rubinstein com Bd3 e a3
d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 a3 {Pergunta ao bispo: a resposta mais comum.} Bxc3+ {Troque.} bxc3 dxc4 {Tome em c4 para trocar os peões.} Bxc4 c5 {Bata em d4.}
# bd3-cxd5 | Rubinstein com cxd5
d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 / cxd5 {Define o centro.} exd5 {Retoma e libera o bispo de c8.} Ne2 Re8 {Controla e4.}
`,
  'india-da-dama': `
# ~
d4 Nf6 c4 {Ganha espaço.} e6 Nf3 {Evita a Nimzo: a resposta mais comum.} b6 g3 {O bispo de g2 vai disputar a diagonal.} Ba6 b3 {Defende c4.}
# ~
d4 Nf6 c4 e6 Nf3 b6 a3 {Impede ...Bb4 antes de Nc3.} Bb7 Nc3 {Prepara e4.} d5 cxd5 {Define o centro.}
# ~
d4 Nf6 c4 e6 Nf3 Bb4+ Bd2 {Cobre oferecendo a troca.} a5 g3 {Prepara Bg2.}
# nc3 | Ele joga Nc3: vire Nimzo
d4 Nf6 c4 e6 Nc3 {Prepara e4.} Bb4 {Crave o cavalo: é a Nimzo-Índia.} e3 b6 {Prepara ...Bb7, contra e4.}
# g3-cedo | Ele joga a Catalã
d4 Nf6 c4 e6 g3 {Prepara Bg2: é a Catalã.} d5 {Ocupe o centro.} Bg2 Be7 {Desenvolve e prepara o roque.}
# e3 | Índia da Dama contra e3
d4 Nf6 c4 e6 Nf3 b6 e3 {Desenvolve com calma.} Bb7 {Controla e4.} Bd3 d5 {Ocupe o centro.} / O-O Bd6 {Desenvolve mirando h2.}
# bf4 | Índia da Dama contra Bf4
d4 Nf6 c4 e6 Nf3 b6 Bf4 {Bispo fora antes de e3.} / Bb7 {Controla e4.} e3 Be7 {Desenvolve e prepara o roque.}
# b6-nc3 | Índia da Dama contra Nc3
d4 Nf6 c4 e6 Nf3 b6 Nc3 {Prepara e4.} Bb4 {Crave o cavalo.} e3 / Bb7 {Controla e4.}
# g3-qc2 | Fianqueto com Qc2
d4 Nf6 c4 e6 Nf3 b6 g3 Ba6 / Qc2 {Defende c4 e prepara e4.} c5 {Bata em d4.} d5 exd5 {Aceite o peão.} cxd5 Bb7 {Volta para atacar d5.}
# g3-nbd2 | Fianqueto com Nbd2
d4 Nf6 c4 e6 Nf3 b6 g3 Ba6 / Nbd2 {Defende c4 com o cavalo.} Bb7 {Volta: o cavalo em d2 já não apoia d5.} Bg2 c5 {Bata em d4.}
# g3-qa4 | Fianqueto com Qa4
d4 Nf6 c4 e6 Nf3 b6 g3 Ba6 Qa4 {Defende c4 de longe.} / Bb7 {Volta para a diagonal longa.} Bg2 c5 {Bata em d4.}
# g3-qb3 | Fianqueto com Qb3
d4 Nf6 c4 e6 Nf3 b6 g3 Ba6 Qb3 {Defende c4 com a dama.} / Nc6 {Desenvolve e ameaça ...Na5.} Nbd2 d5 {Ocupe o centro.}
# bogo | Bogo-Índia com ...Qe7
d4 Nf6 c4 e6 Nf3 Bb4+ Bd2 Qe7 / g3 {Prepara Bg2: o mais comum.} Nc6 {Prepara ...d6 e ...e5.} Bg2 Bxd2+ {Troque o bispo.} Nbxd2 d6 {Prepara ...e5.}
# bogo-nbd2 | Bogo-Índia com Nbd2
d4 Nf6 c4 e6 Nf3 Bb4+ Nbd2 {Cobre com o cavalo e quer o par de bispos.} b6 {Prepara ...Bb7.} a3 Bxd2+ {Troque.} / Bxd2 Bb7 {Controla e4.}
`,
  grunfeld: `
# ~
d4 Nf6 c4 {Ganha espaço.} g6 Nc3 {Prepara e4.} d5 cxd5 {Toma o peão: o mais comum.} Nxd5 e4 {Toma o centro atacando o cavalo.} Nxc3 bxc3 Bg7 Nf3 {Desenvolve e apoia d4.} c5 Rb1 {Sai da diagonal do seu bispo e mira b7.}
# ~
d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Bc4 {Mira f7 e deixa e2 para o cavalo.}
# ~
d4 Nf6 c4 g6 Nc3 d5 Bf4 {Bispo fora antes de e3.}
# ~
d4 Nf6 c4 g6 Nc3 d5 Nf3 {Desenvolve e mantém a tensão.} Bg7 Qb3 {Ataca d5: é a Russa.}
# g3 | Ele joga g3
d4 Nf6 c4 g6 g3 {Evita a Grünfeld normal.} / c6 {Prepara ...d5 com apoio.} Bg2 d5 {Ocupe o centro.} Nf3 Bg7 {Desenvolve e prepara o roque.}
# nf3 | Ele joga Nf3 antes de Nc3
d4 Nf6 c4 g6 Nf3 {Desenvolve antes de Nc3.} Bg7 {Siga o plano.} Nc3 d5 {Agora sim: a Grünfeld.}
# bg5 | Contra Bg5
d4 Nf6 c4 g6 Nc3 d5 Bg5 {Quer trocar o cavalo de f6.} Ne4 {Ataca o bispo e o cavalo.} / Bh4 Nxc3 {Troque.} bxc3 dxc4 {Tome o peão: ele vai gastar tempo.}
# e3 | Contra Nf3 e e3
d4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 e3 {Firma d4 com calma.} O-O {Rei seguro.} / Be2 c5 {Bata em d4.}
# nf3-cxd5 | Contra Nf3 e cxd5
d4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 cxd5 {Toma e prepara e4.} Nxd5 {Retoma com o cavalo.} e4 Nxc3 {Troque: voltou para a linha da Troca.}
# nf3-bg5 | Contra Nf3 e Bg5
d4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Bg5 {Quer trocar o defensor de d5.} / Ne4 {Ataca o bispo e o cavalo.} cxd5 Nxg5 {Troque o bispo.} Nxg5 e6 {Recupera d5 atacando o cavalo.}
# bd2 | Troca com Bd2
d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 / Bd2 {Quer retomar em c3 com o bispo.} Bg7 {Desenvolve atacando d4.} e4 Nb6 {Recua e mira d4 e c4.} Be3 O-O {Rei seguro.}
# troca-be3 | Troca com Be3
d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 / Be3 {Reforça d4 de antemão.} c5 {Bata em d4.} Qd2 Qa5 {Ataca c3.}
# troca-bb5 | Troca com Nf3 e Bb5+
d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 / Bb5+ {Xeque para atrapalhar a pressão em d4: hoje o mais comum.} Bd7 {Cubra com o bispo.} Bxd7+ Qxd7 {Retome com a dama.} O-O cxd4 {Abra a coluna c.} cxd4 Nc6 {Ataca d4.}
# troca-nf3-be3 | Troca com Nf3 e Be3
d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 / Be3 {Defende d4.} Qa5 {Ataca c3.} Qd2 Nc6 {Mais pressão em d4.}
`,
  'semi-eslava': `
# ~
d4 d5 c4 {Ataca d5: o mais comum.} c6 Nf3 {Desenvolve.} Nf6 Nc3 {Aumenta a pressão em d5.} e6 e3 {Defende c4 com o bispo.} Nbd7 Bd3 {Prepara e4.}
# ~
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 {Crava o cavalo.} h6 Bxf6 {Troca e evita complicações.}
# ~
d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 {Impede ...b5.} Bf5 e3 {Vai recuperar c4 com o bispo.}
# ~
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 Nbd7 e3 {Desenvolve: natural.}
# nf3 | Ele joga Nf3 sem c4
d4 d5 Nf3 {Desenvolve e segura c4.} Nf6 {Desenvolva também.} Bf4 c5 {Contra o Londres, bata em d4.} e3 Nc6 {Mais pressão em d4.}
# troca | Eslava, Variante da Troca
d4 d5 c4 c6 cxd5 {Troca e deixa a posição simétrica.} cxd5 {Retome.} Nc3 Nf6 {Defende d5.} / Bf4 Nc6 {Desenvolva igual, sem pressa.} e3 Bf5 {Bispo fora antes de ...e6.}
# nc3 | Ele joga Nc3 antes de Nf3
d4 d5 c4 c6 Nc3 {Pressiona d5.} Nf6 {Defende d5.} e3 e6 {Firma d5: vira a Semi-Eslava.}
# e3 | Eslava calma com e3
d4 d5 c4 c6 Nf3 Nf6 e3 {Defende c4 com calma.} Bf5 {Aproveite: o bispo sai antes de ...e6.} Nc3 e6 {Firma d5.} / Nh4 Bg6 {Deixe a troca acontecer em g6.}
# g3 | Eslava com g3
d4 d5 c4 c6 Nf3 Nf6 g3 {Prepara Bg2, sem defender c4.} dxc4 {Tome o peão.} Bg2 / Nbd7 {Prepara ...Nb6 para segurar c4.}
# semi-g3 | Semi-Eslava com g3
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 / g3 {Oferece c4 por atividade.} dxc4 {Aceite.} Bg2 b5 {Segura o peão.}
# semi-cxd5 | Semi-Eslava com cxd5
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 / cxd5 {Define o centro.} exd5 {Retoma e libera o bispo de c8.} Bg5 Be7 {Desfaz a cravada.}
# qc2 | Meran evitada: Qc2
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Qc2 {Evita a Meran: hoje o mais comum.} Bd6 {Desenvolve e prepara ...e5.} Bd3 / O-O {Rei seguro.}
# be2 | Meran evitada: Be2
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 / Be2 {Desenvolve sem pressa.} Bd6 {Desenvolve e prepara ...e5.} O-O O-O {Rei seguro.}
# eslava-e4 | Eslava: ele joga e4
d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e4 {Dá o peão pelo centro.} b5 {Segura c4.} e5 / Nd5 {O cavalo ocupa o centro.} a4 e6 {Firma d5.}
# eslava-e3 | Eslava: ele joga e3
d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e3 {Ataca c4 sem impedir ...b5.} / b5 {Segure o peão.} a4 b4 {Expulsa o cavalo.} Na2 e6 {Prepara ...c5.}
# eslava-ne5 | Eslava: ele joga Ne5
d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 Ne5 {Vai atrás de c4 e prepara f3: o mais comum.} e6 {Abre o bispo de f8.} f3 Bb4 {Crava o cavalo e controla e4.}
# antimoscou | Anti-Moscou: Bh4
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 h6 Bh4 {Mantém a cravada e oferece um peão.} / dxc4 {Aceite.} e4 g5 {Desfaz a cravada.} Bg3 b5 {Segura o peão de c4.}
# cambridge-cxd5 | ...Nbd7: ele troca em d5
d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 Nbd7 / cxd5 {Define o centro e evita ...Qa5.} exd5 {Retoma e libera o bispo de c8.} e3 Be7 {Desfaz a cravada.}
`,
  tarrasch: `
# ~
d4 d5 c4 {Ataca d5: é o Gambito da Dama.} e6 Nc3 {Aumenta a pressão em d5.} c5 cxd5 {Troca para isolar o seu peão.} exd5 Nf3 {Controla d4.} Nc6 g3 {O bispo de g2 vai pressionar d5.}
# ~
d4 d5 c4 e5 dxe5 d4 Nf3 {Ataca d4: o mais natural.}
# ~
d4 d5 c4 Nc6 Nc3 {Pressiona d5.}
# nf3 | Tarrasch contra Nf3
d4 d5 c4 e6 Nf3 {Desenvolve antes de Nc3.} c5 {O plano é o mesmo.} cxd5 exd5 {Aceite o peão isolado.} g3 Nc6 {Desenvolve e controla d4.} Bg2 Nf6 {Defende d5.}
# e3 | Tarrasch contra e3
d4 d5 c4 e6 Nc3 c5 e3 {Mantém a tensão com calma.} Nf6 {Desenvolve.} Nf3 Nc6 {Desenvolve e olha para d4.}
# dxc5 | Tarrasch: ele toma em c5
d4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 dxc5 {Toma o peão: a resposta mais comum.} d4 {Avança atacando o cavalo.} Na4 / Bxc5 {Tome: a peça volta logo.} Nxc5 Qa5+ {Xeque que ataca o cavalo.} Bd2 Qxc5 {Recupera a peça.}
# bg5 | Tarrasch contra Bg5
d4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 Bg5 {Ataca a sua dama.} Be7 {Cubra desenvolvendo.} Bxe7 Ngxe7 {Retome com o cavalo, que defende d5.}
# bf4 | Tarrasch contra Bf4
d4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 / Bf4 {Desenvolve e controla e5.} Nf6 {Defende d5.} e3 c4 {Avance: ganha espaço na ala da dama.}
# albin-e3 | Albin: ele erra com e3 | erro
d4 d5 c4 e5 dxe5 d4 e3 {Natural, mas é o erro da armadilha Lasker.} Bb4+ {Xeque.} Bd2 dxe3 {Deixe o bispo e tome em e3.} / Bxb4 exf2+ {Xeque: o rei não pode ficar.} Ke2 fxg1=N+ {Promova a cavalo, com xeque.}
# chigorin-cxd5 | Chigorin: ele toma em d5
d4 d5 c4 Nc6 cxd5 {Troca para atacar a dama.} Qxd5 {Retome.} e3 e5 {Bata em d4.} Nc3 Bb4 {Crava o cavalo: a dama fica no centro.}
# chigorin-nf3 | Chigorin contra Nf3
d4 d5 c4 Nc6 Nf3 {Defende d4.} Bg4 {Ataca o defensor de d4.} / cxd5 Bxf3 {Troque antes de retomar.} dxc6 Bxc6 {Retome com o bispo na diagonal longa.}
`,
  holandesa: `
# ~
d4 f5 g3 {Prepara Bg2, contra a diagonal longa: o mais comum.}
# ~
d4 f5 c4 {Ganha espaço antes de tudo.}
# ~
d4 f5 e4 {Entrega um peão por ataque: é o Gambito Staunton.}
# nf3 | Contra Nf3
d4 f5 Nf3 {Desenvolve sem mostrar o plano.} Nf6 {Controla e4.} / g3 g6 {Vai para o Leningrado.} Bg2 Bg7 {O bispo mira d4.}
# bg5 | Contra Bg5
d4 f5 Bg5 {Atrapalha ...Nf6. Não o persiga com ...h6 e ...g5: a diagonal do rei fica aberta.} / g6 {Prepara o bispo em g7.} Nd2 Bg7 {Desenvolve atacando d4.}
# nc3 | Contra Nc3
d4 f5 Nc3 {Quer jogar e4.} Nf6 {Controla e4.} / Bg5 d5 {Fecha a porta de e4.} Bxf6 exf6 {Retome e abra o bispo de f8.}
`,
  benoni: `
# ~
d4 Nf6 c4 {Ganha espaço: o mais comum.} c5 d5 {Avança e ganha espaço: o mais comum.} e6 Nc3 exd5 cxd5 d6 e4 {Toma o centro.} g6 Nf3 {Desenvolve com calma.}
# ~
d4 Nf6 c4 c5 d5 b5 cxb5 {Aceita o gambito.} a6 bxa6 {Fica com o peão.}
# ~
d4 Nf6 c4 e5 dxe5 {Toma o peão.} Ng4 e4 {Devolve o peão pelo centro.}
# nf3 | Ele joga Nf3 em vez de d5
d4 Nf6 c4 c5 Nf3 {Não avança: mantém a tensão.} / cxd4 {Troque.} Nxd4 e6 {Prepara ...d5 ou ...Bb4.}
# dxc5 | Ele toma em c5
d4 Nf6 c4 c5 dxc5 {Toma o peão, mas larga o centro.} e6 {O bispo vai recuperar c5.} / Nc3 Bxc5 {Recupera o peão desenvolvendo.}
# moderna-nf3 | Benoni Moderna com Nf3
d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 Nf3 {Desenvolve antes de e4.} g6 {Prepara o bispo em g7.} g3 / Bg7 {O bispo domina a diagonal longa.} Bg2 O-O {Rei seguro.}
# moderna-f4 | Benoni Moderna com f4
d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 f4 {Quer avançar e5: a linha mais agressiva.} Bg7 {Desenvolve.} Bb5+ / Nfd7 {Cubra com este cavalo: ...Nbd7 permite e5 com ataque.}
# benko-nf3 | Benko: ele não aceita
d4 Nf6 c4 c5 d5 b5 Nf3 {Recusa e se desenvolve.} / g6 {Prepara o bispo em g7.} cxb5 a6 {Ofereça o peão outra vez.}
# benko-qc2 | Benko com Qc2
d4 Nf6 c4 c5 d5 b5 / Qc2 {Recusa e prepara e4.} bxc4 {Tome o peão.} e4 d6 {Freia e5.}
# benko-e3 | Benko com e3
d4 Nf6 c4 c5 d5 b5 cxb5 a6 e3 {Segura b5 com o bispo: hoje o mais comum.} / g6 {Prepara o bispo em g7.} Nc3 Bg7 {O bispo mira c3 e b2.}
# benko-b6 | Benko com b6
d4 Nf6 c4 c5 d5 b5 cxb5 a6 b6 {Devolve o peão para fechar as linhas.} / Qxb6 {Retome.} Nc3 g6 {Prepara o bispo em g7.}
# budapeste-bf4 | Budapeste com Bf4
d4 Nf6 c4 e5 dxe5 Ng4 Bf4 {Defende e5.} / Nc6 {Ataca e5 de novo.} Nf3 Bb4+ {Xeque que ganha tempo.} Nbd2 Qe7 {Terceiro ataque a e5.}
# budapeste-nf3 | Budapeste com Nf3
d4 Nf6 c4 e5 dxe5 Ng4 Nf3 {Defende e5 com o cavalo.} / Bc5 {Ataca f2.} e3 Nc6 {Vai recuperar e5.}
# budapeste-d5 | Budapeste: ele avança d5
d4 Nf6 c4 e5 / d5 {Recusa o peão.} Bc5 {Bispo ativo, mirando f2.} Nc3 d6 {Firma e5.}
`,
  'contra-a-inglesa': `
# ~
c4 e5 Nc3 {Controla d5: o mais comum.} Nf6 Nf3 {Ataca e5.} Nc6 g3 {O bispo de g2 vai mirar d5.}
# ~
c4 e5 Nc3 Nf6 g3 {Prepara Bg2 antes de atacar e5.}
# ~
c4 e5 Nc3 Nc6 g3 {Prepara Bg2.}
# g3 | Ele joga g3 logo
c4 e5 g3 {Prepara Bg2 antes de Nc3.} Nf6 {Prepara ...d5.} Bg2 d5 {Abra o centro.} cxd5 Nxd5 {Retoma: é uma Siciliana com as cores trocadas.}
# nf3 | Ele joga Nf3 logo
c4 e5 Nf3 {Ataca e5 e provoca o avanço.} e4 {Avance atacando o cavalo.} / Nd4 Nc6 {Desafie o cavalo.}
# e3 | Quatro cavalos com e3
c4 e5 Nc3 Nf6 Nf3 Nc6 e3 {Prepara d4: a resposta mais comum.} Bb4 {Mira o cavalo de c3.} Qc2 O-O {Rei seguro.}
# d3 | Quatro cavalos com d3
c4 e5 Nc3 Nf6 Nf3 Nc6 d3 {Jogo calmo.} / d5 {Abra o centro.} cxd5 Nxd5 {Retoma com espaço de sobra.}
# e4 | Quatro cavalos com e4
c4 e5 Nc3 Nf6 Nf3 Nc6 e4 {Fecha o centro.} / Bb4 {Mira o cavalo de c3.} d3 d6 {Firma e5.}
# nc6-nf3 | ...Nc6 com Nf3
c4 e5 Nc3 Nc6 Nf3 {Ataca e5.} Nf6 {Volta para os Quatro Cavalos.}
# nc6-e3 | ...Nc6 com e3
c4 e5 Nc3 Nc6 / e3 {Prepara d4.} Nf6 {Desenvolve e olha para d5.}
`,
};

/* Nome de cada caminho quando a escolha é de quem treina e há mais de uma vertente adiante.
   O build falha se faltar algum. */
export const GALHOS = {
  italiana: { 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3': 'Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4': 'Gambito Evans', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4': 'Centro aberto', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3': 'Jogo calmo', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5': 'Ataque a f7', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3': 'Jogo calmo' },
  espanhola: { 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4': 'Principal', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6': 'Troca' },
  escocesa: { 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4': 'Escocesa', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4': 'Gambito Escocês' },
  'gambito-da-dama': { 'd4 d5 c4 e6 Nc3 Nf6 Bg5': 'Com a cravada', 'd4 d5 c4 e6 Nc3 Nf6 cxd5': 'Troca' },
  catala: { 'd4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3': 'Aberta' },
  reti: { Nf3: 'Réti', e4: 'Índio do Rei', 'Nf3 d5 c4': 'Com c4', 'Nf3 d5 g3': 'Com g3' },
  'contra-a-siciliana': { 'e4 c5 d4': 'Morra', 'e4 c5 c3': 'Alapin', 'e4 c5 Nc3': 'Fechada', 'e4 c5 Nf3': 'Com Bb5' },
  vienense: { 'e4 e5 Nc3 Nf6 f4': 'Gambito', 'e4 e5 Nc3 Nf6 Bc4': 'Com Bc4', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3': 'Principal', 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 d3': 'Com d3' },
  'quatro-cavalos': { 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5': 'Espanhola', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4': 'Escocesa' },
  'abertura-do-bispo': { 'e4 e5 Bc4 Nf6 d3': 'Jogo calmo', 'e4 e5 Bc4 Nf6 d4': 'Gambito Urusov' },
  'gambito-dinamarques': { 'e4 e5 d4 exd4 c3': 'Dinamarquês', 'e4 e5 d4 exd4 Qxd4': 'Jogo do Centro' },
  ponziani: { 'e4 e5 Nf3 Nc6 c3 Nf6 d4': 'Principal' },
  trompowsky: { 'd4 Nf6 Bg5': 'Trompowsky', 'd4 Nf6 Nf3': 'Torre' },
  siciliana: { 'e4 c5 Nf3 d6': 'Najdorf e Dragão', 'e4 c5 Nf3 Nc6': 'Sveshnikov', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6': 'Najdorf', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6': 'Dragão' },
  francesa: { 'e4 e6 d4 d5 Nc3 Bb4': 'Winawer', 'e4 e6 d4 d5 Nc3 Nf6': 'Clássica' },
  escandinava: { 'e4 d5 exd5 Qxd5': 'Com a dama', 'e4 d5 exd5 Nf6': 'Moderna', 'e4 d5 exd5 Qxd5 Nc3 Qa5': 'Principal' },
  pirc: { 'e4 d6': 'Pirc', 'e4 g6': 'Moderna', 'e4 g6 d4 Bg7 Nc3 d6': 'Moderna', 'e4 g6 d4 Bg7 Nc3 c6': 'Gurgenidze' },
  philidor: { 'e4 e5 Nf3 d6 d4 Nf6': 'Hanham', 'e4 e5 Nf3 d6 d4 exd4': 'Troca' },
  'espanhola-pretas': { 'e4 e5 Nf3 Nc6 Bb5 Nf6': 'Berlim', 'e4 e5 Nf3 Nc6 Bb5 a6': 'Com ...a6', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O': 'Marshall' },
  'india-da-dama': { 'd4 Nf6 c4 e6 Nf3 b6': 'Índia da Dama', 'd4 Nf6 c4 e6 Nf3 Bb4+': 'Bogo-Índia' },
  'semi-eslava': { 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6': 'Semi-Eslava', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4': 'Eslava', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 h6': 'Moscou', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 Nbd7': 'Cambridge Springs' },
  tarrasch: { 'd4 d5 c4 e6': 'Tarrasch', 'd4 d5 c4 e5': 'Albin', 'd4 d5 c4 Nc6': 'Chigorin' },
  benoni: { 'd4 Nf6 c4 c5': 'Benoni e Benko', 'd4 Nf6 c4 e5': 'Budapeste', 'd4 Nf6 c4 c5 d5 e6': 'Benoni Moderna', 'd4 Nf6 c4 c5 d5 b5': 'Gambito Benko' },
  'contra-a-inglesa': { 'c4 e5 Nc3 Nf6': 'Quatro Cavalos', 'c4 e5 Nc3 Nc6': 'Fechada' },
};
