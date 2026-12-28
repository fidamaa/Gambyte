// node tools/teste-dna-normal.js
const assert = require('assert'), N = require('../js/data/dna-normal.js');
const jogos = (n, extra = {}) => Array.from({ length: n }, () => Object.assign({ lichess: true, ritmo: '180+2', eu: { elo: 1300 } }, extra));
const perfil = porPartida => l => ({ n: l.length, vazamentos: [{ k: 'pecas', porPartida }, { k: 'rei', porPartida }] });

// faixa 1200-1399: o normal de peça solta é 1,23 por partida
assert.deepStrictEqual(N.compara(jogos(40), perfil(2.1), 'pecas'), { seu: 21, normal: 12 });
assert.strictEqual(N.compara(jogos(40), perfil(1.5), 'pecas'), null, 'diferença que cabe no acaso');
assert.strictEqual(N.compara(jogos(40), perfil(0.4), 'pecas'), null, 'melhor que o normal não vira comparação');
assert.strictEqual(N.compara(jogos(19), perfil(3), 'pecas'), null, 'poucas partidas');
assert.strictEqual(N.compara(jogos(40, { lichess: false }), perfil(3), 'pecas'), null, 'outra escala de rating');
assert.strictEqual(N.compara(jogos(40, { ritmo: '60+0' }), perfil(3), 'pecas'), null, 'bullet não está na tabela');
assert.strictEqual(N.compara(jogos(40, { eu: { elo: 0 } }), perfil(3), 'pecas'), null, 'sem rating');
assert.strictEqual(N.compara(jogos(40), perfil(3), 'rei'), null, 'causa que não se repete na pessoa');
// o Chess.com tem a escala dele: 1300 cai no nível 1400 de lá, que vai de 1300 a 1499
const cc = n => jogos(n, { lichess: false, chesscom: true }), r = N.compara(cc(40), perfil(2.1), 'pecas');
assert(r && r.seu === 21 && r.normal >= 11 && r.normal <= 13, JSON.stringify(r));
assert.strictEqual(N.compara(cc(19), perfil(3), 'pecas'), null, 'poucas partidas no Chess.com');
// quem joga nos dois é comparado pelo site em que joga mais, sem somar os dois
let usadas = 0;
N.compara(cc(30).concat(jogos(22)), l => { usadas = l.length; return perfil(3)(l); }, 'pecas');
assert.strictEqual(usadas, 30);
console.log('dna-normal ok');
