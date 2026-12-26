/* Os erros grandes da partida (gafe, erro, chance perdida) e o "Tentar achar" da revisão deles:
   a posição de um erro no tabuleiro dos puzzles (js/puzzles-motor.js, carregado só no clique).
   Uma tentativa: acertou ou errou, aparece o lance do motor com o comentário (InsightsEngine.moveInsight).
   Errou: a posição entra na repetição espaçada do Suas posições (DNATreino), quando o DNA guardou o momento.
   Quem é "você": o lado que a pessoa tocou nesta partida; depois, o nome do DNA (PlayerDNA.meusNomes).
   Sem nenhum é palpite: o último lado escolhido em "Mostrar análise de" ou o de baixo do tabuleiro. */
const TenteDeNovo = (() => {
  const GRAVES = ['blunder', 'mistake', 'miss'];
  const norm = s => String(s || '').trim().toLowerCase();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let dlg = null, puzzle = null, partida = null, escolha = '';

  document.addEventListener('click', e => { const b = e.target.closest('[data-pov]'); if (b) escolha = b.dataset.pov === 'both' ? '' : b.dataset.pov; }, true);
  window.addEventListener('gambyte:partida', () => { escolha = ''; });

  // O lado com o seu nome. seguro: false quando o nome é só o mais visto em uma ou duas partidas guardadas
  function peloNome(p) {
    const h = (p || UIController.partida() || {}).headers || {};
    try {
      const nomes = PlayerDNA.meusNomes().map(norm), cor = nomes.includes(norm(h.White)) ? 'white' : nomes.includes(norm(h.Black)) ? 'black' : '';
      if (!cor) return { cor };
      const nome = norm(cor === 'white' ? h.White : h.Black), visto = PlayerDNA.nomesDisponiveis().find(d => norm(d.nome) === nome);
      const buscado = norm(JSON.parse(localStorage.getItem('gambyte_import_v1') || '{}').usuario);
      return { cor, seguro: !!PlayerDNA.sitesAtivos() || nomes.length > 1 || nome === 'você' || nome === buscado || !visto || visto.partidas > 2 };
    } catch (e) { return { cor: '' }; }   // sem DNA
  }
  // O lado de quem a partida é, ou '' quando não se sabe
  function certo(p) {
    if (escolha) return escolha;
    const n = peloNome(p);
    return n.seguro ? n.cor : '';
  }
  function lado(p) {
    const c = escolha || peloNome(p).cor;
    if (c) return c;
    let pov = '';
    try { pov = localStorage.getItem('gambyte_pov') || ''; } catch (e) { /* sem armazenamento */ }
    return pov === 'white' || pov === 'black' ? pov : BoardUI.isFlipped() ? 'black' : 'white';
  }
  function momentos(cor) {
    const p = typeof UIController !== 'undefined' && UIController.partida();
    if (!p || !p.movesData || !p.fensBefore) return [];
    cor = cor || lado(p);
    return p.movesData.filter((m, i) => m && m.color === cor && GRAVES.includes(m.classification) && m.bestMoveUCI && p.fensBefore[i] && !m.isCheckmate);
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

  function abrir(i) {
    partida = UIController.partida();
    if (!partida || !partida.movesData || !partida.movesData[i]) return;
    carregarMotor(() => {
      if (!dlg) {
        dlg = document.createElement('dialog');
        dlg.className = 'tdn';
        dlg.setAttribute('aria-label', 'Tentar achar o melhor lance');
        dlg.addEventListener('close', () => { if (puzzle && puzzle.parar) puzzle.parar(); puzzle = null; dlg.innerHTML = ''; });
        dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-tdn="fechar"]')) dlg.close(); });
        document.body.appendChild(dlg);
      }
      mostrar(partida.movesData[i], i, partida.fensBefore[i]);
      if (!dlg.open) dlg.showModal();
    });
  }

  function mostrar(m, i, f) {
    const G = window.GambytePuzzle;
    const virado = f.split(' ')[1] === 'b';
    const nLance = Math.floor(i / 2) + 1 + (m.color === 'white' ? '.' : '...');
    dlg.innerHTML = `<div class="pz tdn-pz"><div class="pz-tab">${G.tabuleiroHTML(f, virado)}</div><div class="pz-lado">
      <div class="tdn-topo"><p class="pz-kicker">Tentar achar</p><button type="button" class="tdn-x" data-tdn="fechar" aria-label="Fechar">×</button></div>
      <p class="pz-obj">No lugar de <b>${nLance} ${esc(m.san || partida.moves[i])}</b>, o que jogar?</p>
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
        if (certo) return;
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
        bts.insertAdjacentHTML('afterbegin', '<button type="button" class="pz-bt pz-bt-prox" data-tdn="fechar"><span>Voltar aos erros</span></button>');
        bts.querySelector('[data-tdn="fechar"]').focus();
      },
    });
  }

  return { momentos, abrir, lado, certo };
})();
