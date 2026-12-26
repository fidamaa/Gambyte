// node tools/teste-motores.js
// Fila e motores extras do stockfish-manager, com um Stockfish de mentira.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const codigo = fs.readFileSync(path.join(__dirname, '../js/modules/stockfish-manager.js'), 'utf8');
const esp = () => new Promise(r => setImmediate(r));

function novo({ nucleos = 16, memoria = 8, ua = 'Windows' } = {}) {
  const motores = [];
  let agora = 0, vigia = null;
  class Worker {
    constructor() { this.busca = null; this.pos = ''; this.vivo = true; motores.push(this); }
    diz(m) { queueMicrotask(() => this.vivo && this.onmessage && this.onmessage({ data: m })); }
    postMessage(m) {
      if (m === 'uci') this.diz('uciok');
      else if (m === 'isready') this.diz('readyok');
      else if (m.startsWith('position fen ')) this.pos = m.slice(13);
      else if (m.startsWith('go ')) { this.busca = this.pos; this.diz('info depth 1 multipv 1 score cp 10 pv e2e4'); }
      else if (m === 'stop') this.acabar();
    }
    acabar() { if (!this.busca) return; this.busca = null; this.diz('bestmove e2e4'); }
    terminate() { this.vivo = false; }
  }
  const ctx = {
    Worker, console: { log() {}, warn() {} }, URL: {}, CustomEvent: class {},
    location: { search: '?motor=full' }, navigator: { hardwareConcurrency: nucleos, deviceMemory: memoria, userAgent: ua },
    window: { dispatchEvent() {} }, document: { addEventListener() {}, getElementById: () => null, hidden: false },
    performance: { now: () => agora }, setTimeout, clearTimeout, queueMicrotask, setInterval: f => { vigia = f; },
  };
  vm.createContext(ctx);
  vm.runInContext(codigo + ';this.SM = StockfishManager;', ctx);
  return {
    SM: ctx.SM, motores,
    ligados: () => motores.filter(m => m.vivo),
    buscando: () => motores.filter(m => m.vivo && m.busca).map(m => m.busca),
    passar(ms) { agora += ms; vigia(); },
    async assentar() { for (let i = 0; i < 20; i++) await esp(); },
  };
}

(async () => {
  // Quantos motores cada aparelho aguenta.
  for (const [ap, esperado] of [
    [{}, 6], [{ nucleos: 32 }, 6], [{ nucleos: 12 }, 5], [{ nucleos: 8 }, 3], [{ nucleos: 6 }, 2], [{ memoria: 4 }, 2], [{ nucleos: 4 }, 1], [{ nucleos: 1 }, 1], [{ memoria: 2 }, 1],
    [{ ua: 'Android Mobile', nucleos: 6 }, 2], [{ ua: 'Android Mobile', nucleos: 8, memoria: 4 }, 1], [{ ua: 'iPhone', nucleos: 6 }, 1],
  ]) {
    const t = novo(ap); await t.SM.init();
    assert.strictEqual(t.SM.getEngineInfo().max, esperado, JSON.stringify(ap));
  }

  // Fila: sobem os extras, cada posição num motor, todas respondem, e saem depois de parados.
  {
    const t = novo({ nucleos: 10 }); await t.SM.init();
    assert.strictEqual(t.ligados().length, 1, 'parado, um motor só');
    const r = ['a', 'b', 'c', 'd', 'e', 'f'].map(f => t.SM.analyzePosition(f, 10, 1));
    await t.assentar();
    assert.strictEqual(t.ligados().length, 4);
    assert.deepStrictEqual(t.buscando().sort(), ['a', 'b', 'c', 'd']);
    assert.strictEqual(t.SM.getEngineInfo().motores, 1, 'o aviso da tela não conta os extras');
    for (let i = 0; i < 3; i++) { t.ligados().forEach(m => m.acabar()); await t.assentar(); }
    assert.strictEqual((await Promise.all(r)).filter(x => x.bestMove === 'e2e4').length, 6);
    t.passar(31000);
    assert.strictEqual(t.ligados().length, 1, 'extras parados são desligados');
  }

  // Preparar: sobe os extras sem fila, uma vez só, e eles saem se ninguém usar.
  {
    const t = novo(); await t.SM.init();
    t.SM.preparar(); t.SM.preparar(); await t.assentar();
    assert.strictEqual(t.ligados().length, t.SM.getEngineInfo().max);
    t.passar(31000); assert.strictEqual(t.ligados().length, 1);
  }

  // As buscas longas (frente) passam na frente das adiantadas, uma por motor, e saem com elas numa análise nova.
  {
    const t = novo({ nucleos: 6 }); await t.SM.init();
    for (const [f, par] of [['a', 1], ['b', 1], ['c', 2], ['d', 2], ['e', 1]]) t.SM.analyzePosition(f, 16, 3, [], null, { fundo: true, par });
    await t.assentar();
    for (const f of ['longa1', 'longa2', 'longa3']) t.SM.analyzePosition(f, 22, 1, [], null, { fundo: true, frente: true });
    t.ligados().forEach(m => m.acabar()); await t.assentar();
    assert.strictEqual(t.buscando().filter(f => f.startsWith('longa')).length, 2);
    t.SM.descartarFundo();
    t.ligados().forEach(m => m.acabar()); await t.assentar();
    assert.deepStrictEqual(t.buscando(), [], 'nada da análise antiga continua');
  }

  // Ao vivo: a nota urgente do lance não interrompe a busca da seta.
  {
    const t = novo({ nucleos: 6 }); await t.SM.init();
    t.SM.analyzeLive('vivo', 18, () => {});
    t.SM.analyzePosition('nota1', 12, 3, [], null, { urgente: true });
    t.SM.analyzePosition('nota2', 12, 3, [], null, { urgente: true });
    await t.assentar();
    assert.deepStrictEqual(t.buscando().sort(), ['nota1', 'vivo']);
    // Lance novo: a busca ao vivo antiga sai na hora, a nota continua.
    t.SM.analyzeLive('vivo2', 18, () => {});
    await t.assentar();
    assert.deepStrictEqual(t.buscando().sort(), ['nota1', 'vivo2']);
  }

  // Lance previsto jogado: a ao vivo vai para o motor que já adiantou a posição.
  {
    const t = novo({ nucleos: 8 }); await t.SM.init();
    t.SM.analyzeLive('atual', 18, () => {});
    for (const f of ['prev1', 'prev2']) t.SM.analyzePosition(f, 18, 1, [], null, { fundo: true, grupo: 'g', chave: f });
    await t.assentar();
    const dono = t.motores.find(m => m.busca === 'prev2');
    t.SM.cancelar('g'); await t.assentar();
    t.SM.analyzeLive('prev2', 18, () => {}, { chave: 'prev2' }); await t.assentar();
    assert.strictEqual(dono.busca, 'prev2');
    assert.deepStrictEqual(t.buscando(), ['prev2'], 'a posição antiga parou');
  }

  // Um motor só (aparelho fraco): continua como antes, a urgente passa na frente.
  {
    const t = novo({ nucleos: 2 }); await t.SM.init();
    t.SM.analyzeLive('vivo', 18, () => {});
    t.SM.analyzePosition('nota', 12, 3, [], null, { urgente: true });
    await t.assentar();
    assert.deepStrictEqual(t.buscando(), ['nota']);
    t.ligados()[0].acabar(); await t.assentar();
    assert.deepStrictEqual(t.buscando(), ['vivo']);
  }

  // Extra que quebra: sai, a posição volta para a fila e não sobem outros.
  {
    const t = novo({ nucleos: 6 }); await t.SM.init();
    const a = t.SM.analyzePosition('a', 10, 1), b = t.SM.analyzePosition('b', 10, 1);
    await t.assentar();
    t.ligados()[1].onerror({ message: 'sem memória' }); await t.assentar();
    assert.strictEqual(t.ligados().length, 1);
    for (let i = 0; i < 2; i++) { t.ligados()[0].acabar(); await t.assentar(); }
    assert.strictEqual((await a).bestMove, 'e2e4');
    assert.strictEqual((await b).bestMove, 'e2e4');
    assert.strictEqual(t.ligados().length, 1);
  }

  console.log('motores: tudo certo');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
