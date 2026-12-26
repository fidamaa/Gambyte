// Aviso do motor em uso: o texto durante e depois da análise. node tools/teste-aviso-motor.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const app = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');
const textoMotor = eval((app.match(/const textoMotor = ([\s\S]*?: '');/) || [])[1]);
const lite = { _motor: 'lite' }, full = { _motor: 'full' };
assert.strictEqual(textoMotor(true, 'lite', []), 'Motor rápido (Lite) em uso');
assert.strictEqual(textoMotor(true, null, []), 'Motor rápido (Lite) em uso');           // subindo: o rápido vem primeiro
assert.strictEqual(textoMotor(true, 'full', [lite]), 'Motor completo em uso');          // o completo assumiu no meio
assert.strictEqual(textoMotor(false, 'full', [lite, lite]), 'Análise feita com o motor rápido');   // o completo chegou depois do fim
assert.strictEqual(textoMotor(false, 'full', [full, full]), '');
assert.strictEqual(textoMotor(false, 'lite', []), '');                                  // sem partida
assert(!/Motor[^'"`]{0,20}\bPro\b/.test(app), 'o completo não se chama Pro');
console.log('aviso do motor: ok');
