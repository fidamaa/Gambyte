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
  vm.runInContext(js.slice(0, -fim.length) + '\nwindow.T={G,POS,TIPOS,descobre,proxima,anota,diag,chance,dific,tempoDe,get R(){return R},get P(){return P}};' + fim, janela);
  return { T: janela.T, loja };
}
let { T } = abre();
assert(T.POS.length > 400 && T.POS.every(p => p.d > 0 && / [wb]$/.test(p.f) && p.p.every(x => T.TIPOS.includes(x[2]))), 'posições');
assert(T.POS.every(p => !p.l || Object.values(p.l).includes(1)), 'todo tabuleiro de lance tem um que salva');

// Uma rodada: 3 de cada tipo, 2 sem perigo, nenhuma repetida
T.descobre(); while (T.R.i < T.R.plano.length) T.proxima();
assert.strictEqual(new Set(T.R.usadas).size, 14);
assert.strictEqual(T.TIPOS.map(t => T.R.usadas.filter(i => T.POS[i].p[0]?.[2] === t).length).join(), '3,3,3,3');

// Quanto maior o rating, menos tempo: sempre, sem degrau e sem teto
for (let r = 100; r < 3000; r++) assert(T.tempoDe(r) > T.tempoDe(r + 1), 'tempo em ' + r);
assert(T.tempoDe(2300) > 1.1 && T.tempoDe(2300) < 1.6 && T.tempoDe(2300) < T.tempoDe(2000) - .3);

/* Jogadores SIMULADOS, 60 rodadas, todos começando em 1000: acertam conforme o nível, a posição e o tempo, na mesma conta do jogo, com 3% de descuido.
   Mostra que o rating chega ao nível e para lá; não mostra como gente de verdade joga. */
for (const nivel of [600, 1000, 1600, 2000, 2300]) {
  const N = 12, pts = Array(60).fill(0), ac = Array(60).fill(0);
  for (let k = 0; k < N; k++) {
    const { T } = abre();
    for (let r = 0; r < 60; r++) {
      T.descobre();
      for (;;) { const v = +(Math.random() < .97 * T.chance(nivel, T.dific(T.P.d, T.R.T || 20))); T.anota(v, 1); ac[r] += v / 14 / N; if (T.R.i >= T.R.plano.length) break; T.proxima(); }
      pts[r] += T.G.pts / N;
    }
  }
  const media = (l, a, b) => l.slice(a, b).reduce((x, y) => x + y) / (b - a), fim = media(pts, 40, 60), acerto = media(ac, 40, 60);
  console.log(`simulado ${nivel}: rodada 1 ${Math.round(pts[0])}, 3 ${Math.round(pts[2])}, 5 ${Math.round(pts[4])}, 10 ${Math.round(pts[9])}, 30 ${Math.round(pts[29])}, 60 ${Math.round(pts[59])}; no fim ${T.tempoDe(fim).toFixed(1)} s e ${Math.round(acerto * 100)}% de acerto`);
  assert(Math.abs(fim - nivel) < 110 && Math.abs(media(pts, 20, 40) - fim) < 60, `rating estável perto de ${nivel}: ${fim}`);
  assert(acerto > .55 && acerto < .8, `${nivel} acerta ${acerto}`);
}

// Quem acerta mais do que erra termina a rodada ganhando, em qualquer ordem; quem erra mais, não (pedido do dono: 11 de 14 perdia 68)
for (let k = 0; k < 60; k++) for (const certos of [8, 11, 5]) {
  const { T } = abre({ gambyte_radar: JSON.stringify({ v: 5, relogio: 1, jogou: 1, pts: 1200, pn: k % 2 ? 0 : 40, rodadas: [], vistos: [] }) }), ordem = Array.from({ length: 14 }, (_, i) => +(i < certos)).sort(() => Math.random() - .5);
  T.descobre(); for (const v of ordem) { T.anota(v, 1); if (T.R.i < 14) T.proxima(); }
  assert(certos > 7 ? T.R.ganho >= 2 * (2 * certos - 14) && T.G.pts === 1200 + T.R.ganho : T.R.ganho < 0, certos + ' de 14: ' + T.R.ganho);
}
// Rating do DNA: só para quem nunca jogou, e só o medido
const ctx = { gambyte_treino_ctx_v1: JSON.stringify({ sites: ['lichess'], nomes: ['x'] }) }, DNA = r => ({ exigirConta() {}, usarContas() {}, meusNomes: () => ['x'], partidasDe: () => [], rating: () => r });
assert.strictEqual(abre(ctx, DNA({ valor: 1450, usados: 12 })).T.G.pts, 1450);
assert.strictEqual(abre(ctx, DNA({ valor: 1450, usados: 12, palpite: true })).T.G.pts, 1000);
assert.strictEqual(abre({}, DNA({ valor: 1450, usados: 12 })).T.G.pts, 1000);
const jogou = { v: 4, relogio: 1, rating: 1000, jogou: 1, pts: 1234, pn: 40, melhor: 1300, h: Object.fromEntries(T.TIPOS.map(t => [t, { e: 1100, f: 9 }])), vistos: [1], rodadas: [] };
const g = abre({ ...ctx, gambyte_radar: JSON.stringify(jogou) }, DNA({ valor: 1450, usados: 12 })).T.G;
assert(g.v === 5 && g.pts === 1234 && g.pn === 10 && g.vistos.length === 1 && !g.h, 'quem já joga mantém os pontos');

// Ponto fraco: errar um tipo só aparece; errar tudo por igual, não
const rodada = p => ({ m: 'misto', p }), certo = [3, 3], errado = [0, 3], com = rs => { const x = abre({ gambyte_radar: JSON.stringify({ ...jogou, rodadas: rs }) }).T.diag(); return x && x.t; };
assert.strictEqual(com([1, 2].map(() => rodada({ solta: certo, barata: certo, conta: errado, cravada: certo }))), 'conta');
assert.strictEqual(com([1, 2].map(() => rodada({ solta: [1, 3], barata: [1, 3], conta: [1, 3], cravada: [1, 3] }))), null);
console.log('radar: tudo certo');
