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
caso('tendência só com diferença maior que o acaso', () => {
  assert.strictEqual(T.comparaTaxa(3, 300, 1, 300).sinal, 0);      // poucos erros: não afirma
  assert.strictEqual(T.comparaTaxa(30, 600, 28, 600).sinal, 0);    // diferença pequena
  assert.strictEqual(T.comparaTaxa(40, 600, 12, 600).sinal, -1);   // caiu de verdade
  assert.strictEqual(T.comparaTaxa(10, 600, 35, 600).sinal, 1);
});
caso('explicação diz quem ataca e que não há defesa', () => {
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2';
  const txt = T.explicar({ f: fen, j: 'f3d4', s: 'Nd4', m: 'b1c3', r: ['e5d4'], t: ['pecas', 'moveu'], e: 30, a: -300 });
  assert.ok(/onde o peão de e5 ataca/.test(txt) && /nenhuma peça sua defende/.test(txt), txt);
});
caso('peça deixada sem defesa vira exercício pelo lado do adversário', () => {
  global.window = { GambytePuzzle: { jogar: (f, u) => { try { return depois(f, u); } catch (e) { return null; } }, ehMate: () => false } };
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2';
  const pz = T.exercicio({ f: fen, j: 'f3d4', s: 'Nd4', m: 'b1c3', r: ['e5d4'], t: ['pecas', 'moveu'], l: 0.2, u: 0 });
  assert.deepStrictEqual([pz.tipo, pz.o, pz.m, pz.alvo], ['adv', true, ['f3d4', 'e5d4'], 'd4']);
  // posicional sem padrão concreto não vira exercício
  assert.strictEqual(T.exercicio({ f: fen, j: 'a2a3', m: 'b1c3', t: ['plano', ''], l: 0.2, u: 1 }), null);
});
// O comentário do lance no painel da análise
const diz = (fen, j, x, ant) => T.comentar(Object.assign(lance(fen, j), { classification: 'blunder' }, x), fen, ant).texto;
caso('comentário: a resposta que castiga e o que ela ganha', () => {
  assert.strictEqual(diz('rnb1kbnr/ppp3pp/4p3/3pP3/3P3q/8/PPP3PP/RNBQKBNR w kq - 1 6', 'g2g3', { bestMoveUCI: 'e1e2', bestEval: -14, evalAfter: -284,
    pvMelhor: ['e1e2', 'g8h6', 'b1c3', 'f8e7'], pvDepois: ['h4e4', 'e1f2', 'e4h1', 'g1f3', 'b8c6', 'b1c3'] }),
  'Permite Qe4+, que ganha uma torre (7. Kf2 Qxh1) e faz um garfo no rei e na torre de h1.');
});
caso('comentário: não culpa o lance por uma resposta que também existia depois do melhor', () => {
  // h3 ataca o bispo de g4 com c5 ou com Nbd7
  assert.strictEqual(diz('rn1q1rk1/ppp1ppbp/3p1np1/3P4/2B1P1b1/2N2N2/PPP2PPP/R1BQ1RK1 b - - 8 7', 'c7c5', { classification: 'inaccuracy', bestMoveUCI: 'b8d7', bestEval: -18, evalAfter: -70,
    pvMelhor: ['b8d7', 'a2a4', 'c7c6', 'c4e2'], pvDepois: ['h2h3', 'g4f3', 'd1f3', 'a7a6'] }), '');
});
caso('comentário: recaptura não é ganho, e a troca ruim diz a conta', () => {
  const fen = '1r1qk2r/pp3p1p/2nb1np1/1Q1p1p2/3P4/P1N1B3/1PP2PPP/R3K1NR w KQk - 2 12';
  assert.ok(diz(fen, 'c3d5', { bestMoveUCI: 'e3g5', bestEval: 14, evalAfter: -331, pvMelhor: ['e3g5', 'e8g8', 'c3d5', 'c6d4', 'd5f6', 'd8f6', 'g5f6', 'd4b5'],
    pvDepois: ['f6d5', 'e3h6', 'd6f8', 'b5e2', 'd8e7', 'h6d2', 'f8g7', 'e1c1'] }).startsWith('A troca em d5 perde um cavalo por um peão: 12... Nxd5.'));
  assert.strictEqual(diz('r2qkbnr/ppp1pppp/2n5/3pP3/3P4/5b2/PPP1BPPP/RNBQK2R w KQkq - 0 6', 'e2f3', { classification: 'best-move', bestMoveUCI: 'e2f3', bestEval: 114, evalAfter: 116,
    pvDepois: ['e7e6', 'e1g1', 'g8e7', 'f1e1'] }, { u: 'g4f3', f: 'r2qkbnr/ppp1pppp/2n5/3pP3/3P2b1/5N2/PPP1BPPP/RNBQK2R b KQkq - 5 5' }), 'Recaptura o bispo de f3.');
});
caso('comentário: mate permitido e livro sem frase', () => {
  const fen = '8/7p/R5p1/1p2b1k1/8/1P2n2P/P1P2p2/4R2K w - - 0 38', x = { bestMoveUCI: 'e1b1', bestEval: 58, evalAfter: -29999, pvMelhor: ['e1b1', 'e5c3'], pvDepois: ['f2f1q'] };
  assert.ok(diz(fen, 'e1e3', x).startsWith('Permite mate em 1: 38... f1=Q#. Rb1 impedia o mate com fxe1=Q#'));
  assert.strictEqual(diz(fen, 'e1e3', Object.assign({}, x, { classification: 'book' })), '');
});
caso('comentário: só diz "ganha" quando o ganho é do lance', () => {
  // o peão de g4 já estava solto antes de Kg2
  assert.strictEqual(diz('r2qk2r/pp3p2/2p1pp2/8/2BP2p1/6P1/PPP1QP2/2RR1K2 w kq - 0 19', 'f1g2', { classification: 'good', bestMoveUCI: 'e2g4', bestEval: 368, evalAfter: 374,
    pvMelhor: ['e2g4', 'f6f5', 'g4f3', 'd8g5'], pvDepois: ['d8d6', 'e2g4', 'f6f5', 'g4e2', 'e8e7'] }), '');
});
caso('comentário: chance perdida mostra a linha até o ganho', () => {
  assert.strictEqual(diz('r2qk2r/pp1n1pp1/2pbpn2/6N1/2BP2p1/2N5/PPP1QPP1/R1BR2K1 w kq - 2 13', 'c3e4', { classification: 'mistake', bestMoveUCI: 'g5f7', bestEval: 461, evalAfter: 216,
    pvMelhor: ['g5f7', 'd8e7', 'f7h8', 'e8c8', 'h8g6'], pvDepois: ['f6e4', 'e2e4', 'd7f6', 'e4e2', 'd8d7'] }), 'Deixa passar Nxf7 (13... Qe7 14. Nxh8).');
});
caso('comentário: promoção guardada só com origem e destino', () => {
  assert.strictEqual(diz('8/4P3/6k1/8/8/8/8/4K3 w - - 0 1', 'e7e8', { classification: 'best-move', san: 'e8=Q+', bestMoveUCI: 'e7e8q', bestEval: 900, evalAfter: 900, pvDepois: ['g6f6', 'e8d7'] }), 'Promove o peão a dama.');
});
console.log(n + ' casos ok');
