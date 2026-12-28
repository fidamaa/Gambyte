// O bot que joga como gente: o que o freio barra. Rode: node tools/teste-bot-humano.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const c = {}; c.window = c; vm.createContext(c);
for (const [f, n] of [['pgn-parser', 'PGNParser'], ['free-play', 'FreePlay'], ['bot-engine', 'BotEngine']])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/modules', f + '.js'), 'utf8').replace(new RegExp('^const ' + n + '\\b', 'm'), 'var ' + n), c);
const { BotEngine: B, PGNParser: P } = c;
const pesa = (nivel, fen, jogados, notas) => {
  const p = B.perfil(nivel); p.nivel = nivel;
  const gente = notas.map(([uci]) => ({ uci, p: 1 / notas.length }));
  const r = B.pesar(p, fen, jogados, notas.map(([uci, cp]) => ({ uci, cp })), { uci: notas[0][0], cp: notas[0][1] }, gente, 1, 1, null);
  return [...r.lista.map(x => x.uci)];
};
const meio = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 6';
const notas = [['c1g5', 30], ['e1g1', 20], ['e1f1', -90], ['c4f7', -350]];
assert(!pesa(2000, meio, 20, notas).includes('c4f7'), 'do 2000 para cima não existe gafe');
assert(!pesa(1600, meio, 20, notas).includes('e1f1'), 'o rei não anda com erro');
assert(pesa(1600, meio, 20, notas).includes('e1g1'), 'o roque vale');
assert.deepEqual(pesa(1600, meio, 2, notas), ['c1g5', 'e1g1'], 'na abertura só lance bom');
const h = [...B.HUMANO.map(x => [...x])];
assert(h.every((x, i) => !i || x[0] > h[i - 1][0] && x[1] >= h[i - 1][1]), 'nível maior nunca pede um modelo mais fraco');
assert(h.filter(x => x[0] >= 2000).every(x => x[3] === 0));
console.log('bot humano: tudo certo');
