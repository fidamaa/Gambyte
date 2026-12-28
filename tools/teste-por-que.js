// "Por quê?": a linha e as frases de um lance que deixa peça, com um motor de mentira. Rodar: node tools/teste-por-que.js
const assert = require('assert'), fs = require('fs'), path = require('path'), ler = f => fs.readFileSync(path.join(__dirname, '../js/modules', f), 'utf8');
const { PorQue, DNATreino: D, PGNParser: P } = new Function('window', 'document', 'localStorage', ler('pgn-parser.js') + ler('dna-treino.js') + ler('por-que.js') + '\nreturn { PorQue, DNATreino, PGNParser };')(
  { addEventListener() {} }, { addEventListener() {} }, { getItem: () => null, setItem() {} });
// motor de mentira: `linha` em ordem; cp do ponto de vista de quem fez o lance explicado
const motor = (fen, uci, linha, { resposta = '', cp = 500, cpResp = 380, treme = false } = {}) => {
  const f1 = P.boardToFen(D.aplicar(D.ler(fen), uci)), tab = {}; let st = D.ler(f1);
  linha.forEach((u, k) => { tab[P.boardToFen(st)] = [u, k % 2 ? cp : -cp]; st = D.aplicar(st, u); });
  tab[P.boardToFen(st)] = ['a1a1', linha.length % 2 ? cp : -cp];
  return async (f, so) => {
    let [u, v] = tab[f];
    if (f === f1 && resposta && (!so || so[0] === resposta)) [u, v] = [resposta, -cpResp];
    return { uci: u, cp: v, antes: { uci: treme && f !== f1 ? 'h1h2' : u, cp: v } };
  };
};
const textos = r => [r.abre, ...r.passos.map(x => x.texto), r.fecha];

(async () => {
  // O caso do dono: o bispo de g5 continua solto, e capturá-lo perde para o garfo
  const F = 'r2qk2r/1ppbnpp1/p2b3p/3R2B1/2B5/5N2/PPP1QPPP/2KR4 w kq - 0 1', L = ['h6g5', 'e5f7', 'h8h6', 'f7d8', 'a8d8'];
  let r = await PorQue.analisar(F, 'f3e5', motor(F, 'f3e5', L, { resposta: 'h8f8' }), 'h8f8');
  assert.deepEqual(textos(r), ['O bispo de g5 continua sem defesa.', 'Se hxg5, as pretas ficam com o bispo de g5.',
    'Vem Nxf7: o cavalo captura o peão de f7 e ataca a dama de d8 e a torre de h8.', 'As pretas jogam Rh6.', 'Depois, Nxd8: captura a dama de d8.',
    'As pretas jogam Rxd8 e capturam o cavalo de d8.', 'Nesta linha, as brancas ganham 4 pontos em peças. Por isso o motor não captura: prefere Rf8.']);
  assert.equal(r.resposta, 'h8f8'); assert.equal(r.passos[4].fen, P.boardToFen(L.reduce((s, u) => D.aplicar(s, u), D.aplicar(D.ler(F), 'f3e5'))));
  // a resposta do motor vale o mesmo que a captura: não diz que ele prefere outra
  assert(!/prefere/.test((await PorQue.analisar(F, 'f3e5', motor(F, 'f3e5', L, { resposta: 'h8f8', cpResp: 490 }), 'h8f8')).fecha));
  // Não mostra: nota baixa, ideia que muda de uma profundidade para a outra, material que não volta, busca interrompida
  assert.equal(await PorQue.analisar(F, 'f3e5', motor(F, 'f3e5', L, { cp: 60 })), null);
  assert.equal(await PorQue.analisar(F, 'f3e5', motor(F, 'f3e5', L, { treme: true })), null);
  assert.equal(await PorQue.analisar(F, 'f3e5', motor(F, 'f3e5', ['h6g5', 'a2a3', 'a6a5', 'a3a4', 'b7b6', 'b2b3', 'c7c6', 'c1b1', 'g5g4', 'b1b2'])), null);
  assert.equal(await PorQue.analisar(F, 'f3e5', async () => null), null);
  // Sacrifício de dama com mate (partida da Ópera)
  const O = '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16';
  r = await PorQue.analisar(O, 'b3b8', motor(O, 'b3b8', ['d7b8', 'd1d8'], { cp: 29999 }));
  assert.deepEqual(textos(r), ['A dama de b8 fica sem defesa.', 'Se Nxb8, as pretas ficam com a dama de b8.', 'Rd8#: xeque-mate.', '']);
  // Troca defendida e lance que não deixa nada: sem pergunta ao motor
  assert.deepEqual(PorQue.entregas('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'e4d5'), []);
  assert.deepEqual(PorQue.entregas(P.INITIAL_FEN, 'e2e4'), []);
  console.log('por quê: ok');
})().catch(e => { console.error(e); process.exit(1); });
