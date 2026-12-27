/* ==============================================================
   MODULE: ui-controller.js
   Manages DOM updates and user interactions: board, navegação,
   lista de lances, progresso, banner de abertura, etc.
   Depende de: board-ui.js, arrow-system.js, engine-suggestion.js,
               evaluation-bar.js, pgn-parser.js, opening-detector.js,
               move-classifier.js, chart-renderer.js, free-play.js,
               pgn-exporter.js, insights-ui.js (chamado condicionalmente)
   ============================================================== */
const UIController = (() => {

  const els = {
    pgnInput:          document.getElementById('pgn-input'),
    btnAnalyze:        document.getElementById('btn-analyze'),
    btnClear:          document.getElementById('btn-clear'),
    errorMsg:          document.getElementById('error-msg'),
    progressContainer: document.getElementById('progress-container'),
    progressTitle:     document.getElementById('progress-title'),
    progressDepth:     document.getElementById('progress-depth'),
    progressFill:      document.getElementById('progress-fill'),
    progressMoves:     document.getElementById('progress-move-count'),
    progressEta:       document.getElementById('progress-eta'),
    resultsSection:    document.getElementById('results-section'),
    movesList:         document.getElementById('moves-list'),
    chart:             document.getElementById('chart'),
    phaseIndicator:    document.getElementById('phase-indicator'),
    phaseText:         document.getElementById('phase-text'),
    openingBanner:     document.getElementById('opening-banner'),
    openingEco:        document.getElementById('opening-eco'),
    openingName:       document.getElementById('opening-name'),
    openingVariation:  document.getElementById('opening-variation'),
    whiteName:         document.getElementById('white-name'),
    whiteRating:       document.getElementById('white-rating'),
    whiteAcpl:         document.getElementById('white-acpl'),
    whiteAcc:          document.getElementById('white-acc'),
    whiteMistakes:     document.getElementById('white-mistakes'),
    whiteBlunders:     document.getElementById('white-blunders'),
    blackName:         document.getElementById('black-name'),
    blackRating:       document.getElementById('black-rating'),
    blackAcpl:         document.getElementById('black-acpl'),
    blackAcc:          document.getElementById('black-acc'),
    blackMistakes:     document.getElementById('black-mistakes'),
    blackBlunders:     document.getElementById('black-blunders'),
    navStart:          document.getElementById('nav-start'),
    navPrev:           document.getElementById('nav-prev'),
    navNext:           document.getElementById('nav-next'),
    navEnd:            document.getElementById('nav-end'),
    showEngineArrow:   document.getElementById('show-engine-arrow'),
  };

  const cntEls = {
    white: { book:document.getElementById('cnt-w-book'), brilliant:document.getElementById('cnt-w-brilliant'), great:document.getElementById('cnt-w-great'), excellent:document.getElementById('cnt-w-excellent'), 'best-move':document.getElementById('cnt-w-best-move'), good:document.getElementById('cnt-w-good'), inaccuracy:document.getElementById('cnt-w-inaccuracy'), mistake:document.getElementById('cnt-w-mistake'), miss:document.getElementById('cnt-w-miss'), blunder:document.getElementById('cnt-w-blunder') },
    black: { book:document.getElementById('cnt-b-book'), brilliant:document.getElementById('cnt-b-brilliant'), great:document.getElementById('cnt-b-great'), excellent:document.getElementById('cnt-b-excellent'), 'best-move':document.getElementById('cnt-b-best-move'), good:document.getElementById('cnt-b-good'), inaccuracy:document.getElementById('cnt-b-inaccuracy'), mistake:document.getElementById('cnt-b-mistake'), miss:document.getElementById('cnt-b-miss'), blunder:document.getElementById('cnt-b-blunder') }
  };

  // Navigation state
  let parsedGameRef  = null;
  let currentMoveIdx = -1;   // -1 = initial position, 0..n-1 = after move i
  let moveElementsRef = [];
  let analysisStartTime = null;

  // Ramificação do Modo Livre: quando o jogador faz um lance diferente do
  // original, o "resto" da partida vira uma variante ao vivo, classificada
  // conforme o Stockfish analisa — some se ele voltar ao lance base.
  let _branchBaseCtx = null; // { idx, moves, movesData }

  // ── Board size: responsive ──────────────────────────────────
  // Deixa o lance à vista rolando só a caixa dele: a lista ou, na tela única do computador, a aba inteira.
  function _mostrarNaLista(el) {
    const lista = el && el.closest('.moves-list');
    if (!lista || _listaFechada()) return;
    const cx = getComputedStyle(lista).overflowY === 'visible' ? lista.closest('.side-pane') : lista;
    const r = cx.getBoundingClientRect(), e = el.getBoundingClientRect();
    if (e.top < r.top) cx.scrollTop += e.top - r.top - 4;
    else if (e.bottom > r.bottom) cx.scrollTop += e.bottom - r.bottom + 4;
  }

  function getBoardSize() {
    // Tabuleiro como peça central da tela — proporcional à largura mas com
    // teto generoso, não um selo pequeno perdido ao lado dos outros painéis.
    // Celular com a tela de app: tabuleiro de ponta a ponta (js/tela-app.js)
    const app = document.querySelector('html.ta-on .ta-tab');
    if (app) return Math.floor(app.clientWidth);
    // Sala de aula no computador: o tabuleiro vai de ponta a ponta na altura; linha do motor, setas e
    // botões ficam à direita (css/aula-vivo.css, mesma media query). 68 = topo e 4px em cima e embaixo;
    // 500 = painel, barra de avaliação, botões e margens.
    if (document.documentElement.classList.contains('em-aula') && matchMedia('(min-width:761px) and (min-height:501px) and (orientation:landscape),(min-width:1101px) and (min-height:501px)').matches)
      return Math.floor(Math.max(160, Math.min(1600, window.innerHeight - 68, window.innerWidth - 500)) / 8) * 8;
    const panel = document.querySelector('.board-panel');
    // Tela única do computador (css/tela-pc.css): a medida é --tab-pc, a mesma em Analisar, Puzzles e Jogar (css/tela-app.css)
    if (panel && getComputedStyle(panel).display === 'contents') return Math.floor(document.getElementById('board-wrapper').clientWidth / 8) * 8;
    const width = panel && panel.clientWidth ? panel.clientWidth : Math.min(window.innerWidth - 32, 560);
    // 48 = barra de avaliação; mais a coluna de ferramentas, quando ela fica
    // ao lado (painel largo). No painel estreito ela vai para baixo.
    const ferr = document.getElementById('tab-ferr');
    const lado = ferr && getComputedStyle(ferr).flexDirection === 'column' ? ferr.offsetWidth + 8 : 0;
    // Celular (ferramentas embaixo): desconta a largura real da barra de avaliação
    // + o espaço entre ela e o tabuleiro; senão ela pula para a linha de cima.
    const barra = document.getElementById('eval-bar-wrapper');
    const bw = !lado && barra && barra.offsetWidth ? barra.offsetWidth + 8 : 48;
    const available = Math.max(160, width - bw - lado);
    // No computador, o tabuleiro inteiro (com as letras embaixo) cabe na tela
    // sem rolar: descontamos menu, barra de busca e avisos do motor em cima.
    const alturaUtil = window.innerWidth > 760 ? Math.max(document.documentElement.classList.contains('em-aula') ? 160 : 320, window.innerHeight - (document.documentElement.classList.contains('em-aula') ? 156 : 205)) : 9999;
    return Math.floor(Math.min(1000, available, alturaUtil) / 8) * 8;
  }

  function resizeBoard() {
    const board = document.getElementById("board-canvas");
    if (!board) return;
    const antes = BoardUI.sqSize();
    BoardUI.init(board, getBoardSize());
    ArrowSystem.init(document.getElementById("arrow-canvas"), board, BoardUI.sqSize);
    // selos do lance e do fim de partida acompanham o novo tamanho
    if (antes) for (const s of board.parentElement.querySelectorAll('div[style*="left:"]')) for (const lado of ['left', 'top']) {
      const v = parseFloat(s.style[lado]);
      if (v) s.style[lado] = v * BoardUI.sqSize() / antes + 'px';
    }
    BoardUI._forceRedraw();
  }

  // ── Init board ─────────────────────────────────────────────
  // O canvas precisa ser (re)criado toda vez que o board aparece (o
  // tamanho pode mudar), mas os event listeners dos controles só podem
  // ser ligados UMA VEZ — senão cada reset (Limpar, nova Análise, entrar
  // no tabuleiro vazio) empilhava um novo handler por cima do anterior.
  let _controlsBound = false;

  function initBoard() {
    const sz = getBoardSize();
    BoardUI.init(document.getElementById('board-canvas'), sz);
    EvalBar.init();
    ArrowSystem.init(
      document.getElementById('arrow-canvas'),
      document.getElementById('board-canvas'),
      BoardUI.sqSize
    );
    if (!_controlsBound) {
      _controlsBound = true;
      _bindBoardControls();
    }
    renderBoardAtMove(-1);
  }

  function _bindBoardControls() {
    // Sync show-engine-arrow toggle
    els.showEngineArrow.addEventListener('change', () => {
      ArrowSystem.setShowEngine(els.showEngineArrow.checked);
    });

    // ── module: board-rotation.js ── flip button
    const btnFlip = document.getElementById('btn-flip');
    if (btnFlip) {
      btnFlip.addEventListener('click', () => {
        const flipped = !BoardUI.isFlipped();
        console.log(`[DEBUG] ⇅ Inverter tabuleiro → flipped=${flipped}`);
        BoardUI.setFlipped(flipped);
        EvalBar.setFlipped(flipped);
        btnFlip.classList.toggle('active', flipped);
        if (FreePlay.isActive()) {
          console.log(`[DEBUG] ⇅ Flip durante Modo Livre — redesenhando FreePlay`);
          // força FreePlay a redesenhar no novo flip
          FreePlay._redrawPublic();
        } else if (_melhor) {
          quadro(_melhor.fen, _melhor.uci, { ..._melhor, parado: true });
        } else {
          renderBoardAtMove(currentMoveIdx);
        }
        // Pequeno delay para garantir que o canvas foi repintado antes das setas
        setTimeout(() => ArrowSystem.redraw(), 20);
      });
    }

    // ── Tabuleiro sempre interativo: clique e arrastar ─────────
    _bindBoardPointer();

    // ── Export PGN button — abre menu com opções Copiar/Baixar ─
    const btnExport = document.getElementById('btn-export-pgn');
    const pgnMenu    = document.getElementById('pgn-menu');
    const pgnMenuWrap = document.getElementById('pgn-menu-wrap');
    if (btnExport && pgnMenu) {
      btnExport.addEventListener('click', (e) => {
        e.stopPropagation();
        pgnMenu.hidden = !pgnMenu.hidden;
      });
      document.addEventListener('click', (e) => {
        if (!pgnMenu.hidden && pgnMenuWrap && !pgnMenuWrap.contains(e.target)) pgnMenu.hidden = true;
      });
      const btnCopy = document.getElementById('pgn-menu-copy');
      const btnDownload = document.getElementById('pgn-menu-download');
      if (btnCopy) btnCopy.addEventListener('click', async () => {
        pgnMenu.hidden = true;
        const ok = _usarLinhaLivre()
          ? await FreePlay.copyPGN()
          : await PGNExporter.copyGame(parsedGameRef);
        _flashPgnFeedback(btnExport, ok ? 'PGN copiado!' : 'Não foi possível copiar.');
      });
      // Compartilhar por link: a análise inteira ou o lance mostrado.
      const compartilhar = async (soLance) => {
        pgnMenu.hidden = true;
        let url;
        if (_usarLinhaLivre()) {
          // Linha jogada no tabuleiro: o lance vira a posição (FEN); a análise, a linha inteira.
          if (soLance) { url = new URL('/', location.origin); url.searchParams.set('fen', FreePlay.currentFEN()); url = url.toString(); }
          else url = await Compartilhar.link(PGNParser.parsePGN(FreePlay.pgnTexto()));
        } else if (_temPartida()) {
          url = await Compartilhar.link(parsedGameRef, soLance ? currentMoveIdx : null, _previa(soLance));
        } else {
          _flashPgnFeedback(btnExport, 'Analise uma partida para compartilhar.');
          return;
        }
        const r = await Compartilhar.enviar(url, soLance ? 'Lance no Gambyte' : 'Análise no Gambyte');
        if (r === 'copiado') _flashPgnFeedback(btnExport, soLance ? 'Link do lance copiado!' : 'Link da análise copiado!');
      };
      document.getElementById('pgn-menu-link-analise')?.addEventListener('click', () => compartilhar(false));
      document.getElementById('pgn-menu-link-lance')?.addEventListener('click', () => compartilhar(true));
      if (btnDownload) btnDownload.addEventListener('click', () => {
        pgnMenu.hidden = true;
        if (_usarLinhaLivre()) { FreePlay.exportPGN(); return; }
        PGNExporter.exportGame(parsedGameRef);
      });
    }
  }

  // A análise guarda 3 linhas por lance (2 alternativas). Quem pede 3
  // alternativas: busca só essa posição de novo com 4 linhas (não mexe na
  // análise nem na classificação; é só para as setas).
  function _alternativasExtras(idx) {
    const g = parsedGameRef;
    const md = g && g.movesData && g.movesData[idx];
    const fen = g && g.fensBefore && g.fensBefore[idx];
    const chave = document.getElementById('show-alt-arrows');
    if (!md || !fen || md._alt4 || md._alt4Busca || !chave || !chave.checked) return;
    if (!(typeof ArrowSystem !== 'undefined' && ArrowSystem.altQtd && ArrowSystem.altQtd() >= 3)) return;
    if (Array.isArray(md.altUCI) && md.altUCI.length >= 4) return;
    if (typeof StockfishManager === 'undefined' || !StockfishManager.analyzePosition) return;
    md._alt4Busca = true;
    StockfishManager.analyzePosition(fen, 16, 4, [], null, { movetime: 2500 }).then(res => {
      md._alt4Busca = false;
      if (!res || res.cancelled || !res.pvLines) return;
      const lista = res.pvLines.map((pv, k) => ({ uci: pv ? pv.split(' ')[0] : null, ev: res.evals ? res.evals[k] : null })).filter(a => a.uci);
      if (lista.length < 2) return;
      md._alt4 = lista;
      if (parsedGameRef === g && currentMoveIdx === idx && !_melhor && EngineSuggestion.updateAlts) EngineSuggestion.updateAlts(lista);
    });
  }

  function _flashPgnFeedback(btnExport, msg) {
    if (typeof Compartilhar !== 'undefined' && Compartilhar.aviso) {
      Compartilhar.aviso(msg, /não|analise uma/i.test(msg));
      return;
    }
    if (!btnExport) return;
    const label = btnExport.querySelector('span');
    if (!label) { if (typeof AuthUI !== 'undefined' && AuthUI.showToast) AuthUI.showToast(msg); return; }
    const original = label.textContent;
    label.textContent = msg;
    setTimeout(() => { label.textContent = original; }, 1500);
  }

  // ── Linha livre (variante jogada no tabuleiro) ───────────────
  // O tabuleiro é sempre interativo: na revisão de uma partida, pegar uma
  // peça abre uma linha a partir do lance mostrado; sem partida, a linha
  // começa da posição inicial.
  function _temPartida() { return !!(parsedGameRef && parsedGameRef.moves && parsedGameRef.moves.length); }

  // Prévia do link: a posição e as precisões (só com a análise concluída; entre as etapas ela ainda muda)
  let _concluida = null;
  function _analisePronta() { return !!parsedGameRef && _concluida === parsedGameRef; }
  addEventListener('gambyte:analise-concluida', () => { _concluida = parsedGameRef; _atualizarEndereco(); });
  function _previa(soLance) {
    const fens = parsedGameRef.fensAfter;
    const fen = !soLance ? fens[fens.length - 1] : currentMoveIdx < 0 ? _fenInicial() : fens[currentMoveIdx];
    const acc = _analisePronta() ? [els.whiteAcc, els.blackAcc].map(e => ((e && e.textContent.trim().match(/^(\d{1,3}(?:,\d)?)%$/)) || [])[1]) : [];
    return { fen, acc: acc.map(x => x && x.replace(',', '.')) };
  }
  // A barra de endereço mostra o link da análise (o mesmo do Compartilhar), para copiar e colar.
  let _endVez = 0, _endRef, _endPronta;
  async function _atualizarEndereco() {
    if (typeof Compartilhar === 'undefined' || (location.pathname !== '/' && location.pathname !== '/a')) return;
    const ref = _temPartida() ? parsedGameRef : null, pronta = !!ref && _analisePronta();
    if (ref === _endRef && pronta === _endPronta) return;
    _endRef = ref; _endPronta = pronta;
    const vez = ++_endVez;
    let alvo = null;
    if (ref) { try { alvo = new URL(await Compartilhar.link(ref, null, _previa(false))); } catch (e) { return; } }
    else if (location.pathname !== '/a') return; // sem partida: só limpa o endereço que nós pusemos
    if (vez !== _endVez) return;
    try { history.replaceState(history.state, '', (alvo ? alvo.pathname + alvo.search : '/') + location.hash); } catch (e) { /* ok */ }
  }

  // Exportar a linha livre só quando ela existe de fato (há lances nela,
  // ou não há partida carregada); senão exporta a partida.
  function _usarLinhaLivre() {
    if (!FreePlay.isActive()) return false;
    return FreePlay.lineLength() > 0 || !_temPartida();
  }

  function _enterFreePlay() {
    if (_melhor && _melhor.antes) { _avisar('gambyte:tentar'); if (FreePlay.isActive()) return; }   // mexeu na posição do erro: é uma tentativa
    const linha = (_melhor && _melhor.linha) || [];
    if (_melhor) { _melhor = null; currentMoveIdx--; ArrowSystem.clearManual(); }   // na tela está a demonstração: a linha começa com os lances dela
    const startFEN = currentMoveIdx < 0
      ? _fenInicial()
      : (parsedGameRef && parsedGameRef.fensAfter[currentMoveIdx]) || PGNParser.INITIAL_FEN;
    const baseIdx = currentMoveIdx;
    const ms = parsedGameRef && parsedGameRef.moveSquares && baseIdx >= 0 ? parsedGameRef.moveSquares[baseIdx] : null;
    const baseCtx = {
      idx: baseIdx,
      moves: parsedGameRef ? parsedGameRef.moves.slice(0, baseIdx + 1) : [],
      movesData: parsedGameRef && parsedGameRef.movesData ? parsedGameRef.movesData.slice(0, baseIdx + 1) : [],
      lastFrom: ms ? ms.from : null,
      lastTo: ms ? ms.to : null,
      // A análise da partida para uma posição dela (mesma busca que deu a
      // seta do melhor lance): o Modo Livre usa isto para classificar um
      // lance feito ali, em vez de uma busca nova e mais rasa que pode
      // discordar da seta (ex.: a seta diz Ba5 com mate e o lance Ba5
      // jogado saía "Excelente").
      analiseDe: fen => {
        const g = parsedGameRef;
        if (!g || !g.movesData || !g.fensBefore || !fen) return null;
        const chave = f => String(f).split(' ').slice(0, 4).join(' ');
        const alvo = chave(fen);
        for (let i = 0; i < g.fensBefore.length; i++) {
          const md = g.movesData[i];
          if (!md || !md.bestMoveUCI || chave(g.fensBefore[i]) !== alvo) continue;
          const alts = Array.isArray(md.altUCI) && md.altUCI.length ? md.altUCI : [{ uci: md.bestMoveUCI, ev: md.bestEval }];
          if (alts.some(a => a.ev == null)) return null;
          return { bestMove: md.bestMoveUCI, evals: alts.map(a => a.ev), pvLines: alts.map(a => a.uci), mateNs: md.mateNs || null, depth: md.depthReached || 16 };
        }
        return null;
      },
    };
    _branchBaseCtx = baseCtx;
    _showClassOverlay(null);
    FreePlay.start(startFEN, parsedGameRef ? parsedGameRef.headers : {}, baseCtx, () => renderBranch());
    for (const u of linha) FreePlay.tryMove(u.slice(0, 2), u.slice(2, 4), false, u[4]);
    if (!linha.length) FreePlay._redrawPublic();
  }

  // Volta para a partida carregada, descartando a linha livre.
  function _leaveBranch() {
    const base = _branchBaseCtx ? _branchBaseCtx.idx : currentMoveIdx;
    FreePlay.stop();
    _branchBaseCtx = null;
    document.querySelectorAll('.move-pair[data-branch="1"], .move-item[data-branch-in-base="1"]').forEach(el => el.remove());
    els.movesList.querySelectorAll('.move-pair').forEach(p => { p.style.display = ''; });
    moveElementsRef.forEach(el => { if (el) el.style.display = ''; });
    if (parsedGameRef) {
      updateOpeningBanner(parsedGameRef.moves);
      if (parsedGameRef.movesData) { updateChart(parsedGameRef.movesData); updatePlayerStats(parsedGameRef.movesData); }
    }
    return base;
  }

  // FEN mostrado na revisão (sem linha livre)
  // Posição de partida: a inicial do xadrez, ou a montada pela foto/print.
  function _fenInicial() { return (parsedGameRef && parsedGameRef.startFEN) || PGNParser.INITIAL_FEN; }

  function _fenRevisao() {
    if (_melhor) return _melhor.fen;
    if (!parsedGameRef || currentMoveIdx < 0) return _fenInicial();
    return parsedGameRef.fensAfter[currentMoveIdx] || PGNParser.INITIAL_FEN;
  }
  function _movivelNaRevisao(sq) {
    if (_melhor && _melhor.preso) return false;   // a tentativa errada ainda está voltando
    const st = PGNParser.fenToBoard(_fenRevisao());
    if (!st) return false;
    const p = st.board[8 - parseInt(sq[1], 10)][sq.charCodeAt(0) - 97];
    return !!p && (st.turn === 'w' ? p === p.toUpperCase() : p === p.toLowerCase());
  }

  // ── Clique e arrastar (mouse e toque) ─────────────────────────
  function _bindBoardPointer() {
    const cv = document.getElementById('board-canvas');
    const wrap = document.getElementById('board-wrapper');
    if (!cv || !wrap) return;
    let ghost = document.getElementById('drag-ghost');
    if (!ghost) {
      ghost = document.createElement('img');
      ghost.id = 'drag-ghost'; ghost.className = 'drag-ghost'; ghost.alt = ''; ghost.hidden = true;
      wrap.appendChild(ghost);
    }
    let press = null;       // { sq, x, y, id, wasSelected, dragging, touch }
    let ultimoHover = null;
    const sqAt = e => {
      const r = cv.getBoundingClientRect();
      return BoardUI.xyToSq(e.clientX - r.left, e.clientY - r.top);
    };
    const moverFantasma = e => {
      const r = wrap.getBoundingClientRect();
      const sz = BoardUI.sqSize() * (press && press.touch ? 1.35 : 1);
      const sobe = press && press.touch ? sz * 0.45 : 0;   // no toque, a peça fica acima do dedo
      ghost.style.width = ghost.style.height = sz + 'px';
      ghost.style.transform = 'translate(' + (e.clientX - r.left - sz / 2) + 'px,' + (e.clientY - r.top - sz / 2 - sobe) + 'px)';
    };

    // No celular: o dedo que começa numa casa vazia rola a página
    // normalmente; o que começa numa peça que pode andar (ou no destino da
    // peça escolhida) mexe no tabuleiro, como antes. O CSS deixa o
    // tabuleiro com touch-action: pan-y, e aqui a rolagem é cancelada
    // quando o toque é para jogar.
    cv.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0], r = cv.getBoundingClientRect();
      const sq = BoardUI.xyToSq(t.clientX - r.left, t.clientY - r.top);
      if (!sq) return;
      const sel = FreePlay.isActive() ? FreePlay.getSelection() : null;
      const jogar = FreePlay.isActive()
        ? FreePlay.isMovable(sq) || !!(sel && sel.sq && FreePlay.resolveTarget(sel.sq, sq))
        : _movivelNaRevisao(sq);
      if (jogar && e.cancelable) e.preventDefault();
    }, { passive: false });

    cv.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      ArrowSystem.clearManual();
      const sq = sqAt(e);
      if (!sq) return;
      e.preventDefault();
      // Na revisão, pegar uma peça de quem joga abre a linha livre aqui.
      if (!FreePlay.isActive()) {
        if (!_movivelNaRevisao(sq)) return;
        _enterFreePlay();
      }
      const sel = FreePlay.getSelection();
      if (sel.sq && FreePlay.resolveTarget(sel.sq, sq)) { // clique no destino (ou na torre, para rocar)
        FreePlay.tryMove(sel.sq, sq, true);
        press = null;
        return;
      }
      if (FreePlay.isMovable(sq)) {
        const wasSelected = sel.sq === sq;
        if (!wasSelected) FreePlay.select(sq);
        press = { sq, x: e.clientX, y: e.clientY, id: e.pointerId, wasSelected, dragging: false, touch: e.pointerType !== 'mouse' };
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
      } else {
        FreePlay.deselect();
        press = null;
      }
    });

    cv.addEventListener('pointermove', e => {
      if (!press || e.pointerId !== press.id) {
        if (e.pointerType !== 'mouse') return;
        const sq = sqAt(e);
        if (sq === ultimoHover) return;
        ultimoHover = sq;
        let cursor = 'default';
        if (sq) {
          if (FreePlay.isActive()) {
            if (FreePlay.isMovable(sq)) cursor = 'grab';
            else if (FreePlay.getSelection().targets.includes(sq)) cursor = 'pointer';
          } else if (_movivelNaRevisao(sq)) cursor = 'grab';
        }
        cv.style.cursor = cursor;
        return;
      }
      if (!press.dragging) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < (press.touch ? 6 : 4)) return;
        press.dragging = true;
        ghost.src = BoardUI.pieceSrc(FreePlay.pieceAt(press.sq));
        ghost.hidden = false;
        cv.style.cursor = 'grabbing';
        BoardUI.setDrag(press.sq);
      }
      moverFantasma(e);
      BoardUI.setHover(sqAt(e));
    });

    const soltar = (e, cancelar) => {
      if (!press || e.pointerId !== press.id) return;
      const p = press;
      press = null;
      try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* ok */ }
      if (p.dragging) {
        ghost.hidden = true;
        BoardUI.setHover(null);
        BoardUI.setDrag(null);
        cv.style.cursor = 'grab';
        const to = cancelar ? null : sqAt(e);
        if (to && to !== p.sq && FreePlay.tryMove(p.sq, to, false)) return;
        if (FreePlay.isActive()) FreePlay._redrawPublic(); // a peça volta para a casa
        else BoardUI._forceRedraw();
      } else if (p.wasSelected) {
        FreePlay.deselect();                               // segundo clique na mesma peça
      }
    };
    cv.addEventListener('pointerup', e => soltar(e, false));
    cv.addEventListener('pointercancel', e => soltar(e, true));
  }

  // No celular a lista mora numa caixa: fechada, medir a rolagem só atrasaria o lance.
  const _listaFechada = () => !!els.movesList.closest('dialog:not([open])');

  // Revisão dos erros (index-redesign.js): o que está no tabuleiro no lugar do lance marcado.
  // { fen, uci (o lance que trouxe até ela), antes: é a posição de antes do erro, linha: lances desde ela, … }
  let _melhor = null;
  const _semMexer = matchMedia('(prefers-reduced-motion: reduce)');
  // Um passo da demonstração. o: reverso (o lance uci é desfeito), hl (casas marcadas), seta, cls (selo), barra
  // (avaliação), motor (liga a linha do motor), solto (a peça já foi arrastada), parado (só redesenha), preso.
  function quadro(fen, uci, o = {}) {
    if (!parsedGameRef || FreePlay.isActive()) return false;
    const anterior = _melhor && _melhor.fen, board = __fenToBoard8x8(fen);
    _melhor = { ...o, fen, uci };
    const de = uci ? uci.slice(0, 2) : null, para = uci ? uci.slice(2, 4) : null;
    const [hlFrom, hlTo] = o.hl || (o.reverso ? [null, null] : [de, para]);
    ArrowSystem.clearManual();
    esconderSetas();
    if (uci && !o.parado && !_semMexer.matches) {
      BoardUI.renderWithAnim(board, de, para, null, null, { reverso: o.reverso, semMover: o.solto, hlFrom, hlTo, duration: 360 });
    } else {
      BoardUI.render(board, hlFrom, hlTo);
      if (uci && !o.parado && !o.reverso && anterior && window.Sons) Sons.doLance(board, __fenToBoard8x8(anterior), para);
    }
    if (o.seta) ArrowSystem.setManual([{ from: o.seta.slice(0, 2), to: o.seta.slice(2, 4), cor: 'verde' }]);
    if (o.barra) EvalBar.updateFromMoveData(o.barra);
    _barraRevisao(fen);
    _showClassOverlay(o.cls || null, para);
    els.navStart.disabled = els.navPrev.disabled = !!o.antes && currentMoveIdx < 1;
    els.navNext.disabled = els.navEnd.disabled = false;
    return true;
  }
  // Marca o lance errado na partida e mostra a posição de antes dele.
  function abrirErro(i) {
    navTo(i, true);
    const m = (parsedGameRef.moveSquares || [])[i - 1];
    quadro(parsedGameRef.fensBefore[i], null, { antes: true, hl: m ? [m.from, m.to] : [] });
  }
  function esconderSetas() { EngineSuggestion.updateArrow(null); if (EngineSuggestion.updateAlts) EngineSuggestion.updateAlts(null); }

  function renderBoardAtMove(idx, mudo) {
    if (!parsedGameRef) return;
    if (FreePlay.tentando()) FreePlay.stop();
    if (_melhor) {   // sai da demonstração pela posição de antes do erro, e o passo anima a partir dela
      const antes = parsedGameRef.fensBefore[currentMoveIdx];
      if (antes) BoardUI.render(__fenToBoard8x8(antes));
      _melhor = null; currentMoveIdx--;
    }
    const fensAft = parsedGameRef.fensAfter;

    const fen = idx < 0 ? _fenInicial()
              : idx < fensAft.length ? fensAft[idx]
              : fensAft[fensAft.length - 1];

    const board = __fenToBoard8x8(fen);

    let fromSq = null, toSq = null;
    const ms = parsedGameRef.moveSquares || [];
    if (idx >= 0 && ms[idx]) {
      fromSq = ms[idx].from;
      toSq   = ms[idx].to;
    }

    // Um lance para a frente: anima o lance (com captura e roque).
    // Um lance para trás: desfaz o lance seguinte (a peça volta e a
    // capturada reaparece). Saltos maiores: anima só o lance mostrado.
    if (idx === currentMoveIdx - 1 && ms[currentMoveIdx]) {
      const m = ms[currentMoveIdx];
      BoardUI.renderWithAnim(board, m.from, m.to, null, null, { reverso: true, hlFrom: fromSq, hlTo: toSq });
    } else {
      BoardUI.renderWithAnim(board, fromSq, toSq, null, null, idx === currentMoveIdx + 1 ? { mudo } : { prev: null, mudo });
    }

    // Engine arrow
    ArrowSystem.clearManual();
    _barraRevisao(fen);
    if (parsedGameRef.movesData) {
      const md = parsedGameRef.movesData[idx];
      if (md && md.bestMoveUCI) {
        EngineSuggestion.updateArrow(md.bestMoveUCI);
      } else {
        EngineSuggestion.updateArrow(null);
      }
      if (EngineSuggestion.updateAlts) EngineSuggestion.updateAlts(md && (md._alt4 || md.altUCI));
      _alternativasExtras(idx);
      // ── module: evaluation-bar.js ── sync eval bar
      EvalBar.updateFromMoveData(md || null);
    } else if (idx < 0) {
      EvalBar.update(0, false, 0);
    }
    // Lance que deu xeque-mate: aviso no tabuleiro e barra inteira para quem venceu.
    const sanAqui = parsedGameRef.moves && parsedGameRef.moves[idx];
    const mdAqui  = parsedGameRef.movesData && parsedGameRef.movesData[idx];
    _fenMate = idx >= 0 && ((mdAqui && mdAqui.isCheckmate) || (sanAqui && String(sanAqui).includes('#'))) ? fen : null;
    if (_fenMate) LiveEngine.fimDeJogo(fen);

    els.navStart.disabled = idx < 0;
    els.navPrev.disabled  = idx < 0;
    els.navEnd.disabled   = idx >= (fensAft.length - 1);
    els.navNext.disabled  = idx >= (fensAft.length - 1);

    for (let i = 0; i < moveElementsRef.length; i++) {
      const el = moveElementsRef[i];
      if (!el) continue;
      if (i === idx) {
        el.classList.add('active');
        _mostrarNaLista(el);
      } else {
        el.classList.remove('active');
      }
    }

    currentMoveIdx = idx;

    // Atualizar gráfico com cursor no lance atual
    if (parsedGameRef && parsedGameRef.movesData) {
      updateChart(parsedGameRef.movesData, idx);
    }

    // Overlay de classificação do lance
    if (parsedGameRef && parsedGameRef.movesData && idx >= 0) {
      const md  = parsedGameRef.movesData[idx];
      const toSq = parsedGameRef.moveSquares && parsedGameRef.moveSquares[idx]
                   ? parsedGameRef.moveSquares[idx].to
                   : null;
      _showClassOverlay(md ? md.classification : null, toSq);
      // ── INSIGHTS POR LANCE ──
      if (typeof InsightsUI !== 'undefined' && md) InsightsUI.renderMoveInsight(md);
    } else {
      _showClassOverlay(null, null);
    }
    // Avisa o resto da página (info do lance, momentos-chave) qual lance está na tela.
    _avisar('gambyte:lance-atual', { idx, parsed: parsedGameRef });
  }

  // Eventos para os painéis da página; os de lances vêm no máximo uma vez por quadro.
  const _pendentes = {};
  function _avisar(nome, detail, juntar) {
    if (!juntar) { window.dispatchEvent(new CustomEvent(nome, { detail })); return; }
    _pendentes[nome] = detail;
    if (_pendentes[nome + ':raf']) return;
    _pendentes[nome + ':raf'] = requestAnimationFrame(() => {
      _pendentes[nome + ':raf'] = 0;
      window.dispatchEvent(new CustomEvent(nome, { detail: _pendentes[nome] }));
    });
  }

  // Barra da análise ao vivo durante a revisão: a linha do motor para a
  // posição mostrada. A seta continua sendo a da análise da partida (o
  // melhor lance no lugar do que foi jogado). Enquanto a partida ainda está
  // sendo analisada, não disputa o motor com ela.
  let _fenMate = null;   // posição de xeque-mate mostrada na revisão
  function _barraRevisao(fen) {
    if (_melhor && !_melhor.motor) { LiveEngine.parar(' '); return; }   // a linha do motor entregaria a resposta
    if (fen && fen === _fenMate) { LiveEngine.fimDeJogo(fen); return; }
    if (els.progressContainer.classList.contains('visible')) {
      LiveEngine.parar(document.querySelector('.ta-analise') ? '' : 'Análise da partida em andamento…');   // no celular a faixa do alto já mostra o andamento
      return;
    }
    LiveEngine.analyze(fen, { arrow: false, evalBar: false });
  }

  // ── FEN → 8x8 board ────────────────────────────────────────
  function __fenToBoard8x8(fen) {
    const rows = fen.split(' ')[0].split('/');
    const board = [];
    for (const row of rows) {
      const line = [];
      for (const ch of row) {
        if (/\d/.test(ch)) for (let i = 0; i < parseInt(ch); i++) line.push('');
        else line.push(ch);
      }
      board.push(line);
    }
    return board;
  }

  // ── Navigation ──────────────────────────────────────────────
  // No Modo Livre, as MESMAS setas/teclas navegam a linha do Modo Livre
  // (Voltar/Avançar) em vez da partida carregada — sem botões extras.
  function navigate(delta) {
    if (_melhor && (!FreePlay.hasTree() || FreePlay.tentando())) {   // revisão: o passo conta da posição de antes do erro
      const para = currentMoveIdx - 1 + (_melhor.antes || delta > 0 ? delta : 0);
      if (para >= -1) renderBoardAtMove(para);
      return;
    }
    if (FreePlay.hasTree()) {
      if (delta < 0) {
        if (FreePlay.canGoBack()) { FreePlay.goBack(); return; }
        if (!_temPartida()) return;
        const base = _leaveBranch();
        renderBoardAtMove(Math.max(-1, base - 1));
        return;
      }
      if (FreePlay.canGoForward()) { FreePlay.goForward(); return; }
      if (_temPartida() && FreePlay.lineLength() === 0) {
        const base = _leaveBranch();
        renderBoardAtMove(Math.min(parsedGameRef.fensAfter.length - 1, base + 1));
      }
      return;
    }
    if (!parsedGameRef) return;
    const max = parsedGameRef.fensAfter.length - 1;
    const newIdx = Math.max(-1, Math.min(max, currentMoveIdx + delta));
    if (newIdx !== currentMoveIdx) renderBoardAtMove(newIdx);
  }

  function navTo(idx, mudo) {
    if (!parsedGameRef) return;
    if (FreePlay.hasTree() && _temPartida()) _leaveBranch();
    renderBoardAtMove(idx, mudo);
  }

  function navToStart() {
    if (FreePlay.hasTree() && !_temPartida()) { FreePlay.gotoIndex(-1); return; }
    navTo(-1);
  }

  function navToEnd() {
    if (FreePlay.hasTree() && (!_temPartida() || FreePlay.lineLength() > 0)) {
      FreePlay.gotoIndex(FreePlay.lineLength() - 1);
      return;
    }
    if (parsedGameRef) navTo(parsedGameRef.fensAfter.length - 1);
  }

  // ── Opening banner ──────────────────────────────────────────
  function updateOpeningBanner(moves) {
    AberturaNome.mostrar(document.getElementById('live-ab'), parsedGameRef && parsedGameRef.startFEN ? [] : moves);
    els.openingBanner.classList.add('visible');
    // nome original da base ECO, para o que fica guardado (DNA, histórico)
    els.openingName.dataset.original = '';
    if (parsedGameRef && parsedGameRef.startFEN) {
      els.openingEco.textContent      = '—';
      els.openingName.textContent     = 'Posição montada';
      els.openingVariation.textContent = 'Lida da imagem. Jogue no tabuleiro ou siga a linha do motor.';
      return;
    }
    const result = OpeningDetector.detect(moves);
    if (!moves.length) {
      els.openingEco.textContent      = '—';
      els.openingName.textContent     = 'Posição inicial';
      els.openingVariation.textContent = 'Jogue no tabuleiro ou traga uma partida logo abaixo.';
    } else if (result) {
      els.openingEco.textContent      = result.eco;
      els.openingName.dataset.original = result.name;
      els.openingName.textContent     = typeof AberturaPT !== 'undefined' ? AberturaPT.nome(result.name) : result.name;
      els.openingVariation.textContent = (typeof AberturaPT !== 'undefined' ? AberturaPT.variante(result.variation) : result.variation) || '';
    } else {
      els.openingEco.textContent      = '—';
      els.openingName.textContent     = 'Fora de livro';
      els.openingVariation.textContent = '';
    }
  }

  // ── Error / progress / analyze ─────────────────────────────
  function showError(msg) { els.errorMsg.textContent = msg; els.errorMsg.classList.remove('aviso'); els.errorMsg.classList.add('visible'); }
  function hideError()    { els.errorMsg.classList.remove('visible'); }

  function setAnalyzing(active) {
    els.btnAnalyze.disabled = active;
    els.btnAnalyze.textContent = active ? 'Analisando…' : 'Analisar Partida';
    if (active) {
      els.phaseIndicator.classList.remove('hidden');
      window.pausarFechadas?.();   // no celular ele fica numa caixa recolhida
      els.progressContainer.classList.add('visible');
      analysisStartTime = Date.now();
    } else {
      els.phaseIndicator.classList.add('hidden');
    }
  }

  function showResults(parsedGame) {
    // Mostrar uma partida (nova análise, ou o tabuleiro vazio de "Limpar")
    // sempre descarta de vez qualquer árvore do Modo Livre anterior —
    // mas SAIR do Modo Livre sozinho (botão "Sair"/toggle) não passa por
    // aqui, então o que foi feito lá só se perde se o usuário realmente
    // trocar de partida ou limpar.
    if (FreePlay.isActive() || FreePlay.hasTree()) FreePlay.stop();
    _branchBaseCtx = null;

    parsedGameRef = parsedGame;
    if (currentMoveIdx >= 0) { EngineSuggestion.updateArrow(null); EngineSuggestion.updateAlts(null); }   // a seta era de um lance da outra partida
    currentMoveIdx = -1;

    const headers = parsedGame.headers;
    RatingModel.definirContexto(headers);
    els.resultsSection.classList.add('visible');
    els.whiteName.textContent    = headers.White || 'Brancas';
    els.blackName.textContent    = headers.Black || 'Pretas';
    // Partida nova: zera os números dos jogadores e o gráfico.
    if (!parsedGame.moves.length || !parsedGame.movesData) _resetPlayerStats();
    ChartRenderer.clear(els.chart);

    // Opening detection
    updateOpeningBanner(parsedGame.moves);
    // Ritmo da partida (Bullet, Blitz, Rápida…), quando o PGN traz o TimeControl
    const ritmoEl = document.getElementById('opening-ritmo');
    if (ritmoEl) {
      const rot = typeof PlayerDNA !== 'undefined' && PlayerDNA.ritmoRotulo ? PlayerDNA.ritmoRotulo(headers.TimeControl) : '';
      ritmoEl.textContent = rot;
      ritmoEl.hidden = !rot;
    }

    // Init board
    initBoard();
    renderBoardAtMove(-1);
    _avisar('gambyte:partida', { parsed: parsedGame });
    if (!parsedGame.movesData) _atualizarEndereco();
  }

  // ── Tabuleiro vazio (sempre presente) ────────────────────────
  // Monta uma "partida" vazia e entra direto no Modo Livre — usado na
  // carga inicial da página (o tabuleiro já aparece antes de colar
  // qualquer PGN) e sempre que "Limpar" é clicado (reinicia do zero).
  function showEmptyBoard() {
    const emptyGame = {
      headers: { White: 'Brancas', Black: 'Pretas' },
      moves: [], fensBefore: [], fensAfter: [], moveSquares: []
    };
    showResults(emptyGame);
    initMovesList(emptyGame);
    _enterFreePlay();
  }

  // Abre uma posição montada (foto ou print do tabuleiro) para jogar e
  // analisar ao vivo. brancasEmbaixo decide o lado do tabuleiro.
  function showPosition(fen, brancasEmbaixo = true) {
    const game = {
      headers: { White: 'Brancas', Black: 'Pretas', SetUp: '1', FEN: fen },
      moves: [], fensBefore: [], fensAfter: [], moveSquares: [], startFEN: fen,
    };
    orientar(brancasEmbaixo);
    showResults(game);
    initMovesList(game);
    _enterFreePlay();
  }

  // Põe as brancas embaixo (true) ou as pretas (false).
  function orientar(brancasEmbaixo) {
    const virar = !brancasEmbaixo;
    BoardUI.setFlipped(virar);
    EvalBar.setFlipped(virar);
    document.getElementById('btn-flip')?.classList.toggle('active', virar);
  }

  function initMovesList(parsedGame) {
    parsedGameRef = parsedGame;
    _avaliado = -1;
    const { moves } = parsedGame;
    els.movesList.innerHTML = '';
    moveElementsRef = [];

    for (let i = 0; i < moves.length; i += 2) {
      const pairDiv = document.createElement('div');
      pairDiv.className = 'move-pair';

      const numDiv = document.createElement('div');
      numDiv.className = 'move-number';
      numDiv.textContent = (Math.floor(i / 2) + 1) + '.';
      pairDiv.appendChild(numDiv);

      const wDiv = createMoveEl(i, moves[i]);
      pairDiv.appendChild(wDiv);
      moveElementsRef[i] = wDiv;

      if (i + 1 < moves.length) {
        const bDiv = createMoveEl(i + 1, moves[i + 1]);
        pairDiv.appendChild(bDiv);
        moveElementsRef[i + 1] = bDiv;
      } else {
        pairDiv.appendChild(document.createElement('div'));
      }

      els.movesList.appendChild(pairDiv);
    }
  }

  // Redesenha a cauda da lista de lances com a linha atual do Modo Livre
  // (do início até o ponteiro — pode ser a linha original ou já ter sido
  // substituída por uma ramificação), e atualiza gráfico/abertura/
  // estatísticas com base+linha combinados.
  function renderBranch() {
    if (!_branchBaseCtx) return;
    const { idx: baseIdx } = _branchBaseCtx;
    const { path } = FreePlay.getBranchView();
    _seloLivre(path);

    document.querySelectorAll('.move-pair[data-branch="1"]').forEach(p => p.remove());
    document.querySelectorAll('.move-item[data-branch-in-base="1"]').forEach(el => el.remove());

    // Peça só selecionada (nenhum lance novo ainda): a lista e o gráfico
    // continuam sendo os da partida.
    if (FreePlay.lineLength() === 0 && _temPartida()) {
      els.movesList.querySelectorAll('.move-pair').forEach(p => { p.style.display = ''; });
      moveElementsRef.forEach(el => { if (el) el.style.display = ''; });
      const fim = parsedGameRef.fensAfter.length - 1;
      els.navStart.disabled = baseIdx < 0;
      els.navPrev.disabled  = baseIdx < 0;
      els.navEnd.disabled   = baseIdx >= fim;
      els.navNext.disabled  = baseIdx >= fim;
      return;
    }

    // Esconde pares INTEIROS além do ponto de ramificação (não só as
    // células — senão sobrava o número "6.", "7."... com a linha vazia).
    // O par que CONTÉM o lance base fica visível; só a célula preta é
    // escondida ali quando o lance base foi das brancas (baseIdx par).
    els.movesList.querySelectorAll('.move-pair').forEach((pairDiv, pairIdx) => {
      const whiteIdx = pairIdx * 2;
      const blackIdx = whiteIdx + 1;
      pairDiv.style.display = (whiteIdx > baseIdx) ? 'none' : '';
      if (moveElementsRef[blackIdx]) {
        moveElementsRef[blackIdx].style.display = (blackIdx > baseIdx) ? 'none' : '';
      }
    });

    let k0 = 0;
    if (baseIdx >= 0 && baseIdx % 2 === 0 && path.length > 0) {
      // Lance base foi das brancas — o 1º lance do caminho (pretas)
      // completa o MESMO par visual, em vez de abrir um novo. O lance
      // preto original fica só escondido (display:none não participa do
      // grid), então a nova célula ocupa a 3ª coluna automaticamente.
      const baseEl = moveElementsRef[baseIdx];
      const basePair = baseEl ? baseEl.parentElement : null;
      if (basePair) {
        const bEl = _createBranchMoveEl(path[0]);
        bEl.dataset.branchInBase = '1';
        basePair.appendChild(bEl);
        k0 = 1;
      }
    }
    // Posição montada (foto/print): a numeração segue o FEN e, se as
    // pretas começam, o primeiro par tem a casa das brancas vazia.
    const fenIni = parsedGameRef && parsedGameRef.startFEN;
    const pretasComecam = !!fenIni && fenIni.split(' ')[1] === 'b';
    const desloc = pretasComecam ? 1 : 0;
    const n0 = fenIni ? (parseInt(fenIni.split(' ')[5], 10) || 1) : 1;
    let pairDiv = null;
    for (let k = k0; k < path.length; k++) {
      const globalIdx = baseIdx + 1 + k + desloc;
      if (globalIdx % 2 === 0 || !pairDiv) {
        pairDiv = document.createElement('div');
        pairDiv.className = 'move-pair';
        pairDiv.dataset.branch = '1';
        const numDiv = document.createElement('div');
        numDiv.className = 'move-number';
        numDiv.textContent = (n0 + Math.floor(globalIdx / 2)) + '.';
        pairDiv.appendChild(numDiv);
        if (globalIdx % 2 === 1) {
          const vazio = document.createElement('div');
          vazio.className = 'move-item move-vazio';
          vazio.textContent = '…';
          pairDiv.appendChild(vazio);
        }
        els.movesList.appendChild(pairDiv);
      }
      pairDiv.appendChild(_createBranchMoveEl(path[k]));
    }
    _mostrarNaLista(els.movesList.lastElementChild);

    const branchMovesData   = path.map(p => p.moveData);
    const combinedMoves     = _branchBaseCtx.moves.concat(path.map(p => p.san));
    const combinedMovesData = _branchBaseCtx.movesData.concat(branchMovesData);
    updateOpeningBanner(combinedMoves);
    if (combinedMovesData.some(m => m.evalAfter !== null)) updateChart(combinedMovesData);
    updatePlayerStats(combinedMovesData);

    // As mesmas setas de baixo navegam o Modo Livre — refletem o estado
    // da linha atual (Voltar/Avançar), não mais o da partida carregada.
    const voltaPartida = _temPartida();
    els.navStart.disabled = !FreePlay.canGoBack() && !voltaPartida;
    els.navPrev.disabled  = !FreePlay.canGoBack() && !voltaPartida;
    els.navEnd.disabled   = !FreePlay.canGoForward();
    els.navNext.disabled  = !FreePlay.canGoForward();
  }

  function _createBranchMoveEl(ply) {
    const moveData = ply.moveData;
    const cls = moveData.classification || '';
    const div = document.createElement('div');
    div.className = 'move-item branch' + (cls ? ' ' + cls : '') + (ply.isCurrent ? ' active' : '');
    div.innerHTML = `
      <span class="move-class-icon${cls ? ' ' + cls : ''}">·</span>
      <span class="move-san">${moveData.san}</span>
      <span class="move-eval">${_formatEvalDisplay(moveData.evalAfter)}</span>
      <span class="move-class-badge${cls ? ' ' + cls : ''}" title="${cls ? MoveClassifier.LABELS[cls] : ''}">${cls ? Selos.svg(cls, 18) : ''}</span>
    `;
    div.addEventListener('click', () => FreePlay.gotoIndex(ply.index));
    return div;
  }

  function createMoveEl(idx, san) {
    const div = document.createElement('div');
    div.className = 'move-item';
    div.dataset.index = idx;
    div.innerHTML = `
      <span class="move-class-icon">·</span>
      <span class="move-san">${san}</span>
      <span class="move-eval"></span>
      <span class="move-class-badge"></span>
    `;
    div.addEventListener('click', () => navTo(idx));
    return div;
  }

  // FIX 2: Mostrar profundidade real do mate (M3, M5, etc.)
  // Codificação: ±(30000 - N) onde N é o número de lances até o mate
  function _formatEvalDisplay(v) {
    if (v === null || v === undefined) return '';
    const absV = Math.abs(v);
    if (absV >= 29000) {
      const mateDepth = Math.max(1, 30000 - absV);
      return v > 0 ? `+M${mateDepth}` : `-M${mateDepth}`;
    }
    return (v >= 0 ? '+' : '') + (v / 100).toFixed(2);
  }

  let _avaliado = -1;   // o último lance que o motor leu ou releu
  function updateMoveElement(moveData) {
    _avaliado = moveData.index;
    const el = moveElementsRef[moveData.index];
    if (!el) return;
    const cls = moveData.classification || '';
    el.className = 'move-item' + (cls ? ' ' + cls : '') + (moveData.index === currentMoveIdx ? ' active' : '');
    el.querySelector('.move-class-icon').className = 'move-class-icon' + (cls ? ' ' + cls : '');

    if (moveData.evalAfter !== null) {
      el.querySelector('.move-eval').textContent = _formatEvalDisplay(moveData.evalAfter);
    }
    const badge = el.querySelector('.move-class-badge');
    badge.className = 'move-class-badge' + (cls ? ' ' + cls : '');
    const label = cls ? MoveClassifier.LABELS[cls] : '';
    // Selo (ícone) no lugar da palavra; o nome fica na dica e no leitor de tela
    badge.innerHTML = cls ? Selos.svg(cls, 18) : '';
    badge.title = label;

    // If this is the currently viewed move, refresh engine arrow
    if (moveData.index === currentMoveIdx && moveData.bestMoveUCI) {
      EngineSuggestion.updateArrow(moveData.bestMoveUCI);
    }
  }

  // O completo assumiu no meio e a análise recomeçou com ele: a barra segue
  // de onde estava, em vez de voltar para o começo.
  let _barra = 0, _barraBase = 0;
  function updateProgress(data) {
    const { phase, done, total, depth, liveDepth, deep } = data;
    // Fração concluída nesta passada; dentro de um lance da passada
    // profunda, a profundidade ao vivo avança a barra aos poucos.
    // Cada lance tem duas posições (antes e depois); a parcial avança de
    // 0 a 1 ao longo das duas, então a barra nunca recua dentro do lance.
    const partial = liveDepth ? Math.min(0.95, ((data.liveHalf || 0) + Math.min(1, liveDepth / depth)) / 2) : 0;
    let frac = total > 0 ? Math.min(1, (done + partial) / total) : 1;
    // Fase 1 ocupa 0–35% da barra; cada passada da fase 2 ganha uma faixa
    // própria do restante, então a barra nunca volta para trás.
    let pct;
    if (phase === 1) pct = frac * 35;
    else {
      const n = data.passCount || 1, k = data.pass || 0;
      pct = 35 + 65 * (k + frac) / n;
    }
    if (!data.completo) _barraBase = 0;
    else if (phase === 1 && !done) _barraBase = _barra;
    _barra = pct = _barraBase + (100 - _barraBase) * pct / 100;
    els.progressFill.style.transform = `translateX(${(pct - 100).toFixed(1)}%)`;   // animar a largura repintava a página inteira
    _avisar('gambyte:progresso', { phase, depth, deep: !!deep });
    // "Etapa N de M" com o nome da etapa: a leitura rápida e uma por passada.
    const nEtapas = data.etapas || 1;
    const nAgora = phase === 1 ? 1 : Math.min(nEtapas, (data.pass || 0) + 2);
    const nome = phase === 1 ? 'Leitura rápida de todos os lances'
      : data.conferir ? 'Conferência dos lances que mudaram' : deep ? 'Análise profunda dos lances difíceis'
      : (data.pass || 0) === 0 ? 'Revisão dos lances' : 'Confirmação dos lances';
    els.progressTitle.textContent = data.completo ? `Motor completo · ${nome}` : phase === 1 && !data.passCount
      ? `Etapa 1 · ${nome}` : `Etapa ${nAgora} de ${nEtapas} · ${nome}`;
    els.progressDepth.textContent = liveDepth ? `profundidade ${liveDepth} de ${depth}` : `profundidade ${depth}`;
    els.progressMoves.textContent = phase === 1
      ? `${done} de ${total} lances`
      : total === 0 ? 'nada a refinar nesta profundidade' : `${Math.min(done + (liveDepth ? 1 : 0), total)} de ${total} lances revisados`;
    els.phaseText.textContent     = `Fase ${phase}`;
    // Tempo restante desta passada, medido com o ritmo real dela.
    const start = data.passStart || analysisStartTime;
    const feito = done + partial;
    if (start && feito >= 0.25 && total > feito) {
      const elapsed = (Date.now() - start) / 1000;
      const eta     = (total - feito) * (elapsed / feito);
      els.progressEta.textContent = eta < 60
        ? `~${Math.max(1, Math.ceil(eta))}s nesta etapa`
        : `~${Math.ceil(eta / 60)} min nesta etapa`;
    } else if (feito < 0.25 && total > 0) {
      els.progressEta.textContent = deep ? 'cada lance leva alguns segundos' : 'calculando…';
    } else {
      els.progressEta.textContent = '';
    }
  }

  function _resetPlayerStats() {
    for (const id of ['white-rating','white-acpl','white-acc','white-mistakes','white-blunders',
                      'black-rating','black-acpl','black-acc','black-mistakes','black-blunders']) {
      const el = document.getElementById(id);
      if (el) el.textContent = '—';
    }
    for (const lado of ['white', 'black']) for (const k in cntEls[lado]) cntEls[lado][k].textContent = '0';
  }

  function updatePlayerStats(movesData) {
    // Guarda os dados da partida para a navegação no tabuleiro — mas NUNCA
    // os de uma linha do Modo Livre: eles vão só até o lance em que a peça
    // foi mexida, e gravá-los aqui apagava o resto da partida (contagem e
    // precisão paravam ali, e depois desse lance o selo e a barra sumiam).
    if (parsedGameRef && !_branchBaseCtx) parsedGameRef.movesData = movesData;
    const avisar = () => _avisar('gambyte:lances', { movesData, parsed: parsedGameRef, idx: currentMoveIdx, avaliado: _avaliado }, true);
    // Lance de livro jogado à mão não passa pelo motor: conta como na partida analisada (100%).
    const lidos = movesData.map(m => (m && m.classification === 'book' && m.evalAfter == null ? { ...m, evalBefore: 0, evalAfter: 0, bestEval: 0 } : m));
    // Nada avaliado ainda (tabuleiro vazio, Modo Livre): mostra traços, não 100%.
    if (!lidos.some(m => m && m.evalAfter != null)) { _resetPlayerStats(); avisar(); return; }

    // Partida ainda no meio: quem só tem lances de livro parte do alto, com os seus 100%,
    // e não dos 1500 que o cálculo dá a quem não tem lances para julgar.
    const noMeio = !!_branchBaseCtx || lidos.some(m => m && m.evalAfter == null);
    const stats = brancas => { const s = MoveClassifier.computeStats(lidos, brancas); return noMeio && !s.lances ? { ...s, lances: 1 } : s; };
    const wStats = stats(true);
    const bStats = stats(false);

    // Nível dos dois lados juntos: precisão, equilíbrio da partida,
    // adversário e rating do PGN (ver RatingModel.estimarPartida).
    const niv = RatingModel.estimarPartida(wStats, bStats, parsedGameRef ? parsedGameRef.headers : null);
    const wRatingFinal = niv.white;
    const bRatingFinal = niv.black;

    els.whiteRating.textContent  = wRatingFinal;
    els.whiteAcpl.textContent    = wStats.acpl;
    els.whiteAcc.textContent     = String(wStats.accuracy).replace('.', ',') + '%';
    els.whiteMistakes.textContent = movesData.filter(m => m.color==='white' && m.classification==='mistake').length;
    els.whiteBlunders.textContent = movesData.filter(m => m.color==='white' && m.classification==='blunder').length;

    els.blackRating.textContent  = bRatingFinal;
    els.blackAcpl.textContent    = bStats.acpl;
    els.blackAcc.textContent     = String(bStats.accuracy).replace('.', ',') + '%';
    els.blackMistakes.textContent = movesData.filter(m => m.color==='black' && m.classification==='mistake').length;
    els.blackBlunders.textContent = movesData.filter(m => m.color==='black' && m.classification==='blunder').length;


    const classes = ['book','brilliant','great','excellent','best-move','good','inaccuracy','mistake','miss','blunder'];
    for (const cls of classes) {
      cntEls.white[cls].textContent = movesData.filter(m => m.color==='white' && m.classification===cls).length;
      cntEls.black[cls].textContent = movesData.filter(m => m.color==='black' && m.classification===cls).length;
    }
    avisar();
  }

  // ── Overlay de classificação no tabuleiro ─────────────────────
  // Modo Livre: selo do lance que acabou de ser jogado (ou do lance em que
  // a navegação parou), em cima da peça. Aparece quando a classificação
  // chega e troca se a passada refinada mudar a etiqueta.
  function _seloLivre(path) {
    const atual = path && path.length ? path[path.length - 1] : null;
    const cls = atual && atual.moveData ? atual.moveData.classification : null;
    const toSq = atual && atual.uci ? atual.uci.slice(2, 4) : null;
    const overlay = document.getElementById('move-class-overlay');
    const chave = cls && toSq ? `${atual.index}:${cls}:${toSq}` : '';
    if (overlay && overlay.dataset.livre === chave && chave) return;
    _showClassOverlay(cls && toSq ? cls : null, toSq);
    if (overlay) overlay.dataset.livre = chave;
  }

  function _showClassOverlay(cls, toSq) {
    const overlay = document.getElementById('move-class-overlay');
    if (!overlay) return;
    overlay.dataset.livre = '';   // _seloLivre marca de novo quando é dele

    if (!cls) {
      overlay.dataset.vez = String((+overlay.dataset.vez || 0) + 1);
      overlay.style.opacity = '0';
      setTimeout(() => { if (overlay.style.opacity === '0') overlay.innerHTML = ''; }, 300);
      return;
    }

    const label = MoveClassifier.LABELS[cls] || cls;

    // Em cima da peça de destino: centralizado na casa, no alto dela (o CSS
    // centraliza o selo nesse ponto com translate(-50%, -50%)).
    if (toSq) {
      const { x, y } = BoardUI.sqToXY(toSq);
      const sq = BoardUI.sqSize();
      const lado = Math.round(Math.max(20, Math.min(34, sq * 0.38)));
      overlay.dataset.lado = lado;
      // No canto de cima, à direita da casa de destino
      overlay.style.left   = (x + sq - lado * 0.3) + 'px';
      overlay.style.top    = Math.max(y + lado * 0.3, lado / 2) + 'px';
      overlay.style.right  = 'auto';
    }

    // Força reanimação recriando o conteúdo
    overlay.innerHTML = '';
    overlay.style.opacity = '0';

    // Só o selo do último lance pedido aparece (navegar rápido pedia vários).
    const vez = overlay.dataset.vez = String((+overlay.dataset.vez || 0) + 1);
    setTimeout(() => {
      if (overlay.dataset.vez !== vez) return;
      overlay.innerHTML = '';
      const labelEl = document.createElement('span');
      labelEl.className = `cls-selo ${cls}`;
      labelEl.title = label;
      labelEl.innerHTML = Selos.svg(cls, +overlay.dataset.lado || 28);

      overlay.appendChild(labelEl);
      overlay.style.opacity = '1';
    }, 16);
  }

  function updateChart(movesData, activeIdx) {
    const valid = movesData.filter(m => m.evalAfter !== null);
    if (valid.length > 0) ChartRenderer.render(els.chart, valid, activeIdx ?? currentMoveIdx);
  }

  // ── Keyboard nav ─────────────────────────────────────────────
  function setupKeyboard() {
    // As setas são do tabuleiro: não rolam a página. ← volta, → avança,
    // ↑ vai para o último lance jogado e ↓ para a posição inicial. Só não
    // valem enquanto se digita (campos de texto, listas) ou no editor de posição.
    const ACOES = {
      ArrowLeft: () => navigate(-1), ArrowRight: () => navigate(+1),
      ArrowUp: navToEnd, ArrowDown: navToStart, Home: navToStart, End: navToEnd,
    };
    document.addEventListener('keydown', e => {
      const acao = ACOES[e.key];
      if (!acao || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
      const t = e.target;
      if (t && (t.isContentEditable || /^(TEXTAREA|INPUT|SELECT)$/.test(t.tagName) && t.type !== 'checkbox')) return;
      if (document.body.classList.contains('pos-ed-aberto')) return;
      if (e.key.startsWith('Arrow')) e.preventDefault();
      acao();
    });

    els.navStart.addEventListener('click', navToStart);
    els.navPrev.addEventListener('click',  () => navigate(-1));
    els.navNext.addEventListener('click',  () => navigate(+1));
    els.navEnd.addEventListener('click',   navToEnd);
  }

  setupKeyboard();

  return {
    showError, hideError, setAnalyzing, showResults,
    initMovesList, updateMoveElement, updateProgress,
    updatePlayerStats, updateChart, showEmptyBoard, showPosition, resizeBoard, orientar,
    // Fim da análise da partida: a barra ao vivo volta a analisar a posição mostrada.
    refreshLive: () => { if (!FreePlay.isActive()) _barraRevisao(_fenRevisao()); },
    // Campo "Digite um lance": abre a linha livre na posição mostrada e joga.
    jogarTexto: txt => { if (_melhor && _melhor.preso) return false; if (!FreePlay.isActive()) _enterFreePlay(); return FreePlay.jogarTexto(txt); },
    // Link compartilhado (?p=...&l=...): abrir a partida num lance.
    partida: () => parsedGameRef,
    alternativasDoLance: () => { if (currentMoveIdx >= 0) _alternativasExtras(currentMoveIdx); },
    // mudo: sem o som do lance (a página foi até ele sozinha)
    irPara: (idx, mudo) => { if (_temPartida()) renderBoardAtMove(Math.max(-1, Math.min(idx, parsedGameRef.fensAfter.length - 1)), mudo); },
    // Sala de aula ao vivo (aula-ao-vivo.js): a posição mostrada, a lista de
    // lances até ela e um lance pedido por um aluno (como se fosse no tabuleiro).
    fenAtual: () => (FreePlay.isActive() ? FreePlay.currentFEN() : _fenRevisao()),
    lancesAtuais: () => {
      const ini = _fenInicial();
      if (FreePlay.isActive()) {
        const base = _branchBaseCtx ? _branchBaseCtx.moves : [];
        const linha = base.concat(FreePlay.getBranchView().path.map(p => p.san));
        return { ini, sans: linha, i: linha.length };
      }
      return { ini, sans: parsedGameRef ? parsedGameRef.moves.slice() : [], i: currentMoveIdx + 1 };
    },
    // "Continuar análise": a variante que a pessoa tinha jogado a partir do lance mostrado.
    quadro, abrirErro,
    retomarLinha: l => { if (!FreePlay.isActive()) _enterFreePlay(); FreePlay.retomar(l); },
    jogarLance: (de, para, promo) => { if (!FreePlay.isActive()) _enterFreePlay(); return FreePlay.tryMove(de, para, true, promo); }
  };
})();