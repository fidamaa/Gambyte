// O ganho por tema é a diferença da nota que já existe (puzzles-radar.js): node tools/teste-puzzles-teia.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const g = {}; g.window = g;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/modules/puzzles-radar.js'), 'utf8') + ';this.R = this.PuzzlesRadar || PuzzlesRadar;', g);
const R = g.R, s = v => ({ r: 1500, temas: { cravada: v } });
assert.strictEqual(R.exata(s([4, 4, 6000, 4]), 'cravada'), null, 'menos de 5 puzzles: sem nota');
assert.strictEqual(R.exata(s([3, 6, 9000, 6]), 'cravada'), 1500, 'metade certa: a média da dificuldade');
assert.strictEqual(Math.round(R.exata(s([22, 40, 71200, 40]), 'cravada')), R.nota(s([22, 40, 71200, 40]), 'cravada'), 'a mesma nota do radar');
assert.strictEqual(R.ganho(1818.4, 1820.1), '+2');
assert.strictEqual(R.ganho(1826, 1820), '−6');
assert.strictEqual(R.ganho(1820.1, 1820.4), '+0,3', 'menos de 1 ponto: com uma casa');
assert.strictEqual(R.ganho(1820, 1820.01), '', 'não mudou: nada');
assert.strictEqual(R.ganho(null, 1500), 'entrou', 'o 5º puzzle põe o tema na teia');
assert.strictEqual(R.ganho(null, null), '', 'ainda sem nota');
console.log('teia: tudo certo');
