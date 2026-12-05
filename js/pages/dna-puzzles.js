/* DNA: faixa com o rating de puzzles (/puzzles). Os dados ficam neste
   aparelho, em localStorage "gambyte_puzzles" (js/puzzles-motor.js). */
(function () {
  const caixa = document.getElementById('dna-puzzles');
  if (!caixa) return;
  const TEMAS = { mate: 'Mate', garfo: 'Garfo', cravada: 'Cravada', espeto: 'Espeto', descoberto: 'Ataque descoberto', pecasolta: 'Peça solta', desvio: 'Desvio', sacrificio: 'Sacrifício', promocao: 'Promoção', final: 'Finais', abertura: 'Abertura' };
  // mesma chave por conta de js/puzzles-motor.js (GambytePuzzle.chave)
  function chave() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!/^sb-.+-auth-token$/.test(k)) continue;
        const v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession || {}).user);
        if (u && u.id) return 'gambyte_puzzles:' + u.id;
      }
    } catch (e) { /* sem armazenamento */ }
    return 'gambyte_puzzles';
  }
  function render() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(chave()) || 'null'); } catch (e) { s = null; }
    if (!s || !s.n) {
      caixa.innerHTML = '<div class="dna-pz-txt"><span class="dna-rot">Puzzles</span><p>Resolva puzzles de partidas reais e ganhe um rating de puzzles aqui.</p></div>'
        + '<a class="dna-btn" href="/puzzles">Resolver puzzles</a>';
      return;
    }
    const pct = Math.round((s.ok / s.n) * 100);
    // temas com pelo menos 3 puzzles: o melhor e o que mais precisa de treino
    const temas = Object.entries(s.temas || {}).filter(([, v]) => v[1] >= 3).map(([t, v]) => [t, v[0] / v[1], v]);
    temas.sort((a, b) => b[1] - a[1]);
    let dica = '';
    if (temas.length >= 2) {
      const bom = temas[0], fraco = temas[temas.length - 1];
      if (bom[1] > fraco[1]) dica = `Melhor tema: ${TEMAS[bom[0]] || bom[0]} (${bom[2][0]} de ${bom[2][1]}). Para treinar: ${TEMAS[fraco[0]] || fraco[0]} (${fraco[2][0]} de ${fraco[2][1]}).`;
    }
    caixa.innerHTML = '<div class="dna-pz-txt"><span class="dna-rot">Rating de puzzles</span>'
      + `<p class="dna-pz-nums"><b class="dna-pz-r">${s.r}</b><span><b>${s.n}</b> feitos</span><span><b>${pct}%</b> de acerto</span><span>melhor sequência: <b>${s.rec}</b></span></p>`
      + (dica ? `<p class="dna-pz-dica">${dica}</p>` : '') + '</div>'
      + '<a class="dna-btn dna-btn-sec" href="/puzzles">Resolver mais</a>';
  }
  render();
  addEventListener('storage', e => { if (e.key === chave() || /-auth-token$/.test(e.key || '')) render(); });
  addEventListener('pageshow', e => { if (e.persisted) render(); });
})();
