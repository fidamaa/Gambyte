// "Continuar análise": a linha guardada (JSON) volta igual, com as notas, o lance
// mostrado e os lances que ainda não tinham nota. node tools/teste-continuar.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const nada = () => {}, el = { classList: { add: nada, remove: nada } };
const ctx = vm.createContext({
  console: { log: nada }, document: { getElementById: () => el }, window: {},
  BoardUI: { render: nada, renderWithAnim: nada }, ArrowSystem: { redraw: nada },
  LiveEngine: { analyze: nada, parar: nada, fimDeJogo: nada }, EngineSuggestion: { updateArrow: nada },
  OpeningDetector: { isBookPosition: () => false },
  StockfishManager: { cancelar: nada, analyzePosition: () => new Promise(nada) },   // motor que nunca responde
});
const ler = f => fs.readFileSync(path.join(__dirname, '../js/modules', f), 'utf8');
vm.runInContext(ler('pgn-parser.js') + ler('free-play.js') + ';this.F = FreePlay;', ctx);
const F = ctx.F, ver = () => JSON.stringify([F.linha(), F.currentFEN(), F.getBranchView().path.map(p => p.san)]);

for (const [fen, lances] of [
  [undefined, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1']],          // com roque
  ['8/P6k/8/8/8/8/7K/8 w - - 0 1', ['a7a8r', 'h7g7', 'a8a7']],                    // posição aberta, com promoção
]) {
  F.start(fen);
  for (const u of lances) assert(F.tryMove(u.slice(0, 2), u.slice(2, 4), false, u[4]), u);
  F.linha().notas[0].classification = 'good';
  F.goBack(); F.goBack();
  const guardado = JSON.stringify(F.linha()), antes = ver();
  F.stop(); F.start(fen);
  F.retomar(JSON.parse(guardado));
  assert.strictEqual(ver(), antes);
  assert(F.linha().faltam.length === lances.length && F.canGoForward());
}
console.log('certo');
