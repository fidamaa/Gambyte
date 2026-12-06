// Teste das regras do diagnóstico do plano de treino (js/modules/dna-treino.js).
// Rodar: node tools/teste-dna-treino.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ler = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
global.PGNParser = eval(ler('js/modules/pgn-parser.js') + ';PGNParser');
const T = eval(ler('js/modules/dna-treino.js') + ';DNATreino');
const P = global.PGNParser;
const depois = (fen, uci) => P.boardToFen(P.applyMoveUCI(P.fenToBoard(fen), uci));
const lance = (fen, j, extra) => Object.assign({ color: fen.split(' ')[1] === 'w' ? 'white' : 'black', playedMoveUCI: j, fenAfter: depois(fen, j) }, extra);
let n = 0;
const caso = (nome, f) => { f(); n++; console.log('ok', nome); };

caso('troca equilibrada não é perda', () => {
  const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
  assert.strictEqual(T.saldoNaLinha(fen, ['e4d5', 'd8d5', 'b1c3'], true).perda, 0);
});
caso('peça pendurada perdida é perda', () => {
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2';
  assert.strictEqual(T.saldoNaLinha(fen, ['f3d4', 'e5d4', 'd2d3'], true).perda, 300);
});
caso('cavalo levado para casa atacada por peão: pecas/moveu', () => {
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2';
  const m = lance(fen, 'f3d4', { pvDepois: ['e5d4', 'd2d3', 'b8c6'], bestMoveUCI: 'b1c3', bestEval: 30, evalBefore: 30, evalAfter: -300 });
  assert.deepStrictEqual(T.causaDe(m, fen), ['pecas', 'moveu']);
});
caso('garfo de cavalo no rei e na dama', () => {
  const st = P.fenToBoard('4k3/8/8/8/3n4/8/8/2Q3K1 b - - 0 1');
  assert.strictEqual(T.golpeDaResposta(st, 'd4e2', true), 'garfo');
});
caso('garfo com a peça que pode ser capturada não é garfo', () => {
  // a dama "garfa" rei e torre em d8, mas a torre de a8 a captura
  const st = P.fenToBoard('r3k3/8/8/8/8/8/8/3QK3 w - - 0 1');
  assert.notStrictEqual(T.golpeDaResposta(st, 'd1d8', false), 'garfo');
});
caso('capturar com a peça errada: troca/peca-errada', () => {
  // Txe1+ e Bxe1 capturam a mesma torre; com o bispo, a outra torre fica
  const fen = '4r1k1/8/8/8/8/2b5/8/R3R1K1 b - - 0 1';
  const m = lance(fen, 'e8e1', { pvDepois: ['a1e1', 'c3e1'], bestMoveUCI: 'c3e1', bestEval: 300, evalBefore: 300, evalAfter: 0 });
  assert.deepStrictEqual(T.causaDe(m, fen), ['troca', 'peca-errada']);
});
caso('custo pela curva de Expected Points', () => {
  assert.ok(Math.abs(T.custoDe({ bestEval: 0, evalAfter: -300 }) - 0.25) < 0.01);
  assert.strictEqual(T.custoDe({ isBook: true, bestEval: 0, evalAfter: -300 }), 0);
});
console.log(n + ' casos ok');
