/* ==============================================================
   Página inicial (redesign): abertura, painel em abas, momentos-chave
   e o quadro do lance mostrado.

   Só conversa com o resto do app pelo que já existe (campos #pgn-input
   e #imp-input, App.run, GameImport) e pelos eventos que o
   UIController dispara:
     gambyte:partida      — uma partida (ou o tabuleiro vazio) foi aberta
     gambyte:lances       — os dados dos lances mudaram (análise andando)
     gambyte:lance-atual  — o tabuleiro foi para outro lance
     gambyte:analise-concluida
   ============================================================== */
(function () {
  const $ = id => document.getElementById(id);
  const reduzir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Abertura: um campo só ────────────────────────────────────
     PGN, FEN ou link do Lichess vão direto para a análise; um nome
     curto é tratado como usuário (Chess.com ou Lichess). */
  const form = $('hero-form'), campo = $('hero-input'), dica = $('hero-dica');
  const RE_FEN = /^[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7}(\s|$)/;
  const RE_USUARIO = /^@?[A-Za-z0-9_-]{2,30}$/;
  const RE_LICHESS = /lichess\.org\//i;

  // Um PGN tem cabeçalhos [Tag "..."] ou lances numerados ("1. e4"). Ele
  // pode trazer links dentro (Site, Link, ECOUrl), então é conferido antes
  // dos links.
  const RE_PGN = /^\s*\[\w+\s+"|(^|\s)1\.\s*(\.\.\s*)?[a-hNBRQKO]/;
  function tipo(v) {
    v = v.trim();
    if (!v) return '';
    if (RE_FEN.test(v)) return 'fen';
    if (RE_PGN.test(v)) return 'pgn';
    if (RE_LICHESS.test(v)) return 'link';
    if (/chess\.com\//i.test(v)) return 'link-chesscom';
    if (RE_USUARIO.test(v)) return 'usuario';
    return 'pgn';
  }
  const DICAS = {
    '': '',
    fen: 'Posição (FEN): abre no tabuleiro para analisar ao vivo.',
    link: 'Link do Lichess: a partida abre e a análise começa.',
    'link-chesscom': 'O Chess.com não libera a busca pelo link: digite o usuário e escolha a partida.',
    usuario: 'Vamos listar as últimas partidas desse usuário.',
    pgn: 'PGN reconhecido: é só clicar em Analisar.',
  };

  function crescer() {
    if (!campo) return;
    const t = tipo(campo.value);
    campo.classList.toggle('pgn', t === 'pgn' || t === 'fen');
    if (dica) dica.textContent = t === 'usuario' ? `Vamos listar as últimas partidas de ${campo.value.trim().replace(/^@/, '')} no ${siteNome()}.` : (DICAS[t] || '');
  }

  // Site do usuário: espelha os botões da busca (que guardam a escolha).
  function siteAtual() {
    const b = document.querySelector('[data-imp-site].active, [data-imp-site][aria-pressed="true"]');
    if (b) return b.dataset.impSite;
    try { return JSON.parse(localStorage.getItem('gambyte_import_v1') || '{}').site || 'chesscom'; } catch (e) { return 'chesscom'; }
  }
  const siteNome = () => (document.querySelector('[data-hero-site][aria-pressed="true"]')?.dataset.heroSite === 'lichess' ? 'Lichess' : 'Chess.com');
  function exemplo() {
    if (!campo) return;
    const curto = innerWidth < 520;
    // tela muito baixa: o campo divide o topo com Voltar e ⋯ (css/tela-app.css)
    campo.placeholder = curto ? (innerHeight <= 620 ? 'Usuário ou PGN' : `Seu usuário do ${siteNome()} ou PGN aqui`) : `Digite aqui seu usuário do ${siteNome()}, ou cole o PGN da partida`;
  }
  function marcarSite(s) {
    document.querySelectorAll('[data-hero-site]').forEach(b => b.setAttribute('aria-pressed', b.dataset.heroSite === s ? 'true' : 'false'));
    exemplo();
  }
  document.querySelectorAll('[data-hero-site]').forEach(b => b.addEventListener('click', () => {
    marcarSite(b.dataset.heroSite);
    document.querySelector(`#import-box [data-imp-site="${b.dataset.heroSite}"]`)?.click();
    campo?.focus();   // escolheu o site: é para digitar o usuário
    crescer();
  }));

  function irParaAnalise() {
    const alvo = $('analise');
    if (alvo) alvo.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' });
  }

  function enviar(e) {
    if (e) e.preventDefault();
    const v = (campo.value || '').trim();
    const t = tipo(v);
    if (t) botaoCarregando();
    if (!t) { campo.focus(); campo.closest('.hero-form')?.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 260 }); return; }
    if (t === 'usuario' || t === 'link' || t === 'link-chesscom') {
      const imp = $('imp-input');
      if (!imp) return;
      if (typeof GameImport !== 'undefined') GameImport.mostrarAba('importar');
      document.querySelector(`#import-box [data-imp-site="${document.querySelector('[data-hero-site][aria-pressed="true"]')?.dataset.heroSite || 'chesscom'}"]`)?.click();
      imp.value = v.replace(/^@/, '');
      $('imp-btn')?.click();
      irParaAnalise();
      return;
    }
    // PGN ou FEN: o mesmo caminho do campo de colar
    const pgn = $('pgn-input');
    if (!pgn) return;
    pgn.value = v;
    if (typeof GameImport !== 'undefined') GameImport.mostrarAba('pgn');
    if (typeof App !== 'undefined' && App.run) App.run(); else $('btn-analyze')?.click();
    irParaAnalise();
  }

  if (form && campo) {
    campo.addEventListener('input', crescer);
    campo.addEventListener('keydown', e => {
      // Enter envia; Shift+Enter quebra a linha (PGN colado à mão)
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(); }
    });
    form.addEventListener('submit', enviar);
    // Texto de exemplo conforme o site escolhido (mais curto no celular)
    // e a altura do campo acompanha a largura (a barra quebra em duas linhas no celular)
    exemplo(); addEventListener('resize', () => { exemplo(); crescer(); });
    marcarSite(siteAtual());
    crescer();
  }
  // Os botões de site da busca também atualizam os da abertura
  document.addEventListener('click', e => {
    const b = e.target.closest('#import-box [data-imp-site]');
    if (b) marcarSite(b.dataset.impSite);
  });

  /* ── Carregando: cavalo que vira de um lado para o outro ───────
     Sobre o tabuleiro, do começo da análise até chegarem as primeiras
     avaliações; no botão da primeira dobra, logo depois do clique. */
  let cobertura = null;
  function cobrirTabuleiro(sim, texto) {
    const wrap = $('board-wrapper');
    if (!wrap) return;
    if (!cobertura) {
      cobertura = document.createElement('div');
      cobertura.className = 'board-carregando';
      cobertura.setAttribute('role', 'status');
      cobertura.innerHTML = '<span class="carregador" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><i></i></span><span class="bc-txt"></span>';
      wrap.appendChild(cobertura);
    }
    cobertura.querySelector('.bc-txt').textContent = texto || 'Preparando a análise…';
    cobertura.hidden = !sim;
  }
  const btnHero = $('hero-btn');
  function botaoCarregando() {
    if (!btnHero) return;
    btnHero.classList.add('carregando');
    setTimeout(() => btnHero.classList.remove('carregando'), 1600);
  }

  /* ── Painel lateral em abas ──────────────────────────────────── */
  const KEY_ABA = 'gambyte_painel_v1';
  const abas = Array.from(document.querySelectorAll('[data-side]'));
  function mostrarAbaLateral(qual, lembrar) {
    abas.forEach(b => {
      const on = b.dataset.side === qual;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (on) b.classList.remove('novo');
    });
    document.querySelectorAll('[data-side-pane]').forEach(p => {
      const on = p.dataset.sidePane === qual;
      if (on && p.hidden) { p.hidden = false; if (!reduzir) { p.classList.remove('entrando'); void p.offsetWidth; p.classList.add('entrando'); } }
      else if (!on) p.hidden = true;
    });
    if (lembrar) { try { localStorage.setItem(KEY_ABA, qual); } catch (e) { /* sem armazenamento */ } }
    window.dispatchEvent(new Event('resize'));   // a coluna recalcula a altura
  }
  abas.forEach((b, i) => {
    b.addEventListener('click', () => mostrarAbaLateral(b.dataset.side, true));
    b.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const prox = abas[(i + d + abas.length) % abas.length];
      prox.focus(); mostrarAbaLateral(prox.dataset.side, true);
    });
  });
  /* ── Painel embaixo da barra: partidas encontradas e foto ────── */
  const painel = $('trazer');
  function abrirPainel(abrir) {
    if (!painel) return;
    painel.classList.toggle('aberto', !!abrir);
    window.dispatchEvent(new Event('resize'));
  }
  window.addEventListener('gambyte:painel', e => abrirPainel(e.detail && e.detail.abrir));
  $('hero-fechar')?.addEventListener('click', () => abrirPainel(false));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && painel?.classList.contains('aberto')) abrirPainel(false); });
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-ir-foto]');
    if (!f) return;
    if (typeof GameImport !== 'undefined') GameImport.mostrarAba('foto', true);
    abrirPainel(true);
  }, true);

  /* ── Atalhos: suas contas primeiro, depois quem você já pesquisou ── */
  const atalhos = $('hero-atalhos');
  const siteDaBarra = () => document.querySelector('[data-hero-site][aria-pressed="true"]')?.dataset.heroSite || 'chesscom';
  const escT = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function renderAtalhos() {
    if (!atalhos || typeof GameImport === 'undefined') return;
    const site = siteDaBarra();
    let sess = null, pronto = false;
    try { sess = typeof AuthSystem !== 'undefined' ? AuthSystem.currentSession() : null; pronto = typeof AuthSystem !== 'undefined' && AuthSystem.isReady(); } catch (e) { /* ok */ }
    // Antes de a conta carregar, usa o usuário guardado da última visita
    // (assim o atalho já aparece no F5, sem surgir depois).
    let linked = sess && sess.linked;
    if (!linked && !pronto) { try { linked = (JSON.parse(localStorage.getItem('gambyte_perfil') || 'null') || {}).linked; } catch (e) { /* ok */ } }
    const meu = linked && linked[site];
    // Compacto, ao lado do Chess.com/Lichess: o seu usuário e até 2 recentes.
    const outros = GameImport.recentes()
      .filter(r => r.site === site && (!meu || r.usuario.toLowerCase() !== meu.toLowerCase())).slice(0, meu ? 1 : 2);
    let html = '';
    if (meu) html += `<button type="button" class="ha-chip ha-meu" data-usuario="${escT(meu)}" title="Seu usuário"><svg class="peao" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5a3.2 3.2 0 0 0-2 5.7L8.6 9.6h6.8L14 8.2a3.2 3.2 0 0 0-2-5.7zM9.2 10.8c0 2.7-1 5.3-2.6 7.4h10.8c-1.6-2.1-2.6-4.7-2.6-7.4zM5.6 19.4h12.8v2.1H5.6z"/></svg><b>${escT(meu)}</b></button>`;
    html += outros.map(r => `<span class="ha-chip"><button type="button" data-usuario="${escT(r.usuario)}">${escT(r.usuario)}</button><button type="button" class="ha-x" data-esquecer="${escT(r.usuario)}" aria-label="Esquecer ${escT(r.usuario)}">&times;</button></span>`).join('');
    atalhos.innerHTML = html;
  }
  atalhos?.addEventListener('click', e => {
    const x = e.target.closest('[data-esquecer]');
    if (x) { GameImport.esquecer(siteDaBarra(), x.dataset.esquecer); return; }
    const u = e.target.closest('[data-usuario]');
    if (u) { GameImport.buscarComo(siteDaBarra(), u.dataset.usuario); irParaAnalise(); }
  });
  window.addEventListener('gambyte:recentes', renderAtalhos);
  document.addEventListener('click', e => { if (e.target.closest('[data-hero-site]')) renderAtalhos(); });
  window.addEventListener('DOMContentLoaded', () => {
    renderAtalhos();
    if (typeof AuthSystem !== 'undefined') AuthSystem.onChange(renderAtalhos);
  });

  /* ── Partida aberta / análise ─────────────────────────────────── */
  let temPartida = false;
  window.addEventListener('gambyte:partida', e => {
    const p = e.detail && e.detail.parsed;
    temPartida = !!(p && p.moves && p.moves.length);
    document.body.classList.toggle('em-analise', temPartida);
    if (temPartida) abrirPainel(false);
    cobrirTabuleiro(temPartida);
    if (temPartida) mostrarAbaLateral(location.hash === '#dna-da-partida' ? 'dna' : 'lances');
    $('side-tab-resumo')?.classList.remove('novo');
    renderMomentos([], -1);
    renderInfo(null, -1);
  });
  window.addEventListener('gambyte:lances', e => {
    const md = (e.detail || {}).movesData || [];
    if (cobertura && !cobertura.hidden && md.some(m => m && m.evalAfter != null)) cobrirTabuleiro(false);
  });
  window.addEventListener('gambyte:analise-concluida', () => {
    cobrirTabuleiro(false);
    const r = $('side-tab-resumo');
    if (r && r.getAttribute('aria-selected') !== 'true') r.classList.add('novo');
  });

  /* ── Veredito: a conclusão da partida em poucas linhas ──────────
     Quem jogou melhor, onde a partida virou e o melhor momento; o
     resto (fases, treino, leitura do gráfico) fica na aba Resumo. */
  let lancesAtuais = null, parsedAtual = null;
  window.addEventListener('gambyte:lances', e => { const d = e.detail || {}; lancesAtuais = d.movesData; parsedAtual = d.parsed; });
  function lanceBtn(m) { return `<button type="button" class="vd-lance" data-ir-lance="${m.index}">${esc(rotulo(m))}</button>`; }
  function renderVeredito() {
    const box = $('veredito');
    if (!box) return;
    // análise guardada (F5): o fim chega antes do evento dos lances; a partida aberta já tem tudo
    const pa = typeof UIController !== 'undefined' && UIController.partida();
    const p = pa && pa.movesData ? pa : parsedAtual, moves = pa && pa.movesData ? pa.movesData : lancesAtuais;
    if (!temPartida || !moves || !moves.some(m => m && m.classification) || typeof InsightsEngine === 'undefined') { box.hidden = true; return; }
    const h = (p && p.headers) || {};
    const nome = c => (c === 'white' ? h.White : h.Black) || (c === 'white' ? 'Brancas' : 'Pretas');
    const aW = InsightsEngine.calcAccuracy(moves, 'white'), aB = InsightsEngine.calcAccuracy(moves, 'black');
    const pc = v => v == null ? '—' : String(v).replace('.', ',') + '%';
    const r = h.Result;
    const titulo = r === '1-0' ? `Vitória de ${nome('white')}` : r === '0-1' ? `Vitória de ${nome('black')}` : r === '1/2-1/2' ? 'Empate' : 'Partida analisada';
    const melhorLado = aW != null && aB != null && Math.abs(aW - aB) >= 1 ? (aW > aB ? 'white' : 'black') : null;
    let linha1 = melhorLado
      ? `${esc(nome(melhorLado))} jogou melhor: ${pc(melhorLado === 'white' ? aW : aB)} de precisão, contra ${pc(melhorLado === 'white' ? aB : aW)}.`
      : `Os dois lados jogaram parecido: ${pc(aW)} e ${pc(aB)} de precisão.`;
    let linha2 = '';
    // O lance que mais pesou: entre gafes, erros e chances perdidas primeiro;
    // só sem nenhum deles vale a maior imprecisão.
    const graves = moves.filter(m => m && ['blunder', 'mistake', 'miss'].includes(m.classification));
    const perda = m => InsightsEngine.moveLoss(m);
    const pior = (graves.length ? graves : moves.filter(m => m && m.classification === 'inaccuracy')).sort((a, b) => perda(b) - perda(a))[0];
    if (pior) {
      const m = pior;
      linha2 = `O lance que mais pesou foi ${lanceBtn(m)}: ${esc((InsightsEngine.NOMES[m.classification] || '').toLowerCase())} de ${esc(nome(m.color))}.`;
    } else linha2 = 'Nenhum lance isolado decidiu: não houve erro com perda relevante.';
    const bom = moves.find(m => m && m.classification === 'brilliant') || moves.find(m => m && m.classification === 'great');
    const linha3 = bom ? `Melhor momento: ${lanceBtn(bom)}, ${esc((InsightsEngine.NOMES[bom.classification] || '').toLowerCase())} de ${esc(nome(bom.color))}.` : '';
    const nTente = typeof TenteDeNovo !== 'undefined' ? TenteDeNovo.momentos().length : 0;
    box.innerHTML = `<div class="vd-texto"><strong class="vd-tit">${esc(titulo)}</strong><p><span class="vd-prec">${linha1} </span>${linha2}${linha3 ? ' ' + linha3 : ''}</p></div>
      <div class="vd-bts">${nTente ? `<button type="button" class="vd-tente" data-vd-tente>Tente de novo <small>${nTente} ${nTente === 1 ? 'momento' : 'momentos'}</small></button>` : ''}<button type="button" class="vd-mais" data-vd-resumo>Ver o resumo completo</button></div>`
      + (nTente && viraramPosicoes() ? '<p class="vd-pos" style="flex-basis:100%;margin:2px 0 0;font-size:13px;color:#a09297">Esses erros já viraram puzzles em <a href="/puzzles?posicoes=1" style="color:#f6c3bd">Suas posições</a>.</p>' : '');
    const aviso = p && p.parou ? esc(p.parou.texto) : '';
    if (aviso) box.innerHTML += `<p class="vd-pos" style="flex-basis:100%;margin:2px 0 0;font-size:13px;color:#f6c3bd">${aviso}</p>`;
    box.hidden = false;
  }
  // Os erros desta partida entraram no treino do DNA (Suas posições nos Puzzles)? Só quando o DNA guardou os lances dela.
  function viraramPosicoes() {
    try {
      const p = UIController.partida(), chave = p.moves.join(' ').slice(0, 600);
      const item = PlayerDNA.lerTudo().find(x => x.chave === chave);
      return !!item && [item.w, item.b].some(l => l && l.tr && l.tr.det && l.tr.det.length);
    } catch (e) { return false; }
  }
  $('veredito')?.addEventListener('click', e => {
    const l = e.target.closest('[data-ir-lance]');
    if (l) { document.querySelector(`.move-item[data-index="${l.dataset.irLance}"]`)?.click(); $('board-wrapper')?.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'center' }); return; }
    if (e.target.closest('[data-vd-tente]')) { TenteDeNovo.abrir(); return; }
    if (e.target.closest('[data-vd-resumo]')) { mostrarAbaLateral('resumo', true); $('side-panel')?.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' }); }
  });
  // Computador: o veredito nasce acima do tabuleiro e o empurrava para fora da tela.
  // Quem estava olhando para ele não vê pulo: o tabuleiro fica parado e depois desliza até caber.
  window.addEventListener('gambyte:analise-concluida', () => setTimeout(() => {
    const t = $('board-wrapper'), antes = t && t.getBoundingClientRect();
    renderVeredito();
    if (!t || t.closest('.ta') || antes.top >= innerHeight || antes.bottom <= 0) return;
    scrollBy(0, t.getBoundingClientRect().top - antes.top);
    const r = t.getBoundingClientRect(), falta = Math.min(r.bottom + 12 - innerHeight, r.top - 8);
    if (falta > 0) scrollBy({ top: falta, behavior: reduzir ? 'auto' : 'smooth' });
  }, 60));
  window.addEventListener('gambyte:pov', () => { if (!$('veredito')?.hidden) renderVeredito(); });
  window.addEventListener('gambyte:partida', () => { const v = $('veredito'); if (v) { v.hidden = true; v.innerHTML = ''; } });
  // Digitar um lance testa uma variante na posição mostrada (teclado e leitor de tela).
  const fLance = $('lance-digitado'), iLance = $('lance-texto');
  if (fLance && iLance) {
    iLance.addEventListener('input', () => iLance.setCustomValidity(''));
    fLance.addEventListener('submit', e => {
      e.preventDefault();
      if (!iLance.value.trim()) return;
      let ok = false;
      try { ok = UIController.jogarTexto(iLance.value); } catch (err) { ok = false; }
      if (ok) { iLance.value = ''; return; }
      iLance.setCustomValidity(`"${iLance.value.trim()}" não é um lance possível nesta posição.`);
      iLance.reportValidity();
    });
  }
  // A partida abriu: a dica "é só clicar em Analisar" já não vale.
  window.addEventListener('gambyte:partida', () => { if (dica) dica.textContent = ''; });

  /* ── Etapas da análise: rápida → 12 → 16 (→ 22 no Pro) ─────────── */
  function etapasDe() {
    const pro = $('pro-deep-toggle')?.checked;
    return pro ? [[8, 'Rápida'], [14, 'Revisão'], [18, 'Confirmação'], [22, 'Profunda']] : [[8, 'Rápida'], [12, 'Revisão'], [16, 'Confirmação']];
  }
  window.addEventListener('gambyte:progresso', e => {
    const d = e.detail || {}, cont = $('progress-container');
    if (!cont) return;
    let box = cont.querySelector('.etapas');
    if (!box) {
      box = document.createElement('div');
      box.className = 'etapas';
      box.setAttribute('aria-label', 'Etapas da análise');
      cont.querySelector('.progress-header')?.after(box);
    }
    const lista = etapasDe();
    // a conferência (22) vem depois da última etapa: fica nela
    const k = lista.findIndex(x => x[0] >= d.depth);
    const atual = d.phase === 1 ? 0 : k < 0 ? lista.length - 1 : k;
    const html = lista.map((x, i) => `<span class="etapa${i < atual ? ' feita' : i === atual ? ' agora' : ''}"${i === atual ? ' aria-current="step"' : ''}><b>${i < atual ? '✓' : i + 1}</b><span>${x[1]}</span></span>`).join('<i aria-hidden="true"></i>');
    if (box._html !== html) box.innerHTML = box._html = html;   // a cada aviso do motor; quase sempre igual
  });

  /* ── Momentos-chave ──────────────────────────────────────────── */
  const COR = { blunder: 'var(--blunder)', mistake: 'var(--mistake)', miss: 'var(--miss)', inaccuracy: 'var(--inaccuracy)', brilliant: 'var(--brilliant)', great: 'var(--great)' };
  const NOME = { blunder: 'Gafe', mistake: 'Erro', miss: 'Chance perdida', inaccuracy: 'Imprecisão', brilliant: 'Brilhante', great: 'Ótimo' };
  let ultimos = [];
  function rotulo(m) { return `${Math.floor(m.index / 2) + 1}${m.color === 'white' ? '.' : '...'} ${m.san || ''}`; }

  function renderMomentos(movesData, idx) {
    const box = $('momentos');
    if (!box) return;
    ultimos = movesData || [];
    if (!temPartida || !ultimos.some(m => m && m.classification)) { box.hidden = true; box.innerHTML = box._html = ''; return; }
    const graves = ultimos.filter(m => m && ['blunder', 'mistake', 'miss'].includes(m.classification));
    const bons = ultimos.filter(m => m && ['brilliant', 'great'].includes(m.classification));
    let lista = graves.concat(bons);
    if (lista.length < 3) lista = lista.concat(ultimos.filter(m => m && m.classification === 'inaccuracy').slice(0, 4));
    lista.sort((a, b) => a.index - b.index);
    const nErros = graves.length;
    box.hidden = false;
    // celular: o veredito fica no fim do Resumo; o "Tente de novo" aparece aqui também (só com a análise pronta)
    const pa = typeof TenteDeNovo !== 'undefined' && UIController.partida();
    const nTente = pa && pa.movesData ? TenteDeNovo.momentos().length : 0;
    const html = `<div class="momentos-tit"><b>Momentos-chave</b><span>${nErros ? `${nErros} ${nErros === 1 ? 'lance decidiu' : 'lances pesaram'}` : 'sem erros graves'}</span>${nTente ? '<button type="button" class="momentos-tente" data-vd-tente>Tente de novo</button>' : ''}</div>` +
      (lista.length
        ? `<div class="momentos-lista" role="list">${lista.map(m => `<button type="button" role="listitem" class="momento${m.index === idx ? ' ativo' : ''}" data-ir-lance="${m.index}" style="--c:${COR[m.classification]}" title="${NOME[m.classification]}: ${rotulo(m)}"><i></i>${rotulo(m)}<small>${NOME[m.classification]}</small></button>`).join('')}</div>`
        : '<p class="momentos-vazio">Nenhum lance grave até aqui.</p>');
    if (box._html !== html) box.innerHTML = box._html = html;
  }
  $('momentos')?.addEventListener('click', e => {
    if (e.target.closest('[data-vd-tente]')) { TenteDeNovo.abrir(); return; }
    const b = e.target.closest('[data-ir-lance]');
    if (!b) return;
    document.querySelector(`.move-item[data-index="${b.dataset.irLance}"]`)?.click();
  });
  window.addEventListener('gambyte:lances', e => {
    const d = e.detail || {};
    renderMomentos(d.movesData, d.idx);
  });

  /* ── Quadro do lance mostrado ────────────────────────────────── */
  const CLS_COR = { book: 'var(--book)', brilliant: 'var(--brilliant)', great: 'var(--great)', excellent: 'var(--excellent)', 'best-move': 'var(--best-move)', good: 'var(--good)', inaccuracy: 'var(--inaccuracy)', mistake: 'var(--mistake)', miss: 'var(--miss)', blunder: 'var(--blunder)' };
  function fmtEval(v) {
    if (v == null) return '';
    if (Math.abs(v) >= 29000) return (v > 0 ? '+' : '−') + 'M' + Math.max(1, 30000 - Math.abs(v));
    return (v > 0 ? '+' : v < 0 ? '−' : '') + (Math.abs(v) / 100).toFixed(2).replace('.', ',');
  }
  function san(fen, uci) {
    try { return PGNParser.uciToSan(PGNParser.fenToBoard(fen), uci); } catch (e) { return uci; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function renderInfo(parsed, idx) {
    const box = $('lance-info');
    if (!box) return;
    const md = parsed && parsed.movesData && parsed.movesData[idx];
    if (!parsed || idx < 0 || !md || !parsed.moves || !parsed.moves.length) { box.innerHTML = box._html = ''; return; }
    const cls = md.classification;
    const label = cls && typeof MoveClassifier !== 'undefined' ? (MoveClassifier.LABELS[cls] || cls) : '';
    const brancas = md.color === 'white';
    const evBrancas = md.evalAfter == null ? null : (brancas ? md.evalAfter : -md.evalAfter);
    const fenAntes = (parsed.fensBefore && parsed.fensBefore[idx]) || (idx === 0 ? (parsed.startFEN || PGNParser.INITIAL_FEN) : parsed.fensAfter[idx - 1]);
    let html = '';
    if (label) html += `<span class="li-selo" title="${esc(label)}">${typeof Selos !== 'undefined' ? Selos.svg(cls, 22) : esc(label)}</span>`;
    html += `<span class="li-san">${esc(rotulo({ index: idx, color: md.color, san: parsed.moves[idx] }))}</span>`;
    if (evBrancas != null) html += `<span class="li-eval" title="Avaliação depois do lance (do ponto de vista das brancas)">${fmtEval(evBrancas)}</span>`;
    const jogou = (md.playedMoveUCI || '').slice(0, 4);
    if (md.bestMoveUCI && fenAntes && md.bestMoveUCI.slice(0, 4) !== jogou && cls !== 'book') {
      html += `<span class="li-melhor">Melhor: <b>${esc(san(fenAntes, md.bestMoveUCI))}</b></span>`;
    }
    const alts = (md.altUCI || []).slice(1, 3).filter(a => a && a.uci && a.uci.slice(0, 4) !== jogou);
    const mostrarAlts = $('show-alt-arrows')?.checked;
    if (mostrarAlts && alts.length && fenAntes && cls !== 'book') {
      html += `<span class="li-alt">Também: ${alts.map(a => `<b>${esc(san(fenAntes, a.uci))}</b>`).join(', ')}</span>`;
    }
    // Por que foi erro, numa frase com os lances (as mesmas regras do plano de treino do DNA)
    if (['blunder', 'mistake', 'miss', 'inaccuracy'].includes(cls) && fenAntes && typeof DNATreino !== 'undefined' && md.pvDepois) {
      try {
        const L = DNATreino.custoDe(md);
        if (L >= 0.05) {
          const t = DNATreino.causaDe(md, fenAntes);
          const frase = DNATreino.explicar({ f: fenAntes, s: md.san || parsed.moves[idx], j: md.playedMoveUCI, m: md.bestMoveUCI, pv: md.pvMelhor || [], r: md.pvDepois || [],
            e: Math.max(-3000, Math.min(3000, md.bestEval ?? md.evalBefore ?? 0)), a: Math.max(-3000, Math.min(3000, md.evalAfter ?? 0)), t });
          // o "Melhor: X" já aparece ao lado
          if (frase) html += `<span class="li-porque">${esc(frase.replace(/ O melhor era [^.]+\.$/, ''))}</span>`;
        }
      } catch (e) { /* sem a frase */ }
    }
    if (box._html !== html) box.innerHTML = box._html = html;   // durante a análise chega quatro vezes por segundo
    // celular: o lance cabe numa célula da faixa, ao lado dos dois jogadores; o resto abre no toque (js/tela-app.js)
    const cel = $('pl-lance'), curto = `${label && typeof Selos !== 'undefined' ? Selos.svg(cls, 18) : ''}<span>${esc(md.san || parsed.moves[idx])}<small>${html.includes('li-porque') ? 'Por quê?' : fmtEval(evBrancas)}</small></span>`;
    if (cel && cel._html !== curto) { cel.innerHTML = cel._html = curto; cel.title = label; }
  }

  /* ── Celular: precisão e rating na faixa do alto ───────────────
     Os números são os do cartão dos jogadores (ui-controller.js); aqui só muda o texto que mudou.
     Ficam sempre à vista; com um lance marcado, ele toma o lugar do botão do resumo. */
  const escrever = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
  const analisando = () => $('progress-container').classList.contains('visible');
  function placarEstado() {
    $('placar').classList.toggle('lance', !analisando() && ultimoIdx >= 0);
    if (!temPartida || !analisando() || FreePlay.isActive()) $('free-play-bar').classList.remove('com-fita');
  }
  function placarNumeros(moves) {
    const vale = moves.some(m => m && m.classification);
    for (const c of ['white', 'black']) for (const [k, de] of [['p', '-acc'], ['r', '-rating']]) {
      const t = vale ? $(c + de).textContent : '—';
      escrever(`pl-${k}-${c}`, t); escrever(`mn-${k}-${c}`, t);
    }
  }
  /* Os lances que o motor acabou de ler, com o selo, o mais novo à direita: no celular na linha
     livre embaixo do tabuleiro (tela alta), no computador ao lado do andamento. */
  const fitas = document.querySelectorAll('.an-fita');
  function fita(moves, ate) {
    const l = moves.slice(Math.max(0, ate - 5), ate + 1).filter(m => m && m.classification).reverse();
    const html = l.map(m => `<span>${Selos.svg(m.classification, 16)}${esc(rotulo(m))}</span>`).join('');
    for (const f of fitas) if (f._html !== html) f.innerHTML = f._html = html;
    $('free-play-bar').classList.toggle('com-fita', !!html);
  }
  /* Lances jogados à mão, sem partida aberta: no celular a faixa toma o lugar da busca, que volta no
     botão ou no começo; no computador os números ficam no quadro do texto de ajuda (body.a-mao; com a busca de volta, também a-busca). */
  let nMao = 0, buscaEm = 0;
  const marcarMao = () => document.body.classList.toggle('a-mao', nMao > 0 && !temPartida && !document.documentElement.classList.contains('em-aula'));   // na sala de aula a tela é outra
  window.addEventListener('gambyte:tela', marcarMao);
  function lancesAMao(moves) {
    nMao = moves.length;
    if (nMao !== buscaEm) buscaEm = 0;
    marcarMao();
    document.body.classList.toggle('a-busca', nMao === buscaEm);
    $('placar').hidden = !nMao;
    placarNumeros(moves);
  }
  window.addEventListener('gambyte:partida', e => {
    const h = ((e.detail || {}).parsed || {}).headers || {};
    $('placar').hidden = !temPartida;
    document.body.classList.remove('a-mao', 'a-busca');
    escrever('pl-bt', temPartida ? 'Ver o resumo' : 'Abrir partida');
    ultimoIdx = -1;
    escrever('pl-n-white', h.White || 'Brancas'); escrever('pl-n-black', h.Black || 'Pretas');
    escrever('pl-tit', 'Analisando');
    placarNumeros([]); fita([], -1); placarEstado();
  });
  window.addEventListener('gambyte:progresso', () => {
    queueMicrotask(() => analisando() && escrever('pl-tit', $('progress-title').textContent.split(' · ')[0]));   // o título muda logo depois do aviso
  });
  // uma variante jogada à mão também avisa: os números da faixa continuam os da partida
  window.addEventListener('gambyte:lances', e => {
    const d = e.detail || {};
    if (!d.movesData) return;
    if (!temPartida) lancesAMao(d.movesData);
    else if (!FreePlay.isActive()) { placarNumeros(d.movesData); if (analisando()) fita(d.movesData, d.avaliado); }
    placarEstado();
  });
  window.addEventListener('gambyte:analise-concluida', () => {
    const p = UIController.partida(), r = ((p && p.headers) || {}).Result;
    if (!temPartida || !p || !p.movesData) return;
    escrever('pl-tit', p.parou ? 'Lida em parte' : { '1-0': 'Brancas venceram', '0-1': 'Pretas venceram', '1/2-1/2': 'Empate' }[r] || 'Partida analisada');
    placarNumeros(p.movesData); placarEstado();
  });
  $('placar')?.addEventListener('click', e => { 
    if (!e.target.closest('[data-placar-resumo]')) return;
    if (temPartida) $('side-tab-resumo')?.click();
    else { buscaEm = nMao; document.body.classList.add('a-busca'); }
  });
  let ultimoParsed = null, ultimoIdx = -1;
  window.addEventListener('gambyte:lance-atual', e => {
    const d = e.detail || {};
    ultimoParsed = d.parsed; ultimoIdx = d.idx;
    renderInfo(d.parsed, d.idx);
    placarEstado();
    document.querySelectorAll('.momento').forEach(b => b.classList.toggle('ativo', +b.dataset.irLance === d.idx));
  });
  window.addEventListener('gambyte:lances', () => { if (ultimoParsed) renderInfo(ultimoParsed, ultimoIdx); });

  /* ── Chave "Alternativas" ────────────────────────────────────── */
  const chaveAlt = $('show-alt-arrows');
  if (chaveAlt) {
    try { chaveAlt.checked = localStorage.getItem('gambyte_alternativas') === '1'; } catch (e) { /* ok */ }
    const aplicar = () => {
      if (typeof ArrowSystem !== 'undefined' && ArrowSystem.setShowAlts) ArrowSystem.setShowAlts(chaveAlt.checked);
      renderInfo(ultimoParsed, ultimoIdx);
    };
    // Tabuleiro livre (sem partida, ou numa linha jogada): busca de novo já com as linhas pedidas.
    const reavaliarLivre = () => {
      if (!chaveAlt.checked || typeof FreePlay === 'undefined' || !FreePlay.isActive || !FreePlay.isActive() || !FreePlay.reavaliar) return;
      const p = typeof UIController !== 'undefined' && UIController.partida && UIController.partida();
      if (FreePlay.lineLength() > 0 || !(p && p.moves && p.moves.length)) FreePlay.reavaliar();
    };
    // Barra "Quantas alternativas" (1 a 3)
    const qtd = $('alt-qtd'), qtdN = $('alt-qtd-n');
    const aplicarQtd = () => {
      if (!qtd) return;
      if (qtdN) qtdN.textContent = qtd.value;
      qtd.disabled = !chaveAlt.checked;
      qtd.closest('.alt-qtd')?.classList.toggle('off', !chaveAlt.checked);
      if (typeof ArrowSystem !== 'undefined' && ArrowSystem.setAltQtd) ArrowSystem.setAltQtd(+qtd.value);
    };
    if (qtd) {
      try { const n = parseInt(localStorage.getItem('gambyte_alternativas_qtd'), 10); if (n >= 1 && n <= 3) qtd.value = String(n); } catch (e) { /* ok */ }
      qtd.addEventListener('input', aplicarQtd);
      qtd.addEventListener('change', () => {
        try { localStorage.setItem('gambyte_alternativas_qtd', qtd.value); } catch (e) { /* ok */ }
        aplicarQtd();
        reavaliarLivre();
        if (typeof UIController !== 'undefined' && UIController.alternativasDoLance) UIController.alternativasDoLance();
      });
    }
    chaveAlt.addEventListener('change', () => {
      try { localStorage.setItem('gambyte_alternativas', chaveAlt.checked ? '1' : '0'); } catch (e) { /* ok */ }
      aplicar();
      aplicarQtd();
      reavaliarLivre();
      if (typeof UIController !== 'undefined' && UIController.alternativasDoLance) UIController.alternativasDoLance();
    });
    aplicar();
    aplicarQtd();
  }

  /* ── Seções de baixo entram ao aparecer na tela ──────────────── */
  if ('IntersectionObserver' in window && !reduzir) {
    document.documentElement.classList.add('revelar');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.info-home').forEach(s => io.observe(s));
  }

  /* ── Estado inicial ──────────────────────────────────────────── */
  mostrarAbaLateral('lances');
})();
