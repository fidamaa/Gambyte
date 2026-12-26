// node tools/teste-tempo.js
const assert = require('assert'), T = require('../js/modules/tempo-partida.js');
const p = (TimeControl, clocks) => ({ headers: { TimeControl }, clocks });
// 3+2: 1º lance gastou 1 s; depois 180-1=179 → 171 com +2 = 10 s
assert.deepEqual(T.porLance(p('180+2', [179, 180, 171, 175])), [1, 0, 10, 7]);
assert.deepEqual(T.porLance(p('600', [590, 598, 600, 500])), [10, 2, 0, 98]);      // ganhou tempo do adversário: nunca negativo
assert.deepEqual(T.porLance(p('', [590, 598, 580, null])), [null, null, 10, null]); // sem o ritmo, o 1º lance não conta
assert.equal(T.porLance(p('1/86400', [80000, 80000])), null);                       // correspondência
assert.equal(T.porLance(p('600', null)), null);
const f = (...l) => l.map(([index, fase]) => ({ index, fase }));
assert.deepEqual(T.porFase([10, 2, 5, 98, 30], f([0, 'opening'], [2, 'opening'], [4, 'midgame'])), { opening: 15, midgame: 30, endgame: null });
assert.equal(T.porFase([null, null, 5], f([0, 'opening'], [2, 'opening'])).opening, 5);
assert.equal(T.porFase([1, 1, null], f([2, 'midgame'])).midgame, null);
assert.deepEqual([0, 45, 59.6, 80, 3900].map(T.texto), ['0 s', '45 s', '1min00', '1min20', '1h05']);

// dicas: 10 min, 12 lances de cada lado, 8 s por lance (os casos mudam o tempo, a nota e o lance)
const ep = cp => 1 / (1 + Math.pow(10, -cp / 400));
function jogo(casos = {}, tc = '600') {
  const [base, inc = 0] = tc.split('+').map(Number), rel = [base, base], g = { headers: { TimeControl: tc }, clocks: [], moves: [] }, ms = [];
  for (let i = 0; i < 24; i++) {
    const c = casos[i] || {};
    rel[i % 2] += (i > 1 ? inc : 0) - (c.s ?? 8);
    g.clocks.push(rel[i % 2]); g.moves.push(c.san || 'Nf3');
    ms.push({ index: i, color: i % 2 ? 'black' : 'white', classification: c.cls || 'good', bestEval: 0, evalAfter: c.ev ?? 0 });
  }
  return (cor = 'white') => T.dicas(g, ms, cor, ep).map(d => d.index + d.tipo);
}
const gafe = s => ({ s, cls: 'blunder', ev: -400 });
assert.deepEqual(jogo()(), []);
assert.deepEqual(jogo({ 10: gafe(2) })(), ['10correu']);
assert.deepEqual(jogo({ 10: gafe(2) })('black'), []);                                    // o erro é do outro lado
assert.deepEqual(jogo({ 11: gafe(2) })('black'), ['11correu']);
assert.deepEqual(jogo({ 10: gafe(8) })(), []);                                           // pensou o de sempre
assert.deepEqual(jogo({ 4: { s: 420 }, 10: gafe(2) })(), []);                            // corria porque o tempo estava acabando
assert.deepEqual(jogo({ 10: { s: 2, cls: 'mistake', ev: -40 } })(), []);                  // custou pouco
assert.deepEqual(jogo({ 9: { san: 'Bxf6' }, 10: { s: 60, san: 'gxf6', cls: 'best-move' } })(), ['10retomada']);
assert.deepEqual(jogo({ 9: { san: 'Bxc6' }, 10: { s: 60, san: 'gxf6', cls: 'best-move' } })(), []);   // outra casa: era escolha
assert.deepEqual(jogo({ 10: { s: 60, cls: 'best-move' } })(), []);                        // pensar para achar o melhor lance não é problema
assert.deepEqual(jogo({ 6: { s: 45, cls: 'book' } })(), ['6livro']);
assert.deepEqual(jogo({ 4: gafe(1), 6: { s: 45, cls: 'book' }, 8: gafe(1), 12: gafe(1), 14: gafe(1) })().length, 3);
assert.deepEqual(jogo({ 10: gafe(0) }, '60')(), []);                                      // bullet
assert.deepEqual(T.dicas(p('600', null), [], 'white', ep), []);                           // sem relógio
console.log('tempo: ok');
