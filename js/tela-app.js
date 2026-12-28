/* Tela de app no celular: uma tela só, sem rolar. Em cima a seta de voltar, o
   título e os três pontinhos; no meio a fala e o tabuleiro de ponta a ponta;
   embaixo os botões. O resto da página vai para as caixas que abrem nos três
   pontinhos. Usada na aula, nos Puzzles, nas Aberturas e no Jogar.
   As peças da página são só mudadas de lugar (os scripts delas continuam
   valendo) e voltam para onde estavam quando a tela sai. CSS: css/tela-app.css.
   A página chama TelaApp.atualizar() quando muda de estado e
   TelaApp.desligar() antes de refazer o próprio HTML. */
window.TelaApp = (function () {
  const $ = s => document.querySelector(s);
  const mq = matchMedia('(max-width: 760px)'), deitado = matchMedia('(min-width: 561px) and (max-width: 760px) and (max-height: 500px)');
  const SOBRE = ['Sobre o Gambyte', ['.info-footer']];
  const PUZZLES = ['Puzzles', '<path d="M4 7h9a4 4 0 0 1 0 8H5"/><path d="m8 11-4 4 4 4"/>', '', 'puzzles'];
  const PUZZLE = { fala: ['.pz-obj', '.pz-msg', '.pz-dica', '.ab-porque', '.pz-expl', '.pzp-seguinte'], tab: '.pz-tab', acoes: ['.pz-bts'] };
  const ANALISE = { raiz: '.container', titulo: 'Tabuleiro', inicio: true, voltar: () => dispatchEvent(new Event('gambyte:tela-voltar')),
    barra: ['#hero'], fala: ['#progress-container', '#placar', '#lance-info', '#opening-banner'], tab: '.board-panel-inner', resumo: ['.players-row'], fecha: '.move-item,[data-ir-lance]' };
  /* justa: na tela baixa a faixa embaixo do tabuleiro sai; `fala` vai para a caixa de cima e `lado`, para os
     números em destaque à direita dela. folhas: [nome, título, peças, itens], caixas que abrem por um botão (data-abre).
     quando: a tela vale agora? · raiz: onde ela é montada (os scripts procuram
     as peças ali dentro) · folha: [título, peças] · fecha: botões da
     folha que levam de volta ao tabuleiro */
  const TELAS = [
    { quando: () => $('.av .pz'), raiz: '.av .pz', titulo: ($('.av h1') || {}).textContent, voltar: ($('.av') || { dataset: {} }).dataset.voltar,
      fala: ['.av-fala'], tab: '.pz-tab', info: ['.av-passos'], justa: {}, acoes: ['.av-bts'], fecha: '.av-lista button',
      folha: [['Aulas', ['.av-lista']], ['Som', ['.av-som']], [$('.b5-resumo') ? 'Resumo por escrito' : 'Quer ir além?', ['.av-extra']], SOBRE] },
    { ...PUZZLE, quando: () => $('.abp .pz'), raiz: '.abp .pz', titulo: 'Aberturas', voltar: '/aprender/',
      info: ['.pz-kicker'], justa: { fala: ['.pz-kicker'] }, fecha: '.ab-lista button',
      folha: [['Escolher a abertura', ['.ab-escolha']], ['Variantes desta abertura', ['.ab-linhas']], ['Digitar o lance', ['.pz-digitar']],
        ['Como funciona', ['.ap-sobre', '.ap-cta']], SOBRE] },
    // atalhos: botões que abrem a folha ([nome, ícone, 'abrir'], 'relatorio' ou a caixa da folha); com um 4º item, trocam o modo dos Puzzles; com um endereço, são links
    { ...PUZZLE, quando: () => $('.pzp-palco:not([hidden]) #seus-temas'), raiz: '.pzp-palco .pz', titulo: 'Puzzles', voltar: '/',
      info: ['.pz-kicker', '.pzp-rating'], justa: { lado: ['.pz-kicker', '.pzp-rating'] }, fecha: '.pzp-hist button,.pzp-rd-treinar,.ta-f-temas .pzt-lista button',
      atalhos: [PUZZLES, ['Do dia', '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>', '', 'dia'],
        ['Posições', '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>', '', 'posicoes'],
        ['Temas', '<path d="M12 2.5 20.5 7.5v9L12 21.5l-8.5-5v-9z"/><path d="M12 7.5l4.3 2.5v4.9L12 17.4 7.7 14.9V10z"/><path d="M12 2.5v19M3.5 7.5l17 9M20.5 7.5l-17 9"/>', 'temas'],
        ['Radar', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6.4-6.4"/>', '/radar']],
      folhas: [['temas', 'Temas', ['.pzt-sel'], [['Seu rating em cada tema', ['.pzp-radar']]]]],
      folha: [['O que treinar', ['.pzp-modos', '.som-btn', '.pre-btn', '.pzp-pe']], ['Últimos puzzles', ['.pzp-hist-tit', '.pzp-hist']],
        ['Digitar o lance', ['.pz-digitar']], ['Como funciona', ['.ap-sobre', '.ap-cta']], SOBRE] },
    { ...PUZZLE, quando: () => $('#pzp-pos:not([hidden]) .pz'), raiz: '#pzp-pos .pz', titulo: 'Suas posições', voltar: '/puzzles', atalhos: [PUZZLES],
      info: ['.pz-kicker', '.pzp-rating'], justa: { fala: ['.pz-kicker'], lado: ['.pzp-rating'] },
      folha: [['O que treinar', ['.pzp-modos', '.som-btn', '.pre-btn', '.pzp-pe', '.pp-nota']], ['Como funciona', ['.ap-sobre', '.ap-cta']], SOBRE] },
    { quando: () => $('#pzp-pos:not([hidden]) .pp-vazio'), raiz: '#pzp-pos', titulo: 'Suas posições', voltar: '/puzzles', so: true,
      fala: [], tab: '.pp-vazio', info: [], acoes: [], folha: [['O que treinar', ['.pzp-modos']], ['Como funciona', ['.ap-sobre', '.ap-cta']], SOBRE] },
    // Radar de perigo (js/pages/radar.js): jogando, e as telas de início e fim
    { quando: () => $('#rd-jogo[data-t="jogo"]'), raiz: '#rd-jogo', get titulo() { return $('#rd-jogo').dataset.nome || 'Radar de perigo'; }, voltar: () => dispatchEvent(new Event('rd-voltar')),
      fala: ['#rd-txt'], tab: '#rd-tab', info: ['#rd-tempo'], justa: { fala: ['#rd-tempo'] }, acoes: ['#rd-placar', '#rd-pe'],
      folha: [['Som', ['.av-som']], ['Como funciona', ['.ap-sobre', '.ap-cta']], SOBRE] },
    { quando: () => $('#rd-jogo'), raiz: '#rd-jogo', get titulo() { return $('#rd-jogo').dataset.nome || 'Radar de perigo'; }, voltar: '/puzzles', so: true, fala: [], tab: '#rd-telas', info: [], acoes: [],
      folha: [['Som', ['.av-som']], ['Como funciona', ['.ap-sobre', '.ap-cta']], SOBRE] },
    { quando: () => $('body.jg-jogando'), raiz: '.jg', titulo: 'Jogar', voltar: () => $('#jg-mudar').click(),
      fala: ['#jg-topo', '#jg-status', '#jg-fim'], tab: '.jg-tab', info: ['#jg-baixo'], justa: { fala: ['#jg-baixo'] }, acoes: ['#jg-acoes', '#jg-mudar', '#jg-analisar', '.jg-nav'],
      atalhos: [['Mais', '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', 'fim']], folhas: [['fim', 'Esta partida', ['.jg-fim-mais']]],
      fecha: '.jg-fim-mais button,.jg-l',
      folha: [['Lances', ['.jg-lances-caixa', '.som-btn']], ['Digitar o lance', ['#jg-digitar']], ['Como o bot joga', ['.jg-sobre']], SOBRE] },
    // Antes da partida: só a escolha, inteira numa tela (so: sem fala nem botões).
    { quando: () => $('body.jogar-page:not(.jg-jogando)'), raiz: '.jg', titulo: 'Nova partida', voltar: '/', so: true,
      folhas: [['estilo', 'Estilo do bot', ['.jg-estilo']]], fecha: '[data-estilo]:not([data-estilo="abertura"]),[data-ab]',
      fala: [], tab: '#jg-config', info: [], acoes: [],
      folha: [['Suas partidas', ['#jg-hist']], ['Como o bot joga', ['.jg-sobre']], SOBRE] },
    // Análise (página inicial): js/pages/index-celular.js decide quando abre.
    // barra: a busca (usuário ou PGN) logo acima do tabuleiro, só sem partida aberta (css/tela-app.css)
    // Dando aula (css/aula-vivo.css): o painel fica embaixo do tabuleiro (painel).
    { ...ANALISE, quando: () => $('html.em-aula body.an-tabuleiro'), info: ['#fant', '#free-play-bar', '.chart-section'], acoes: ['.nav-controls'], painel: '.side-panel',
      folha: [['Digitar um lance', ['#lance-digitado']], ['Motor da análise', ['.hero-rodape']], ['Análises guardadas', ['#history-panel']], SOBRE] },
    // Fora da aula: uma tela só. As abas da análise abrem em "Lances" (relatorio) e as ferramentas, em Opções.
    { ...ANALISE, quando: () => $('body.an-tabuleiro'), fala: [...ANALISE.fala, '#fant'], info: ['#free-play-bar'], acoes: ['#btn-fantasmas', '.nav-controls', '.fim-bts'],
      relatorio: '.side-panel', ferramentas: '#tab-ferr', resumo: ['.players-row', '.chart-section'],
      fecha: '[data-ir-lance]:not(#side-lances *),[data-goto],[data-vd-tente],[data-vd-rever],[data-vd-sair],#chart,#btn-flip,.tab-cores-btn[aria-label^="Aparência"]',
      atalhos: [['Lances', '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', 'relatorio'],
        ['Opções', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', 'abrir']],
      folha: [['Digitar um lance', ['#lance-digitado']], ['Análises guardadas', ['#history-panel']], ['Motor da análise', ['.hero-rodape']],
        ['Sobre as peças fantasmas', ['.fant-nota']], SOBRE] },
  ];
  const X = '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>';
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  const JANELA = '.modal-overlay.visible,.app-modal-fundo,.fb-fundo,.dc-fundo';
  let porGrafico = null;
  addEventListener('gambyte:relatorio', () => porGrafico?.());
  let atual = null, deitada = false, caixa = null, raizAtual = null, lugares = [];

  // Muda a peça de lugar e deixa uma marca para ela voltar depois.
  function mover(sels, destino, raiz) {
    for (const s of sels) for (const el of (raiz.querySelector(s) ? raiz : document).querySelectorAll(s)) {
      if (lugares.some(x => x[2] === el)) continue;
      const marca = document.createComment('');
      el.replaceWith(marca);
      lugares.push([marca, destino, el]);
      destino.append(el);
    }
  }
  // Toda caixa que sobe por cima da tela: título, X e o miolo (o que não cabe vira página: montarPaginas, no menu.js).
  // A da análise é a exceção: uma área só, que rola (.ta-rolagem).
  const folhaHTML = (classe, titulo, miolo) => `<dialog class="ta-folha ${classe}" aria-label="${titulo}"><div class="ta-folha-topo"><strong>${titulo}</strong><button type="button" class="ta-ic" data-ta="fechar" aria-label="Fechar">${svg(X)}</button></div>${miolo}</dialog>`;
  // guardados: perguntar à janela no meio da montagem obriga a desenhar a página velha antes
  let alto = innerHeight, largo = innerWidth;
  addEventListener('resize', () => { alto = innerHeight; largo = innerWidth; });
  function ligar(t, raiz) {
    atual = t; raizAtual = raiz; deitada = deitado.matches;
    caixa = document.createElement('div');
    caixa.className = 'ta';
    const justa = t.justa && alto - largo < 340 ? t.justa : {};
    if (justa === t.justa) caixa.classList.add('ta-justa');
    const itens = l => (l || []).map(([nome]) => `<details><summary>${nome}</summary><div class="pz-lado ta-cx"></div></details>`).join(''), caixas = itens(t.folha);
    const meio = (t.barra ? '<div class="ta-barra"></div>' : '') + '<div class="ta-fala"><div></div>' + (justa.lado ? '<div class="ta-numeros"></div>' : '') + '</div><div class="ta-tab"></div><div class="ta-info"></div>';
    if (t.painel) caixa.classList.add('ta-com-painel');
    if (t.relatorio) caixa.classList.add('ta-analise');
    if (t.so) caixa.classList.add('ta-so');
    // telas da barra de baixo: o logo, como no topo das outras páginas (menu.js); nas de dentro, Voltar
    // inicio (Analisar): a marca no lugar de sempre; com partida aberta, Voltar (css/tela-app.css)
    const marca = (t.voltar === '/' || t.inicio) && $('body > .info-nav .info-brand');
    const seta = `<a class="ta-ic ta-voltar" href="${typeof t.voltar === 'string' ? t.voltar : '#'}">${svg('<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>')}Voltar</a>`;
    if (t.inicio) caixa.classList.add('ta-inicio');
    caixa.innerHTML = `<div class="ta-topo">${marca ? marca.outerHTML + (t.inicio ? seta : '') : seta}<strong>${t.titulo}</strong><span class="ta-lado"></span><button type="button" class="ta-ic" data-ta="${t.painel ? 'menu' : 'abrir'}" aria-haspopup="dialog" aria-label="${t.painel ? 'Menu do site' : 'Opções'}">${svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>')}</button></div>`
      + (t.painel ? `<div class="ta-rolo"><div class="ta-dobra">${meio}</div><div class="ta-painel"></div><div class="ta-caixas">${caixas}</div></div><div class="ta-acoes"></div>`
        : meio + '<div class="ta-acoes"></div>'
          + folhaHTML('ta-opcoes', 'Opções', `<div class="ta-folha-corpo ta-caixas">${window.GambyteApp || ''}${t.ferramentas ? '<div class="ta-grade"></div>' : ''}${caixas}</div>`)
          + (t.relatorio ? folhaHTML('ta-relatorio', 'Análise', '<div class="ta-rolagem"></div>') : '')
          + (t.folhas || []).map(([nome, titulo, , mais]) => folhaHTML('ta-f-' + nome, titulo, `<div class="ta-folha-corpo ta-caixas">${itens(mais)}</div>`)).join(''));
    const z = c => caixa.querySelector(c);
    raiz.append(caixa);
    if (t.barra) mover(t.barra, z('.ta-barra'), raiz);
    if (justa.lado) mover(justa.lado, z('.ta-numeros'), raiz);
    mover(t.fala, z('.ta-fala>div'), raiz);
    mover(justa.fala || [], z('.ta-fala>div'), raiz);
    mover([t.tab], z('.ta-tab'), raiz);
    // 🔥, Pro e perfil: cópia do canto da barra do site (o menu.js atualiza as duas).
    // Cópia, não mudança de lugar: a barra segue inteira até a tela aparecer.
    const lado = $('body > .info-nav > .info-nav-side');
    if (lado) z('.ta-lado').append(lado.cloneNode(true));
    mover(t.info, z('.ta-info'), raiz);
    mover(t.acoes, z('.ta-acoes'), raiz);
    (t.folhas || []).forEach(([nome, , sels, mais = []]) => {
      const f = z(`.ta-f-${nome} .ta-folha-corpo`), itens = [...f.children];
      mover(sels, f, raiz);
      itens.forEach((i, k) => { mover(mais[k][1], i.lastChild, raiz); f.append(i); });
    });
    // fora do .pz-bts, que o puzzles.js troca a cada puzzle (a ordem é do css/tela-app.css)
    if (t.atalhos) z('.ta-acoes').insertAdjacentHTML('beforeend', t.atalhos.map(([nome, icone, abre, modo]) => abre[0] === '/' ? `<a class="pz-bt ta-atalho" href="${abre}">${svg(icone)}${nome}</a>` : `<button type="button" class="pz-bt ta-atalho" ${modo ? `data-modo="${modo}"` : `data-ta="atalho" data-abre="${abre}" aria-haspopup="dialog"`}>${svg(icone)}${nome}</button>`).join(''));
    if (t.ferramentas) mover([t.ferramentas], z('.ta-grade'), raiz);
    t.folha.forEach(([, sels], i) => mover(sels, caixa.querySelectorAll(t.painel ? '.ta-cx' : '.ta-opcoes .ta-cx')[i], raiz));
    if (t.painel) { mover([t.painel], z('.ta-painel'), raiz); mover(t.resumo, z('[data-side-pane="resumo"]'), raiz); }
    if (t.relatorio) {
      const corpo = z('.ta-rolagem');
      // sem lugar embaixo do tabuleiro (medidas do css/tela-app.css), a linha do motor fica no alto desta caixa
      if (alto - largo < 318) corpo.append(z('#free-play-bar'));
      mover([t.relatorio], corpo, raiz);
      mover(t.resumo, z('[data-side-pane="resumo"]'), raiz);
    }
    if (t.relatorio) mover(['.side-tabs'], z('.ta-relatorio .ta-folha-topo'), raiz);   // as abas da análise no lugar do título: ficam à vista em todas as páginas
    const folha = z('.ta-opcoes'), relatorio = z('.ta-relatorio'), rolo = z('.ta-rolo');
    // telefone alto: o gráfico cabe embaixo do tabuleiro; médio: só no relatório do fim, no lugar da linha do motor; senão, no Resumo
    porGrafico = t.relatorio && (() => {
      const g = $('.chart-section'), fim = document.body.classList.contains('fim-relatorio') && !relatorio.open;
      const alvo = alto - largo >= 420 || fim && alto - largo >= 318 ? z('.ta-info') : z('[data-side-pane="resumo"]');
      if (g.parentNode !== alvo) alvo.append(g);
    });
    porGrafico?.();
    const fechar = () => caixa.querySelectorAll('dialog[open]').forEach(d => d.close());
    // o gráfico só tem tamanho com a caixa aberta
    const abrirRelatorio = () => { if (relatorio.open) return; fechar(); relatorio.showModal(); porGrafico(); encaixar(); dispatchEvent(new Event('resize')); };
    // Lances: a caixa fica na metade de baixo e o tabuleiro inteiro cabe acima dela (só transform), para tocar num
    // lance e ver a posição. Nas outras abas ela vai até a faixa do alto, que mostra a precisão e o rating.
    function encaixar() {
      const lances = relatorio.open && $('#side-tab-lances').getAttribute('aria-selected') === 'true', rolagem = z('.ta-rolagem'), tab = z('.ta-tab');
      caixa.classList.toggle('com-lances', lances);
      caixa.classList.toggle('com-resumo', relatorio.open && !lances);
      if (!relatorio.open) return;
      if (lances) tab.style.setProperty('--s', Math.min(1, (innerHeight - relatorio.offsetHeight - tab.offsetTop - 6) / tab.offsetHeight));
      rolagem.scrollTop = 0;   // Lances abre sempre na contagem, mesmo com um lance marcado
    }
    if (relatorio) relatorio.addEventListener('close', () => { porGrafico?.(); encaixar(); });
    caixa.querySelectorAll('.ta-folha-topo').forEach(b => window.GambyteArrasta?.(b, fechar));
    // fechou a folha: os menus abertos dentro dela fecham também
    if (t.ferramentas) folha.addEventListener('close', () => folha.querySelectorAll('.tab-ferr-pop:not([hidden]) .fecha-topo>button').forEach(b => b.click()));
    // em captura: alguns botões param a propagação do toque
    caixa.addEventListener('click', e => {
      const b = e.target.closest('[data-ta]'), acao = b && b.dataset.ta;
      if (acao === 'abrir') folha.showModal();
      if (acao === 'atalho') {
        const cx = [...folha.querySelectorAll('details')].find(d => d.firstChild.textContent === b.dataset.abre);
        const outra = z('.ta-f-' + b.dataset.abre);
        if (b.dataset.abre === 'relatorio') { if ($('#side-tab-aula').getAttribute('aria-selected') === 'true') $('#side-tab-lances').click(); abrirRelatorio(); } else (outra || folha).showModal();
        if (cx) { cx.open = true; cx.scrollIntoView({ block: 'start' }); }
      }
      const voltarAoTabuleiro = t.fecha && e.target.closest(t.fecha);
      // toque fora da folha (no fundo escuro) também fecha
      if (acao === 'fechar' || acao === 'menu' || e.target.matches('dialog') || voltarAoTabuleiro) fechar();
      // janela do site aberta por um botão da folha: a folha cobriria a janela
      else if (e.target.closest('dialog')) setTimeout(() => { if ($(JANELA)) fechar(); });
      if (rolo && voltarAoTabuleiro) rolo.scrollTo({ top: 0, behavior: 'smooth' });
      if (relatorio && e.target.closest('body:not(.a-mao) [data-placar-resumo]')) abrirRelatorio();
      if (relatorio && e.target.closest('[data-side]')) requestAnimationFrame(encaixar);   // depois de a aba trocar, antes de desenhar
      // aba da análise: sobe até ela ocupar a tela
      if (rolo && e.target.closest('[data-side]')) rolo.scrollTo({ top: z('.ta-painel').offsetTop, behavior: 'smooth' });
      if (e.target.closest('.fim-relatorio .pl-lance')) { $('#pl-frase').click(); return; }
      const explicacao = e.target.closest('.pl-lance:not([data-porque])') || !e.target.closest('button') && e.target.closest('.lance-info:has(.li-porque),.fim-revendo .lance-info,.ta-fala.mais>div:first-child');
      z('.ta-fala').classList.toggle('toda', !!explicacao && !z('.ta-fala.toda'));
      if (e.target.closest('#btn-sala')) { $('#side-tab-aula').click(); abrirRelatorio(); }
      if (acao === 'menu') $('.info-menu-btn').click();
      if (typeof t.voltar === 'function' && e.target.closest('.ta-topo>a')) { e.preventDefault(); t.voltar(); }
    }, true);
    // lance digitado: a folha sai para ele aparecer no tabuleiro
    caixa.addEventListener('submit', fechar);
    // Análise: rolar "até o tabuleiro" volta ao alto da tela, onde ele tem o lugar de sempre
    const quadro = t.painel && $('#board-wrapper');
    if (quadro) quadro.scrollIntoView = () => rolo.scrollTo({ top: 0, behavior: 'smooth' });
    // "Ver o resumo", DNA da partida: quem leva até as abas abre a caixa delas
    // classe em vez de :has() no CSS: com :has(), cada lance fazia o navegador rever a tela inteira
    for (const [sel, classe] of [['#fant', 'com-fant'], ['.jg-fim', 'com-fim']]) {
      const el = z(sel), c = caixa;
      if (!el) continue;
      const marcar = () => c.classList.toggle(classe, !el.hidden);
      marcar(); new MutationObserver(marcar).observe(el, { attributeFilter: ['hidden'] });
    }
    if (relatorio) $(t.relatorio).scrollIntoView = abrirRelatorio;
    document.documentElement.classList.add('ta-on');
    dispatchEvent(new Event('gambyte:tela'));
  }
  function desligar() {
    if (!atual) return;
    // de trás para a frente; o que a página refez no lugar (os botões) volta no lugar do antigo
    for (const [marca, destino, el] of lugares.reverse()) {
      const vivo = el.isConnected ? el : [...destino.children].find(x => x.className === el.className);
      if (vivo) marca.replaceWith(vivo); else marca.remove();
    }
    caixa.remove();
    for (const s of ['#board-wrapper', '.side-panel']) delete $(s)?.scrollIntoView;
    lugares = []; porGrafico = null; atual = caixa = raizAtual = null;
    document.documentElement.classList.remove('ta-on');
    dispatchEvent(new Event('gambyte:tela'));
  }
  function atualizar() {
    // a sala de aula ao vivo (painel) não tem a tela deitada
    const t = mq.matches ? TELAS.find(x => x.quando() && !(x.painel && deitado.matches)) : null;
    const raiz = t && $(t.raiz);
    // girou o aparelho: monta de novo, porque a faixa e os números mudam de lugar
    if ((t || null) === atual && (raiz || null) === raizAtual && (!t || deitada === deitado.matches)) return;
    desligar();
    if (t) ligar(t, raiz);
  }
  // A caixa de cima tem altura fixa e não rola: a letra (--f) encolhe um pouco; depois data-aperto tira o
  // dispensável (css/puzzles.css). Nem assim coube: um toque abre o texto inteiro (.mais). A Análise fica de fora.
  const ro = new ResizeObserver(() => caber()), medida = new WeakMap();
  function caber() {
    document.querySelectorAll('.ta:not(.ta-com-painel,.ta-analise) .ta-fala').forEach(fala => {
      ro.observe(fala);
      const cx = fala.firstElementChild;
      if (!cx || !cx.clientHeight) return;
      const igual = cx.clientWidth + 'x' + cx.clientHeight + fala.classList.contains('toda') + fala.innerHTML;
      if (medida.get(fala) === igual) return;   // o mesmo texto no mesmo lugar já foi medido
      medida.set(fala, igual);
      fala.classList.remove('mais');
      const cabe = f => { fala.style.setProperty('--f', f / 100); return cx.scrollHeight <= cx.clientHeight; };
      for (const [aperto, min] of [[0, 88], [1, 88], [2, 88], [3, 84]]) {
        fala.dataset.aperto = aperto;
        if (cabe(100)) return;
        if (!cabe(min)) continue;   // nem a menor letra coube: o aperto seguinte
        for (let f = 96; f > min; f -= 4) if (cabe(f)) return;
        cabe(min);
        return;
      }
      fala.classList.add('mais');
    });
  }
  new MutationObserver(ms => {
    if (ms.some(m => (m.target.closest ? m.target : m.target.parentElement)?.closest('.ta-fala>div') || [...m.addedNodes].some(n => n.matches?.('.ta') || n.querySelector?.('.ta-fala')))) caber();
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  document.fonts?.ready.then(() => { document.querySelectorAll('.ta-fala').forEach(f => medida.delete(f)); caber(); });
  addEventListener('resize', atualizar);
  // entrou ou saiu da sala de aula: a análise muda de tela
  let aula = $('html.em-aula');
  new MutationObserver(() => { if (aula !== $('html.em-aula')) { aula = $('html.em-aula'); atualizar(); } }).observe(document.documentElement, { attributeFilter: ['class'] });
  atualizar();
  return { atualizar, desligar };
})();
