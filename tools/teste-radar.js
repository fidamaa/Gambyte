'use strict';
/* Radar de perigo (js/pages/radar.js): as contas, com um navegador de mentira. Rode: node tools/teste-radar.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const le = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n');
function abre(guardado = {}, dna) {
  const el = () => new Proxy(function () {}, { get: (o, k) => k in o ? o[k] : k === 'dataset' || k === 'style' ? (o[k] = {}) : k === Symbol.iterator ? undefined : k === Symbol.toPrimitive ? () => '' : (o[k] = el()), set: (o, k, v) => (o[k] = v, true), apply: () => el() });
  const loja = { ...guardado }, janela = { localStorage: { getItem: k => loja[k] ?? null, setItem: (k, v) => { loja[k] = v; } } };
  Object.assign(janela, { document: { querySelector: el, querySelectorAll: () => [], createElement: el, addEventListener() {}, documentElement: el(), hidden: false }, matchMedia: () => ({ matches: true }), addEventListener() {}, performance, setTimeout: () => 0, setInterval: () => 0, clearInterval() {}, GambytePuzzle: { pecaSrc: () => '' }, PlayerDNA: dna });
  janela.window = janela;
  vm.createContext(janela);
  vm.runInContext(le('js/data/radar-posicoes.js'), janela);
  const fim = '\n})();\n', js = le('js/pages/radar.js');
  assert(js.endsWith(fim));
  vm.runInContext(js.slice(0, -fim.length) + '\nwindow.T={G,POS,TIPOS,inicial,descobre,proxima,anota,diag,media,chance,dific,tempoDe,get R(){return R},get P(){return P}};' + fim, janela);
  return { T: janela.T, loja };
}
let { T } = abre();
assert(T.POS.length > 400 && T.POS.every(p => p.d > 0 && / [wb]$/.test(p.f) && p.p.every(x => T.TIPOS.includes(x[2]))), 'posições');
assert(T.POS.every(p => !p.l || Object.values(p.l).includes(1)), 'todo tabuleiro de lance tem um que salva');

// Uma rodada: 3 de cada tipo, 2 sem perigo, nenhuma repetida
T.descobre(); while (T.R.i < T.R.plano.length) T.proxima();
assert.strictEqual(new Set(T.R.usadas).size, 14);
assert.strictEqual(T.TIPOS.map(t => T.R.usadas.filter(i => T.POS[i].p[0]?.[2] === t).length).join(), '3,3,3,3');

// As posições não ficam mais difíceis com as rodadas: acabavam as do nível da pessoa, e a pontuação caía da 10ª para a 30ª
const nivel = [0, 0], N = 12;
for (let k = 0; k < N; k++) {
  const { T } = abre();
  for (let r = 0; r < 30; r++) {
    T.descobre();
    for (;;) { T.anota(+(Math.random() < T.chance(820, T.dific(T.P.d, T.R.T || 8))), 5); if (r < 10 || r >= 15) nivel[+(r >= 15)] += T.P.d / 14 / N / (r < 10 ? 10 : 15); if (T.R.i >= T.R.plano.length) break; T.proxima(); }
  }
}
assert(Math.abs(nivel[1] - nivel[0]) < 40, 'dificuldade média nas rodadas 1 a 10 e 16 a 30: ' + nivel.map(Math.round));

// Rating do DNA: só para quem nunca jogou, e só o medido
const ctx = { gambyte_treino_ctx_v1: JSON.stringify({ sites: ['lichess'], nomes: ['x'] }) }, DNA = r => ({ exigirConta() {}, usarContas() {}, meusNomes: () => ['x'], partidasDe: () => [], rating: () => r });
assert.strictEqual(abre(ctx, DNA({ valor: 1450, usados: 12 })).T.G.rating, 1450);
assert.strictEqual(abre(ctx, DNA({ valor: 1450, usados: 12, palpite: true })).T.G.rating, undefined);
assert.strictEqual(abre({}, DNA({ valor: 1450, usados: 12 })).T.G.rating, undefined);
const jogou = { v: 4, relogio: 1, rating: 1000, jogou: 1, pts: 1234, pn: 40, melhor: 1300, h: Object.fromEntries(T.TIPOS.map(t => [t, { e: 1100, f: 9 }])), vistos: [1], rodadas: [] };
const g = abre({ ...ctx, gambyte_radar: JSON.stringify(jogou) }, DNA({ valor: 1450, usados: 12 })).T.G;
assert(g.rating === 1000 && g.pts === 1234 && g.h.conta.e === 1100, 'não mexe em quem já joga');

// Ponto fraco: errar um tipo só aparece; errar tudo por igual, não
const rodada = p => ({ m: 'misto', p }), certo = [3, 3], errado = [0, 3], com = rs => { const x = abre({ gambyte_radar: JSON.stringify({ ...jogou, rodadas: rs }) }).T.diag(); return x && x.t; };
assert.strictEqual(com([1, 2].map(() => rodada({ solta: certo, barata: certo, conta: errado, cravada: certo }))), 'conta');
assert.strictEqual(com([1, 2].map(() => rodada({ solta: [1, 3], barata: [1, 3], conta: [1, 3], cravada: [1, 3] }))), null);
console.log('radar: tudo certo');
