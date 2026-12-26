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
console.log('tempo: ok');
