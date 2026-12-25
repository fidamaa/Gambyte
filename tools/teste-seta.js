// Regra da seta ao vivo com um motor falso: node tools/teste-seta.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const ler = f => fs.readFileSync(path.join(__dirname, '..', 'js/modules', f), 'utf8');
const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', A = 'f1b5', B = 'f1c4', C = 'd2d4', D = 'b1c3';

function novo({ motores = 4, alternativas = false, arquivo = null } = {}) {
  let agora = 0; const tarefas = [], els = {}, buscas = [], tela = { seta: null, trocas: [], finas: [] };
  const el = id => els[id] || (els[id] = { textContent: '', classList: { toggle() {} } });
  el('show-alt-arrows').checked = alternativas;
  const pedir = (fen, prof, linhas, sobe, extra = {}) => { let fim; const p = new Promise(ok => { fim = ok; }); buscas.push({ fen, prof, linhas, sobe, fim, ...extra }); return p; };
  const g = { window: {}, fetch: () => ({ then: () => ({ then: f => { f(arquivo); return { catch() {} }; } }) }), console, Math, Map, Set, Object, Promise, performance: { now: () => agora }, localStorage: { getItem: () => null }, document: { getElementById: el },
    setTimeout: (f, ms) => { const t = { f, em: agora + ms }; tarefas.push(t); return t; }, clearTimeout: t => { const i = tarefas.indexOf(t); if (i >= 0) tarefas.splice(i, 1); },
    EvalBar: { update() {} }, EngineSuggestion: { updateArrow: u => { if (u && u !== tela.seta) tela.trocas.push(u); tela.seta = u; }, updateAlts: l => { tela.finas = (l || []).slice(1).map(x => x.uci); } },
    StockfishManager: { getEngineInfo: () => ({ kind: 'full', max: motores }), cancelar() {}, analyzeLive: (f, p, sobe, o) => pedir(f, p, o.multiPV, sobe, { viva: true }), analyzePosition: (f, p, l, m, sobe, o) => pedir(f, p, l, sobe, o) } };
  vm.createContext(g); vm.runInContext(ler('pgn-parser.js') + '\n' + ler('live-engine.js') + '\nthis.L = LiveEngine; this.P = PGNParser;', g);
  const passa = ms => { agora += ms; for (const t of tarefas.filter(t => t.em <= agora)) { tarefas.splice(tarefas.indexOf(t), 1); t.f(); } };
  const depois = uci => g.P.boardToFen(g.P.applyMoveUCI(g.P.fenToBoard(FEN), uci));
  const t = { L: g.L, tela, buscas, passa, linha: () => el('live-line').textContent, abre: () => { tela.trocas = []; g.L.analyze(FEN); passa(40); },
    viva: (prof, uci, cp) => { const b = buscas.filter(b => b.viva).pop(); b.sobe({ depth: prof, eval: cp, pv: [uci, 'a7a6'] }); passa(50); },
    // Nota do lance: busca da posição depois dele (do ponto de vista do adversário).
    nota: (uci, prof, cp) => { const b = buscas.filter(b => b.fen === depois(uci)).pop(); assert(b, 'pediu a nota de ' + uci); b.sobe({ depth: prof, eval: -cp, pv: ['a7a6', 'a2a3'] }); return b; },
    alts: (prof, lista) => { const b = buscas.filter(b => b.linhasVivas).pop(); b.sobe({ depth: prof, eval: lista[0][1], pv: [lista[0][0]], linhas: lista.map(([uci, ev]) => ({ uci, ev })) }); } };
  t.abre(); return t;
}
const comSeta = o => { const t = novo(o); for (let d = 10; d <= 16; d++) t.viva(d, A, 40); assert.strictEqual(t.tela.seta, A); return t; };

for (const motores of [1, 2, 4]) {
  { // Lances que valem o mesmo: a seta fica, inclusive na profundidade final.
    const t = comSeta({ motores }); t.viva(17, B, 42); t.viva(18, B, 45); t.nota(A, 16, 40);
    assert.deepStrictEqual(t.tela.trocas, [A]); assert(t.linha().startsWith('3. Bb5'), 'a linha acompanha a seta'); assert.strictEqual(t.L.melhorDe(FEN).pv[0], A); assert(t.L.melhorDe(FEN).depth >= 17); }
  { // O lance mostrado perde material: troca assim que a nota dele chega, mesmo com a busca já terminada.
    const t = comSeta({ motores }); t.viva(18, B, 38); assert.strictEqual(t.tela.seta, A); t.nota(A, 14, -250); assert.deepStrictEqual(t.tela.trocas, [A, B]); }
  { // Mate para quem joga, e o mostrado não dá mate: troca na hora, sem esperar nota.
    const t = comSeta({ motores }); t.viva(17, B, 29997); assert.strictEqual(t.tela.seta, B); }
  { // Avaliação salta e não há nota do mostrado: troca na hora.
    const t = comSeta({ motores }); t.viva(17, B, 260); assert.strictEqual(t.tela.seta, B); }
  { // Nota do mostrado mostra que ele leva mate.
    const t = comSeta({ motores }); t.viva(17, B, 30); t.nota(A, 15, -29996); assert.strictEqual(t.tela.seta, B); }
}
{ // Volta à posição: continua a seta que a pessoa viu.
  const t = comSeta(); t.viva(18, B, 45); t.nota(A, 18, 40); t.abre(); assert.deepStrictEqual(t.tela.trocas, [A]); }
{ // Alternativas: a ordem e a última linha oscilam, as setas finas ficam; saem só após 3 profundidades fora.
  const t = novo({ alternativas: true }); t.alts(12, [[A, 40], [B, 30], [C, 20]]); t.alts(13, [[A, 40], [C, 30], [D, 20]]);
  for (let d = 10; d <= 16; d++) t.viva(d, A, 40); assert.deepStrictEqual([...t.tela.finas], [B, C]);
  t.alts(14, [[A, 40], [C, 30], [D, 20]]); t.alts(15, [[A, 40], [B, 30], [C, 20]]); assert.deepStrictEqual([...t.tela.finas], [B, C]);
  for (let d = 16; d <= 20; d++) t.alts(d, [[A, 40], [C, 30], [D, 20]]); assert.deepStrictEqual([...t.tela.finas], [D, C]); }
{ // Posição do arquivo de aberturas: seta na hora, sem busca. Outro roque ou en passant possível é outra posição.
  const EP = 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq ', t = novo({ arquivo: { [FEN.slice(0, -4)]: '40 f1b5 a7a6', [EP + '-']: '50 d2d4', [EP + 'f6']: '60 e5f6' } });
  assert.deepStrictEqual(t.tela.trocas, [A]); assert(!t.buscas.some(b => b.viva)); assert.strictEqual(t.L.melhorDe(FEN).depth, 18);
  const ve = fen => { t.L.analyze(fen); t.passa(40); return t.tela.seta; };
  assert.strictEqual(ve(FEN.replace('KQkq', 'Qkq')), null); assert.strictEqual(ve(EP + 'f6 0 3'), 'e5f6'); assert.strictEqual(ve(EP + '- 0 3'), 'd2d4');
  assert.strictEqual(ve(FEN.replace(' w ', ' b ')), null); }
console.log('seta: tudo certo');
