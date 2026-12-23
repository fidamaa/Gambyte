// Teste do Brilhante com mate (move-classifier.js + isRecapturable).
// Rodar: node tools/teste-brilhante.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const ler = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const P = global.PGNParser = eval(ler('js/modules/pgn-parser.js') + ';PGNParser');
const A = eval(ler('js/modules/analysis-engine.js') + ';AnalysisEngine');
const C = eval(ler('js/modules/move-classifier.js') + ';MoveClassifier');
const depois = (fen, uci) => P.boardToFen(P.applyMoveUCI(P.fenToBoard(fen), uci));
let n = 0;
const caso = (nome, f) => { f(); n++; console.log('ok', nome); };

// Imortal, antes de 22.Qf6+. Valores do motor na profundidade 12, grátis.
const imortal = depois('r1bk2nr/p2p1pNp/n2B4/1p1NP2P/6P1/3P1Q2/P1P1K3/q5b1 w - - 1 22', 'f3f6');
const qf6 = { evalBefore: 29998, bestEval: 29996, bestMoveUCI: 'f3f7', playedMoveUCI: 'f3f6', evalAfter: 29999,
  sacrificeValue: 900, sacrificeIsRecapturable: A.isRecapturable(imortal, 'g8f6', true), depth: 12 };

caso('22.Qf6+: dama entregue por um cavalo, com mate, é Brilhante', () => {
  assert.strictEqual(qf6.sacrificeIsRecapturable, 300);
  assert.strictEqual(C.classify(qf6), 'brilliant');
});
caso('troca de damas não é Brilhante, nem com mate', () => {
  const fen = depois('3qk3/8/8/8/8/8/3Q4/3RK3 w - - 0 1', 'd2d4');   // ...Qxd4 Rxd4
  const volta = A.isRecapturable(fen, 'd8d4', true);
  assert.strictEqual(volta, 900);
  assert.notStrictEqual(C.classify({ ...qf6, sacrificeIsRecapturable: volta }), 'brilliant');
});
caso('sem mate, a recaptura continua valendo como antes', () => {
  assert.notStrictEqual(C.classify({ ...qf6, evalBefore: 300, bestEval: 300, evalAfter: 300 }), 'brilliant');
});
caso('mate sem sacrifício não é Brilhante', () => {
  assert.notStrictEqual(C.classify({ ...qf6, sacrificeValue: 0, sacrificeIsRecapturable: 0 }), 'brilliant');
});
caso('sacrifício que passa a forçar o mate vale mesmo já estando muito ganho', () => {
  const p = { ...qf6, evalBefore: 900, bestEval: 900, sacrificeIsRecapturable: 0 };
  assert.strictEqual(C.classify(p), 'brilliant');
  assert.notStrictEqual(C.classify({ ...p, evalAfter: 900 }), 'brilliant');
});
console.log(n, 'casos passaram');
