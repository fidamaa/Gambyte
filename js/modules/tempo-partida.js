/* Tempo gasto em cada lance, pelos relógios do PGN ([%clk], lidos em pgn-parser.js).
   Sem relógio, ou em partida por correspondência, devolve null. Teste: tools/teste-tempo.js */
const TempoPartida = (() => {
  // Segundos por lance, na ordem da partida; null no lance sem relógio.
  function porLance(parsed) {
    const rel = parsed && parsed.clocks, tc = String((parsed && parsed.headers && parsed.headers.TimeControl) || '');
    if (!rel || !rel.some(c => c != null) || tc.includes('/')) return null;
    const m = tc.match(/^(\d+)(?:\+(\d+))?$/), base = m ? +m[1] : null, inc = m && m[2] ? +m[2] : 0;
    return rel.map((c, i) => {
      const antes = i > 1 ? rel[i - 2] : base;
      // no 1º lance o Lichess não soma o acréscimo; o relógio também sobe quando o adversário dá tempo
      return c == null || antes == null ? null : Math.max(0, antes + (i > 1 ? inc : 0) - c);
    });
  }
  // Soma por fase de um lado. fases: [{ index, fase }], de InsightsEngine.fasesDe. Fase com lance sem relógio fica null.
  function porFase(tempos, fases) {
    const r = { opening: null, midgame: null, endgame: null };
    if (!tempos) return r;
    for (const k of Object.keys(r)) {
      // o 1º lance de cada lado não tem de onde contar quando o PGN não diz o ritmo
      const t = fases.filter(x => x.fase === k && !(x.index < 2 && tempos[x.index] == null)).map(x => tempos[x.index]);
      if (t.length && t.every(s => s != null)) r[k] = t.reduce((a, b) => a + b, 0);
    }
    return r;
  }
  // 45 → "45 s"; 80 → "1min20"; 3900 → "1h05"
  function texto(s) {
    if (s == null) return '';
    s = Math.round(s);
    const dois = n => String(n).padStart(2, '0');
    return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)}min${dois(s % 60)}` : `${Math.floor(s / 3600)}h${dois(Math.floor(s % 3600 / 60))}`;
  }
  return { porLance, porFase, texto };
})();
if (typeof module !== 'undefined') module.exports = TempoPartida;
