// Teste do agrupamento e da ordem dos torneios em /partidas. Rodar: node tools/teste-partidas.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const T = require('../js/modules/torneios.js');
for (const [a, b] of [
  ['FIDE World Rapid & Blitz Championships 2026 | Rapid | Open | Boards 1-30', 'FIDE World Rapid & Blitz Championships 2026 Blitz | Stage 1 | Women'],
  ['2026 Chinese Chess League Division A | Finals', '2026 Chinese Chess League Division B 中国国际象棋乙级联赛'],
  ['London Chess Classic 2026: Swiss', 'London Chess Classic 2026: Masters'], ['4NCL 2026-2027 Division 1', '4NCL 2026-2027 Division 2'],
  ['2026 Naroditsky Memorial Rapid & Blitz  | Blitz', '2026 Naroditsky Memorial Rapid & Blitz | Blitz Final'],
  ['2026 Mind Sports Olympiad London Rapid - Open', '2026 Mind Sports Olympiad London Rapid - Blitz (Sat)'],
]) assert.strictEqual(T.chave(a), T.chave(b), a);
for (const [a, b] of [['GCT: Sinquefield Cup 2026', 'GCT: Super Rapid & Blitz Croatia 2026 | Blitz'], ['Swiss National League A 2026 (SMM NLA)', 'Swiss National League B East 2026'], ['Group A - Open', 'Dutch Open 2026 - Dutch Open']])
  assert.notStrictEqual(T.chave(a), T.chave(b), a);
const g = (ev, d, e) => ({ ev, d, eb: e, ep: e }), liga = Array.from({ length: 40 }, () => g('Liga', 20261227, 2300)), forte = Array.from({ length: 8 }, () => g('Forte', 20261225, 2700)), velha = [g('Antigo', 20261101, 2800)];
const o = T.misturar([...velha, ...liga, ...forte], T.forcas([...velha, ...liga, ...forte]), Date.UTC(2026, 11, 28)).map(x => x.ev);
assert.deepStrictEqual(o.slice(0, 9), ['Forte', 'Forte', 'Forte', 'Liga', 'Liga', 'Liga', 'Forte', 'Forte', 'Forte']);
assert.strictEqual(o.length, 49); assert.strictEqual(o.at(-1), 'Antigo');
// no banco de verdade: o nome curto continua no mesmo grupo e todo mês tem os tipos
const B = path.join(__dirname, '../banco');
for (const m of JSON.parse(fs.readFileSync(path.join(B, 'meses.json'), 'utf8')).meses) {
  const j = JSON.parse(fs.readFileSync(path.join(B, m.mes + '.json'), 'utf8'));
  assert.strictEqual(j.p.length, m.n, m.mes); assert.strictEqual(j.tipos.length, j.eventos.length, m.mes);
  for (const e of j.eventos) assert.strictEqual(T.chave(T.nome(e)), T.chave(e), e);
}
console.log('ok: torneios de /partidas');
