// Revisão dos erros: passos no tabuleiro (ida, volta e melhor lance) e o que vale como resposta. Rodar: node tools/teste-ver-erro.js
const assert = require('assert'), fs = require('fs'), path = require('path'), ler = f => fs.readFileSync(path.join(__dirname, '../js/modules', f), 'utf8');
const P = new Function(ler('pgn-parser.js') + '\nreturn PGNParser;')();
const T = new Function('PGNParser', 'MoveClassifier', 'document', 'window', ler('tente-de-novo.js') + '\nreturn TenteDeNovo;')(
  P, { epFromCp: cp => 1 / (1 + Math.pow(10, -cp / 400)) }, { addEventListener() {} }, { addEventListener() {} });
const jogo = (fen, ucis, extra) => {
  const p = { fensBefore: [], fensAfter: [], movesData: [] };
  ucis.forEach((u, k) => { p.fensBefore.push(fen); p.movesData.push({ playedMoveUCI: u.slice(0, 4), color: fen.split(' ')[1] === 'w' ? 'white' : 'black', evalAfter: 0, bestEval: 0, classification: 'good', ...(extra[k] || {}) }); fen = T.joga(fen, u); p.fensAfter.push(fen); });
  return p;
};
const ver = (p, i) => T.passos(p, i).map(x => (x.seta ? '>' : x.reverso ? '-' : '+') + (x.uci || x.seta)).join(' ');

// A dama toma um peão defendido e é tomada: erro, castigo, volta dos dois e o melhor lance
const D = 'rnbqkbnr/ppp1pppp/8/3p4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1', erro = { classification: 'blunder', bestMoveUCI: 'd2d4', bestEval: 20, evalAfter: -800, pvDepois: ['g7g6'] };
let p = jogo(D, ['d1h5', 'g7g6', 'h5g6', 'h7g6'], [erro]);
assert.equal(ver(p, 0), '+d1h5 +g7g6 -g7g6 -d1h5 >d2d4 +d2d4');
// a volta termina exatamente na posição de antes, e cada passo desfaz um meio-lance
let s = T.passos(p, 0); assert.equal(s[2].fen, s[0].fen); assert.equal(s[3].fen, D); assert(s[3].antes && s[4].antes);
// a resposta da partida não foi o castigo: só o erro
assert.equal(ver(jogo(D, ['d1h5', 'a7a6'], [erro]), 0), '+d1h5 -d1h5 >d2d4 +d2d4');
// troca na mesma casa: os três meios-lances; chance perdida: só ela; erro no último lance da partida
const troca = jogo('4k3/8/2p5/3p4/8/8/8/3QK2R w K - 0 1', ['d1d5', 'c6d5', 'h1h5'], [{ ...erro, bestMoveUCI: 'e1g1', pvDepois: ['c6d5'] }]);
assert.equal(ver(troca, 0), '+d1d5 +c6d5 -c6d5 -d1d5 >e1g1 +e1g1');
assert.equal(ver(jogo(D, ['d1h5', 'g7g6'], [{ ...erro, classification: 'miss' }]), 0), '+d1h5 -d1h5 >d2d4 +d2d4');
assert.equal(ver(jogo(D, ['d1h5'], [erro]), 0), '+d1h5 -d1h5 >d2d4 +d2d4');
// a ideia só aparece no terceiro meio-lance: segue a linha do motor
const garfo = jogo('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', ['e1e2'], [{ ...erro, bestMoveUCI: 'd5c7', pvMelhor: ['d5c7', 'e8d7', 'c7a8', 'd7c6'] }]);
assert.equal(ver(garfo, 0), '+e1e2 -e1e2 >d5c7 +d5c7 +e8d7 +c7a8');

// promoção: a análise guarda o lance sem a peça, e o tabuleiro mostra a que foi escolhida
const promo = jogo('4k3/P7/8/8/8/8/7P/4K3 w - - 0 1', ['a7a8n'], [{ ...erro, bestMoveUCI: 'a7a8q' }]);
assert.equal(ver(promo, 0), '+a7a8n -a7a8n >a7a8q +a7a8q'); assert.equal(T.passos(promo, 0)[0].fen, promo.fensAfter[0]);

const m = { bestMoveUCI: 'd2d4', bestEval: 40, altUCI: [{ uci: 'd2d4', ev: 40 }, { uci: 'g1f3', ev: 35 }, { uci: 'a2a4', ev: -60 }] };
assert.deepEqual(['d2d4', 'g1f3', 'a2a4', 'h2h4'].map(u => T.acertou(m, D, u)), [true, true, false, false]);
assert(T.acertou({ bestMoveUCI: 'a1a7' }, '6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8'));   // mate vale sempre
console.log('ver o erro: ok');
