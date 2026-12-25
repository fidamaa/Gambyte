// Escolha dos puzzles com o acervo de verdade e o relógio andando: node tools/teste-puzzles-acervo.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const RAIZ = path.join(__dirname, '..'), DIA = 864e5;
const fonte = fs.readFileSync(path.join(RAIZ, 'js/modules/puzzles-acervo.js'), 'utf8');
const faixas = JSON.parse(/id="pz-faixas">(.+?)</.exec(fs.readFileSync(path.join(RAIZ, 'puzzles.html'), 'utf8'))[1]);
const parte0 = fx => JSON.parse(fs.readFileSync(path.join(RAIZ, `js/data/puzzles/f${fx}.json`)));

let agora = Date.UTC(2026, 11, 25, 15), semente = 7;
const sorte = () => ((semente = (semente * 48271) % 2147483647) / 2147483647);   // sorteio repetível
function abrir(disco = {}) {   // uma visita à página; disco = localStorage do aparelho
  const v = { baixou: [], rede: true };
  const g = { Math: Object.assign(Object.create(Math), { random: sorte }), Date: { now: () => agora }, localStorage: { getItem: k => disco[k] || null, setItem: (k, x) => { disco[k] = x; } },
    fetch: async u => { if (!v.rede) throw new Error('sem rede'); v.baixou.push(u); const t = fs.readFileSync(path.join(RAIZ, u), 'utf8'); return { ok: true, json: async () => JSON.parse(t) }; } };
  vm.runInNewContext(fonte + ';this.A = PuzzlesAcervo;', g);
  return Object.assign(v, { a: g.A(faixas), disco });
}
const novo = (r, vistos = {}) => ({ r, hist: [], vistos });
// Treina `dias` dias, `porDia` puzzles por visita, com o rating parado (o caso que mais gasta o acervo).
async function treinar(s, tema, dias, porDia, disco = {}) {
  const feitos = [], baixadas = [];
  for (let d = 0; d < dias; d++, agora += DIA) {
    const v = abrir(disco);
    for (let i = 0; i < porDia; i++) {
      const p = await v.a.escolher(s, tema);
      assert(p, 'sempre acha um'); assert(!tema || p[4].split(' ').includes(tema), 'é do tema');
      feitos.push({ id: p[0], r: p[3], dist: Math.abs(p[3] - s.r), dia: v.a.hoje(), antes: s.vistos[p[0]] });
      s.vistos[p[0]] = v.a.hoje();
    }
    baixadas.push(v.baixou.length);
  }
  return { feitos, baixadas };
}
const soma = l => l.reduce((a, b) => a + b, 0), conta = (nome, { feitos, baixadas }) => {
  const d = feitos.map(f => f.dist).sort((a, b) => a - b), rep = feitos.filter(f => f.antes);
  console.log(`${nome}: ${feitos.length} puzzles, distância média ${(soma(d) / d.length).toFixed(0)}, 95% até ${d[d.length * .95 | 0]}, maior ${d[d.length - 1]}; repetidos ${rep.length}; partes por visita ${(soma(baixadas) / baixadas.length).toFixed(1)} (máx. ${Math.max(...baixadas)})`);
  return { maior: d[d.length - 1], rep };
};

(async () => {
  { // O caso do dono: 1839, Peça solta, e os 140 de antes já vistos em todas as faixas, sem data.
    const vistos = {}; for (const fx of faixas.f) for (const p of parte0(fx)) vistos[p[0]] = 1;
    const s = novo(1839, vistos), r = conta('1839 em Peça solta, 50 dias', await treinar(s, 'pecasolta', 50, 10));
    assert(r.maior <= 50 && !r.rep.length);
    const mais = conta('  mais 65 dias', await treinar(s, 'pecasolta', 65, 10)); assert(mais.maior <= 100 && !mais.rep.length);
    const volta = conta('  mais 60 dias', await treinar(s, 'pecasolta', 60, 10)); assert(volta.maior <= 150 && volta.rep.length && volta.rep.every(f => f.dia - f.antes > 120)); }
  { // Todos os temas: 200 dias sem repetir ninguém, sempre a até 50.
    const r = conta('1839 sem tema, 200 dias', await treinar(novo(1839), '', 200, 20)); assert(r.maior <= 50 && !r.rep.length); }
  for (const fx of [4, 8, 13, 23, 29]) for (const tema of ['mate', 'espeto', 'final']) {   // fácil, difícil e as pontas, onde há poucos
    const r = conta(`${fx * 100 + 50} em ${tema}, 30 dias`, await treinar(novo(fx * 100 + 50), tema, 30, 10)); assert(!r.rep.length); }
  { // Acabou tudo por perto: o já feito volta, mas só depois de 120 dias, e nunca antes de um novo a até 100.
    const s = novo(1839), a = abrir().a, disco = {}; const velho = a.hoje() - 121, ontem = a.hoje() - 1; let n = 0;
    for (const fx of [17, 18, 19]) for (let k = 0; k <= faixas.p[faixas.f.indexOf(fx)]; k++) for (const p of await a.carregar(fx, k)) if (Math.abs(p[3] - s.r) <= 100) s.vistos[p[0]] = n++ % 2 ? velho : ontem;
    const p = await abrir(disco).a.escolher(s, 'garfo'); assert.strictEqual(s.vistos[p[0]], velho); assert(Math.abs(p[3] - s.r) <= 100); }
  { // Sem internet: usa o que já baixou, abrindo a distância; sem nada baixado, devolve null.
    const s = novo(1500), v = abrir(); await v.a.escolher(s, ''); v.rede = false;
    for (let i = 0; i < 140; i++) { const p = await v.a.escolher(s, ''); if (!p) break; assert(!s.vistos[p[0]]); s.vistos[p[0]] = 1e5; }
    assert(Object.keys(s.vistos).length >= 130); const w = abrir(); w.rede = false; assert.strictEqual(await w.a.escolher(novo(1500), ''), null); }
  { // Histórico: acha pelo id um puzzle antigo (parte 0) e um novo, sem saber a parte.
    const v = abrir(), p = parte0(18)[7]; assert.strictEqual((await v.a.achar(p[0], 1700))[0], p[0]);
    const q = (await v.a.carregar(21, 5))[3], w = abrir(); assert.strictEqual((await w.a.achar(q[0], 2080))[0], q[0]); assert(w.baixou.length <= 4); }
  { // Datas: o 1 de antes vira o dia do histórico ou hoje; as datas que já existem ficam.
    const a = abrir().a, s = { hist: [[agora - 40 * DIA, 900, 'aaaaa', 1, 5]], vistos: { aaaaa: 1, bbbbb: 1, ccccc: 20000 } };
    a.datar(s); assert.deepStrictEqual({ ...s.vistos }, { aaaaa: a.hoje() - 40, bbbbb: a.hoje(), ccccc: 20000 }); }
  console.log('puzzles-acervo: tudo certo');
})().catch(e => { console.error(e); process.exit(1); });
