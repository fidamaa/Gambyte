// Modelo humano (js/modules/modelo-humano*.js): mesma entrada e mesma resposta do treino em Python, e null quando falha.
// Rode: node tools/teste-modelo-humano.mjs     Referência: tools/dados/modelo-humano.json, posições da prova do h1.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url';
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), le = f => fs.readFileSync(path.join(raiz, f), 'utf8'), ort = createRequire(import.meta.url)(path.join(raiz, 'js/vendor/ort/ort.wasm.min.js'));
const ref = JSON.parse(le('tools/dados/modelo-humano.json')), T = vm.runInThisContext(`(function(postMessage){let onmessage;${le('js/modules/modelo-humano-worker.js')};return{entrada,saida,ENT}})`)(() => {});
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = pathToFileURL(path.join(raiz, 'js/vendor/ort')).href + '/';
const S = await ort.InferenceSession.create(fs.readFileSync(path.join(raiz, 'modelos-ia/lances-h1.onnx')), { executionProviders: ['wasm'] });
let contas = 0;
for (const r of ref) {
  const { x, c, v } = T.entrada({ nivel: 1500, ...r }), k = [];
  x.forEach((z, i) => z && k.push(i));
  assert.deepEqual(k, r.x, 'entrada de ' + r.fens.at(-1));
  if (!r.legais) continue;
  const o = await S.run({ x: new ort.Tensor('float32', x, [1, 64, T.ENT]), c: new ort.Tensor('float32', c, [1, 48]) }), s = T.saida(o.lance.data, o.erro.data, r.legais, v);
  assert(Math.abs(s.erro - r.erro) < .001 && Math.abs(s.lances.reduce((a, l) => a + l.p, 0) - 1) < 1e-6);
  for (const l of s.lances) assert(Math.abs(l.p - r.p[r.legais.indexOf(l.uci)]) < .001, l.uci + ' em ' + r.fens.at(-1));
  contas++;
}
// Falha: as duas devolvem null, e o worker não é aberto de novo
let abertos = 0;
class Ruim { constructor() { abertos++; } postMessage() { queueMicrotask(() => this.onmessage({ data: { falha: 'sem arquivo' } })); } terminate() {} }
const M = new Function('Worker', 'setTimeout', le('js/modules/modelo-humano.js') + ';return ModeloHumano')(Ruim, () => 0);
assert.equal(await M.lances(ref[0]), null); assert.equal(await M.erro(ref[1]), null); assert.equal(abertos, 1);
console.log(`modelo humano: ${ref.length} entradas e ${contas} respostas iguais às do Python; sem modelo devolve null`);
