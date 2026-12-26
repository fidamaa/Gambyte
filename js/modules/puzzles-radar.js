/* Radar dos temas dos puzzles ("Seus temas"): o mesmo desenho na página
   /puzzles (js/pages/puzzles.js) e nas Estatísticas do DNA (js/pages/dna-hub.js).
   html(s, {link}) devolve o HTML da caixa .pzp-radar a partir do estado dos
   puzzles (GambytePuzzle.lerRating()); link: o "Treinar" vira link para /puzzles. */
window.PuzzlesRadar = (function () {
  const TEMAS = { mate: 'Mate', garfo: 'Garfo', cravada: 'Cravada', espeto: 'Espeto', descoberto: 'Ataque descoberto', pecasolta: 'Peça solta', desvio: 'Desvio', sacrificio: 'Sacrifício', promocao: 'Promoção', final: 'Final', abertura: 'Abertura' };
  /* Radar dos temas: um rating de desempenho por tema, com os puzzles já
     contados. Desempenho = dificuldade média + 400 × (acertos − erros) / feitos
     (acertou tudo: média + 400; errou tudo: média − 400). Só entra no radar o
     tema com MIN_TEMA puzzles ou mais. */
  const MIN_TEMA = 5;
  function exataDe(s, v) {
    // shortcut: puzzles de antes de gravar a dificuldade (v[3]) contam com o rating atual, que fica perto deles
    const media = ((v[2] || 0) + (v[1] - (v[3] || 0)) * s.r) / v[1];
    return Math.max(100, media + 400 * (2 * v[0] - v[1]) / v[1]);
  }
  const desempenho = (s, v) => Math.round(exataDe(s, v));
  function html(s, opts = {}) {
    const nome = t => TEMAS[t] || t;
    const temas = Object.entries(s.temas || {}).filter(([t, v]) => TEMAS[t] && v && v[1] > 0);
    const prontos = temas.filter(([, v]) => v[1] >= MIN_TEMA).map(([t, v]) => [t, desempenho(s, v), v[1]]);
    const faltam = temas.filter(([, v]) => v[1] < MIN_TEMA).sort((a, b) => b[1][1] - a[1][1])
      .map(([t, v]) => `${MIN_TEMA - v[1]} de ${nome(t)}`);
    const txtFaltam = faltam.length ? `<p class="pzp-rd-falta">Para entrar no radar ${faltam.length > 1 ? 'faltam' : 'falta'} ${faltam.slice(0, 4).join(', ').replace(/, ([^,]*)$/, ' e $1')}${faltam.length > 4 ? ' e outros' : ''}.</p>` : '';
    let frase, svg = '';
    const porNota = prontos.slice().sort((a, b) => b[1] - a[1]), bom = porNota[0], fraco = porNota[porNota.length - 1];
    const temDois = porNota.length >= 2 && bom[1] - fraco[1] >= 50;
    // o resumo do rating de puzzles (antes ficava no plano de treino do DNA)
    const card = (rot, val, cls, sub) => `<li${cls ? ` class="${cls}"` : ''}><span>${rot}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</li>`;
    const lista = s.n ? `<ul class="pzp-rd-lista">${card('Rating', s.r)}${card('Feitos', s.n)}${card('Acerto', Math.round(s.ok / s.n * 100) + '%', '', `${s.ok} de ${s.n}`)}${card('Melhor sequência', s.rec)}`
      + (temDois ? card('Melhor tema', nome(bom[0]), 'bom', `${bom[1]} · ${s.temas[bom[0]][0]} de ${bom[2]} certos`) + card('Para treinar', nome(fraco[0]), 'fraco', `${fraco[1]} · ${s.temas[fraco[0]][0]} de ${fraco[2]} certos`) : '')
      + '</ul>' + (temDois ? (opts.link ? `<a class="pz-bt pzp-rd-treinar" style="text-decoration:none" href="/puzzles?tema=${fraco[0]}">Treinar ${nome(fraco[0])}</a>` : `<button type="button" class="pz-bt pzp-rd-treinar" data-tema="${fraco[0]}">Treinar ${nome(fraco[0])}</button>`) : '') : '';
    if (prontos.length < 3) {
      frase = s.n ? `O radar aparece com ${MIN_TEMA} puzzles em pelo menos 3 temas.` : `Resolva puzzles e veja aqui em que temas você vai melhor. Cada tema entra com ${MIN_TEMA} puzzles.`;
    } else {
      // ordem fixa (a do menu de temas), para o desenho não mudar de lugar
      const ordem = Object.keys(TEMAS);
      prontos.sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0]));
      frase = bom[1] - fraco[1] < 50 ? 'Você está parecido em todos os temas do radar.'
        : `Você vai melhor em <b>${nome(bom[0])}</b> (${bom[1]}) e pior em <b class="fraco">${nome(fraco[0])}</b> (${fraco[1]}).`;
      // escala: do centro (lo) à borda (hi), em centenas
      const lo = Math.max(0, Math.floor((fraco[1] - 200) / 100) * 100), hi = Math.ceil((bom[1] + 100) / 100) * 100;
      const W = 460, H = 380, cx = W / 2, cy = H / 2 + 4, R = 128, n = prontos.length;
      const ponto = (i, f) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
      const xy = p => p.map(c => c.toFixed(1)).join(',');
      const aneis = [0.25, 0.5, 0.75, 1].map(f => `<polygon points="${prontos.map((_, i) => xy(ponto(i, f))).join(' ')}" class="rd-anel"/>`).join('');
      const raios = prontos.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${xy(ponto(i, 1)).replace(',', '" y2="')}" class="rd-raio"/>`).join('');
      const esc = [0.5, 1].map(f => `<text x="${cx + 4}" y="${(cy - R * f + 12).toFixed(1)}" class="rd-esc">${Math.round(lo + (hi - lo) * f)}</text>`).join('');
      const fr = v => Math.max(0.04, (v - lo) / (hi - lo));
      const forma = prontos.map(([, v], i) => xy(ponto(i, fr(v)))).join(' ');
      const pts = prontos.map(([t, v], i) => { const [x, y] = ponto(i, fr(v)); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="rd-pt${t === bom[0] ? ' bom' : t === fraco[0] ? ' fraco' : ''}"/>`; }).join('');
      const rotulos = prontos.map(([t, v, q], i) => {
        const [x, y] = ponto(i, 1.17), anc = Math.abs(x - cx) < 8 ? 'middle' : x > cx ? 'start' : 'end';
        const dy = y < cy - R * 0.8 ? -10 : y > cy + R * 0.8 ? 6 : -2;
        return `<text x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${anc}" class="rd-rot"><tspan>${nome(t)}</tspan><tspan x="${x.toFixed(1)}" dy="1.2em" class="rd-num">${v}</tspan><title>${nome(t)}: ${v} em ${q} puzzles</title></text>`;
      }).join('');
      const desc = prontos.map(([t, v, q]) => `${nome(t)}: ${v} (${q} puzzles)`).join('; ');
      svg = `<svg viewBox="0 0 ${W} ${H}" class="pzp-rd-svg" role="img" aria-label="Radar dos temas. ${desc}.">${aneis}${raios}${esc}<polygon points="${forma}" class="rd-forma"/>${pts}${rotulos}</svg>`;
    }
    return `<div class="pzp-rd-txt"><h2>Seus temas</h2><p class="pzp-rd-frase">${frase}</p>${lista}${txtFaltam}<p class="pzp-rd-nota">Cada número é o rating que você mostra naquele tema, pela dificuldade dos puzzles e pelos acertos.</p></div>${svg}`;
  }

  // o rating de um tema, quando ele já entra no radar
  const nota = (s, t) => { const v = (s.temas || {})[t]; return v && v[1] >= MIN_TEMA ? desempenho(s, v) : ''; };
  // A mesma nota sem arredondar (null antes de entrar no radar) e o quanto um puzzle a mudou: "+2", "−6";
  // menos de 1 ponto sai com uma casa ("+0,3"). A teia do computador e o fim do puzzle usam.
  const exata = (s, t) => { const v = (s.temas || {})[t]; return v && v[1] >= MIN_TEMA ? exataDe(s, v) : null; };
  function ganho(antes, depois) {
    if (depois == null) return '';
    if (antes == null) return 'entrou';
    const d = Math.round(depois) - Math.round(antes) || Math.round((depois - antes) * 10) / 10;
    return d ? (d > 0 ? '+' : '−') + String(Math.abs(d)).replace('.', ',') : '';
  }
  return { TEMAS, MIN: MIN_TEMA, html, nota, exata, ganho };
})();
