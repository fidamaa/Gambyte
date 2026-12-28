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
assert(!pesa(2000, meio, 20, notas).includes('c4f7'), 'do 2000 para cima não entrega peça de graça');
assert(!pesa(1600, meio, 20, notas).includes('e1f1'), 'o rei não anda com erro');
assert(pesa(1600, meio, 20, notas).includes('e1g1'), 'o roque vale');
assert.deepEqual(pesa(1600, meio, 2, notas), ['c1g5', 'e1g1'], 'na abertura só lance bom');
const h = [...B.HUMANO.map(x => [...x])];
assert(h.every((x, i) => !i || x[0] > h[i - 1][0]));
assert(h.every((x, i) => !i || x[0] >= 2000 || x[1] >= h[i - 1][1]), 'até o 1800, nível maior nunca pede um modelo mais fraco');
assert(h.filter(x => x[0] >= 2000).every(x => x[3] <= .05), 'do 2000 para cima a gafe é rara');
// erro que quase ninguém jogaria não sai (menos de 3 em 100 do nível)
const p16 = B.perfil(1600); p16.nivel = 1600;
const raro = B.pesar(p16, meio, 20, notas.map(([uci, cp]) => ({ uci, cp })), { uci: 'c1g5', cp: 30 },
  [{ uci: 'c1g5', p: .9 }, { uci: 'c4f7', p: .02 }], 1, 1, null).lista.map(x => x.uci);
assert(!raro.includes('c4f7'), 'erro raro demais fica de fora');
// a partida puxa a força para o alvo: jogando certo demais solta erros, errando demais segura
assert(Math.abs(B.ajuste(75, { n: 0, s: 0 })) < .01);
assert(B.ajuste(75, { n: 20, s: 200 }) < 0 && B.ajuste(75, { n: 20, s: 120 }) > 0);
console.log('bot humano: tudo certo');
