/* ==============================================================
   MODULE: torneios.js — seções, divisões e rodadas do mesmo torneio
   juntas pelo nome, e a força de cada um (Banco de partidas).
   ============================================================== */
const Torneios = (() => {
  // "X 2026 | Rapid | Boards 1-30", "X 2026 - Group B" e "X 2026 Blitz" → "X 2026".
  // Só corta onde o nome mostra uma parte; na dúvida, o torneio fica separado.
  function nome(ev) {
    let t = String(ev).split('|')[0].trim();
    t = t.replace(/^(.{5,}?\b(?:19|20)\d\d(?:\s?[/-]\s?(?:20)?\d\d(?!\d))?)(?!\s?[/-]\s?(?:20)?\d\d(?!\d))(?:\s*[-–:,(]|\s+\S).*$/, '$1');
    t = t.replace(/^(.{12,}?)\s+[-–]\s+.*$/, '$1');
    t = t.replace(/^(.{8,}?)[\s,:]+(?:Division|Div\.?|Group|Grupo|Section|Stage|Round) [A-Z0-9]{1,3}\b.*$/i, '$1');
    return t.trim() || String(ev).trim();
  }
  const chave = ev => nome(ev).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ');

  // [{ ev, eb, ep }] → Map evento → { n, media, forca }. forca é a média; com menos de 12 partidas, puxada para baixo.
  function forcas(partidas) {
    const m = new Map();
    for (const g of partidas) { const x = m.get(g.ev) || { n: 0, s: 0 }; x.n++; x.s += (g.eb + g.ep) / 2; m.set(g.ev, x); }
    for (const x of m.values()) { x.media = x.s / x.n; x.forca = x.n >= 12 ? x.media : (x.s + 2350 * 6) / (x.n + 6); }
    return m;
  }

  // Ordem da entrada: por semana, da mais nova; dentro dela, 3 partidas de cada torneio por vez, do mais forte ao mais fraco, a mais nova primeiro.
  function misturar(partidas, forca, hoje = Date.now()) {
    const semana = new Map(), dia = d => Date.UTC(d / 1e4 | 0, (d / 100 | 0) % 100 - 1, d % 100), vez = new Map();
    const sem = d => { if (!semana.has(d)) semana.set(d, Math.max(0, Math.floor((hoje - dia(d)) / 6048e5))); return semana.get(d); };
    return partidas.map(g => ({ g, s: sem(g.d), f: forca.get(g.ev).forca, e: g.eb + g.ep }))
      .sort((a, b) => a.s - b.s || b.f - a.f || (a.g.ev < b.g.ev ? -1 : a.g.ev > b.g.ev ? 1 : 0) || b.g.d - a.g.d || b.e - a.e)
      .map(x => { const k = x.s + '|' + x.g.ev, n = vez.get(k) || 0; vez.set(k, n + 1); x.v = Math.floor(n / 3); return x; })
      .sort((a, b) => a.s - b.s || a.v - b.v).map(x => x.g);   // a ordenação é estável: a força continua valendo
  }
  return { nome, chave, forcas, misturar };
})();
if (typeof module !== 'undefined') module.exports = Torneios;
