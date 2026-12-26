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
  // Dicas de tempo de um lado, no máximo 3 e só casos claros: errou grande correndo, com relógio de sobra
  // ('correu'), ou demorou num lance de livro ('livro') ou para retomar a peça ('retomada').
  // ep: avaliação em chance de vitória (MoveClassifier.epFromCp). Em partida muito curta todo lance é corrido: nada.
  function dicas(parsed, moves, cor, ep) {
    const tempos = porLance(parsed), tc = tempos && String(parsed.headers.TimeControl || '').match(/^(\d+)(?:\+(\d+))?$/);
    if (!tc) return [];
    const base = +tc[1], total = base + 40 * (+tc[2] || 0);
    const meus = moves.filter(m => m && m.color === cor && tempos[m.index] != null);
    if (total < 180 || meus.length < 8) return [];
    const ts = meus.map(m => tempos[m.index]).sort((a, b) => a - b), med = ts[ts.length >> 1];
    const casa = i => (String(parsed.moves[i] || '').match(/x([a-h][1-8])/) || [])[1];
    const correu = [], demorou = [];
    for (const m of meus) {
      const i = m.index, s = tempos[i], antes = i > 1 ? parsed.clocks[i - 2] : base, cls = m.classification;
      if (['blunder', 'mistake', 'miss'].includes(cls)) {
        const custo = m.evalAfter == null ? 0 : ep(m.bestEval ?? m.evalBefore ?? 0) - ep(m.evalAfter);
        if (custo >= .15 && s <= Math.min(med / 2, Math.max(2, total * .008)) && antes >= Math.max(60, base * .4)) correu.push({ index: i, tipo: 'correu', s, sobra: antes, peso: custo });
      } else if (i > 1 && s >= Math.max(20, total * .05, med * 4)) {
        const tipo = cls === 'book' ? 'livro' : ['best-move', 'excellent'].includes(cls) && casa(i) && casa(i) === casa(i - 1) ? 'retomada' : '';
        if (tipo) demorou.push({ index: i, tipo, s, sobra: antes, peso: s });
      }
    }
    const peso = (a, b) => b.peso - a.peso;
    return [...correu.sort(peso), ...demorou.sort(peso)].slice(0, 3).sort((a, b) => a.index - b.index);
  }
  // 45 → "45 s"; 80 → "1min20"; 3900 → "1h05"
  function texto(s) {
    if (s == null) return '';
    s = Math.round(s);
    const dois = n => String(n).padStart(2, '0');
    return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)}min${dois(s % 60)}` : `${Math.floor(s / 3600)}h${dois(Math.floor(s % 3600 / 60))}`;
  }
  return { porLance, porFase, dicas, texto };
})();
if (typeof module !== 'undefined') module.exports = TempoPartida;
