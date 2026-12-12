/* Aulas rápidas dos guias principais (/aprender/aula-<guia>): o mesmo formato
   da aula "Xadrez em 5 minutos" (campos explicados em tools/aula-basica.mjs).
   O artigo continua sendo o conteúdo completo; a aula mostra a ideia. */
export const RAPIDAS = [
  { guia: 'garfo', nome: 'Garfo', etapas: [
    { fala: '<b>Garfo</b> é atacar duas peças com uma só. Aqui o cavalo captura em c7 e ataca o rei e a torre ao mesmo tempo.', fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w q - 0 1', setas: 'd5c7', lances: 'Nxc7+', fim: { x: 'e8 a8', setas: 'c7e8 c7a8' } },
    { fala: 'É xeque, então o rei é obrigado a sair. Aí a <b>torre cai</b>. O adversário só tem um lance para resolver dois problemas.', fen: 'r3k3/ppN2ppp/8/8/8/8/PPP2PPP/4K3 b q - 0 1', lances: 'Kd7 Nxa8' },
    { fala: 'Para enxergar o garfo de cavalo, olhe as cores: os dois alvos ficam sempre em casas da <b>mesma cor</b>, e o cavalo ataca da cor oposta.', fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 w q - 0 1', marca: 'c7', x: 'e8 a8' },
    { fala: 'O <b>peão</b> também dá garfo. As pretas entregam o cavalo por um instante, e o peão avança atacando o bispo e o cavalo.', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 5 4', lances: 'Nxe4 Nxe4 d5', fim: { x: 'c4 e4', setas: 'd5c4 d5e4' } },
    { fala: 'A <b>dama</b> faz isso o tempo todo: dá xeque de um lado e ataca uma peça sem defesa do outro.', fen: 'rnbqkb1r/pp2pppp/3p1n2/2p5/4P3/2P2N2/PP1P1PPP/RNBQKB1R w KQkq - 1 4', lances: 'Be2 Nxe4 Qa4+', fim: { x: 'e8 e4', setas: 'a4e8 a4e4' } },
    { fala: 'Às vezes o garfo precisa de uma ajuda. A torre se entrega e <b>puxa o rei</b> para h8. O cavalo entra em f7 com xeque e leva a dama.', fen: '3q2k1/pp3pp1/8/4N3/8/8/PP3PP1/6KR w - - 0 1', setas: 'h1h8', lances: 'Rh8+ Kxh8 Nxf7+ Kg8 Nxd8' },
    { fala: 'Para não cair: antes de jogar, veja onde o cavalo adversário <b>pode pular</b>. Aqui o rei vai defender c7, e o garfo acabou.', fen: 'r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 b q - 0 1', x: 'c7', setas: 'd5c7', lances: 'Kd7', fim: { marca: 'c7' } },
  ] },
  { guia: 'cravada-e-espeto', nome: 'Cravada e espeto', etapas: [
    { fala: 'Com o peão em d6, a diagonal abriu. Agora o cavalo de c6 <b>não pode sair</b>: atrás dele está o rei. Isso é uma cravada.', fen: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', lances: 'd6', fim: { x: 'c6', setas: 'b5e8' } },
    { fala: 'Aqui, atrás do cavalo está a <b>dama</b>. Ele até pode sair, mas costuma custar a dama.', fen: 'rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 2 4', lances: 'Bg5', fim: { x: 'f6', setas: 'g5d8' } },
    { fala: 'Peça cravada não foge. Então <b>ataque de novo</b>, de preferência com um peão, e ela cai.', fen: '5rk1/pp4pp/2p5/3n4/8/1B6/PP2PPPP/3R2K1 w - - 0 1', x: 'd5', setas: 'b3g8', lances: 'e4 Kh8 exd5' },
    { fala: 'Para se livrar da cravada, <b>ponha uma peça no meio</b>, tire o rei ou a dama da linha, ou expulse quem está cravando.', fen: 'r1bqkbnr/ppp2ppp/2np4/1B2p3/4P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 1 4', setas: 'b5e8', lances: 'Bd7', fim: { marca: 'd7' } },
    { fala: 'Cuidado com a cravada na dama: ela pode ser quebrada. As brancas capturam um peão, o cavalo sai, a dama cai… e vem este <b>xeque</b>.', fen: 'r1bqkb1r/pppn1ppp/5n2/3p2B1/3P4/2N5/PP2PPPP/R2QKBNR w KQkq - 0 6', lances: 'Nxd5 Nxd5 Bxd8 Bb4+', fim: { x: 'e1', setas: 'b4e1' } },
    { fala: 'Só resta pôr a dama na frente. As pretas recuperam tudo e terminam com <b>uma peça a mais</b>.', fen: 'r1bBk2r/pppn1ppp/8/3n4/1b1P4/8/PP2PPPP/R2QKBNR w KQkq - 1 8', lances: 'Qd2 Bxd2+ Kxd2 Kxd8' },
    { fala: 'O <b>espeto</b> é o contrário: a peça mais valiosa está na frente. O rei sai do xeque, e a torre atrás dele cai.', fen: 'R7/P4k2/8/8/8/8/6K1/r7 w - - 0 1', lances: 'Rh8 Rxa7 Rh7+ Ke6 Rxa7' },
  ] },
  { guia: 'ataque-descoberto', nome: 'Ataque descoberto', etapas: [
    { fala: 'Entre a dama branca e a preta só existe o <b>bispo</b>. Quando ele sair, a dama branca ataca a preta.', fen: 'r1b1kbnr/pp3ppp/4p3/3pP3/3q4/3B4/PP3PPP/RNBQK2R w KQkq - 0 9', marca: 'd3', x: 'd4', setas: 'd1d4' },
    { fala: 'O bispo sai <b>dando xeque</b>. São duas ameaças num lance só: uma ao rei, outra à dama.', fen: 'r1b1kbnr/pp3ppp/4p3/3pP3/3q4/3B4/PP3PPP/RNBQK2R w KQkq - 0 9', lances: 'Bb5+', fim: { x: 'e8 d4', setas: 'b5e8 d1d4' } },
    { fala: 'Quem leva xeque não tem tempo de salvar a dama. As pretas respondem ao xeque, e a <b>dama cai</b>.', fen: 'r1b1kbnr/pp3ppp/4p3/1B1pP3/3q4/8/PP3PPP/RNBQK2R b KQkq - 1 9', lances: 'Bd7 Qxd4' },
    { fala: 'Quando é a peça de trás que dá o xeque, a da frente captura à vontade. O peão de b7 defende a dama, mas não pode recapturar: <b>é xeque</b>.', fen: '4k3/1p3pp1/2q5/4N3/8/8/5PPP/4R1K1 w - - 0 1', lances: 'Nxc6+', fim: { x: 'e8', setas: 'e1e8' } },
    { fala: 'O mais forte é o <b>xeque duplo</b>: duas peças dão xeque juntas. As brancas entregam a dama para chegar nele.', fen: 'rnb1kb1r/pp3ppp/2p5/4q3/4n3/3Q4/PPPB1PPP/2KR1BNR w kq - 0 9', lances: 'Qd8+ Kxd8 Bg5+', fim: { x: 'd8', setas: 'g5d8 d1d8' } },
    { fala: 'Contra dois xeques, <b>só o rei</b> pode responder. Aqui, para qualquer lado que ele vá, é mate.', fen: 'rnbk1b1r/pp3ppp/2p5/4q1B1/4n3/8/PPP2PPP/2KR1BNR b - - 1 10', lances: 'Kc7 Bd8# | Ke8 Rd8#' },
    { fala: 'Para encontrar: procure uma torre, um bispo ou a dama com <b>uma peça sua na frente</b>, apontando para algo valioso.', fen: '4k3/1p3pp1/2q5/4N3/8/8/5PPP/4R1K1 w - - 0 1', marca: 'e1 e5', x: 'e8', setas: 'e1e8' },
  ] },
  { guia: 'mates-basicos', nome: 'Mates básicos', etapas: [
    { fala: 'Com duas torres, faça a <b>escadinha</b>: uma segura a fileira, a outra dá xeque na de cima. O rei só pode recuar.', fen: '8/8/8/8/5k2/8/R7/1R5K w - - 0 1', lances: 'Ra3 Ke4 Rb4+ Kd5 Ra5+ Kc6' },
    { fala: 'O rei chegou perto da torre? Leve-a para o <b>outro lado</b> e continue subindo até a borda.', fen: '8/8/2k5/R7/1R6/8/8/7K w - - 0 1', x: 'b4', lances: 'Rh4 Kd6 Rh6+ Ke7 Ra7+ Kf8 Rh8#', fim: { x: 'f8', setas: 'h8f8' } },
    { fala: 'Com a dama, fique sempre a um <b>salto de cavalo</b> do rei e copie os passos dele. Ele vai sendo empurrado para a borda.', fen: '8/8/8/3k4/8/8/8/Q5K1 w - - 0 1', lances: 'Qf6 Ke4 Qd6 Kf5 Qe7 Kf4 Qe6 Kg5' },
    { fala: 'Na borda, pare de apertar. Com este lance o rei <b>não está em xeque e não tem para onde ir</b>: é afogamento, empate.', fen: '8/8/6Q1/8/8/7k/8/6K1 w - - 0 1', lances: 'Qg5', fim: { x: 'h3' } },
    { fala: 'O certo é deixar a dama onde está e <b>trazer o rei</b>. Quando ele chega, a dama dá o mate apoiada.', fen: '8/8/6Q1/8/8/7k/8/6K1 w - - 0 1', lances: 'Kf2 Kh4 Kf3 Kh3 Qh5#', fim: { x: 'h3', setas: 'h5h3' } },
    { fala: 'Com uma torre só, os reis precisam ficar <b>frente a frente</b> na borda. Aí a torre dá o xeque, e é mate.', fen: '3k4/8/3K4/8/8/8/8/7R w - - 0 1', marca: 'd6', lances: 'Rh8#', fim: { x: 'd8', setas: 'h8d8' } },
    { fala: 'Se a posição está quase pronta, <b>passe a vez</b> com a torre. O rei preto é obrigado a andar e acaba ficando de frente.', fen: '2k5/7R/3K4/8/8/8/8/8 w - - 0 1', lances: 'Rg7 Kb8 Kc6 Ka8 Kb6 Kb8 Rg8#', fim: { x: 'b8', setas: 'g8b8' } },
  ] },
  { guia: 'finais-de-rei-e-peao', nome: 'Finais de rei e peão', etapas: [
    { fala: 'O rei alcança o peão? Imagine um <b>quadrado</b> do peão até a última fileira. Aqui o rei está fora dele e chega tarde.', fen: '8/8/8/8/P4k2/8/8/7K w - - 0 1', marca: 'a4 e4 e8 a8', lances: 'a5 Ke5 a6 Kd6 a7 Kc7 a8=Q' },
    { fala: 'Na mesma posição, com a vez das pretas, o rei <b>entra no quadrado</b> e captura o peão.', fen: '8/8/8/8/P4k2/8/8/7K b - - 0 1', marca: 'a4 e4 e8 a8', lances: 'Ke5 a5 Kd6 a6 Kc7 a7 Kb7 a8=Q+ Kxa8' },
    { fala: 'Reis frente a frente: é a <b>oposição</b>. Quem tem de jogar precisa ceder. O rei preto sai da frente, e o branco entra.', fen: '8/3k4/8/3K4/3P4/8/8/8 b - - 0 1', marca: 'd5 d7', lances: 'Ke7 Kc6', fim: { marca: 'c6' } },
    { fala: 'O rei vai <b>na frente</b> do peão e abre o caminho. Só depois o peão anda.', fen: '8/4k3/2K5/8/3P4/8/8/8 b - - 0 1', lances: 'Kd8 Kd6 Kc8 Ke7 Kc7 d5 Kc8 d6 Kb7 d7 Kc7 d8=Q+' },
    { fala: 'Com a vez das brancas, o preto se defende ficando de frente. No fim, o rei preto não tem lance: <b>empate</b>.', fen: '8/3k4/8/3K4/3P4/8/8/8 w - - 0 1', lances: 'Ke5 Ke7 d5 Kd7 d6 Kd8 Ke6 Ke8 d7+ Kd8 Kd6', fim: { x: 'd8' } },
    { fala: 'Guarde este atalho: rei na <b>sexta fileira</b>, na frente do peão, ganha. Não importa de quem é a vez.', fen: '3k4/8/3K4/3P4/8/8/8/8 w - - 0 1', marca: 'd6', lances: 'Ke6 Ke8 d6 Kd8 d7 Kc7 Ke7' },
    { fala: 'A exceção é o <b>peão da ponta</b>. Se o rei que defende chega ao canto, é empate.', fen: '1k6/8/K7/P7/8/8/8/8 w - - 0 1', marca: 'a8', lances: 'Kb6 Ka8 a6 Kb8 a7+ Ka8 Ka6', fim: { x: 'a8' } },
  ] },
  { guia: 'abertura-italiana', nome: 'Abertura Italiana', etapas: [
    { fala: 'A Italiana começa assim: peão no centro, cavalo e <b>bispo em c4</b>. O bispo mira f7, a casa mais fraca das pretas no começo.', lances: 'e4 e5 Nf3 Nc6 Bc4', fim: { x: 'f7', setas: 'c4f7' } },
    { fala: 'As pretas trazem o bispo. O lance <b>c3</b> parece tímido, mas prepara d4: dois peões no centro.', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', lances: 'Bc5 c3 Nf6', fim: { marca: 'd4', setas: 'd2d4' } },
    { fala: 'O plano direto é <b>d4 já</b>. As brancas dominam o centro, e as pretas respondem com xeque para atacar o peão de e4.', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5', lances: 'd4 exd4 cxd4 Bb4+', fim: { marca: 'd4 e4', setas: 'b4e1' } },
    { fala: 'O plano calmo é <b>d3</b>, seguido do roque. Nada se troca, e você joga com a posição firme. É o melhor para começar.', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 1 5', lances: 'd3 d6 O-O O-O' },
    { fala: 'Se as pretas trazem o cavalo antes do bispo, existe este salto: <b>cavalo e bispo</b> atacam f7 juntos.', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', lances: 'Nf6 Ng5', fim: { x: 'f7', setas: 'c4f7 g5f7' } },
    { fala: 'A boa defesa é <b>fechar a diagonal</b> com o peão e, depois da troca, atacar o bispo com o cavalo.', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R b KQkq - 5 4', lances: 'd5 exd5 Na5', fim: { x: 'c4', setas: 'a5c4' } },
    { fala: 'Recapturar com o cavalo é arriscado. O outro cavalo se entrega em f7 e <b>puxa o rei</b> para o meio do tabuleiro.', fen: 'r1bqkb1r/ppp2ppp/2n2n2/3Pp1N1/2B5/8/PPPP1PPP/RNBQK2R b KQkq - 0 5', lances: 'Nxd5 Nxf7 Kxf7 Qf3+ Ke6', fim: { x: 'e6' } },
  ] },
];
