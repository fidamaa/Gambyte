/* "Tente de novo": logo depois da análise, a pessoa refaz os momentos em
   que errou (gafe, erro, chance perdida) no tabuleiro dos puzzles
   (js/puzzles-motor.js, carregado só no clique). Uma tentativa por
   momento: acertou ou errou, aparece o lance do motor com o comentário do
   lance (InsightsEngine.moveInsight) e segue para o próximo.
   Errou: a posição entra na repetição espaçada do Suas posições
   (DNATreino), quando é um dos momentos guardados no DNA.
   Quem é "você": o lado escolhido no Resumo; depois, o nome do DNA
   (PlayerDNA.meusNomes); sem nenhum, o lado de baixo do tabuleiro. */
const TenteDeNovo = (() => {
  const GRAVES = ['blunder', 'mistake', 'miss'];
  const norm = s => String(s || '').trim().toLowerCase();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let dlg = null, puzzle = null, fila = [], pos = 0, acertos = 0, partida = null;

  function lado(p) {
    p = p || UIController.partida() || {};
    // o lado escolhido em "Mostrar análise de" (insights-ui.js) vale primeiro
    let pov = '';
    try { pov = localStorage.getItem('gambyte_pov') || ''; } catch (e) { /* sem armazenamento */ }
    if (pov === 'white' || pov === 'black') return pov;
    const h = p.headers || {};
    let nomes = [];
    try { nomes = PlayerDNA.meusNomes().map(norm); } catch (e) { /* sem DNA */ }
    if (nomes.includes(norm(h.White))) return 'white';
    if (nomes.includes(norm(h.Black))) return 'black';
    return BoardUI.isFlipped() ? 'black' : 'white';
  }
  function momentos() {
    const p = typeof UIController !== 'undefined' && UIController.partida();
    if (!p || !p.movesData || !p.fensBefore) return [];
    const cor = lado(p);
    return p.movesData.map((m, i) => ({ m, i, f: p.fensBefore[i] }))
      .filter(x => x.m && x.m.color === cor && GRAVES.includes(x.m.classification) && x.m.bestMoveUCI && x.f && !x.m.isCheckmate);
  }

  // id do momento no treino do DNA (gid:ply), só se o DNA guardou esse momento
  function idTreino(i) {
    try {
      const chave = partida.moves.join(' ').slice(0, 600);
      const item = PlayerDNA.lerTudo().find(x => x.chave === chave);
      if (!item) return null;
      const det = [item.w, item.b].flatMap(l => (l && l.tr && l.tr.det) || []);
      return det.some(d => d.p === i) ? (item.gameId || PlayerDNA.hashChave(item.chave)) + ':' + i : null;
    } catch (e) { return null; }
  }

  function carregarMotor(feito) {
    if (window.GambytePuzzle) { feito(); return; }
    const s = document.createElement('script');
    s.src = '/js/puzzles-motor.js?v=22';
    s.onload = feito;
    s.onerror = () => AuthUI && AuthUI.showToast && AuthUI.showToast('Não foi possível abrir o treino. Tente de novo.', 'error');
    document.head.appendChild(s);
  }

  function abrir() {
    partida = UIController.partida();
    fila = momentos();
    if (!fila.length) return;
    pos = 0; acertos = 0;
    carregarMotor(() => {
      if (!dlg) {
        dlg = document.createElement('dialog');
        dlg.className = 'tdn';
        dlg.setAttribute('aria-label', 'Refazer meus erros');
        dlg.addEventListener('close', () => { if (puzzle && puzzle.parar) puzzle.parar(); puzzle = null; dlg.innerHTML = ''; });
        dlg.addEventListener('click', e => {
          if (e.target === dlg || e.target.closest('[data-tdn="fechar"]')) dlg.close();
          else if (e.target.closest('[data-tdn="prox"]')) { pos++; mostrar(); }
        });
        document.body.appendChild(dlg);
      }
      mostrar();
      if (!dlg.open) dlg.showModal();
    });
  }

  function mostrar() {
    const G = window.GambytePuzzle;
    if (puzzle && puzzle.parar) puzzle.parar();
    if (pos >= fila.length) {
      dlg.innerHTML = `<div class="tdn-fim"><p class="pz-kicker">Refazer meus erros</p>
        <p class="tdn-placar">Você acertou <b>${acertos} de ${fila.length}</b>.</p>
        <p>${acertos < fila.length ? 'Os que você errou voltam no <a href="/puzzles?posicoes=1">Suas posições</a> para fixar.' : 'Todos certos. Esses momentos não vão te pegar de novo.'}</p>
        <div class="pz-bts"><button type="button" class="pz-bt pz-bt-prox" data-tdn="fechar">Voltar à análise</button></div></div>`;
      return;
    }
    const { m, i, f } = fila[pos];
    const virado = f.split(' ')[1] === 'b';
    const nLance = Math.floor(i / 2) + 1 + (m.color === 'white' ? '.' : '...');
    const nome = (InsightsEngine.NOMES[m.classification] || '').toLowerCase();
    dlg.innerHTML = `<div class="pz tdn-pz"><div class="pz-tab">${G.tabuleiroHTML(f, virado)}</div><div class="pz-lado">
      <div class="tdn-topo"><p class="pz-kicker">Refazer meus erros · ${pos + 1} de ${fila.length}</p><button type="button" class="tdn-x" data-tdn="fechar" aria-label="Fechar">×</button></div>
      <p class="pz-obj">No lance ${nLance} você jogou <b>${esc(m.san || partida.moves[i])}</b> (${esc(nome)}).</p>
      <p class="pz-msg" role="status" aria-live="polite"></p>
      <div class="pz-expl" hidden><strong>Lance do motor:</strong> <span class="lances pz-linha"></span><p class="tdn-expl"></p></div>
      <div class="pz-bts"></div></div></div>`;
    const raiz = dlg.firstElementChild;
    const EP = MoveClassifier.epFromCp;
    // outro lance do motor quase igual ao melhor (Excelente ou melhor) também vale
    const bons = new Set((m.altUCI || []).filter(a => a && a.ev != null && m.bestEval != null && EP(m.bestEval) - EP(a.ev) < 0.02).map(a => a.uci));
    let primeira = true;
    puzzle = new G.Puzzle(raiz, { f, m: [m.bestMoveUCI], o: false }, {
      rotuloVer: 'Não sei',
      erro: 'Não foi esse.',
      aceitar: uci => bons.has(uci),
      aoLance(k, certo) {
        if (!primeira) return;
        primeira = false;
        if (certo) { acertos++; return; }
        const id = idTreino(i);
        if (id && typeof DNATreino !== 'undefined') DNATreino.responder(id, false, true);
        // uma tentativa só: mostra o lance do motor
        setTimeout(() => raiz.querySelector('[data-acao="resposta"]')?.click(), 900);
      },
      aoErrar() { if (primeira) { primeira = false; const id = idTreino(i); if (id && typeof DNATreino !== 'undefined') DNATreino.responder(id, false, true); } },
      aoTerminar() {
        let best = m.bestMoveUCI;
        try { best = PGNParser.uciToSan(PGNParser.fenToBoard(f), m.bestMoveUCI); } catch (e) { /* uci */ }
        const ins = InsightsEngine.moveInsight(m, best);
        raiz.querySelector('.tdn-expl').textContent = ins ? ins.comment : '';
        const bts = raiz.querySelector('.pz-bts');
        bts.querySelector('[data-acao="recomecar"]')?.remove();
        const ult = pos === fila.length - 1;
        bts.insertAdjacentHTML('afterbegin', `<button type="button" class="pz-bt pz-bt-prox" data-tdn="prox"><span>${ult ? 'Ver o resultado' : 'Próximo momento'}</span></button>`);
        bts.querySelector('[data-tdn="prox"]').focus();
      },
    });
  }

  return { momentos, abrir, lado };
})();
