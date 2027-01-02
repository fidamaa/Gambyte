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
  // Computador, tela única (css/tela-pc.css)
  const telaUnica = () => getComputedStyle(document.querySelector('.board-panel')).display === 'contents';
  function exemplo() {
    if (!campo) return;
    const curto = innerWidth < 520 || innerHeight <= 500, salvos = !!$('hero-atalhos')?.childElementCount;
    // tela muito baixa: o campo divide o topo com Voltar e ⋯ (css/tela-app.css); com usuários
    // salvos dentro do campo (até 760 de altura) também só cabe o texto curto
    campo.placeholder = curto && innerHeight <= 620 ? (salvos ? 'Usuário' : 'Usuário ou PGN')
      : curto && salvos && innerHeight <= 760 ? 'Usuário ou PGN'
      : curto || telaUnica() ? `Seu usuário do ${siteNome()} ou PGN`
      : `Digite aqui seu usuário do ${siteNome()}, ou cole o PGN da partida`;
  }
  function marcarSite(s) {
    document.querySelectorAll('[data-hero-site]').forEach(b => b.setAttribute('aria-pressed', b.dataset.heroSite === s ? 'true' : 'false'));
    exemplo();
  }
  document.querySelectorAll('[data-hero-site]').forEach(b => b.addEventListener('click', () => {
    marcarSite(b.dataset.heroSite);
    document.querySelector(`#import-box [data-imp-site="${b.dataset.heroSite}"]`)?.click();
    crescer();
  }));

  function irParaAnalise() {
    if (telaUnica()) { scrollTo({ top: 0, behavior: reduzir ? 'auto' : 'smooth' }); return; }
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
      if (on) b.classList.remove('novo');
    });
    document.querySelectorAll('[data-side-pane]').forEach(p => {
      const on = p.dataset.sidePane === qual;
      if (on && p.hidden) { p.hidden = false; if (!reduzir) { p.classList.remove('entrando'); void p.offsetWidth; p.classList.add('entrando'); } }
      else if (!on) p.hidden = true;
    });
    $('side-panel').classList.toggle('no-resumo', qual === 'resumo');
    // computador: a aba abre no começo (placar e contagem), mesmo com um lance marcado
    if (lembrar && telaUnica()) $('side-panel').scrollTop = $('side-' + qual).scrollTop = 0;
    if (lembrar) { try { localStorage.setItem(KEY_ABA, qual); } catch (e) { /* sem armazenamento */ } }
    window.dispatchEvent(new Event('resize'));   // a coluna recalcula a altura
  }
  // As setas do teclado são do tabuleiro também aqui: as três abas se alcançam por Tab.
  abas.forEach(b => b.addEventListener('click', () => mostrarAbaLateral(b.dataset.side, true)));
  /* ── Computador, tela única (css/tela-pc.css): com partida aberta a busca fica no botão "Nova partida" ── */
  const btnNova = $('nova-partida');
  function abrirBusca(abrir) {
    const sim = !!abrir && document.body.classList.contains('em-analise');
    document.body.classList.toggle('busca', sim);
    btnNova.setAttribute('aria-expanded', sim);
  }
  btnNova.addEventListener('click', () => { abrirBusca(true); campo.value = ''; crescer(); campo.focus(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('busca')) { abrirBusca(false); btnNova.focus(); return; }
    // PageUp e PageDown rolam o painel (as setas são do tabuleiro)
    if ((e.key !== 'PageDown' && e.key !== 'PageUp') || e.target.closest('input,textarea,select,dialog') || !telaUnica()) return;
    const lado = $('side-panel'), alvo = lado.classList.contains('no-resumo') ? lado : lado.querySelector('.side-pane:not([hidden])');
    e.preventDefault();
    alvo.scrollBy({ top: (e.key === 'PageDown' ? .8 : -.8) * alvo.clientHeight, behavior: reduzir ? 'auto' : 'smooth' });
  });
  document.addEventListener('pointerdown', e => { if (document.body.classList.contains('busca') && !e.target.closest('.hero,.nova-partida,dialog')) abrirBusca(false); });

  /* ── Painel embaixo da barra: partidas encontradas e foto ────── */
  const painel = $('trazer');
  function abrirPainel(abrir) {
    if (!painel) return;
    painel.classList.toggle('aberto', !!abrir);
    $('hero').classList.toggle('com-lista', !!abrir);
    if (abrir) abrirBusca(true);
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
    exemplo();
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
    abrirBusca(false);
    cobrirTabuleiro(temPartida);
    if (temPartida) mostrarAbaLateral(location.hash === '#dna-da-partida' ? 'resumo' : 'lances');
    $('rs-mais').open = true;
    $('side-tab-resumo')?.classList.remove('novo');
    renderMomentos([], -1);
    renderInfo(null, -1);
  });
  window.addEventListener('gambyte:lances', e => {
    const md = (e.detail || {}).movesData || [];
    if (cobertura && !cobertura.hidden && md.some(m => m && m.evalAfter != null)) cobrirTabuleiro(false);
  });
  window.addEventListener('gambyte:analise-concluida', () => cobrirTabuleiro(false));

  /* ── Relatório do fim da análise ───────────────────────────────
     Quem jogou melhor, onde a partida virou e o que fazer agora. Dois estados, em classes do body:
       fim-relatorio: a análise acabou (ou a pessoa voltou ao começo); o tabuleiro mostra a virada
       fim-revendo:   os erros grandes de um lado: o erro passa sozinho, a pessoa responde no tabuleiro e, se errar, vê o melhor lance
     Fora deles, a análise de sempre. No computador o quadro fica no alto da aba Resumo, ao lado do
     tabuleiro; no celular, na faixa do alto e na fileira de botões (css/tela-app.css). */
  let estado = '', indo = false, mexeu = false;
  // revisão: de quem são os erros, o que está na tela, a espera até o próximo passo e o recado de uma linha
  // fase: erro (o erro passa sozinho), tentar, errou, achou, ver (a solução) ou andou (a pessoa mudou de lance)
  let corErros = '', erroI = -1, fase = '', tempoPasso = 0, tempoProx = 0, recado = '';
  let rodada = 0;   // muda quando a demonstração em andamento é interrompida
  const pararPasso = () => { clearTimeout(tempoPasso); rodada++; };
  const semResposta = () => ['erro', 'tentar', 'errou'].includes(fase);   // a pessoa ainda não viu o melhor lance
  const pronta = () => { const p = temPartida && UIController.partida(); return p && p.movesData ? p : null; };
  const nomeDe = c => (((pronta() || {}).headers || {})[c === 'white' ? 'White' : 'Black']) || (c === 'white' ? 'Brancas' : 'Pretas');
  const venceu = c => nomeDe(c) === 'Você' ? 'Você venceu' : `Vitória de ${nomeDe(c)}`;
  const nota = m => (InsightsEngine.NOMES[m.classification] || '').toLowerCase();
  const lanceBtn = m => `<button type="button" class="vd-lance" data-ir-lance="${m.index}">${esc(rotulo(m))}</button>`;
  const ficou = v => v >= 29000 ? 'mate' : v >= 300 ? 'ganha' : v >= 120 ? 'melhor' : v > -120 ? 'igual' : v > -300 ? 'pior' : 'perdida';

  // Uma frase com os números desta partida; marca: como o lance aparece (botão ou negrito).
  function fraseVirada(v, moves, marca) {
    if (!v) {
      const b = moves.filter(m => m && m.evalAfter != null).map(m => (m.color === 'white' ? m.evalAfter : -m.evalAfter));
      const fim = b[b.length - 1] || 0, maior = b.reduce((t, x) => (Math.abs(x) > Math.abs(t) ? x : t), 0);
      const quem = esc(nomeDe(maior > 0 ? 'white' : 'black'));
      return Math.abs(maior) < 120 ? 'Sem erros graves: a partida ficou igual do começo ao fim.'
        : Math.abs(fim) < 120 ? `Sem erros graves: ${quem} chegou a ficar melhor, e a partida voltou a ficar igual.`
        : `Sem erros graves: a vantagem de ${esc(nomeDe(fim > 0 ? 'white' : 'black'))} cresceu aos poucos.`;
    }
    const m = v.lance, inicio = `${v.virou ? 'A partida virou em' : 'O lance que mais pesou foi'} ${marca(m)}, ${nota(m)} de ${esc(nomeDe(m.color))}`;
    if (v.depois <= -29000) return `${inicio}: deixou mate em ${Math.max(1, 30000 + v.depois)}.`;
    if (v.antes >= 29000) return `${inicio}: tinha mate e deixou escapar.`;
    if (v.virou) return `${inicio}: a posição foi de ${ficou(v.antes)} a ${ficou(v.depois)}.`;
    return `${inicio}, mas ${v.depois >= 120 ? 'a vantagem continuou' : v.depois <= -120 ? `a posição já era ${ficou(v.antes)}` : 'a partida seguiu igual'}.`;
  }

  // Por que este momento importa, com o que a análise já mediu. Só entra no lance sem a frase dele (.li-porque).
  function importa(m) {
    const a = m.bestEval ?? m.evalBefore, d = m.evalAfter;
    if (a == null || d == null) return '';
    if (['brilliant', 'great'].includes(m.classification)) {
      if (d >= 29000) return 'Força o mate.';
      const outra = (m.altUCI || []).find(x => x && x.ev != null && x.uci && x.uci.slice(0, 4) !== (m.playedMoveUCI || '').slice(0, 4));
      if (outra && outra.ev < d && ficou(outra.ev) !== ficou(d)) return `Só ele ${d >= 120 ? `deixa a posição ${ficou(d)}; os outros,` : `${d > -120 ? 'mantém a posição igual' : 'segura a posição'}; os outros a deixam`} ${outra.ev >= 120 ? 'só ' : ''}${ficou(outra.ev)}.`;
      return m.classification === 'brilliant' ? `Entrega material, e a posição fica ${ficou(d)}.` : `Entre os melhores lances: a posição fica ${ficou(d)}.`;
    }
    if (d <= -29000) return `Deixou mate em ${Math.max(1, 30000 + d)}.`;
    if (a >= 29000) return 'Tinha mate e deixou escapar.';
    if (ficou(a) !== ficou(d)) return `A posição foi de ${ficou(a)} a ${ficou(d)}.`;
    return d > -120 ? `A posição seguiu ${ficou(d)}, com menos folga.` : `A posição já era ${ficou(d)} e piorou.`;
  }

  const errosDe = c => typeof TenteDeNovo !== 'undefined' ? TenteDeNovo.momentos(c) : [];
  // Qual dos erros está sendo revisto
  const ondeRevejo = lista => Math.max(1, lista.filter(m => m.index <= erroI).length);

  // Os botões são os mesmos no quadro (computador) e na fileira do celular.
  function botoesFim() {
    if (estado === 'revendo') {
      const lista = errosDe(corErros), k = ondeRevejo(lista), falta = k < lista.length;
      const n = `<small>${k} de ${lista.length}</small>`, sair = '<button type="button" class="fim-sair" data-vd-sair>Sair</button>';
      if (semResposta()) return `<button type="button" class="fim-seg" data-vd-rever>Pular${n}</button>${sair}`;
      return `<button type="button" class="fim-pri" data-vd-rever>${falta ? 'Próximo<span class="fim-nome"> erro</span>' : 'Concluir'}${n}</button>`
        + '<button type="button" class="fim-seg" data-vd-rever="ver">Ver de novo</button>' + (falta ? sair : '');
    }
    const eu = TenteDeNovo.certo(), c = TenteDeNovo.lado(), outra = c === 'white' ? 'black' : 'white';
    const bt = (cor, nome, cls) => { const n = errosDe(cor).length; return n ? `<button type="button" class="${cls}" data-vd-rever="${cor}">${nome}<small>${n}</small></button>` : ''; };
    const nomes = { white: 'Erros das brancas', black: 'Erros das pretas' };
    const meu = bt(c, eu ? 'Ver meus erros' : nomes[c], 'fim-pri');
    // sabendo de quem é a partida, um botão só; sem saber, a pessoa escolhe o lado
    return eu && meu ? meu : meu + bt(outra, eu ? 'Erros do adversário' : nomes[outra], meu ? 'fim-seg' : 'fim-pri')
      || '<button type="button" class="fim-pri" data-vd-rever>Rever os lances</button>';
  }

  // Dicas de tempo do lado de quem a partida é: no máximo três, cada uma com o lance e um treino
  function dicasTempo(p) {
    const c = TenteDeNovo.lado(p), lista = TempoPartida.dicas(p, p.movesData, c, MoveClassifier.epFromCp), t = TempoPartida.texto;
    if (!lista.length) return '';
    const fala = { correu: d => `em ${t(d.s)}, com ${t(d.sobra)} no relógio.`, livro: d => `levou ${t(d.s)}, e era lance de livro.`, retomada: d => `levou ${t(d.s)}, e era só retomar.` };
    const treino = { correu: ['/puzzles', 'Treinar puzzles'], livro: ['/aberturas', 'Treinar aberturas'], retomada: ['/aprender/gestao-do-tempo.html', 'Usar o relógio'] };
    return `<div class="vd-tempo"><b>${TenteDeNovo.certo(p) ? 'Seu tempo' : c === 'white' ? 'Tempo das brancas' : 'Tempo das pretas'}</b><ul>${lista.map(d => `<li><span>${lanceBtn(p.movesData[d.index])} ${fala[d.tipo](d)}</span><a href="${treino[d.tipo][0]}">${treino[d.tipo][1]}</a></li>`).join('')}</ul></div>`;
  }

  function renderVeredito() {
    const box = $('veredito'), p = pronta();
    if (!p) { box.hidden = true; box.innerHTML = $('fim-bts').innerHTML = ''; return; }
    const moves = p.movesData, bts = botoesFim();
    $('fim-bts').innerHTML = estado === 'porque' ? botoesPorque() : bts;
    if (estado === 'revendo') {
      const lista = errosDe(corErros), k = ondeRevejo(lista);
      box.innerHTML = `<div class="vd-texto"><strong class="vd-tit">Erro ${k} de ${lista.length}</strong><div class="lance-info">${$('lance-info')._html || ''}</div></div><div class="vd-bts">${bts}</div>`;
      box.hidden = false;
      return;
    }
    const r = (p.headers || {}).Result, v = InsightsEngine.virada(moves, r);
    const aW = InsightsEngine.calcAccuracy(moves, 'white'), aB = InsightsEngine.calcAccuracy(moves, 'black');
    const melhor = aW != null && aB != null && Math.abs(aW - aB) >= 1 ? (aW > aB ? 'white' : 'black') : '';
    const titulo = r === '1-0' ? venceu('white') : r === '0-1' ? venceu('black') : r === '1/2-1/2' ? 'Empate' : 'Partida analisada';
    const bom = moves.find(m => m && m.classification === 'brilliant') || moves.find(m => m && m.classification === 'great');
    box.innerHTML = `<div class="vd-texto"><strong class="vd-tit">${esc(titulo)}</strong><p class="vd-frase">${fraseVirada(v, moves, lanceBtn)}</p></div><div class="vd-bts">${bts}</div>`
      + dicasTempo(p)
      + (bom ? `<p class="vd-bom">Melhor momento: ${lanceBtn(bom)}, ${nota(bom)} de ${esc(nomeDe(bom.color))}.</p>` : '')
      + (moves.some(m => m && m._motor === 'lite') ? '<p class="vd-pos">Análise feita com o motor rápido.</p>' : '')
      + (viraramPosicoes() ? '<p class="vd-pos">Os erros desta partida já viraram puzzles em <a href="/puzzles?posicoes=1">Suas posições</a>.</p>' : '')
      + (p.parou ? `<p class="vd-pos">${esc(p.parou.texto)}</p>` : '');
    box.hidden = false;
    // celular: a mesma frase embaixo dos números, e quem jogou melhor em destaque
    $('pl-frase').innerHTML = fraseVirada(v, moves, m => `<b>${esc(rotulo(m))}</b>`);
    $('placar').dataset.melhor = melhor;
    $('placar').classList.toggle('virou', !!v && v.virou);
    ChartRenderer.marcarVirada($('chart'), v && v.virou ? v.lance.index : -1);
  }
  // Os erros desta partida entraram no treino do DNA (Suas posições nos Puzzles)? Só quando o DNA guardou os lances dela.
  function viraramPosicoes() {
    try {
      const p = UIController.partida(), chave = p.moves.join(' ').slice(0, 600);
      const item = PlayerDNA.lerTudo().find(x => x.chave === chave);
      return !!item && [item.w, item.b].some(l => l && l.tr && l.tr.det && l.tr.det.length);
    } catch (e) { return false; }
  }

  function mudarEstado(novo) {
    if (novo !== 'revendo' && novo !== 'porque') {
      pararPasso(); clearTimeout(tempoProx); fase = '';
      if (recado) { recado = ''; renderInfo(ultimoParsed, ultimoIdx); }
    }
    estado = novo;
    document.body.classList.toggle('fim-antes', semResposta());   // nada na tela entrega a resposta
    document.body.classList.toggle('fim-vez', fase === 'tentar');   // o pedido em destaque, no tabuleiro e ao lado
    document.body.classList.toggle('fim-errou', fase === 'errou');
    const fora = document.documentElement.classList.contains('em-aula');   // a sala de aula tem a tela dela
    const preso = (estado === 'revendo' || estado === 'porque') && fase !== 'tentar' && !fora;
    UIController.travar(preso);
    if ($('lance-texto')) $('lance-texto').readOnly = preso;   // e não disabled: o teclado continua no campo
    document.body.classList.toggle('fim-relatorio', estado === 'relatorio' && !fora);
    document.body.classList.toggle('fim-revendo', (estado === 'revendo' || estado === 'porque') && !fora);
    document.body.classList.toggle('fim-porque', estado === 'porque' && !fora);
    renderVeredito();
    caberNaFaixa();
    window.dispatchEvent(new Event('gambyte:relatorio'));   // o gráfico troca de lugar no celular (js/tela-app.js)
  }
  // celular: a faixa tem altura fixa; com letra grande, a explicação para na última linha inteira (o toque abre o resto)
  function caberNaFaixa() {
    const cx = document.querySelector('.ta-analise .ta-fala>div'), pq = cx && cx.querySelector('.li-porque,.li-importa'), pl = $('placar'), msg = cx && cx.querySelector('.li-msg');
    if (!cx || !estado) return;
    pl.classList.remove('justo');
    pl.classList.toggle('justo', estado === 'relatorio' ? pl.scrollHeight > pl.clientHeight + 3 : $('pl-n-white').clientWidth < $('pl-p-white').clientWidth);   // revisão: sem lugar para o nome, fica a cor
    if (msg && !semResposta()) {   // o passo explicado aparece inteiro: a letra diminui até caber
      msg.style.fontSize = '';
      for (let t = parseFloat(getComputedStyle(msg).fontSize); t > 11 && msg.getBoundingClientRect().bottom > cx.getBoundingClientRect().bottom + 1;) msg.style.fontSize = (t -= .5) + 'px';
    }
    const q = estado === 'revendo' && cx.querySelector('.li-quem');
    if (q) { q.style.visibility = ''; if (pl.classList.contains('justo') && q.scrollWidth > q.clientWidth) q.style.visibility = 'hidden'; }   // o selo já diz a nota
    if (estado === 'revendo' && pq) {
      pq.style.display = '';
      const linhas = Math.floor((cx.getBoundingClientRect().bottom - pq.getBoundingClientRect().top - 1) / parseFloat(getComputedStyle(pq).lineHeight));
      pq.style.webkitLineClamp = Math.max(1, linhas);
      if (linhas < 1 && !document.querySelector('.ta-fala.toda')) pq.style.display = 'none';   // nem uma linha inteira: fica para o toque
    }
  }
  const irLance = (i, mudo) => { indo = true; try { if (mudo) UIController.irPara(i, true); else document.querySelector(`.move-item[data-index="${i}"]`)?.click(); } finally { indo = false; } };
  function abrirRelatorio(mudo) {
    const p = pronta(), v = InsightsEngine.virada(p.movesData, (p.headers || {}).Result);
    if (v) irLance(v.lance.index, mudo);
    else if (estado === 'revendo') irLance(erroI);
    mudarEstado('relatorio');
  }
  function rever(cor) {
    if (!pronta()) return;
    const revendo = estado === 'revendo';
    if (!revendo) corErros = cor || TenteDeNovo.lado();
    const lista = errosDe(corErros), prox = revendo ? lista.find(m => m.index > erroI) : lista[0];
    if (!prox) { if (revendo) abrirRelatorio(); else { irLance(0); mudarEstado(''); } return; }   // partida limpa: do primeiro lance
    if (!revendo && BoardUI.isFlipped() !== (corErros === 'black')) UIController.orientar(corErros === 'white');
    erroI = prox.index;
    linhaDoErro();   // o motor já adianta a explicação da solução
    demonstrar(passosDe(false), 'erro', 'Veja o erro.', tentar);
  }
  function mudarFase(f, texto) {
    clearTimeout(tempoProx);
    fase = f; recado = texto || '';
    renderInfo(ultimoParsed, ultimoIdx);
    mudarEstado('revendo');
  }
  // Respondido: passa sozinho para o próximo erro (ou para o resumo). O botão mostra o tempo; com a explicação ou uma caixa aberta, espera.
  function seguir(ms) {
    document.querySelectorAll('.fim-pri[data-vd-rever=""]').forEach(b => { b.style.setProperty('--conta', ms + 'ms'); b.classList.remove('conta'); void b.offsetWidth; b.classList.add('conta'); });
    tempoProx = setTimeout(() => { if (document.querySelector('dialog[open],.modal-overlay.visible,.ta-fala.toda')) seguir(1500); else rever(); }, ms);
  }
  // A posição de antes do erro no tabuleiro, sem nada em andamento
  function abrirErro(f, texto) {
    pararPasso();
    indo = true; try { UIController.abrirErro(erroI); } finally { indo = false; }
    mudarFase(f, texto);
  }
  // Os passos do erro (ida e volta) ou, com solucao, os da seta do melhor lance em diante
  function passosDe(solucao) {
    const l = TenteDeNovo.passos(pronta(), erroI), s = l.findIndex(x => x.seta);
    return solucao ? l.slice(s) : l.slice(0, s);
  }
  function demonstrar(passos, f, texto, depois) {
    abrirErro(f, texto);
    const andar = k => {
      const x = passos[k];
      if (!x) { if (depois) depois(); return; }
      if (UIController.quadro(x.fen, x.uci, x)) tempoPasso = setTimeout(andar, x.espera, k + 1);
    };
    tempoPasso = setTimeout(andar, 400, 0);
  }

  /* ── Por que funciona deixar a peça (js/modules/por-que.js) ────
     A captura e a continuação passam no tabuleiro, com uma frase por passo. Na análise, pelo botão "Por quê?" do quadro do
     lance (estado porque; as setas andam na linha); na revisão, depois do melhor lance. No fim volta o lance da partida. */
  const dizer = t => { recado = t; renderInfo(ultimoParsed, ultimoIdx); caberNaFaixa(); };
  const linhaDoErro = () => { const p = pronta(), m = p.movesData[erroI], pv = m.pvMelhor || []; return PorQue.pedir(p.fensBefore[erroI], m.bestMoveUCI, pv[0] === m.bestMoveUCI ? pv[1] : ''); };
  function passosPorque(r, fen, uci) {
    const espera = t => 1300 + 42 * t.length, aqui = { fen, uci, parado: true };
    return [{ ...aqui, texto: r.abre }, ...r.passos, ...(r.fecha ? [{ ...aqui, texto: r.fecha, seta: r.resposta }] : [])].map(x => ({ ...x, espera: espera(x.texto) }));
  }
  function emSequencia(l, fim, k = 0) {
    if (!l[k]) { fim(); return; }
    if (l[k].texto) dizer(l[k].texto);
    if (UIController.quadro(l[k].fen, l[k].uci, l[k])) tempoPasso = setTimeout(emSequencia, l[k].espera, l, fim, k + 1);
  }
  // Revisão: com o melhor lance no tabuleiro, espera um pouco pelo motor e segue a linha; sem explicação, faz `senao`
  function continuar(senao) {
    const p = pronta(), u = p.movesData[erroI].bestMoveUCI, fen = TenteDeNovo.joga(p.fensBefore[erroI], u), n = rodada;
    const aviso = setTimeout(() => { if (n === rodada) dizer('Vendo por que funciona…'); }, 300);
    Promise.race([linhaDoErro(), new Promise(ok => setTimeout(ok, 8000))]).then(r => {
      clearTimeout(aviso);
      if (n !== rodada || estado !== 'revendo') return;
      if (!r && recado) dizer('');
      if (!r) { senao(); return; }
      fase = 'ver';
      emSequencia(passosPorque(r, fen, u), () => seguir(1500));
    });
  }
  // A solução: a seta e o melhor lance; depois, a linha explicada ou os lances que a análise guardou
  function solucao(antes) {
    const l = passosDe(true), fim = () => seguir(3500), tem = linhaDoErro();
    demonstrar([...antes, ...(tem ? l.slice(0, 2) : l)], 'ver', '', tem ? () => continuar(() => emSequencia(l.slice(2), fim)) : fim);
  }

  // Análise: o motor confere o lance mostrado, só com a partida já lida
  const BONS = ['best-move', 'excellent', 'great', 'brilliant'];
  let tempoPq = 0, aberto = null;   // aberto: { l (passos), k, i (lance), volta (estado de antes) }
  function olharPorque(i) {
    clearTimeout(tempoPq);
    if (estado === 'revendo' || estado === 'porque') return;
    PorQue.parar();
    const p = pronta(), m = p && p.movesData[i];
    if (!m || m._porque || !BONS.includes(m.classification) || analisando() || FreePlay.isActive()) return;
    tempoPq = setTimeout(() => {
      const u = pronta() === p && !analisando() && TenteDeNovo.jogado(p, i), r = u && PorQue.pedir(p.fensBefore[i], u, (m.pvDepois || [])[0]);
      if (r) r.then(x => { if (!x) return; m._porque = x; if (ultimoIdx === i && pronta() === p) renderInfo(ultimoParsed, ultimoIdx); });
    }, 350);
  }
  function abrirPorque() {
    const p = pronta(), i = ultimoIdx, m = p && p.movesData[i];
    if (!m || !m._porque) return;
    if (FreePlay.isActive()) irLance(i);
    aberto = { l: passosPorque(m._porque, p.fensAfter[i], TenteDeNovo.jogado(p, i)), k: 0, i, volta: estado === 'porque' ? aberto.volta : estado };
    mudarEstado('porque');
    passoPorque(0, true);
  }
  function passoPorque(k, sozinho) {
    pararPasso();
    const x = aberto.l[k], ultimo = k === aberto.l.length - 1;
    if (!x) { fecharPorque(); return; }
    aberto.k = k; dizer(x.texto);
    if (k === 0 || k >= aberto.l.length - 2) $('fim-bts').innerHTML = botoesPorque();
    if (UIController.quadro(x.fen, x.uci, { ...x, passo: d => passoPorque(aberto.k + d) }) && sozinho && !ultimo) tempoPasso = setTimeout(passoPorque, x.espera, k + 1, true);
  }
  function fecharPorque() { irLance(aberto.i, true); mudarEstado(aberto.volta); }
  function botoesPorque() {
    return '<button type="button" class="fim-sair" data-porque="fechar">Fechar</button><button type="button" class="fim-seg" data-porque="-1">Voltar</button>'
      + (aberto.k === aberto.l.length - 1 ? '<button type="button" class="fim-pri" data-porque="abrir">Ver de novo</button>' : '<button type="button" class="fim-pri" data-porque="1">Avançar</button>');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-porque]'), q = b && b.dataset.porque;
    if (!b) return;
    if (q === 'abrir') abrirPorque(); else if (estado !== 'porque') return; else if (q === 'fechar') fecharPorque(); else passoPorque(aberto.k + +q);
  });
  // A pessoa joga no próprio tabuleiro; o lance vem para cá e não vira variante. Uma tentativa só, como no puzzle.
  function tentar() {
    const p = pronta(), i = erroI, m = p.movesData[i], fen = p.fensBefore[i], ult = (p.moveSquares || [])[i - 1] || {};
    const pedido = `Ache o melhor lance das ${m.color === 'white' ? 'brancas' : 'pretas'}`;
    $('revisao-vez').innerHTML = `<b>Sua vez!</b>${pedido}`;
    abrirErro('tentar', `Sua vez! ${pedido}.`);
    FreePlay.start(fen, {}, { idx: i - 1, moves: [], movesData: [], lastFrom: ult.from, lastTo: ult.to }, null, (uci, animar) => {
      const depois = TenteDeNovo.joga(fen, uci), nome = TenteDeNovo.san(fen, uci), solto = !animar;
      if (TenteDeNovo.acertou(m, fen, uci)) {
        const melhor = uci === m.bestMoveUCI, a = (m.altUCI || []).find(x => x && x.uci === uci);
        mudarFase('achou', melhor ? `Isso! ${nome} é o melhor lance.` : `Isso! ${nome} também é bom.`);
        UIController.quadro(depois, uci, { solto, cls: melhor ? 'best-move' : 'excellent', motor: true, barra: { color: m.color, evalAfter: (a && a.ev) ?? m.bestEval } });
        if (window.Sons) setTimeout(() => Sons.tocar('acerto'), 250);
        if (melhor && linhaDoErro()) tempoPasso = setTimeout(continuar, 1500, () => seguir(1200));
        else seguir(2200);
        return;
      }
      TenteDeNovo.errou(p, i);
      mudarFase('errou', `${nome} não é o melhor lance.`);
      UIController.quadro(depois, uci, { solto, cls: 'errado' });
      if (window.Sons) setTimeout(() => Sons.tocar('erro'), 150);
      tempoPasso = setTimeout(() => {
        UIController.quadro(fen, uci, { reverso: true, hl: [ult.from, ult.to] });
        tempoPasso = setTimeout(() => solucao([]), 380);
      }, 800);
    });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-vd-rever],[data-vd-sair]');
    if (!b) return;
    if (b.dataset.vdRever === 'ver') solucao(passosDe(false));
    else if (b.matches('[data-vd-sair]')) abrirRelatorio();
    else rever(b.dataset.vdRever);
  });
  $('veredito').addEventListener('click', e => {
    const l = e.target.closest('[data-ir-lance]');
    if (l) document.querySelector(`.move-item[data-index="${l.dataset.irLance}"]`)?.click();
  });
  window.addEventListener('gambyte:analise-concluida', () => {
    if (!pronta()) return;
    // Quem já anda pelos lances, joga uma variante ou tem uma caixa aberta fica onde está: só o ponto na aba avisa.
    const livre = !mexeu && ultimoIdx < 0 && !FreePlay.isActive() && !document.querySelector('dialog[open],.modal-overlay.visible') && !document.documentElement.classList.contains('em-aula');
    const naLista = $('side-tab-lances').getAttribute('aria-selected') === 'true';
    if (!livre) { mudarEstado(ultimoIdx < 0 && !FreePlay.isActive() ? 'relatorio' : ''); $('side-tab-resumo').classList.toggle('novo', $('side-tab-resumo').getAttribute('aria-selected') !== 'true'); return; }
    abrirRelatorio(true);
    if (naLista) {   // fica nos lances, no começo (placar e contagem); a aba avisa que o resumo está pronto
      $('side-tab-resumo').classList.add('novo');
      if (telaUnica()) $('side-panel').scrollTop = $('side-lances').scrollTop = 0;
    }
    if (document.querySelector('.ta')) return;
    if (telaUnica()) return;
    // computador: os números grandes e o tabuleiro inteiro na mesma tela
    const t = $('board-wrapper').getBoundingClientRect(), n = $('results-section').getBoundingClientRect();
    const falta = Math.min(document.querySelector('.nav-controls').getBoundingClientRect().bottom + 8 - innerHeight, n.top - 8);
    if (falta > 0 && t.top < innerHeight && t.bottom > 0) scrollBy({ top: falta, behavior: reduzir ? 'auto' : 'smooth' });
  });
  window.addEventListener('gambyte:pov', () => { if (pronta()) renderVeredito(); });
  window.addEventListener('gambyte:tela', () => { if (estado) mudarEstado(estado); });
  window.addEventListener('gambyte:partida', () => { mexeu = false; clearTimeout(tempoPq); PorQue.parar(); ChartRenderer.marcarVirada($('chart'), -1); mudarEstado(''); });
  // a pessoa foi a outro lance: um passo para o lado continua a revisão; o começo mostra o relatório
  window.addEventListener('gambyte:lance-atual', e => {
    const idx = e.detail.idx, antes = ultimoIdx;
    if (idx >= 0) mexeu = true;
    if (indo) return;
    pararPasso();
    const novo = !pronta() ? '' : idx < 0 ? 'relatorio' : estado === 'revendo' && Math.abs(idx - antes) <= 2 ? 'revendo' : '';   // 2: da posição de antes do erro, um passo para trás
    if (novo === 'revendo') queueMicrotask(() => mudarFase('andou'));
    else if (novo !== estado) queueMicrotask(() => mudarEstado(novo));   // depois de o quadro do lance trocar
  });
  // jogou uma variante no tabuleiro: volta aos botões de sempre
  window.addEventListener('gambyte:lances', () => { if (estado && FreePlay.isActive() && FreePlay.lineLength() > 0) mudarEstado(''); });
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

  // gafes, erros, chances perdidas e os lances ótimos; com menos de três, também imprecisões
  function momentosDe(moves) {
    const de = (...c) => moves.filter(m => m && c.includes(m.classification));
    let lista = de('blunder', 'mistake', 'miss', 'brilliant', 'great');
    if (lista.length < 3) lista = lista.concat(de('inaccuracy').slice(0, 4));
    return lista.sort((a, b) => a.index - b.index);
  }

  function renderMomentos(movesData, idx) {
    const box = $('momentos');
    if (!box) return;
    ultimos = movesData || [];
    if (!temPartida || !ultimos.some(m => m && m.classification)) { box.hidden = true; box.innerHTML = box._html = ''; return; }
    const lista = momentosDe(ultimos), nErros = ultimos.filter(m => m && ['blunder', 'mistake', 'miss'].includes(m.classification)).length;
    box.hidden = false;
    // a mesma revisão do Resumo, também daqui (só com a análise pronta)
    const temErros = pronta() && errosDe().length;
    const html = `<div class="momentos-tit"><b>Momentos-chave</b><span>${nErros ? `${nErros} ${nErros === 1 ? 'lance decidiu' : 'lances pesaram'}` : 'sem erros graves'}</span>${temErros ? '<button type="button" class="momentos-tente" data-vd-rever>Ver os erros</button>' : ''}</div>` +
      (lista.length
        ? `<div class="momentos-lista" role="list">${lista.map(m => `<button type="button" role="listitem" class="momento${m.index === idx ? ' ativo' : ''}" data-ir-lance="${m.index}" style="--c:${COR[m.classification]}" title="${NOME[m.classification]}: ${rotulo(m)}"><i></i>${rotulo(m)}<small>${NOME[m.classification]}</small></button>`).join('')}</div>`
        : '<p class="momentos-vazio">Nenhum lance grave até aqui.</p>');
    if (box._html !== html) box.innerHTML = box._html = html;
  }
  $('momentos')?.addEventListener('click', e => {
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
    const fenDe = i => (parsed.fensBefore && parsed.fensBefore[i]) || (i === 0 ? (parsed.startFEN || PGNParser.INITIAL_FEN) : parsed.fensAfter[i - 1]);
    const fenAntes = fenDe(idx);
    let html = '';
    if (label) html += `<span class="li-selo" title="${esc(label)}">${typeof Selos !== 'undefined' ? Selos.svg(cls, 22) : esc(label)}</span>`;
    html += `<span class="li-san">${esc(rotulo({ index: idx, color: md.color, san: parsed.moves[idx] }))}</span>`;
    if (cls) html += `<span class="li-quem">${esc(NOME[cls] || label)}<i> de ${esc((parsed.headers || {})[brancas ? 'White' : 'Black'] || (brancas ? 'Brancas' : 'Pretas'))}</i></span>`;   // só na revisão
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
    // O que o lance faz, o que deixa solto e o que o melhor conseguia (as regras ficam em dna-treino.js).
    // Só refaz a conta quando o motor muda alguma coisa neste lance.
    const ant = idx > 0 && parsed.movesData[idx - 1], chave = [fenAntes, cls, ant && ant.playedMoveUCI, md.playedMoveUCI, md.evalAfter, md.bestEval, md.pvMelhor, md.pvDepois].join();
    if (cls && typeof DNATreino !== 'undefined' && box._chave !== chave) {
      box._chave = chave; box._frase = '';
      try { box._frase = DNATreino.comentar(md, fenAntes, ant && { u: ant.playedMoveUCI, f: fenDe(idx - 1) }).texto; } catch (e) { /* sem a frase */ }
    }
    const frase = cls ? box._frase : '';
    const temPq = !!md._porque && !recado && estado !== 'revendo';
    if (temPq) html += '<button type="button" class="li-bt" data-porque="abrir">Por quê?</button>';
    else if (estado === 'porque') html += '<button type="button" class="li-bt" data-porque="fechar">Fechar</button>';
    document.body.classList.toggle('fim-dizendo', !!recado && (estado === 'porque' || fase === 'ver'));   // celular baixo: só a frase na faixa
    if (recado) html += `<span class="li-msg">${esc(recado)}</span>`;   // revisão: no lugar da explicação, que entregaria a resposta
    else if (frase) html += `<span class="li-porque">${esc(frase)}</span>`;
    if (!recado && ['blunder', 'mistake', 'miss', 'inaccuracy', 'brilliant', 'great'].includes(cls) && !html.includes('li-porque')) html += `<span class="li-importa">${esc(importa(md))}</span>`;   // só na revisão
    if (box._html !== html) box.innerHTML = box._html = html;   // durante a análise chega quatro vezes por segundo
    // celular: o lance cabe numa célula da faixa, ao lado dos dois jogadores; o resto abre no toque (js/tela-app.js)
    const cel = $('pl-lance'), curto = `${label && typeof Selos !== 'undefined' ? Selos.svg(cls, 18) : ''}<span>${esc(md.san || parsed.moves[idx])}<small>${temPq || frase && COR[cls] && cls !== 'brilliant' && cls !== 'great' ? 'Por quê?' : fmtEval(evBrancas)}</small></span>`;
    if (cel && cel._html !== curto) { cel.innerHTML = cel._html = curto; cel.title = label; }
    if (cel) { if (temPq) cel.dataset.porque = 'abrir'; else delete cel.dataset.porque; }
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
    placarNumeros(p.movesData); placarEstado(); olharPorque(ultimoIdx);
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
    olharPorque(d.idx);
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
