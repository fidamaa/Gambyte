/* ==============================================================
   MODULE: app.js
   App Controller — orquestra a análise, liga os callbacks entre
   AnalysisEngine, UIController e InsightsUI, e inicializa a página.
   Depende de: TODOS os módulos anteriores (ver index.html para a
               ordem correta de carregamento dos <script>).
   ============================================================== */
const App = (() => {
  let stockfishReady = false;
  let analyzing      = false;
  let currentMovesData = [];

  // Aviso embaixo do botão Analisar: Lite (rápido, 7 MB) e completo
  // (108 MB, carrega sozinho em segundo plano e entra quando termina).
  function mostrarMotores(info) {
    const box = document.getElementById('motor-status');
    if (!box) return;
    const lite = box.querySelector('[data-motor="lite"]'), full = box.querySelector('[data-motor="full"]');
    const por = (el, estado, txt) => { el.dataset.estado = estado; el.querySelector('.motor-txt').textContent = txt; };
    const k = info && info.kind;
    const juntos = info && info.motores > 1 ? ` (${info.motores} ao mesmo tempo)` : '';
    if (!k) por(lite, 'carregando', 'Carregando o motor rápido (7 MB)…');
    else if (k === 'lite') por(lite, 'ativo', 'Motor rápido pronto: já dá para analisar' + juntos);
    else por(lite, 'pronto', 'Motor rápido carregado');
    if (k === 'full') por(full, 'ativo', 'Motor completo em uso: avaliações ainda melhores' + juntos);
    else if (info && info.esperando) por(full, 'pronto', 'Motor completo pronto: entra na próxima análise');
    else if (info && info.carregandoCompleto) {
      const p = info.progresso;
      por(full, 'carregando', info.doAparelho ? 'Motor completo: abrindo o que já está salvo no aparelho…'
        : p != null && p < 100 ? `Motor completo baixando: ${p}% de 108 MB, só na primeira visita. Você já pode analisar enquanto isso`
        : 'Motor completo carregando (108 MB, só na primeira visita). Você já pode analisar enquanto isso');
    }
    else if (info && info.lenta) por(full, 'off', 'Internet lenta agora: seguindo só com o motor rápido, sem gastar seus dados');
    else if (info && info.poupado) por(full, 'off', info.poupado === 'memoria'
      ? 'Motor rápido em uso para poupar a memória deste aparelho. A análise funciona normalmente'
      : 'Modo de economia de dados: seguindo só com o motor rápido');
    else if (info && info.falhou) por(full, 'off', 'Motor completo não carregou. A análise segue com o rápido');
    else por(full, 'off', 'Motor completo: aguardando');
    // Barrinha de progresso do download do motor completo.
    const baixando = info && info.carregandoCompleto && !info.doAparelho && info.progresso != null && info.progresso < 100;
    full.style.setProperty('--motor-p', baixando ? info.progresso + '%' : '');
    full.classList.toggle('com-barra', !!baixando);
  }
  window.addEventListener('stockfish-motor', e => { mostrarMotores(e.detail); avisarMotor(); });

  // Qual motor faz a conta, à vista durante a análise; depois, só avisa se o resultado saiu do rápido.
  // Para mudar de lugar: todo elemento com a classe motor-uso recebe o texto (no celular é o título do topo).
  const textoMotor = (analisando, kind, moves) => analisando
    ? (kind === 'full' ? 'Motor completo em uso' : 'Motor rápido (Lite) em uso')
    : moves.some(m => m && m._motor === 'lite') ? 'Análise feita com o motor rápido' : '';
  function avisarMotor() {
    const t = textoMotor(analyzing, StockfishManager.getEngineInfo().kind, currentMovesData);
    for (const e of document.querySelectorAll('.motor-uso,.ta-analise .ta-topo strong')) {
      e.dataset.vazio ??= e.textContent;
      const novo = t || e.dataset.vazio;
      if (e.textContent !== novo) e.textContent = novo;
      e.classList.toggle('com-motor', !!t);
    }
  }

  // ── Diagnóstico ─────────────────────────────────────────────
  // No Console do navegador: copy(gambyteDiagnostico()) copia um relatório
  // da última análise (cada lance, etapas, motor em uso, trocas de motor
  // e erros), para investigar o que aconteceu no aparelho da pessoa.
  const diag = { t0: Date.now(), eventos: [], erros: [], ultimaEtapa: null, motorAnt: null };
  const marcar = (tipo, dado) => { diag.eventos.push([Math.round((Date.now() - diag.t0) / 100) / 10, tipo, dado]); if (diag.eventos.length > 300) diag.eventos.splice(0, 50); };
  window.addEventListener('error', e => { diag.erros.push(String(e.message || e.error || '?').slice(0, 300) + ' @' + (e.filename || '').split('/').pop() + ':' + (e.lineno || '')); });
  window.addEventListener('unhandledrejection', e => { diag.erros.push('promessa: ' + String((e.reason && (e.reason.message || e.reason)) || '?').slice(0, 300)); });
  window.addEventListener('stockfish-motor', e => {
    const d = e.detail || {}, k = `${d.kind}/${d.motores}`;
    if (k !== diag.motorAnt) { diag.motorAnt = k; marcar('motor', k); }
  });
  // Erros escritos no console também entram no relatório.
  const _consoleErro = console.error.bind(console);
  console.error = (...a) => { diag.erros.push('console: ' + a.map(x => String((x && x.message) || x)).join(' ').slice(0, 300)); _consoleErro(...a); };
  // Cada atualização da contagem/precisão: quantos lances tinham dados e se deu erro.
  diag.stats = { n: 0, ultima: null };
  try {
    const _stats = UIController.updatePlayerStats;
    UIController.updatePlayerStats = function (md) {
      diag.stats.n++;
      diag.stats.ultima = Array.isArray(md) ? [md.length, md.filter(m => m && m.classification).length, Math.round((Date.now() - diag.t0) / 100) / 10] : ['nao-lista'];
      try { return _stats.apply(this, arguments); }
      catch (e) { diag.erros.push('updatePlayerStats: ' + e.message + ' | ' + String(e.stack || '').split('\n').slice(1, 3).join(' / ')); throw e; }
    };
  } catch (e) { /* segue sem isso */ }
  window.gambyteDiagnostico = () => {
    const r = v => v == null ? null : Math.round(v);
    let info = null; try { info = StockfishManager.getEngineInfo(); } catch (e) { /* ok */ }
    let acc = null; try { acc = [InsightsEngine.calcAccuracy(currentMovesData, 'white'), InsightsEngine.calcAccuracy(currentMovesData, 'black')]; } catch (e) { /* ok */ }
    let tab = null; try { const g = ProTools.getGame(); const md = (g && g.movesData) || []; tab = { mesmaPartida: md === currentMovesData, lances: md.length, comClasse: md.filter(m => m && m.classification).length }; } catch (e) { /* ok */ }
    const naLista = [...document.querySelectorAll('#moves-list .move-item')].filter(e => e.className.replace(/move-item|active/g, '').trim()).length;
    return JSON.stringify({
      versao: 2, quando: new Date().toISOString(), navegador: navigator.userAgent, tela: innerWidth + 'x' + innerHeight,
      analisando: analyzing, ultimaEtapa: diag.ultimaEtapa, precisao: acc,
      dadosDoTabuleiro: tab, comClasseNaLista: naLista, contagemChamadas: diag.stats,
      motor: info && { kind: info.kind, motores: info.motores, alvo: info.alvo, carregandoCompleto: info.carregandoCompleto, falhou: info.falhou, lenta: info.lenta },
      contagem: [...document.querySelectorAll('.legend-row')].map(x => x.textContent.replace(/\s+/g, ' ').trim()),
      lances: (currentMovesData || []).map((m, i) => m ? [i, m.san, m.classification || null, r(m.evalBefore), r(m.evalAfter), r(m.bestEval), m.bestMoveUCI || null, m.depthReached || m.depth || null] : [i, null]),
      eventos: diag.eventos, erros: diag.erros.slice(-30),
    });
  };

  // ── Motor ainda carregando: espera e começa sozinho ─────────
  // Em vez de "não está pronto", diz quanto falta (estimado pela
  // velocidade da internet da pessoa) e inicia a análise assim que o
  // motor fica pronto — para ninguém achar que o site não funciona.
  let inicioMotor = performance.now();
  let motorFalhou = false;
  let esperaTimer = null;
  // Velocidade real da internet, medida pelos arquivos que a própria
  // página já baixou (bytes por segundo). null = tudo veio do cache.
  function _velocidade() {
    let bytes = 0, tempo = 0;
    for (const e of performance.getEntriesByType('resource')) {
      if (e.transferSize > 30000 && e.duration > 0) { bytes += e.transferSize; tempo += e.duration / 1000; }
    }
    return bytes > 100000 && tempo > 0 ? bytes / tempo : null;
  }
  function _faltaMotor() {
    const passou = (performance.now() - inicioMotor) / 1000;
    const bps = _velocidade();
    // 7,3 MB do motor rápido + ~1 s para ele iniciar.
    const total = bps ? 7300000 / bps + 1 : 2;
    return Math.min(40, Math.ceil(total - passou));
  }
  function aguardarMotor() {
    if (esperaTimer) return;
    const caixa = document.getElementById('error-msg');
    const mostrar = () => {
      const f = _faltaMotor();
      UIController.showError(f > 1
        ? `O motor ainda está carregando. Aguarde cerca de ${f} segundos: a análise começa sozinha.`
        : 'O motor ainda está carregando. Só mais alguns segundos: a análise começa sozinha.');
      caixa && caixa.classList.add('aviso');
    };
    mostrar();
    esperaTimer = setInterval(() => {
      if (motorFalhou) { clearInterval(esperaTimer); esperaTimer = null; caixa && caixa.classList.remove('aviso'); return; }
      if (stockfishReady) {
        clearInterval(esperaTimer); esperaTimer = null;
        caixa && caixa.classList.remove('aviso');
        UIController.hideError();
        runAnalysis();
        return;
      }
      mostrar();
    }, 250);
  }

  async function initStockfish() {
    inicioMotor = performance.now();
    mostrarMotores(null);
    try {
      await StockfishManager.init();
      mostrarMotores(StockfishManager.getEngineInfo());
      stockfishReady = true;
      console.log('[App] Stockfish pronto');
    } catch (err) {
      console.error('[App] Stockfish falhou:', err);
      motorFalhou = true;
      document.getElementById('error-msg')?.classList.remove('aviso');
      UIController.showError(
        'Não foi possível carregar o motor Stockfish. Verifique sua conexão e recarregue a página. ' +
        'Se o problema continuar, avise pela página de Contato.'
      );
    }
  }

  function setupResize() {
    let t;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        UIController.resizeBoard();
        if (currentMovesData.length > 0) UIController.updateChart(currentMovesData);
        else ChartRenderer.clear(document.getElementById('chart'));
      }, 200);
    });
  }

  // Análise guardada: a mesma partida reaberta neste aparelho mostra o
  // mesmo resultado, sem refazer (o motor tem trava de tempo por lance e
  // não chega sempre à mesma profundidade). "Analisar de novo" refaz.
  const GUARDA_KEY = 'gambyte_analises_v4', GUARDA_MAX = 12;
  function lerGuardadas() {
    try { const v = JSON.parse(localStorage.getItem(GUARDA_KEY) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  // Na primeira visita o motor rápido dá lugar ao completo no meio da
  // análise; a mistura pode inventar uma gafe, então não é reaproveitada.
  // Feita só no rápido, vale enquanto o completo não estiver em uso.
  function serve(moves, motorAtual) {
    const tem = k => moves.some(m => m._motor === k);
    return !tem('lite') || (!tem('full') && motorAtual !== 'full');
  }
  function guardar(chave, moves) {
    let l = [{ chave, moves }, ...lerGuardadas().filter(x => x.chave !== chave)].slice(0, GUARDA_MAX);
    // armazenamento cheio: larga as mais antigas até caber
    while (l.length) {
      try { localStorage.setItem(GUARDA_KEY, JSON.stringify(l)); return; } catch (e) { l = l.slice(0, -1); }
    }
  }

  // retomar: "Continuar análise" mostra o resultado guardado como ele estava, com qualquer motor.
  async function runAnalysis(forcar, retomar) {
    const pgn = document.getElementById('pgn-input').value.trim();
    if (!pgn) { UIController.showError('Cole um PGN válido antes de analisar.'); return; }

    // Um FEN no lugar do PGN: abre a posição no tabuleiro livre.
    if (/^[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7}(\s|$)/.test(pgn)) {
      const erro = PhotoPosition.abrirFEN(pgn);
      if (erro) UIController.showError(erro);
      else document.getElementById('board-wrapper')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    let parsedGame;
    try {
      parsedGame = PGNParser.parsePGN(pgn);
      if (!parsedGame.moves.length) { UIController.showError('Nenhum lance encontrado no PGN.'); return; }
    } catch (err) { UIController.showError('Erro ao parsear PGN: ' + err.message); return; }

    const deepMode = document.getElementById('pro-deep-toggle')?.checked ?? false;
    const chave = (deepMode ? 'p:' : 'n:') + parsedGame.moves.join(' ');
    const guardada = forcar !== true && lerGuardadas().find(x => x.chave === chave && (retomar || serve(x.moves, StockfishManager.getEngineInfo().kind)));
    // Análise já guardada aparece na hora, sem esperar o motor carregar.
    if (!guardada && !stockfishReady) { aguardarMotor(); return; }

    UIController.hideError();
    // No celular a caixa da partida fica no topo: ao analisar, desce até
    // os jogadores e o tabuleiro.
    // (espera a barra de progresso aparecer, senão a rolagem para antes).
    if (window.matchMedia && matchMedia('(max-width:760px)').matches) {
      const jogadores = () => document.getElementById('analise') || document.querySelector('#results-section .players-row');
      setTimeout(() => jogadores()?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
      // A caixa de cima encolhe um pouco quando a análise começa: confere de novo.
      setTimeout(() => {
        const el = jogadores();
        if (el && Math.abs(el.getBoundingClientRect().top - 8) > 24) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 1400);
    }

    // Toda transição pra uma nova análise reinicia do zero: aborta
    // qualquer análise anterior ainda rodando (o motor realmente para, não
    // só a UI). UIController.showResults() abaixo descarta a árvore do
    // Modo Livre anterior, se houver uma.
    if (analyzing) { AnalysisEngine.abort(); analyzing = false; UIController.setAnalyzing(false); }

    analyzing = true;
    UIController.setAnalyzing(true);
    UIController.showResults(parsedGame);
    UIController.initMovesList(parsedGame);
    currentMovesData = [];
    avisarMotor();
    pintou = false;
    // Recursos de exportação do Pro e histórico local usam o resultado pronto.
    if (parsedGame.parou) UIController.showError(parsedGame.parou.texto);
    ProTools.setGame(parsedGame);
    const btnDeNovo = document.getElementById('btn-reanalisar');
    if (btnDeNovo) btnDeNovo.hidden = true;
    if (guardada) {
      marcar('guardada', parsedGame.moves.length + ' meios-lances');
      concluir(parsedGame, guardada.moves, pgn, deepMode, true);
      if (btnDeNovo) btnDeNovo.hidden = false;
      return;
    }

    marcar('inicio', parsedGame.moves.length + ' meios-lances');
    AnalysisEngine.setCallbacks({
      onProgress(data) {
        const etapa = `fase ${data.phase} prof ${data.depth || '-'}`;
        if (etapa !== diag.ultimaEtapa) { diag.ultimaEtapa = etapa; marcar('etapa', etapa); }
        UIController.updateProgress(data);
        if (data.movesData) {
          currentMovesData = juntar(data.movesData);
          refazerPaineis();
        }
        // ── INSIGHTS PROGRESSIVOS (Gambyte Pro) ──────────────────────
        // depthComplete=true garante que dispara exatamente uma vez por depth,
        // independente de quantos lances foram pulados por estabilidade.
        if (data.phase === 2 && data.depthComplete && data.depth >= 14 && data.movesData) {
          const isProMode = document.getElementById('pro-deep-toggle')?.checked ?? false;
          const isPartial = isProMode && data.depth < 20;
          if (parsedGame) parsedGame.movesData = data.movesData;
          InsightsUI.renderGlobalInsights(data.movesData, isPartial);
        }
      },
      onMoveUpdate(moveData, allMoves) {
        currentMovesData = juntar(allMoves);
        UIController.updateMoveElement(moveData);
        refazerPaineis();
      },
      onComplete(allMoves) {
        marcar('fim', allMoves.length + ' lances');
        guardar(chave, allMoves);
        concluir(parsedGame, allMoves, pgn, deepMode, false);
      }
    });

    try {
      await AnalysisEngine.analyze(parsedGame);
    } catch (err) {
      marcar('erro', String(err && err.message).slice(0, 200));
      UIController.showError('Erro durante análise: ' + err.message);
      UIController.setAnalyzing(false);
      analyzing = false;
      avisarMotor();
    }
  }

  // O motor completo pode assumir no meio e reler tudo: o lance a que ele ainda
  // não chegou fica com a leitura anterior, senão os números voltavam ao começo.
  const juntar = novos => novos.map((m, i) => (m.evalAfter == null && currentMovesData[i]) || m);

  // Números e gráfico durante a análise: já no primeiro lance avaliado e depois no
  // máximo 4 vezes por segundo (o motor avisa bem mais, e refazer tudo travava o celular).
  let paineis = 0, pintou = false;
  function refazerPaineis() {
    if (paineis) return;
    paineis = setTimeout(() => {
      paineis = 0;
      if (!analyzing || !currentMovesData.length) return;   // acabou ou trocou de partida
      pintou = true;
      UIController.updateChart(currentMovesData);
      UIController.updatePlayerStats(currentMovesData);
    }, pintou ? 250 : 0);
  }

  // Fim da análise, feita agora ou guardada: mostra o resultado completo.
  function concluir(parsedGame, allMoves, pgn, deepMode, daGuarda) {
    diag.ultimaEtapa = 'concluída';
    currentMovesData = allMoves;
    // Attach movesData to parsedGame so renderBoardAtMove can access per-move data
    if (parsedGame) parsedGame.movesData = allMoves;
    UIController.updatePlayerStats(allMoves);
    UIController.updateChart(allMoves);
    UIController.setAnalyzing(false);
    analyzing = false;
    avisarMotor();
    for (const m of allMoves) UIController.updateMoveElement(m);
    document.getElementById('progress-fill').style.transform = 'none';
    document.getElementById('progress-title').textContent = 'Análise concluída';
    document.getElementById('progress-container').classList.remove('visible');
    UIController.refreshLive();
    // ── INSIGHTS FINAIS (sempre atualiza ao completar) ──
    InsightsUI.renderGlobalInsights(allMoves, /*isPartial=*/false);
    ProTools.markComplete(deepMode ? 22 : 16);
    if (deepMode && !daGuarda) {
      const revisados = allMoves.filter(m => m._deepRefined && !m.isCheckmate);
      const completos = revisados.filter(m => (m.depthReached || 0) >= 22).length;
      AuthUI.showToast(revisados.length
        ? `Análise Profunda concluída: ${completos} de ${revisados.length} lances revisados chegaram à profundidade 22.`
        : 'Análise Profunda concluída: as avaliações já estavam estáveis antes da profundidade 22.', 'success');
    }
    GameHistory.save(parsedGame, allMoves, pgn);
    // DNA geral: resumo compacto da partida, só neste aparelho.
    try { if (typeof PlayerDNA !== 'undefined') PlayerDNA.registrar(parsedGame, allMoves); } catch (e) { console.warn('DNA', e); }
    window.dispatchEvent(new CustomEvent('gambyte:analise-concluida'));
  }

  // A coluna do meio (classificações + lances) termina exatamente onde
  // termina a coluna do tabuleiro (no fim do gráfico de vantagem); a lista
  // de lances rola por dentro. No celular as colunas empilham e nada muda.
  function setupAlinhamento() {
    // O painel em abas ao lado do tabuleiro tem a mesma altura da coluna do
    // tabuleiro (até o campo de digitar lance), com o gráfico de vantagem no
    // pé; a aba aberta rola por dentro. No
    // celular as colunas empilham e o painel cresce com o conteúdo.
    const board = document.querySelector('.board-panel');
    const lado = document.querySelector('.side-panel');
    if (!board || !lado) return;
    let pendente = false;
    const sync = () => {
      if (pendente) return;
      pendente = true;
      requestAnimationFrame(() => {
        pendente = false;
        const mesmaLinha = window.innerWidth > 760 && Math.abs(lado.getBoundingClientRect().top - board.getBoundingClientRect().top) < 4;
        if (getComputedStyle(board).display === 'contents') { lado.style.height = ''; lado.classList.remove('alinhado'); return; }   // tela única (css/tela-pc.css)
        const ult = document.getElementById('lance-digitado');
        const fim = ult ? ult.getBoundingClientRect().bottom - board.getBoundingClientRect().top : board.offsetHeight;
        lado.style.height = mesmaLinha ? Math.max(420, fim) + 'px' : '';
        lado.classList.toggle('alinhado', mesmaLinha);
      });
    };
    if (window.ResizeObserver) new ResizeObserver(sync).observe(board);
    window.addEventListener('resize', sync);
    sync();
  }

  function init() {
    setupResize();
    setupAlinhamento();
    initStockfish();

    document.getElementById('btn-analyze').addEventListener('click', () => runAnalysis());
    document.getElementById('btn-reanalisar')?.addEventListener('click', () => runAnalysis(true));
    document.getElementById('pgn-input').addEventListener('keydown', e => {
      if (e.ctrlKey && e.key === 'Enter') runAnalysis();
    });
    // Colou outra partida no meio de uma análise: o botão volta a valer e
    // troca de partida (a análise atual é interrompida em runAnalysis).
    document.getElementById('pgn-input').addEventListener('input', () => {
      if (!analyzing) { StockfishManager.preparar(); return; }
      const b = document.getElementById('btn-analyze');
      b.disabled = false;
      b.textContent = 'Analisar esta partida';
    });
    document.getElementById('btn-clear').addEventListener('click', () => {
      document.getElementById('pgn-input').value = '';
      document.getElementById('progress-container').classList.remove('visible');
      UIController.hideError();
      currentMovesData = [];
      // Reinicia do zero: para a análise que estivesse rodando de verdade
      // (não só a UI) e volta pro tabuleiro vazio em branco.
      if (analyzing) { AnalysisEngine.abort(); analyzing = false; UIController.setAnalyzing(false); }
      avisarMotor();
      UIController.showEmptyBoard();
    });

    // O tabuleiro já aparece pronto pra uso antes mesmo de colar um PGN —
    // como se o Modo Livre estivesse sempre ativo por padrão.
    UIController.showEmptyBoard();

    // Celular: a faixa da abertura (e do progresso) fica logo acima do
    // tabuleiro, abaixo dos jogadores. No computador volta para o lugar.
    const faixa = document.querySelector('.game-strip');
    const painel = document.querySelector('.analysis-layout > .board-panel');
    if (faixa && painel && window.matchMedia) {
      const origem = document.createComment('lugar da faixa da partida');
      faixa.parentNode.insertBefore(origem, faixa);
      const mq = matchMedia('(max-width:760px)');
      const posicionar = () => {
        if (mq.matches) painel.parentNode.insertBefore(faixa, painel);
        else origem.parentNode.insertBefore(faixa, origem.nextSibling);
      };
      posicionar();
      mq.addEventListener ? mq.addEventListener('change', posicionar) : mq.addListener(posicionar);
    }

    // Vitrine do Pro (só aparece no celular): some para quem já é Pro.
    const vitrine = document.getElementById('pro-vitrine');
    if (vitrine && typeof AuthSystem !== 'undefined') {
      const ajustar = () => { vitrine.hidden = AuthSystem.isPremium(); };
      ajustar();
      AuthSystem.onChange(ajustar);
    }
  }

  // Abre uma posição montada (foto ou print do tabuleiro): para a análise
  // que estiver rodando e deixa o tabuleiro livre a partir dela.
  function loadPosition(fen, brancasEmbaixo) {
    if (analyzing) { AnalysisEngine.abort(); analyzing = false; UIController.setAnalyzing(false); }
    document.getElementById('progress-container').classList.remove('visible');
    UIController.hideError();
    currentMovesData = [];
    avisarMotor();
    UIController.showPosition(fen, brancasEmbaixo);
  }

  return { init, run: runAnalysis, loadPosition };
})();

document.addEventListener('DOMContentLoaded', () => {
  AuthUI.init();
  App.init();
  InsightsUI.init();
});
