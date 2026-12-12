/* Aulas ao vivo do "Xadrez em 5 minutos" (/aprender/xadrez-em-5-minutos).
   Cada aula tem etapas; cada etapa é uma posição pronta em que o tabuleiro
   joga sozinho enquanto o texto explica. O build confere todos os lances.
     fala    o que o treinador diz (aceita <b>)
     fen     posição; sem ela, a inicial
     lances  em SAN, jogados em sequência; "|" volta à posição da etapa
     marca / x / setas   antes do primeiro lance (casas verdes, vermelhas, setas)
     fim     { marca, x, setas } depois do último lance
     livre   peças soltas, sem rei: as brancas jogam várias vezes seguidas */
// o bispo tira f8 do rei preto: ele só tem g8 e h8
const CANTO = '7k/8/6K1/8/P7/B7/8/8 w - - 0 1';
const PERTO = '7k/8/5K2/6Q1/8/8/8/8 w - - 0 1';

export const AULAS = [
  { id: 'tabuleiro', nome: 'O tabuleiro', etapas: [
    { fala: 'Este é o tabuleiro. São <b>64 casas</b> e <b>16 peças</b> para cada lado: as brancas embaixo, as pretas em cima.' },
    { fala: 'Para montar certo, confira duas coisas: a casa do canto à sua direita é <b>clara</b>, e cada dama começa na casa da <b>cor dela</b>.', marca: 'h1 d1 d8' },
    { fala: 'As <b>brancas começam</b>. Depois, é um lance de cada vez: brancas, pretas, brancas, pretas.', lances: 'e4 e5 Nf3 Nc6' },
    { fala: 'O objetivo é atacar o <b>rei</b> adversário de um jeito que ele não consiga escapar. Para chegar lá, primeiro veja como cada peça anda.', x: 'e8' },
  ] },
  { id: 'pecas', nome: 'Como as peças andam', etapas: [
    { fala: 'A <b>torre</b> anda em linha reta: para a frente, para trás e para os lados, quantas casas quiser.', livre: 1, fen: '8/8/8/8/8/2R5/8/8 w - - 0 1', marca: 'c1 c2 c4 c5 c6 c7 c8 a3 b3 d3 e3 f3 g3 h3', lances: 'Rc8 Rh8 Rh3 Rc3' },
    { fala: 'O <b>bispo</b> anda na diagonal, quantas casas quiser. Ele nunca sai da cor em que começou.', livre: 1, fen: '8/8/8/8/8/3B4/8/8 w - - 0 1', marca: 'b1 c2 e2 f1 c4 b5 a6 e4 f5 g6 h7', lances: 'Bh7 Bg8 Ba2 Bb1 Bd3' },
    { fala: 'A <b>dama</b> junta as duas: anda reto como a torre e na diagonal como o bispo. É a peça mais forte.', livre: 1, fen: '8/8/8/8/3Q4/8/8/8 w - - 0 1', marca: 'd1 d2 d3 d5 d6 d7 d8 a4 b4 c4 e4 f4 g4 h4 a1 b2 c3 e5 f6 g7 h8 a7 b6 c5 e3 f2 g1', lances: 'Qd8 Qh4 Qa4 Qd4' },
    { fala: 'O <b>rei</b> vai para qualquer lado, mas só <b>uma casa</b> por vez. É a peça mais importante do jogo.', livre: 1, fen: '8/8/8/8/4K3/8/8/8 w - - 0 1', marca: 'd3 e3 f3 d4 f4 d5 e5 f5', lances: 'Ke5 Kf5 Kf4 Ke4' },
    { fala: 'O <b>cavalo</b> anda em L: duas casas para um lado e uma para o outro.', livre: 1, fen: '8/8/8/8/3N4/8/8/8 w - - 0 1', marca: 'b3 b5 c2 c6 e2 e6 f3 f5', setas: 'd4f5', lances: 'Nf5 Ne7 Nc6 Nd4' },
    { fala: 'Ele também é a única peça que <b>pula por cima</b> das outras. Aqui ele está cercado e sai do mesmo jeito.', livre: 1, fen: '8/8/8/2PPP3/2PNP3/2PPP3/8/8 w - - 0 1', lances: 'Nf5 Nd4 Nb3 Nd4' },
    { fala: 'O <b>peão</b> só anda para a frente, uma casa por vez. No primeiro lance dele, pode andar <b>duas</b>. Nunca volta.', livre: 1, fen: '8/8/8/8/8/8/4P3/8 w - - 0 1', marca: 'e3 e4', lances: 'e4 e5 e6 | e3 e4 e5' },
  ] },
  { id: 'captura', nome: 'Capturar', etapas: [
    { fala: 'Para capturar, a peça vai até a casa da adversária, que <b>sai do jogo</b>.', livre: 1, fen: '8/8/8/8/3P4/8/8/3R2n1 w - - 0 1', x: 'g1', setas: 'd1g1', lances: 'Rxg1' },
    { fala: 'Peça da sua cor <b>bloqueia o caminho</b>. Esta torre sobe só até a casa antes do peão.', livre: 1, fen: '8/8/8/8/3P4/8/8/3R4 w - - 0 1', marca: 'd2 d3', x: 'd4', lances: 'Rd3 Rd1' },
    { fala: 'O peão é diferente: ele anda para a frente, mas <b>captura na diagonal</b>.', livre: 1, fen: '8/8/3n4/2P5/8/8/8/8 w - - 0 1', x: 'd6', setas: 'c5d6', lances: 'cxd6' },
    { fala: 'Com uma peça bem na frente, o peão <b>fica parado</b>. Ele não captura para a frente.', livre: 1, fen: '8/8/8/4p3/4P3/8/8/8 w - - 0 1', x: 'e5' },
    { fala: 'Cada peça tem um valor: peão <b>1</b>, cavalo <b>3</b>, bispo <b>3</b>, torre <b>5</b> e dama <b>9</b>. O rei não tem preço.', livre: 1, fen: '8/8/8/8/1P1N1B2/8/2R2Q2/8 w - - 0 1' },
    { fala: 'Use isso nas trocas. O cavalo captura a torre e o peão captura o cavalo: você ganhou <b>5</b> e entregou <b>3</b>. Bom negócio.', fen: '6k1/5p2/6r1/4N3/8/8/7Q/7K w - - 0 1', setas: 'e5g6', lances: 'Nxg6 fxg6' },
  ] },
  { id: 'xeque', nome: 'Xeque', etapas: [
    { fala: 'Quando uma peça ataca o rei, é <b>xeque</b>. Quem leva xeque é obrigado a sair dele.', fen: 'r5k1/8/8/8/8/8/3P1P2/4K3 b - - 0 1', lances: 'Re8+', fim: { x: 'e1', setas: 'e8e1' } },
    { fala: 'Há três saídas. A primeira é <b>fugir</b> com o rei para uma casa segura.', fen: '4r1k1/8/8/8/8/8/3P1P2/4K3 w - - 0 1', marca: 'd1 f1', lances: 'Kf1' },
    { fala: 'A segunda é <b>pôr uma peça na frente</b> e fechar o caminho.', fen: '4r1k1/8/8/8/8/3B4/3P1P2/4K3 w - - 0 1', marca: 'e2', setas: 'd3e2', lances: 'Be2' },
    { fala: 'A terceira é <b>capturar</b> a peça que dá o xeque.', fen: '4r1k1/8/8/8/B7/8/3P1P2/4K3 w - - 0 1', x: 'e8', setas: 'a4e8', lances: 'Bxe8' },
  ] },
  { id: 'mate', nome: 'Xeque-mate', etapas: [
    { fala: 'Se nenhuma das três saídas funciona, é <b>xeque-mate</b> e o jogo acaba. Aqui os próprios peões prendem o rei.', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', setas: 'e1e8', lances: 'Re8#', fim: { x: 'g8', setas: 'e8g8' } },
    { fala: 'Mate com a dama: ela encosta no rei, e o rei branco <b>protege a dama</b>. O rei preto não pode capturar nem fugir.', fen: PERTO, setas: 'g5g7', lances: 'Qg7#', fim: { x: 'h8', setas: 'f6g7' } },
    { fala: 'Mate com duas torres: uma fecha a fileira, a outra dá xeque. Elas sobem como numa <b>escada</b> até a borda.', fen: '8/8/8/5k2/R7/1R6/8/6K1 w - - 0 1', lances: 'Rb5+ Kf6 Ra6+ Kf7 Rb7+ Kf8 Ra8#', fim: { x: 'f8', setas: 'a8f8' } },
  ] },
  { id: 'promocao', nome: 'Promoção', etapas: [
    { fala: 'Para promover, o peão precisa avançar até a <b>última fileira</b>. Aqui o rei preto está preso no canto e só vai e volta, enquanto o peão sobe.', fen: CANTO, marca: 'a8', lances: 'a5 Kg8 a6 Kh8 a7 Kg8', fim: { marca: 'a8', setas: 'a7a8' } },
    { fala: 'Chegou! O peão sai e entra uma <b>dama</b> no lugar dele, na hora. Neste caso já é xeque-mate.', fen: '6k1/P7/6K1/8/8/B7/8/8 w - - 0 1', marca: 'a8', lances: 'a8=Q#', fim: { x: 'g8', setas: 'a8g8' } },
    { fala: 'Quem promove <b>escolhe a peça</b>: dama, torre, bispo ou cavalo. Só não pode virar rei nem continuar peão.', livre: 1, fen: '8/1P6/8/8/8/8/8/8 w - - 0 1', marca: 'b8', lances: 'b8=Q | b8=R | b8=B | b8=N' },
    { fala: 'Quase sempre é a <b>dama</b>, a mais forte. O peão também pode promover <b>capturando</b> na diagonal.', fen: '1r4k1/P4ppp/8/8/8/8/5PPP/6K1 w - - 0 1', x: 'b8', setas: 'a7b8', lances: 'axb8=Q#', fim: { x: 'g8', setas: 'b8g8' } },
    { fala: 'Às vezes o <b>cavalo</b> é melhor. Ele nasce dando xeque e atacando a dama ao mesmo tempo. O rei sai, e a dama cai.', fen: '8/3q1P1k/8/8/8/8/6P1/6K1 w - - 0 1', setas: 'f7f8', lances: 'f8=N+ Kg7 Nxd7' },
    { fala: 'E a <b>torre</b>? Com a dama, o rei preto ficaria sem nenhum lance, e isso é empate. Com a torre ele ainda anda, e leva o mate.', fen: '8/5P1k/5K2/8/8/8/8/8 w - - 0 1', lances: 'f8=Q | f8=R Kh6 Rh8#', fim: { x: 'h6', setas: 'h8h6' } },
  ] },
  { id: 'roque', nome: 'Roque', etapas: [
    { fala: 'O roque guarda o rei e traz a torre para o jogo num lance só. O rei anda <b>duas casas</b> na direção da torre, e ela passa para o outro lado dele.', fen: '4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', marca: 'g1 c1', lances: 'O-O | O-O-O' },
    { fala: 'Só vale se o rei e a torre <b>ainda não se mexeram</b> e não há peça entre eles.', fen: '4k3/8/8/8/8/5N2/5PPP/4K2R w K - 0 1', lances: 'O-O' },
    { fala: 'O rei também não pode estar em xeque nem <b>passar por casa atacada</b>. A torre preta fecha este lado; do outro, pode.', fen: '4kr2/8/8/8/8/8/8/R3K2R w KQ - 0 1', x: 'f1', setas: 'f8f1', lances: 'O-O-O' },
  ] },
  { id: 'en-passant', nome: 'En passant', etapas: [
    { fala: 'O peão preto anda <b>duas casas</b> e para ao lado do branco. O branco pode capturá-lo como se ele tivesse andado uma só.', fen: '4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1', lances: 'd5 exd6' },
    { fala: 'Só vale <b>no lance seguinte</b>. Se você jogar outra coisa antes, perde a chance.', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', marca: 'd6', x: 'd5', setas: 'e5d6' },
  ] },
  { id: 'empate', nome: 'Quando empata', etapas: [
    { fala: 'Cuidado com o <b>afogamento</b>: o rei não está em xeque, mas não tem nenhum lance. É empate, mesmo com uma dama a mais.', fen: PERTO, lances: 'Qg6', fim: { x: 'g8 g7 h7' } },
    { fala: 'Na mesma posição, uma casa adiante, a dama dá <b>xeque-mate</b>. Antes de jogar, veja se o rei ainda tem para onde ir.', fen: PERTO, lances: 'Qg7#', fim: { x: 'h8' } },
    { fala: 'Também empata quando sobram só os reis, quando a posição se repete <b>3 vezes</b>, depois de <b>50 lances</b> de cada lado sem captura nem lance de peão, ou por acordo.', fen: '8/8/4k3/8/8/3K4/8/8 w - - 0 1', lances: 'Kd4 Kd6 Kc4 Kc6' },
  ] },
  { id: 'garfo', nome: 'Garfo', etapas: [
    { fala: 'Agora, os golpes que ganham peças. No <b>garfo</b>, uma peça ataca duas ao mesmo tempo.', fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', setas: 'b5c7', lances: 'Nc7+', fim: { x: 'a8 e8', setas: 'c7a8 c7e8' } },
    { fala: 'O rei é obrigado a sair do xeque, e o cavalo <b>captura a torre</b>.', fen: 'r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1', lances: 'Kd7 Nxa8' },
    { fala: 'Qualquer peça faz garfo, até o <b>peão</b>. Ele ataca as duas diagonais: uma peça foge, a outra cai.', fen: '6k1/8/8/2r1r3/8/8/3P1PPP/5RK1 w - - 0 1', lances: 'd4 Re7 dxc5' },
  ] },
  { id: 'cravada', nome: 'Cravada e espeto', etapas: [
    { fala: 'Na <b>cravada</b>, a peça não pode sair porque atrás dela está algo mais importante. Se este cavalo sair, o rei fica em xeque.', fen: '4k3/8/2n5/8/3P4/8/8/4KB2 w - - 0 1', lances: 'Bb5', fim: { x: 'c6', setas: 'b5e8' } },
    { fala: 'Peça cravada é alvo parado. Ataque de novo, com uma <b>peça que vale menos</b>, e ganhe o cavalo.', fen: '4k3/8/2n5/1B6/3P4/8/8/4K3 w - - 0 1', setas: 'd4d5', lances: 'd5 Kd8 dxc6' },
    { fala: 'O <b>espeto</b> é o contrário: a peça mais importante está na frente. O rei sai do xeque e deixa a dama para trás.', fen: '4q3/8/8/4k3/8/8/6K1/R7 w - - 0 1', setas: 'a1e1', lances: 'Re1+ Kd6 Rxe8' },
  ] },
  { id: 'descoberto', nome: 'Ataque descoberto', etapas: [
    { fala: 'No <b>ataque descoberto</b>, uma peça sai da frente e abre o caminho de outra. O bispo sai, a torre dá xeque e o bispo ataca a dama.', fen: '4k3/8/q7/8/4B3/8/8/1K2R3 w - - 0 1', setas: 'e4d3', lances: 'Bd3+', fim: { x: 'e8 a6', setas: 'e1e8 d3a6' } },
    { fala: 'São <b>duas ameaças num lance só</b>. O rei precisa sair do xeque, e a dama fica para o bispo.', fen: '4k3/8/q7/8/8/3B4/8/1K2R3 b - - 0 1', lances: 'Kd8 Bxa6' },
  ] },
  { id: 'comeco', nome: 'Para começar bem', etapas: [
    { fala: 'Três passos para o começo: um peão no <b>centro</b>, <b>cavalos e bispos</b> para fora, e <b>roque</b> para proteger o rei.', marca: 'd4 d5 e4 e5', lances: 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O' },
    { fala: 'Cuidado com o <b>mate do pastor</b>. Dama e bispo miram a casa ao lado do rei, que só ele defende.', lances: 'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', fim: { x: 'e8', setas: 'c4f7' } },
    { fala: 'A defesa é simples: <b>feche o caminho</b> com o peão. Se a dama insistir, o cavalo entra na frente.', lances: 'e4 e5 Bc4 Nc6 Qh5 g6 Qf3 Nf6' },
    { fala: 'Pronto, você já sabe jogar! Agora é praticar: comece contra o bot no <b>nível mais fácil</b>.' },
  ] },
];
