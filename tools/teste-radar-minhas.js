'use strict';
/* Posições das partidas da pessoa no Radar (js/modules/radar-regra.js). Rode: node tools/teste-radar-minhas.js */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const G = { console, window: {}, localStorage: { getItem: () => null, setItem() {} } };
vm.createContext(G);
vm.runInContext(['js/modules/pgn-parser.js', 'js/modules/dna-treino.js', 'js/modules/radar-regra.js'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n;\n') + '\n;globalThis.M=RadarRegra;', G);
// a torre de a8 já estava atacada pela dama e as pretas jogaram o peão de a7
const f = 'r5k1/p4pp1/2Qbr2p/2p5/3p4/4P2P/Pq1B1PP1/R2R2K1 b - - 0 1';
const jogo = det => [{ quando: 1, adv: { nome: 'Ana' }, eu: { tr: { det: [Object.assign({ f, j: 'a7a6', r: ['c6a8'], t: ['pecas', 'ameaca'] }, det)] } } }];
const [x, ...resto] = G.M.minhas(jogo());
assert(x && !resto.length, 'uma posição');
assert(/ b$/.test(x.f) && x.p.length === 1 && x.p[0][0] === 'a8' && x.p[0][1] === 'c6' && x.p[0][2] === 'solta' && x.contra === 'Ana', JSON.stringify(x));
assert.strictEqual(G.M.minhas(jogo({ r: ['d2d4'] })).length, 0, 'sem a captura confirmada pelo motor, não entra');
assert.strictEqual(G.M.minhas(jogo({ t: ['plano', ''] })).length, 0, 'outro tipo de erro não entra');
assert.strictEqual(G.M.minhas([{ eu: null }, { eu: { tr: {} } }]).length, 0, 'partida sem diagnóstico');
console.log('radar-minhas ok');
