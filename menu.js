// Indicador de carregamento do site (o mesmo do "Preparando a análise"); CSS em site-info.css.
window.CARREGADOR = '<span class="carregador" aria-hidden="true">' + '<b></b>'.repeat(8) + '<i></i></span>';
// Animação dentro de <details> fechado não aparece, mas o Chrome segue pedindo um
// quadro por vsync (medido no celular: ~1/3 da thread durante a análise). Pausa enquanto
// a caixa está fechada; retoma ao abrir.
window.pausarFechadas = () => document.querySelectorAll('details:not([open])').forEach(d => d.getAnimations({ subtree: true }).forEach(a => a.pause()));
document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.tagName === 'DETAILS') d.open ? d.getAnimations({ subtree: true }).forEach(a => a.play()) : pausarFechadas();
}, true);
let pausa = 0;   // o download do motor avisa a cada 1%: uma vez por quadro basta
addEventListener('stockfish-motor', () => { if (!pausa) pausa = requestAnimationFrame(() => { pausa = 0; pausarFechadas(); }); });

/* Celular deitado e tablet em pé usam a tela de app do celular (regras até 760 px): a página é montada com
   740 ou 760 de largura e o navegador amplia até a tela. Roda antes do primeiro quadro. A sala de aula fica de fora. */
(function () {
  const meta = document.querySelector('meta[name="viewport"]'), v = window.visualViewport, normal = 'width=device-width, initial-scale=1';
  if (!meta || !v || !matchMedia('(pointer: coarse)').matches || /^\/aula(\.html)?$/.test(location.pathname)) return;
  function ajustar() {
    const larg = v.width * v.scale, lado = Math.min(screen.width, screen.height);   // largura de verdade, com qualquer viewport
    const deitado = /^landscape/.test(screen.orientation?.type || (larg > v.height * v.scale ? 'landscape' : ''));
    const w = larg <= 760 || document.documentElement.classList.contains('em-aula') ? 0 : deitado ? (lado < 600 ? 740 : 0) : lado <= 950 ? 760 : 0;
    const novo = w ? 'width=' + w : normal;
    if (meta.content !== novo && (w || /^width=\d/.test(meta.content))) meta.content = novo;
  }
  ajustar();
  addEventListener('resize', ajustar);
  screen.orientation?.addEventListener?.('change', ajustar);
  new MutationObserver(ajustar).observe(document.documentElement, { attributeFilter: ['class'] });
})();

/* Celular: o Voltar (botão do Android, gesto da borda no iPhone) fecha a janela aberta em vez de sair da
   página. Um lugar só para todas: olha quais estão abertas, guarda um passo no histórico por janela e, no
   Voltar, fecha a última pelo X dela. Fechou de outro jeito (X, toque fora, arrastar), o passo é desfeito. */
(function () {
  if (window.GambyteIr) return;
  // [como reconhecer a janela aberta, o X dela (sem X: <dialog>.close())]
  const JANELAS = [['html.gaveta-aberta .nav-gaveta', '.nav-gaveta-fechar'], ['dialog[open]'], ['dialog[open] .em-vista', ':scope>:is(summary,.cx-bt,.dp-v-cab),:scope>.fecha-topo>button'],
    ['.tab-cores-pop:not([hidden])', '.fecha-topo>button'], ['#config-tab-pop:not([hidden])', '.fecha-topo>button'],
    ['#pgn-menu:not([hidden])', '.fecha-topo>button'], ['#foto-pop:not([hidden])', '.fecha-topo>button'],
    ['.promo', '.promo-x'], ['.bp-visor.aberto', '#bp-fechar'], ['.jg-res-fundo:not([hidden])', '#jg-res-fechar'], ['.dc-fundo', '.dc-x'],
    ['.fb-fundo', '.fb-x'], ['.app-modal-fundo', '.app-modal-x'],
    ['html.ap-folha-aberta .ap-folha', '.ap-folha-x'], ['.av-corpo.aberta .av-cols', '.av-fechar'], ['.modal-overlay.visible', '.modal-close']];
  const celular = matchMedia('(max-width: 760px), (pointer: coarse)');
  let abertas = [], passos = 0, desfazendo = false, saindo = false;

  const achar = () => {
    const agora = [];
    if (celular.matches) for (const [sel, x] of JANELAS) for (const el of document.querySelectorAll(sel)) agora.push({ el, x });
    abertas = abertas.filter(a => agora.some(b => b.el === a.el));
    for (const b of agora) if (!abertas.some(a => a.el === b.el)) abertas.push(b);   // a última da lista é a de cima
  };
  const fechar = ({ el, x }) => { if (x) el.querySelector(x)?.click(); else el.close(); };
  function acertar() {
    if (desfazendo || saindo) return;
    achar();
    while (passos < abertas.length) {
      history.scrollRestoration = 'manual';   // desfazer o passo não mexe na rolagem
      history.pushState({ ...history.state, gbJanela: ++passos }, '');
    }
    if (passos > abertas.length) { desfazendo = true; history.go(abertas.length - passos); passos = abertas.length; }
  }
  addEventListener('popstate', e => {
    const nosso = desfazendo;
    if (!nosso && !passos) return;   // Voltar comum: segue para quem usa o histórico
    e.stopImmediatePropagation();
    history.scrollRestoration = 'auto';
    if (nosso) desfazendo = false;
    else { passos--; achar(); const topo = abertas[abertas.length - 1]; if (topo) fechar(topo); }
    dispatchEvent(new Event('gambyte:voltou'));   // o endereço é o de antes da janela: quem guarda filtros nele grava de novo
    queueMicrotask(acertar);
  }, true);
  new MutationObserver(acertar).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });

  // Sair da página com uma janela aberta: a nova página toma o lugar do passo da janela.
  window.GambyteIr = url => {
    const u = new URL(url, location.href);
    if (passos && (u.pathname !== location.pathname || u.search !== location.search)) { saindo = true; location.replace(u.href); }
    else location.href = u.href;
  };
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (!a || e.defaultPrevented || !passos || a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
    if (a.pathname === location.pathname && a.search === location.search) return;
    if (!abertas.some(j => j.el.contains(a))) return;
    e.preventDefault();
    window.GambyteIr(a.href);
  });
  // Página que volta inteira da memória do navegador: janelas fechadas.
  addEventListener('pageshow', e => {
    if (!e.persisted) return;
    saindo = desfazendo = false;
    passos = history.state?.gbJanela || 0;
    achar();
    abertas.slice().reverse().forEach(fechar);
    queueMicrotask(acertar);
  });
})();

/* Barra de cima, em todas as páginas.
   - Computador: as páginas marcadas com `mais` (PAGINAS) ficam no menu "Mais".
   - Celular: o ☰ abre uma gaveta lateral com todas as páginas, o Pro e a
     conta; as páginas principais ficam em abas fixas embaixo.
   - A barra (e as abas) somem ao rolar para baixo e voltam ao rolar para cima. */
(function () {
  const IC = {
    analisar: '<circle cx="10.5" cy="10.5" r="7"/><path d="m21 21-5.5-5.5"/><path d="m8 13 5-5"/><path d="M10 8h3v3"/>',
    jogar: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><path d="M5 14l4 4"/><path d="M7 17l-3 3"/><path d="M3 19l2 2"/>',
    puzzles: '<path d="M19.44 7.85c-.05.32.06.65.29.88l1.57 1.57a2.4 2.4 0 0 1 0 3.4l-1.61 1.61a.98.98 0 0 1-.84.28c-.47-.07-.8-.48-.97-.93a2.5 2.5 0 1 0-3.21 3.21c.45.17.86.5.93.97a.98.98 0 0 1-.28.84l-1.61 1.61a2.4 2.4 0 0 1-3.4 0l-1.57-1.57a1.03 1.03 0 0 0-.88-.29c-.49.07-.84.5-1.02.97a2.5 2.5 0 1 1-3.24-3.24c.46-.18.9-.53.97-1.02a1.03 1.03 0 0 0-.29-.88l-1.57-1.57a2.4 2.4 0 0 1 0-3.4L4.23 8.77c.24-.24.58-.35.92-.3.51.08.88.53 1.07 1.01a2.5 2.5 0 1 0 3.26-3.26c-.48-.2-.93-.56-1.01-1.07-.05-.34.06-.68.3-.92L10.3 2.7a2.4 2.4 0 0 1 3.4 0l1.57 1.57c.23.23.56.34.88.29.49-.07.84-.5 1.02-.97a2.5 2.5 0 1 1 3.24 3.24c-.46.18-.9.53-.97 1.02z"/>',
    aberturas: '<circle cx="12" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><path d="M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9"/><path d="M12 12v3"/>',
    aprender: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    'como-usar': '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14"/><path d="M15 6v14"/>',
    sobre: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    dna: '<path d="M12 2.5 21 9l-3.4 10.5H6.4L3 9z"/><path d="M12 8.2 15.6 10.8 14.2 15H9.8L8.4 10.8z"/>',
    contato: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    pro: '<image href="/logo-pro.svg?v=7" width="24" height="24"/>',   // a mira do Pro, a mesma da gaveta do celular
    fechar: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    seta: '<path d="m6 9 6 6 6-6"/>',
    conta: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    baixar: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
    compartilhar: '<path d="M12 3v13"/><path d="m8 7 4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
    somar: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8"/><path d="M8 12h8"/>',
    pontos: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    mais: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    partidas: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4v2a3 3 0 0 0 3 3"/><path d="M17 5h3v2a3 3 0 0 1-3 3"/><path d="M12 14v5"/><path d="M8 20h8"/>',
    aula: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11.2V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.8"/><path d="M22 9v6"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6.4-6.4"/>',
    seguro: '<path d="M12 3l8 3v5.5c0 4.6-3.2 8-8 9.5-4.8-1.5-8-4.9-8-9.5V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    novidades: '<path d="M12 3l1.9 4.6L18.5 9l-4.6 1.9L12 15.5l-1.9-4.6L5.5 9l4.6-1.4z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    voltar: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    chama: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  };
  const LOGO = '<svg class="info-logo" aria-hidden="true" viewBox="0 0 200 200"><path fill="#f6e6dc" d="M100 4L58 68L72 110L100 121Z"/><path fill="#e0637f" d="M100 4L121 36L100 68Z"/><path fill="#e0637f" d="M128 47L142 68L128 110L100 121L100 87Z"/><path fill="#f6e6dc" d="M66 119L100 132L100 145L73 135Z"/><path fill="#e0637f" d="M134 119L100 132L100 145L127 135Z"/><path fill="#f6e6dc" d="M77 144L100 153L100 192L42 192L50 174L70 166Z"/><path fill="#e0637f" d="M123 144L100 153L100 192L158 192L150 174L130 166Z"/></svg>';
  const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
  const PAGINAS = [
    { id: 'analisar', href: '/', nome: 'Analisar partida', aba: 'Analisar' },
    { id: 'puzzles', href: '/puzzles', nome: 'Puzzles', aba: 'Puzzles' },
    { id: 'jogar', href: '/jogar', nome: 'Jogar contra o bot', aba: 'Jogar' },
    { id: 'dna', href: '/dna', nome: 'Seu DNA no xadrez', aba: 'DNA' },
    { id: 'aprender', href: '/aprender/', nome: 'Biblioteca', aba: 'Biblioteca' },
    { id: 'radar', href: '/radar', nome: 'Radar de perigo', mais: true },
    { id: 'seguro', href: '/seguro', nome: 'Esse lance é seguro?', mais: true },
    { id: 'aberturas', href: '/aberturas', nome: 'Treino de aberturas', mais: true },
    { id: 'partidas', href: '/partidas', nome: 'Partidas de mestres', mais: true },
    { id: 'aula', href: '/aula', nome: 'Sala de aula ao vivo', mais: true },
    { id: 'como-usar', href: '/como-usar', nome: 'Guia de análise', mais: true },
    { id: 'novidades', href: '/novidades', nome: 'Novidades', mais: true },
    { id: 'sobre', href: '/sobre', nome: 'Sobre', mais: true },
    { id: 'contato', href: '/contato', nome: 'Contato', mais: true },
    { id: 'pro', href: '/gambyte-premium', nome: 'Gambyte Pro', mais: true },
  ];
  // Página de um endereço: "/", "aprender/x", "como-usar.html" → id da lista.
  function idDe(caminho) {
    const p = caminho.replace(/^\/+/, '').replace(/\.html$/, '').replace(/\/+$/, '');
    if (p === '' || p === 'index') return 'analisar';
    if (p === 'aprender' || p.startsWith('aprender/') || p === 'partidas') return 'aprender'; // o Banco de partidas é parte da Biblioteca
    if (p === 'gambyte-premium') return 'pro';
    return PAGINAS.some(x => x.id === p) ? p : null;
  }
  const atual = idDe(location.pathname);
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Bolinha do perfil: a foto da conta (se houver) ou a inicial do nome.
  const ini = c => `<span class="perfil-ini">${c.foto ? `<img src="${esc(c.foto)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">` : esc(c.nome.charAt(0).toUpperCase())}</span>`;
  // Foto que não carrega: volta para a inicial.
  function semFoto(caixa, c) {
    for (const img of caixa.querySelectorAll('.perfil-ini img')) img.addEventListener('error', () => { img.parentNode.textContent = c.nome.charAt(0).toUpperCase(); });
  }
  function lerConta() {
    let sessao = null, cache = null;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/^sb-.*-auth-token$/.test(k)) { sessao = JSON.parse(localStorage.getItem(k)); break; }
      }
      cache = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null');
    } catch (e) { /* sem armazenamento */ }
    const user = sessao && (sessao.user || (sessao.currentSession && sessao.currentSession.user));
    // Sem nome na conta: só o começo do e-mail (3 letras), nunca ele inteiro.
    const meio = (n, e) => { const l = String(e || '').split('@')[0]; return n && n !== l ? n : (l ? l.slice(0, l.length > 3 ? 3 : 1) + '•••' : ''); };
    let nome = user ? (meio((cache && cache.nome) || (user.user_metadata && user.user_metadata.name), user.email) || 'Minha conta') : null;
    let pro = !!(user && cache && cache.pro);
    let foto = user && cache && /^(https:\/\/|data:image\/)/.test(cache.foto || '') ? cache.foto : '';
    // No analisador e na página do Pro o AuthSystem sabe mais (e na hora).
    try {
      if (typeof AuthSystem !== 'undefined' && AuthSystem.currentSession) {
        const s = AuthSystem.currentSession();
        if (s) { nome = meio(s.name, s.email) || nome || 'Minha conta'; pro = !!s.premium; if (s.foto) foto = s.foto; }
      }
    } catch (e) { /* segue com o que tem */ }
    return { logado: !!nome, nome, pro, foto };
  }

  // Clicar na página em que já está só volta ao topo (no analisador,
  // recarregar apagaria a análise aberta).
  function noTopoSeForAqui(e) {
    const a = e.target.closest('a[href]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.hash || idDe(u.pathname) !== atual || !atual) return;
    if (u.pathname.replace(/\.html$/, '').replace(/\/$/, '') !== location.pathname.replace(/\.html$/, '').replace(/\/$/, '')) return;
    e.preventDefault();
    fecharGaveta();
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  /* ── Computador: menu "Mais" ── */
  function montarMais(links) {
    const existentes = [...links.querySelectorAll(':scope > a')];
    // Na ordem da lista PAGINAS; página do "Mais" que o HTML não traz entra aqui.
    const vaoProMais = PAGINAS.filter(p => p.mais).map(p => {
      let a = existentes.find(x => idDe(new URL(x.href, location.href).pathname) === p.id);
      if (!a) { a = document.createElement('a'); a.href = p.href; a.textContent = p.nome; if (p.id === atual) a.setAttribute('aria-current', 'page'); links.append(a); }
      a.insertAdjacentHTML('afterbegin', svg(p.id));
      return a;
    });
    if (!vaoProMais.length) return;
    const caixa = document.createElement('div');
    caixa.className = 'nav-mais';
    caixa.innerHTML = `<button type="button" class="nav-mais-btn" aria-expanded="false" aria-haspopup="true">Mais${svg('seta')}</button><div class="nav-mais-lista"></div>`;
    const lista = caixa.lastChild, btn = caixa.firstChild;
    lista.id = 'nav-mais-lista';
    btn.setAttribute('aria-controls', lista.id);
    vaoProMais[0].before(caixa);
    for (const a of vaoProMais) {
      lista.appendChild(a);
      if (a.getAttribute('aria-current') === 'page') caixa.classList.add('tem-atual');
    }
    // Links que só existiam no rodapé: nas telas de computador que não rolam (Analisar, Puzzles, Jogar) ele não aparece.
    lista.insertAdjacentHTML('beforeend', '<div style="display:flex;margin-top:4px;padding-top:6px;border-top:1px solid #ffffff14">'
      + [['privacidade', 'Privacidade'], ['termos', 'Termos'], ['licencas', 'Créditos']].map(([h, t]) => `<a href="/${h}" style="width:auto;min-height:32px;padding:6px 9px;font-size:13px">${t}</a>`).join('') + '</div>');
    const abrir = sim => { caixa.classList.toggle('aberta', sim); btn.setAttribute('aria-expanded', String(sim)); };
    btn.addEventListener('click', e => { e.stopPropagation(); abrir(!caixa.classList.contains('aberta')); });
    document.addEventListener('click', e => { if (!caixa.contains(e.target)) abrir(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && caixa.classList.contains('aberta')) { abrir(false); btn.focus(); } });
    if (celular()) lista.insertAdjacentHTML('beforeend', `<button type="button" class="nav-mais-app" data-instalar>${svg('baixar')}Baixar o app</button>`);
    lista.addEventListener('click', () => abrir(false));
  }

  /* ── Celular (até 760 px): topo de app, igual ao das telas do js/tela-app.js ──
     Esquerda: o logo nas páginas da barra de baixo, Voltar nas outras; no meio
     o título; à direita o canto de sempre (🔥, Pro, perfil). CSS em site-info.css. */
  const TITULO = { radar: 'Radar de perigo', seguro: 'Lance seguro?', aberturas: 'Aberturas', 'como-usar': 'Guia de análise', sobre: 'Sobre', contato: 'Contato', novidades: 'Novidades',
    'gambyte-premium': 'Gambyte Pro', 'gambyte-login': 'Perfil', partidas: 'Partidas', aula: 'Sala de aula', licencas: 'Créditos', privacidade: 'Privacidade', termos: 'Termos' };
  function montarTopoApp(nav) {
    const chave = location.pathname.replace(/\.html$/, '').replace(/^\/+|\/+$/g, '').replace(/(^|\/)index$/, '');
    const principal = ['', 'puzzles', 'jogar', 'dna', 'aprender'].includes(chave);
    // páginas que viram tela de app (aula, Puzzles, Aberturas, Jogar): a barra já sai igual ao topo dela
    const tela = chave !== '' && !!document.querySelector('link[href*="tela-app.css"]');
    if (tela) nav.classList.add('nav-app-tela');
    // Jogar abre na escolha da partida, com o título do topo da tela de app (js/tela-app.js)
    // Analisar abre direto no tabuleiro (js/pages/index-celular.js): o título já sai o dele
    const titulo = chave === '' ? 'Tabuleiro' : chave === 'jogar' ? 'Nova partida' : principal ? PAGINAS.find(x => x.id === atual).aba
      : TITULO[chave] || (chave.startsWith('aprender/') ? (tela ? document.title.split(/:| [|—–] /)[0] : 'Biblioteca') : document.title.split(/ [|—–] /)[0]);
    nav.classList.add(principal ? 'nav-app-principal' : 'nav-app-sub');
    if (chave === '') nav.classList.add('nav-app-inicio');
    nav.insertAdjacentHTML('afterbegin', `<a class="nav-app-voltar" href="${/^(aprender\/|partidas$)/.test(chave) ? '/aprender/' : chave === 'radar' ? '/puzzles' : '/'}">${svg('voltar')}<span>Voltar</span></a>`);
    const marca = nav.querySelector('.info-brand');
    if (marca) marca.insertAdjacentHTML('afterend', `<strong class="nav-app-titulo">${esc(titulo)}</strong>`);
    // ⋯ em todas as páginas: 🔥, Pro e perfil ficam no mesmo lugar em qualquer uma
    nav.insertAdjacentHTML('beforeend', `<button type="button" class="nav-app-pontos" aria-label="Menu do site" aria-haspopup="dialog">${svg('pontos')}</button>`);
    nav.querySelector('.nav-app-pontos').addEventListener('click', () => botaoMenu && botaoMenu.click());
    // Veio de outra página do site: Voltar volta para ela.
    nav.querySelector('.nav-app-voltar').addEventListener('click', e => {
      try { if (history.length > 1 && new URL(document.referrer).origin === location.origin) { e.preventDefault(); history.back(); } } catch (er) { /* sem referrer: segue o link */ }
    });
  }

  /* ── Celular: gaveta lateral (até 760 px, a folha do "Mais") ── */
  let gaveta, botaoMenu;

  // Arrastar para baixo fecha (com o conteúdo no alto). lado: também para a direita (gaveta lateral).
  function arrastarFecha(el, fechar, lado) {
    let x0 = null, y0 = 0, alto = true;
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; alto = !el.scrollTop; }, { passive: true });
    el.addEventListener('touchend', e => { const t = e.changedTouches[0]; if (x0 != null && ((lado && t.clientX - x0 > 70) || (alto && t.clientY - y0 > 70))) fechar(); x0 = null; }, { passive: true });
  }
  window.GambyteArrasta = arrastarFecha;   // as folhas da tela de app (js/tela-app.js) fecham do mesmo jeito
  /* Folha sem rolagem (até 760 px): altura fixa. O que não cabe continua em páginas lado a lado (colunas do CSS,
     site-info.css), com setas embaixo e o dedo de lado; um item aberto (details ou .cx) toma a folha inteira,
     e o nome dele vira o voltar. */
  const estreita = matchMedia('(max-width: 760px)'), ITEM = 'details[open],:is(.cx,.dp-v).aberta,.tab-ferr-pop:not([hidden])', COM_ITENS = 'details,.cx,.dp-v,.tab-ferr-pop', VOLTA = ':scope>:is(summary,.cx-bt,.dp-v-cab),:scope>.fecha-topo>button';
  function montarPaginas(d, corpo) {
    corpo.insertAdjacentHTML('afterend', `<div class="folha-pe" hidden><button type="button" aria-label="Página anterior">${svg('voltar')}</button><span class="folha-n" role="status"></span><button type="button" aria-label="Próxima página">${svg('voltar')}</button></div>`);
    const pe = corpo.nextElementSibling, [antes, n, depois] = pe.children;
    let vista = null, pag = 0, total = 1, naLista = 0, largura = 0, x0 = null, y0 = 0;
    const OLHAR = { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'class', 'hidden'] };
    const olho = new MutationObserver(r => acertar(r));
    function contar() {
      // o Chrome às vezes guarda a divisão de outra altura (sobra conteúdo embaixo): trocar o número de colunas obriga a dividir de novo
      if (corpo.scrollHeight > corpo.clientHeight + 1) { corpo.style.columnCount = 2; corpo.offsetWidth; corpo.style.columnCount = ''; }
      return Math.max(1, Math.round(corpo.scrollWidth / corpo.clientWidth));
    }
    const ALTA = 'var(--folha-alta)', medir = () => [corpo.scrollWidth, corpo.scrollHeight, largura, corpo.clientHeight].join();
    let medida = '';
    const rodape = v => { pe.hidden = !v; d.classList.toggle('com-pe', v); };
    // sem itens que abrem, a folha tem a altura do conteúdo, se ele couber sem páginas
    function natural() {
      d.style.height = ''; rodape(false); total = 1;
      const cabe = corpo.scrollHeight <= corpo.clientHeight + 1 && corpo.scrollWidth <= corpo.clientWidth + 1;
      d.style.height = cabe ? d.offsetHeight + 'px' : ALTA;
      if (!cabe) rodape(true);
      return cabe;
    }
    function paginar(novo) {
      total = contar();
      if (pe.hidden ? total > 1 : total === 1) { rodape(pe.hidden); if (!pe.hidden) total = contar(); }
      else if (total === 2 && novo) { rodape(false); total = contar(); if (total > 1) { rodape(true); total = contar(); } }   // coube sem o rodapé?
    }
    const pintar = () => { n.textContent = `${pag + 1} de ${total}`; antes.disabled = !pag; depois.disabled = pag >= total - 1; };
    function ir(p, behavior = 'instant') {
      pag = Math.max(0, Math.min(p || 0, total - 1));   // || 0: sem largura ainda (seção fechada), a conta da página dá NaN
      corpo.scrollTo({ left: pag * corpo.clientWidth, top: 0, behavior });
      pintar();
    }
    const suave = p => ir(p, matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
    function acertar(mudou) {
      if (!d.open) return;
      olho.disconnect();
      const era = vista;
      for (const m of mudou || []) for (const t of [m.target, ...m.addedNodes]) if (t !== era && t !== corpo && t.matches?.(ITEM) && corpo.contains(t)) vista = t;
      if (!mudou) vista = [...corpo.querySelectorAll(ITEM)].pop() || null;
      while (vista && !(vista.matches(ITEM) && corpo.contains(vista))) vista = vista.parentElement?.closest(ITEM) || null;
      if (vista && !corpo.contains(vista)) vista = null;
      if (vista !== era || !mudou) {
        corpo.querySelectorAll('.folha-fora').forEach(e => e.classList.remove('folha-fora'));
        era?.classList.remove('em-vista');
        if (vista) {
          vista.classList.add('em-vista');
          for (let e = vista; e !== corpo; e = e.parentElement) for (const i of e.parentElement.children) if (i !== e) i.classList.add('folha-fora');
        }
        if (vista && !era) naLista = pag;
        pag = vista ? 0 : naLista;
      }
      // Abriu ou girou: a altura desta hora vale até fechar. A altura e o rodapé da vez passada ficam para a
      // próxima: a folha já abre pronta, e só se mede de novo o que mudou (cada medida refaz o desenho todo).
      const temItem = !!corpo.querySelector(COM_ITENS);
      if (!mudou && temItem) d.style.height = ALTA;
      if (mudou || temItem || d.style.height === ALTA || !natural()) paginar(!mudou || vista !== era);
      if (!mudou && !temItem && total === 1 && d.style.height === ALTA && !natural()) paginar(true);
      largura = corpo.clientWidth;
      ir(pag);
      medida = medir();
      olho.observe(corpo, OLHAR);
    }
    pe.addEventListener('click', e => { const b = e.target.closest('button'); if (b) suave(pag + (b === depois ? 1 : -1)); });
    const paginaDe = e => Math.floor((e.getBoundingClientRect().left - corpo.getBoundingClientRect().left + corpo.scrollLeft) / corpo.clientWidth);
    corpo.addEventListener('focusin', e => { const p = paginaDe(e.target); if (p !== pag) ir(p); });
    corpo.addEventListener('folha:ver', e => suave(paginaDe(e.target)));   // a página pede para mostrar uma parte
    corpo.addEventListener('touchstart', e => {
      x0 = null;
      if (e.touches.length > 1 || e.target.closest('input,.tab,.board,#board')) return;
      for (let i = e.target; i !== corpo; i = i.parentElement) if (i.scrollWidth > i.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(i).overflowX)) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    corpo.addEventListener('touchend', e => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 45 && Math.abs(dx) > 1.4 * Math.abs(dy)) suave(pag + (dx < 0 ? 1 : -1));
      x0 = null;
    }, { passive: true });
    d.addEventListener('close', () => {
      olho.disconnect();
      naLista = 0;
      corpo.querySelectorAll(ITEM).forEach(i => { if (i.tagName === 'DETAILS') i.open = false; else if (!i.matches('.dp-v')) i.querySelector(VOLTA).click(); });
      corpo.querySelectorAll('.folha-fora,.em-vista').forEach(i => i.classList.remove('folha-fora', 'em-vista'));
      vista = null;
    });
    // girou, ou o conteúdo só agora ganhou tamanho (a folha do DNA abre dentro de uma seção ainda fechada)
    const regua = new ResizeObserver(() => { if (d.open && medir() !== medida) acertar(corpo.clientWidth === largura ? [] : undefined); });
    [corpo, ...corpo.children].forEach(e => regua.observe(e));
    // com itens dentro, a folha é sempre alta e quase sempre tem páginas: já fica assim, e abrir desenha uma vez só
    if (corpo.querySelector(COM_ITENS)) { d.style.height = ALTA; rodape(true); }
    return acertar;
  }
  const paginas = new WeakMap();
  new MutationObserver(rs => {
    if (!estreita.matches) return;
    document.documentElement.classList.toggle('folha-aberta', !!document.querySelector('dialog[open]'));
    for (const { target: d } of rs) {
      const corpo = d.open && d.matches('dialog.ta-folha') && d.querySelector(':scope>.ta-folha-corpo');
      if (!corpo) continue;
      if (!paginas.has(d)) paginas.set(d, montarPaginas(d, corpo));
      paginas.get(d)();
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['open'] });
  // Com a página parada, as folhas que já existem ficam prontas para abrir.
  const deAntemao = () => window.requestIdleCallback && setTimeout(() => requestIdleCallback(() => {
    if (estreita.matches) document.querySelectorAll('dialog.ta-folha:not([open])').forEach(d => { const c = d.querySelector(':scope>.ta-folha-corpo'); if (c && !paginas.has(d)) paginas.set(d, montarPaginas(d, c)); });
  }), 1200);
  addEventListener('load', deAntemao); addEventListener('gambyte:tela', deAntemao);
  // Folha pronta: título, X e o conteúdo. Fecha no X, no fundo, arrastando ou no Voltar do Android.
  window.GambyteFolha = (titulo, ...conteudo) => {
    const d = document.createElement('dialog');
    d.className = 'ta-folha';
    d.setAttribute('aria-label', titulo);
    d.innerHTML = `<div class="ta-folha-topo"><strong></strong><button type="button" class="ta-ic" aria-label="Fechar">${svg('fechar')}</button></div><div class="ta-folha-corpo"></div>`;
    d.querySelector('strong').textContent = titulo;
    d.lastChild.append(...conteudo);
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.ta-folha-topo .ta-ic')) d.close(); });
    arrastarFecha(d.firstChild, () => d.close());
    return d;
  };
  // Cabeçalho das janelas pequenas (aparência, setas, compartilhar, foto): título e o X da folha do "Mais".
  window.GambyteTopo = (el, titulo, fechar) => {
    if (!el.dataset.arrasta) { el.dataset.arrasta = '1'; arrastarFecha(el, () => fechar()); }
    if (el.querySelector(':scope > .fecha-topo')) return;
    el.classList.add('com-topo');
    el.insertAdjacentHTML('afterbegin', `<div class="fecha-topo"><strong>${titulo}</strong><button type="button" class="nav-gaveta-fechar" aria-label="Fechar">${svg('fechar')}</button></div>`);
    el.firstElementChild.lastElementChild.addEventListener('click', e => { e.stopPropagation(); fechar(); });
  };
  function fecharGaveta() {
    if (!document.documentElement.classList.contains('gaveta-aberta')) return;
    document.documentElement.classList.remove('gaveta-aberta');
    if (botaoMenu) { botaoMenu.setAttribute('aria-expanded', 'false'); (botaoMenu.offsetParent ? botaoMenu : document.querySelector('.nav-abas-mais') || botaoMenu).focus({ preventScroll: true }); }
  }
  const APP_BOTAO = `<button type="button" class="nav-gaveta-app" data-instalar data-ta="fechar"><img src="/icone-v4-192.png" alt="" width="40" height="40"><span>Baixar o app<small>Tela cheia, sem as barras do navegador</small></span></button>`;
  window.GambyteApp = APP_BOTAO;   // o ⋯ da tela de celular usa o mesmo (js/tela-app.js)
  function preencherGaveta() {
    const c = lerConta();
    // O Pro tem o cartão próprio no fim da gaveta.
    const folha = matchMedia('(max-width: 760px)').matches;
    const lista = folha ? PAGINAS.filter(p => p.mais && p.id !== 'pro') : PAGINAS.filter(p => p.id !== 'pro');
    const links = lista.map(p => `<a href="${p.href}"${p.id === atual ? ' aria-current="page"' : ''}>${svg(p.id)}${p.nome}</a>`).join('');
    const pro = c.pro ? '' :
      `<div class="nav-gaveta-pro"><strong>Gambyte Pro</strong><p>Análise profunda, foto do tabuleiro e nenhum anúncio.</p><a class="nav-pro" href="/gambyte-premium">Conhecer o Pro</a></div>`;
    const conta = c.logado
      ? `<a class="nav-gaveta-conta" href="/gambyte-login.html${c.pro ? '#plano' : ''}">${ini(c)}<span>${esc(c.nome)}<small>${c.pro ? 'Pro ativo · gerenciar plano' : 'Minha conta e plano'}</small></span></a>`
      : `<a class="nav-gaveta-conta" href="/gambyte-login.html"><span class="perfil-ini nav-ini-vazio">${svg('conta')}</span><span>Entrar<small>ou criar uma conta grátis</small></span></a>`;
    gaveta.querySelector('.nav-gaveta-links').innerHTML = links;
    // o convite do app vem primeiro: no fim da lista ficava abaixo da dobra
    gaveta.querySelector('.nav-gaveta-links').insertAdjacentHTML('afterbegin', APP_BOTAO);
    gaveta.querySelector('.nav-gaveta-fim').innerHTML = folha ? conta + pro : pro + conta;
    semFoto(gaveta, c);
  }
  function montarGaveta(nav) {
    const fundo = document.createElement('div');
    fundo.className = 'nav-gaveta-fundo';
    gaveta = document.createElement('div');
    gaveta.className = 'nav-gaveta';
    gaveta.id = 'nav-gaveta';
    gaveta.setAttribute('role', 'dialog');
    gaveta.setAttribute('aria-modal', 'true');
    gaveta.setAttribute('aria-label', 'Menu do Gambyte');
    gaveta.innerHTML = `<div class="nav-gaveta-topo"><a class="info-brand" href="/">${LOGO}<span>Gambyte</span></a><strong class="nav-gaveta-tit">Mais</strong><button type="button" class="nav-gaveta-fechar" aria-label="Fechar o menu">${svg('fechar')}</button></div><nav class="nav-gaveta-links" aria-label="Páginas"></nav><div class="nav-gaveta-fim"></div>`;
    document.body.append(fundo, gaveta);

    botaoMenu = document.createElement('button');
    botaoMenu.type = 'button';
    botaoMenu.className = 'info-menu-btn';
    botaoMenu.setAttribute('aria-controls', gaveta.id);
    botaoMenu.setAttribute('aria-expanded', 'false');
    botaoMenu.setAttribute('aria-label', 'Abrir o menu');
    botaoMenu.innerHTML = '<span></span><span></span><span></span>';
    nav.appendChild(botaoMenu);

    botaoMenu.addEventListener('click', () => {
      preencherGaveta();
      document.documentElement.classList.add('gaveta-aberta');
      botaoMenu.setAttribute('aria-expanded', 'true');
      gaveta.querySelector('.nav-gaveta-fechar').focus({ preventScroll: true });
    });
    fundo.addEventListener('click', fecharGaveta);
    gaveta.querySelector('.nav-gaveta-fechar').addEventListener('click', fecharGaveta);
    gaveta.addEventListener('click', e => { noTopoSeForAqui(e); });
    document.addEventListener('keydown', e => {
      if (!document.documentElement.classList.contains('gaveta-aberta')) return;
      if (e.key === 'Escape') { e.preventDefault(); fecharGaveta(); return; }
      if (e.key === 'Tab') { // foco preso na gaveta
        const f = [...gaveta.querySelectorAll('a,button')];
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    matchMedia('(min-width: 901px)').addEventListener('change', m => { if (m.matches) fecharGaveta(); });
    // Arrastar a gaveta para a direita (folha do celular: para baixo) fecha.
    arrastarFecha(gaveta, fecharGaveta, true);
  }

  /* ── Celular: abas embaixo ── */
  function montarAbas() {
    const abas = document.createElement('nav');
    abas.className = 'nav-abas';
    abas.setAttribute('aria-label', 'Páginas principais');
    abas.innerHTML = PAGINAS.filter(p => p.aba)
      .map(p => `<a href="${p.href}"${p.id === atual ? ' aria-current="page"' : ''}>${svg(p.id)}<span>${p.aba}</span></a>`).join('');
    const noMais = PAGINAS.some(p => p.mais && p.id === atual) || /^\/(novidades|gambyte-login|privacidade|termos)/.test(location.pathname);
    abas.insertAdjacentHTML('beforeend', `<button type="button" class="nav-abas-mais" aria-haspopup="dialog" aria-controls="nav-gaveta"${noMais ? ' aria-current="page"' : ''}>${svg('mais')}<span>Mais</span></button>`);
    abas.lastChild.addEventListener('click', () => botaoMenu.click());
    abas.addEventListener('click', noTopoSeForAqui);
    document.body.appendChild(abas);
    document.body.classList.add('tem-abas');
  }

  /* ── Some ao rolar para baixo, volta ao rolar para cima ── */
  function rolagem(nav) {
    const raiz = document.documentElement;
    let ultimo = 0;   // ler scrollY aqui forçaria um layout no meio da carga
    const aberto = () => raiz.classList.contains('gaveta-aberta') || nav.querySelector('.nav-mais.aberta') || nav.matches(':focus-within');
    addEventListener('scroll', () => {
      const y = scrollY, d = y - ultimo;
      if (y < 90 || aberto()) raiz.classList.remove('nav-recolhida');
      else if (d > 8 && !matchMedia('(max-width: 760px)').matches) raiz.classList.add('nav-recolhida');   // no celular o topo fica
      else if (d < -8) raiz.classList.remove('nav-recolhida');
      if (Math.abs(d) > 8 || y < 90) ultimo = y;
    }, { passive: true });
  }

  /* ── Baixar o app (o site instalado como app) ── */
  let pedidoInstalar = null;
  const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  // O app é coisa de celular: no computador, nada de botão nem aviso.
  const celular = () => matchMedia('(max-width: 900px), (hover: none) and (pointer: coarse)').matches;
  // o navegador só oferece a instalação a quem não tem o app: vale mais que o que ficou lembrado
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedidoInstalar = e; lembrar('gambyte_app_ok', 0); document.documentElement.classList.toggle('app-instalado', instalado()); agendarFaixa(); });
  addEventListener('appinstalled', () => {
    pedidoInstalar = null;
    lembrar('gambyte_app_ok', 1);
    document.documentElement.classList.add('app-instalado');
    fecharComoInstalar();
    fecharFaixa();
    avisoApp('Pronto! O Gambyte está na sua tela inicial.');
  });

  function aparelho() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (ios) return 'ios';
    if (/Android/.test(ua)) return /SamsungBrowser/.test(ua) ? 'samsung' : 'android';
    if (/Firefox\//.test(ua)) return 'firefox-pc';
    if (/Edg\//.test(ua)) return 'edge';
    if (/Safari\//.test(ua) && !/Chrome\//.test(ua)) return 'safari-pc';
    return 'chrome-pc';
  }

  function passos() {
    const i = n => `<span class="app-ic">${svg(n)}</span>`;
    switch (aparelho()) {
      case 'ios': return ['Abra o gambyte.com.br no <strong>Safari</strong>.', `Toque em <strong>Compartilhar</strong> ${i('compartilhar')} na barra de baixo.`, `Escolha <strong>Adicionar à Tela de Início</strong> ${i('somar')} e toque em <strong>Adicionar</strong>.`];
      case 'android': return [`Toque no menu ${i('pontos')} do navegador, no canto de cima.`, 'Escolha <strong>Instalar app</strong> (ou <strong>Adicionar à tela inicial</strong>).', 'Confirme. O ícone do Gambyte aparece junto com seus apps.'];
      case 'samsung': return ['Toque no menu <strong>☰</strong> do navegador, embaixo.', 'Escolha <strong>Adicionar página a</strong> e depois <strong>Tela inicial</strong>.', 'Confirme. O ícone do Gambyte aparece junto com seus apps.'];
      case 'edge': return [`Clique no menu ${i('pontos')} do Edge.`, 'Vá em <strong>Aplicativos</strong> e em <strong>Instalar este site como aplicativo</strong>.', 'Confirme. O Gambyte abre numa janela própria.'];
      case 'firefox-pc': return ['O Firefox no computador não instala sites como app.', 'Abra o <strong>gambyte.com.br</strong> no Chrome ou no Edge.', 'Lá, clique em <strong>Baixar o app</strong> de novo.'];
      case 'safari-pc': return ['No Safari do Mac, abra o menu <strong>Arquivo</strong>.', 'Escolha <strong>Adicionar ao Dock</strong>.', 'Confirme. O Gambyte abre numa janela própria.'];
      default: return [`Clique no ícone de instalar ${i('baixar')} no fim da barra de endereço, ou no menu ${i('pontos')} do navegador.`, 'Escolha <strong>Instalar Gambyte</strong> (ou <strong>Transmitir, salvar e compartilhar → Instalar</strong>).', 'Confirme. O Gambyte abre numa janela própria.'];
    }
  }

  let modalApp = null;
  function fecharComoInstalar() {
    if (!modalApp) return;
    modalApp.remove();
    modalApp = null;
    document.documentElement.classList.remove('app-modal-aberto');
  }
  function mostrarComoInstalar() {
    fecharComoInstalar();
    modalApp = document.createElement('div');
    modalApp.className = 'app-modal-fundo';
    modalApp.innerHTML = `<div class="app-modal" role="dialog" aria-modal="true" aria-labelledby="app-modal-t">
      <button type="button" class="app-modal-x" aria-label="Fechar">${svg('fechar')}</button>
      <img src="/icone-v4-192.png" alt="" width="64" height="64" class="app-modal-icone">
      <h2 id="app-modal-t">Baixar o app do Gambyte</h2>
      <p class="app-modal-sub">Grátis, sem loja e sem ocupar espaço: o Gambyte ganha um ícone na tela e abre em tela cheia, como qualquer app.</p>
      <ol class="app-passos">${passos().map(p => `<li>${p}</li>`).join('')}</ol>
      <button type="button" class="nav-pro app-modal-ok">Entendi</button>
    </div>`;
    document.body.appendChild(modalApp);
    document.documentElement.classList.add('app-modal-aberto');
    const fechar = () => fecharComoInstalar();
    modalApp.addEventListener('click', e => { if (e.target === modalApp || e.target.closest('.app-modal-x,.app-modal-ok')) fechar(); });
    modalApp.querySelector('.app-modal-ok').focus({ preventScroll: true });
  }

  function avisoApp(msg) {
    const t = document.createElement('div');
    t.className = 'app-aviso';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }

  /* Faixa "Instalar": no celular (quando dá para instalar) e no fim de uma
     análise. Fechou no X, some por uns dias (lembrado no aparelho). */
  const DIA = 864e5;
  const lembrar = (k, v) => { try { if (v === undefined) return +localStorage.getItem(k) || 0; localStorage.setItem(k, String(v)); } catch (e) { return 0; } };
  let faixa = null, faixaAgendada = false;
  function fecharFaixa(chave) {
    if (!faixa) return;
    if (chave) lembrar(chave, Date.now());
    faixa.remove();
    faixa = null;
    document.body.classList.remove('com-faixa-app');
  }
  // Nunca por cima do tabuleiro: com um tabuleiro na tela, espera a pessoa
  // rolar para longe dele.
  const naTela = () => [...document.querySelectorAll('#board-wrapper, .pz-tab, .jg-tab')].some(t => { const r = t.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight; });
  let esperandoFaixa = false;
  function mostrarFaixa(titulo, texto, chave, agora) {
    // um aviso por vez: a do Puzzle do dia já ocupa o alto da tela
    if (instalado() || faixa || document.querySelector('.app-modal,.pzd-faixa')) return;
    // tela de app do celular: a faixa fica no lugar do título, fora do tabuleiro e dos botões (css/tela-app.css)
    if (naTela() && !(agora && document.documentElement.classList.contains('ta-on'))) {
      if (esperandoFaixa) return;
      esperandoFaixa = true;
      const tentar = () => { if (naTela()) return; removeEventListener('scroll', tentar); esperandoFaixa = false; mostrarFaixa(titulo, texto, chave); };
      addEventListener('scroll', tentar, { passive: true });
      return;
    }
    // Celular: texto curto para caber em duas linhas.
    if (matchMedia('(max-width: 520px)').matches) { titulo = titulo.curto || titulo; texto = 'Tela cheia, sem barras'; }
    faixa = document.createElement('div');
    faixa.className = 'app-faixa';
    faixa.setAttribute('role', 'complementary');
    faixa.setAttribute('aria-label', 'Baixar o app do Gambyte');
    faixa.innerHTML = `<img src="/icone-v4-192.png" alt="" width="44" height="44"><div class="app-faixa-texto"><strong>${titulo}</strong><span>${texto}</span></div><button type="button" class="app-faixa-btn" data-instalar>Instalar</button><button type="button" class="app-faixa-x" aria-label="Agora não">${svg('fechar')}</button>`;
    faixa.querySelector('.app-faixa-x').addEventListener('click', () => fecharFaixa(chave));
    faixa.querySelector('.app-faixa-btn').addEventListener('click', () => { lembrar(chave, Date.now()); setTimeout(() => fecharFaixa(), 0); });
    document.body.appendChild(faixa);
    document.body.classList.add('com-faixa-app');
  }
  // Celular: uma vez por visita, alguns segundos depois de abrir, e só onde
  // a instalação funciona (navegador liberou ou é iPhone/iPad).
  function agendarFaixa() {
    if (!celular()) return;
    if (faixaAgendada || instalado() || !matchMedia('(max-width: 900px)').matches) return;
    if (!pedidoInstalar && aparelho() !== 'ios') return;
    if (Date.now() - ultimaFaixa() < 14 * DIA) return;
    faixaAgendada = true;
    setTimeout(() => mostrarFaixa(Object.assign(new String('Gambyte no seu celular'), { curto: 'Baixe o app' }), 'Grátis, ícone na tela e abre em tela cheia.', 'gambyte_app_faixa'), 4000);
  }
  // Fechou uma das duas faixas, as duas descansam.
  const ultimaFaixa = () => Math.max(lembrar('gambyte_app_faixa'), lembrar('gambyte_app_fim'));
  // Fim de uma análise, de um puzzle ou de uma partida: o momento em que o app faz mais sentido.
  for (const fim of ['gambyte:analise-concluida', 'gambyte-puzzles-contou', 'gambyte:partida-fechada']) addEventListener(fim, () => {
    if (!celular() || instalado() || (!pedidoInstalar && aparelho() !== 'ios')) return;
    if (Date.now() - ultimaFaixa() < 7 * DIA) return;
    setTimeout(() => mostrarFaixa(Object.assign(new String('O Gambyte também é app'), { curto: 'Baixe o app' }), 'Instale grátis: abre em tela cheia, sem as barras do navegador.', 'gambyte_app_fim', true), 1500);
  });

  async function instalar() {
    fecharGaveta();
    if (instalado()) { avisoApp('Você já está usando o app do Gambyte.'); return; }
    if (pedidoInstalar) {
      const p = pedidoInstalar;
      pedidoInstalar = null;
      try { await p.prompt(); await p.userChoice; } catch (e) { mostrarComoInstalar(); }
      return;
    }
    mostrarComoInstalar();
  }

  function montarInstalar() {
    if (instalado() || lembrar('gambyte_app_ok')) document.documentElement.classList.add('app-instalado');
    // Rodapé: mais um lugar para achar o app.
    const rodape = document.querySelector('.info-footer nav');
    if (celular() && rodape && !rodape.querySelector('[data-instalar]')) rodape.insertAdjacentHTML('beforeend', '<button type="button" class="rodape-app" data-instalar>Baixar o app</button>');
    // PC: botão de baixar ao lado da conta, na barra de cima.
    const nav = document.querySelector('body > .info-nav'), lado = nav && nav.querySelector('.info-nav-side');
    if (celular() && lado && !nav.querySelector('.nav-app-btn')) lado.insertAdjacentHTML('beforebegin', `<button type="button" class="nav-app-btn" data-instalar title="Baixar o app do Gambyte">${svg('baixar')}<span>Baixar app</span></button>`);
    agendarFaixa();
    document.addEventListener('click', e => { if (e.target.closest('[data-instalar]')) { e.preventDefault(); instalar(); } });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && modalApp) fecharComoInstalar(); });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
    }
  }

  function montar() {
    const nav = document.querySelector('body > .info-nav');
    const links = nav && nav.querySelector('.info-links');
    if (!nav || !links || nav.dataset.montada) return;
    nav.dataset.montada = '1';
    // Logo desenhada na hora (sem esperar a imagem carregar depois do texto)
    const marca = nav.querySelector('.info-brand img[src*="logo.png"]');
    if (marca) marca.outerHTML = LOGO;
    // Páginas de artigo: "Aprender" fica marcado como atual.
    if (!links.querySelector('[aria-current]') && atual) {
      for (const a of links.querySelectorAll(':scope > a')) if (idDe(new URL(a.href, location.href).pathname) === atual) { a.setAttribute('aria-current', 'page'); break; }
    }
    // Nomes curtos no PC quando falta espaço (o resto some abaixo de 1280 px):
    // "Analisar partida" → "Analisar", "Guia de análise" → "Guia"...
    const CURTO = { analisar: ['Analisar', ' partida'], 'como-usar': ['Guia', ' de análise'] };
    for (const a of links.querySelectorAll(':scope > a')) {
      const c = CURTO[idDe(new URL(a.href, location.href).pathname)];
      if (c && a.textContent.trim() === c[0] + c[1]) a.innerHTML = `${c[0]}<span class="nav-longo">${c[1]}</span>`;
    }
    // "Jogar contra o bot" logo depois de "Analisar partida", em todas as páginas.
    if (!links.querySelector('a[href="/jogar"],a[href="jogar"],a[href="../jogar"]')) {
      const primeiro = links.querySelector(':scope > a');
      const a = document.createElement('a');
      a.href = '/jogar'; a.innerHTML = 'Jogar<span class="nav-longo"> contra o bot</span>';
      if (atual === 'jogar') a.setAttribute('aria-current', 'page');
      if (primeiro) primeiro.after(a); else links.prepend(a);
    }
    // "Seu DNA" (retrato de todas as partidas analisadas) depois de "Jogar".
    if (!links.querySelector('a[href="/dna"],a[href="dna"],a[href="../dna"]')) {
      const jogar = links.querySelector('a[href="/jogar"],a[href="jogar"],a[href="../jogar"]');
      const a = document.createElement('a');
      a.href = '/dna'; a.innerHTML = 'DNA';
      if (atual === 'dna') a.setAttribute('aria-current', 'page');
      if (jogar) jogar.after(a); else links.append(a);
    }
    // "Puzzles" logo antes de "Jogar".
    if (!links.querySelector('a[href="/puzzles"],a[href="puzzles"],a[href="../puzzles"]')) {
      const jogar = links.querySelector('a[href="/jogar"],a[href="jogar"],a[href="../jogar"]');
      const a = document.createElement('a');
      a.href = '/puzzles'; a.textContent = 'Puzzles';
      if (atual === 'puzzles') a.setAttribute('aria-current', 'page');
      if (jogar) jogar.before(a); else links.append(a);
    }
    // Ícone pequeno em cada página da barra (os do "Mais" entram em montarMais).
    for (const a of links.querySelectorAll(':scope > a')) {
      const id = idDe(new URL(a.href, location.href).pathname);
      const p = PAGINAS.find(x => x.id === id);
      if (p && !p.mais && IC[id] && !a.querySelector('svg')) a.insertAdjacentHTML('afterbegin', svg(id));
    }
    links.addEventListener('click', noTopoSeForAqui);
    montarMais(links);
    // Destaque do item atual: uma pílula própria, que desliza de uma página
    // para a outra na troca (view-transition-name em site-info.css).
    const ativo = links.querySelector(':scope > a[aria-current="page"]') || links.querySelector('.nav-mais.tem-atual .nav-mais-btn');
    if (ativo && !ativo.querySelector('.nav-pilula')) ativo.insertAdjacentHTML('afterbegin', '<span class="nav-pilula" aria-hidden="true"></span>');
    montarTopoApp(nav);
    montarGaveta(nav);
    montarAbas();
    pintarPonto();
    rolagem(nav);
  }

  // Logo do Pro embutida (não <img>): uma imagem recém-posta fica vazia até decodificar e pisca a cada troca de página.
  const LOGO_PRO = "<svg width=\"20\" height=\"20\" role=\"img\" aria-label=\"Gambyte Pro\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 64\"><defs><filter id=\"gpro-n\" x=\"-40%\" y=\"-40%\" width=\"180%\" height=\"180%\" color-interpolation-filters=\"sRGB\"><feGaussianBlur in=\"SourceAlpha\" stdDeviation=\"2.4\" result=\"b\"/><feFlood flood-color=\"#ff5c86\" flood-opacity=\".8\"/><feComposite in2=\"b\" operator=\"in\" result=\"g\"/><feMerge><feMergeNode in=\"g\"/><feMergeNode in=\"SourceGraphic\"/></feMerge></filter></defs><g transform=\"translate(32 32) scale(0.86) translate(-32 -32)\" filter=\"url(#gpro-n)\" fill=\"none\" stroke=\"#ffd9d2\" stroke-linecap=\"round\"><circle cx=\"32\" cy=\"32\" r=\"22\" stroke-width=\"2.6\"/><g stroke-width=\"1.4\"><path d=\"M32 25L32 11\"/><path d=\"M32 39L32 53\"/><path d=\"M25 32L11 32\"/><path d=\"M39 32L53 32\"/></g><g stroke-width=\"3.6\"><path d=\"M32 17L32 3\"/><path d=\"M32 47L32 61\"/><path d=\"M17 32L3 32\"/><path d=\"M47 32L61 32\"/></g><circle cx=\"32\" cy=\"32\" r=\"2.4\" fill=\"#ffd9d2\" stroke=\"none\"/></g></svg>";
  window.GambyteLogoPro = LOGO_PRO;

  /* Sequência de dias de treino: puzzle do dia, puzzles, Suas posições ou
     aberturas contam o dia. No aparelho em gambyte_sequencia {u: último dia
     'AAAA-MM-DD', n, rec, esc: escudos}; com conta, também no Supabase
     (js/modules/sequencia-nuvem.js). O dia vira à meia-noite de Brasília
     (UTC-3, sem horário de verão). A cada 7 dias seguidos vem 1 escudo (até 2),
     gasto sozinho num dia pulado. Na barra: chama + dias, que abre o painel
     dos selos (js/modules/sequencia-selos.js). */
  const SEQ = 'gambyte_sequencia';
  const diaBR = (t = Date.now()) => new Date(t - 3 * 36e5).toISOString().slice(0, 10);
  function lerSeq() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SEQ) || 'null'); } catch (e) { /* sem armazenamento */ }
    return s && typeof s.n === 'number' && typeof s.u === 'string' ? s : { u: '', n: 0, rec: 0 };
  }
  // A sequência hoje: cada dia pulado desde o último treino gasta um escudo; faltou escudo, zera.
  function atualSeq(s = lerSeq()) {
    const pulou = s.u ? Math.max(0, Math.round((Date.parse(diaBR()) - Date.parse(s.u)) / 864e5) - 1) : 0;
    return !s.u || pulou > (s.esc || 0) ? { n: 0, esc: 0 } : { n: s.n, esc: (s.esc || 0) - pulou };
  }
  function selos(f) {
    if (window.SeloSeq) { f(window.SeloSeq); return; }
    let sc = document.querySelector('script[src*="sequencia-selos.js"]');
    if (!sc) { sc = document.createElement('script'); sc.src = '/js/modules/sequencia-selos.js?v=4'; document.head.appendChild(sc); }
    sc.addEventListener('load', () => f(window.SeloSeq));
  }
  document.addEventListener('click', e => { if (e.target.closest('.nav-seq')) selos(m => m.abrir()); });
  function gravarSeq(s) {
    try { localStorage.setItem(SEQ, JSON.stringify(s)); } catch (e) { /* sem armazenamento */ }
    pintarSeq();
    dispatchEvent(new Event('gambyte-seq'));
  }
  function marcarSeq() {
    const s = lerSeq(), hoje = diaBR();
    if (s.u === hoje) return;
    const a = atualSeq(s), antes = s.rec || 0;
    s.n = a.n + 1;
    s.esc = s.n % 7 === 0 ? Math.min(2, a.esc + 1) : a.esc;
    s.u = hoje; s.rec = Math.max(antes, s.n);
    gravarSeq(s);
    if (s.rec > antes) selos(m => m.ganhou(antes, s.rec));
  }
  function seqHTML() {
    const s = lerSeq(), n = atualSeq(s).n, t = `Sequência de ${n} ${n === 1 ? 'dia' : 'dias'} e selos`;
    return `<button type="button" class="nav-seq${s.u === diaBR() ? ' feito' : ''}" title="${t}" aria-label="${t}">${svg('chama')}${n ? `<b>${n}</b>` : ''}</button>`;
  }
  function pintarSeq() { document.querySelectorAll('.info-nav-side .nav-seq').forEach(a => { a.outerHTML = seqHTML(); }); }
  // Pontinho verde no item Puzzles (barra do PC e abas do celular) enquanto o
  // puzzle do dia não foi feito. Só lê o aparelho: gambyte_pz_dia[:conta] {d, fim} (js/pages/puzzles.js).
  function diaFeito() {
    const sd = lerSeq().dia;   // feito em qualquer aparelho da conta (sequencia-nuvem.js)
    if (sd && sd.d === diaBR()) return true;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!/^gambyte_pz_dia(:|$)/.test(k)) continue;
        const v = JSON.parse(localStorage.getItem(k) || 'null');
        if (v && v.fim && v.d === diaBR()) { if (v.id) marcarDia(v.id); return true; }   // feito antes de ir para a conta: leva agora
      }
    } catch (e) { /* sem armazenamento */ }
    return false;
  }
  function pintarPonto() {
    const novo = !diaFeito();
    document.querySelectorAll('.info-links > a[href$="puzzles"], .nav-abas > a[href$="puzzles"]').forEach(a => a.classList.toggle('pz-novo', novo));
  }
  addEventListener('gambyte-pz-dia', pintarPonto);
  addEventListener('storage', e => { if (e.key && e.key.startsWith('gambyte_pz_dia')) pintarPonto(); });
  // Puzzle do dia feito hoje: vai junto da sequência para a conta, e os outros aparelhos sabem
  function marcarDia(id) {
    const s = lerSeq();
    if (s.dia && s.dia.d === diaBR() && s.dia.id === id) return;
    s.dia = { d: diaBR(), id };
    gravarSeq(s);
  }
  window.GambyteSeq = { ler: lerSeq, gravar: gravarSeq, marcar: marcarSeq, marcarDia, viva: () => atualSeq().n, escudos: () => atualSeq().esc, dia: diaBR };
  ['gambyte-puzzles-contou', 'gambyte-aberturas-contou', 'gambyte-treinou'].forEach(ev => addEventListener(ev, marcarSeq));
  addEventListener('storage', e => { if (e.key === SEQ) pintarSeq(); });
  // Estilo do selo aqui mesmo: pronto na primeira pintura, sem mexer na versão do site-info.css.
  if (!document.getElementById('nav-seq-css')) {
    const st = document.createElement('style');
    st.id = 'nav-seq-css';
    st.textContent = '.nav-seq{border:0;background:none;cursor:pointer;display:inline-flex;align-items:center;gap:4px;min-height:38px;padding:0 9px;border-radius:10px;color:#8d8487!important;font:600 14px/1 Outfit,system-ui,sans-serif;text-decoration:none!important;transition:color .18s}'
      + '.nav-seq svg{width:18px;height:18px}.nav-seq.feito{color:#e0637f!important}.nav-seq.feito svg{fill:#e0637f66}.nav-seq:hover{color:#fecac4!important}'
      + '.nav-seq:focus-visible{outline:2px solid #fecac4;outline-offset:3px}@media(max-width:900px){.nav-seq{min-height:40px;padding:0 6px}}'
      // !important: a barra já usa o ::after dos links (o traço do item atual)
      + '.info-links>a.pz-novo,.nav-abas>a.pz-novo{position:relative}.info-links>a.pz-novo::after,.nav-abas>a.pz-novo::after{content:""!important;display:block!important;position:absolute!important;width:6px!important;height:6px!important;border-radius:50%!important;background:#f6c3bd!important;opacity:1!important;transform:none!important;bottom:auto!important;pointer-events:none}'
      + '.info-links>a.pz-novo::after{top:7px!important;right:5px!important;left:auto!important}.nav-abas>a.pz-novo::after{top:5px!important;left:calc(50% + 14px)!important;right:auto!important}';
    document.head.appendChild(st);
  }
  // Com conta: a sequência também vai para a conta, depois que a página está pronta.
  function carregarSeqNuvem() {
    if (!lerConta().logado || document.querySelector('script[src^="/js/modules/sequencia-nuvem.js"]')) return;
    const sc = document.createElement('script'); sc.src = '/js/modules/sequencia-nuvem.js?v=2'; sc.defer = true; document.head.appendChild(sc);
  }

  // Perfil no canto do cabeçalho, igual em todas as páginas: quem está logado
  // vê o próprio perfil; quem não está, "Entrar". Quem não é Pro vê também o
  // bispo neon, desenhado aqui mesmo: como imagem à parte, piscava a cada página.
  function perfil() {
    // a barra e a cópia no topo das telas de app (js/tela-app.js)
    for (const lado of document.querySelectorAll('body > .info-nav > .info-nav-side, .ta-lado > .info-nav-side')) perfilEm(lado);
  }
  function perfilEm(lado) {
    const c = lerConta();
    const pro = `<a class="nav-pro so-logo" href="/gambyte-premium" title="Gambyte Pro">${LOGO_PRO}</a>`;
    if (!c.logado) {
      lado.innerHTML = seqHTML() + `<a class="nav-entrar" href="/gambyte-login.html">Entrar</a>` + pro;
      return;
    }
    lado.innerHTML = seqHTML() + (c.pro ? '' : pro) + `<a class="perfil-chip" href="/gambyte-login.html" title="Minha conta">` +
      ini(c) +
      `<span class="perfil-nome">${esc(c.nome)}</span>` +
      (c.pro ? '<span class="perfil-pro" title="Gambyte Pro">' + LOGO_PRO + '</span>' : '') + '</a>';
    semFoto(lado, c);
  }

  // Feedback do site (botão no canto), em todas as páginas.
  // Sons dos lances (só nas páginas com tabuleiro).
  function carregarSons() {
    if (window.Sons || document.querySelector('script[src^="/js/modules/sons.js"]')) return;
    if (!document.querySelector('script[src*="board-ui.js"],script[src*="puzzles-motor.js"]')) return;
    for (const src of ['/js/modules/sons.js?v=15', '/js/modules/promocao.js?v=3']) { const sc = document.createElement('script'); sc.src = src; document.head.appendChild(sc); }
  }

  function carregarFeedback() {
    if (document.querySelector('script[src^="/feedback.js"]')) return;
    const sc = document.createElement('script'); sc.src = '/feedback.js?v=7'; sc.defer = true; document.head.appendChild(sc);
  }

  // Estatísticas próprias (migração 0018; descritas em privacidade.html).
  const MEDIR_LIGADO = true;
  function carregarMedir() {
    if (!MEDIR_LIGADO) return;
    const sc = document.createElement('script'); sc.src = '/js/modules/medir.js?v=2'; sc.defer = true; document.head.appendChild(sc);
  }

  // Fundo vivo: luz atrás das caixas e lanterna do mouse na grade (fundo-vivo.js)
  function carregarFundo() {
    if (document.querySelector('script[src^="/fundo-vivo.js"]')) return;
    const sc = document.createElement('script'); sc.src = '/fundo-vivo.js?v=3'; sc.defer = true; document.head.appendChild(sc);
  }

  // O canto da conta acompanha a sessão: entrar pelo link do e-mail, sair,
  // trocar de conta ou o plano mudar, nesta aba ou em outra.
  let ultimoPerfil = '';
  function atualizarPerfil() {
    const c = lerConta(), chave = JSON.stringify(c);
    if (chave === ultimoPerfil) return;
    ultimoPerfil = chave;
    perfil();
    if (document.documentElement.classList.contains('gaveta-aberta')) preencherGaveta();
  }
  function seguirConta() {
    ultimoPerfil = JSON.stringify(lerConta());
    try { if (typeof AuthSystem !== 'undefined' && AuthSystem.onChange) AuthSystem.onChange(() => setTimeout(atualizarPerfil, 0)); } catch (e) { /* ok */ }
    addEventListener('storage', e => { if (!e.key || e.key === 'gambyte_perfil' || /^sb-.*-auth-token$/.test(e.key)) atualizarPerfil(); });
    addEventListener('pageshow', e => { if (e.persisted) atualizarPerfil(); });
  }

  // Teclado: primeiro Tab mostra "Pular para o conteúdo", que leva direto ao conteúdo da página.
  function montarPular() {
    if (document.querySelector('.pular-conteudo')) return;
    const alvo = document.querySelector('main, #conteudo, .container');
    if (!alvo) return;
    if (!alvo.id) alvo.id = 'conteudo';
    if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
    const a = document.createElement('a');
    a.className = 'pular-conteudo';
    a.href = '#' + alvo.id;
    a.textContent = 'Pular para o conteúdo';
    a.addEventListener('click', e => { e.preventDefault(); alvo.focus({ preventScroll: true }); alvo.scrollIntoView({ block: 'start' }); });
    document.body.prepend(a);
  }

  // Troca de página (site-info.css): link do próprio site faz o conteúdo
  // sair para o lado antes de ir. Qualquer coisa fora do comum (outra aba,
  // download, outro site, âncora, script da página que já cuidou do clique)
  // segue normal. Se a ida não acontecer, a página volta sozinha.
  // Lugar de uma página na barra, da esquerda para a direita (Pro e a conta ficam no fim).
  function posicao(caminho) {
    if (/gambyte-login/.test(caminho)) return 99;
    const id = idDe(caminho);
    return id === 'pro' ? 98 : PAGINAS.findIndex(p => p.id === id);
  }

  function trocaDePagina() {
    const raiz = document.documentElement;
    const tirar = () => raiz.classList.remove('pg-saindo');
    addEventListener('pageshow', tirar);
    // Na janela: roda depois dos cliques da própria página (que podem cancelar).
    addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-feedback')) return;
      let u;
      try { u = new URL(a.href, location.href); } catch (er) { return; }
      if (u.origin !== location.origin || /\.(pgn|pdf|png|jpe?g|webp|svg|zip|json|txt|webmanifest)$/i.test(u.pathname)) return;
      if (u.pathname === location.pathname && u.search === location.search) return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      e.preventDefault();
      // Sentido pela ordem do menu: item à esquerda → a página sai para a direita
      // e a próxima entra pela esquerda (a próxima lê isso em sessionStorage).
      const de = posicao(location.pathname), para = posicao(u.pathname);
      const volta = de >= 0 && para >= 0 && para < de;
      raiz.classList.toggle('pg-volta', volta);
      try { if (volta) sessionStorage.setItem('gambyte_pg_volta', '1'); else sessionStorage.removeItem('gambyte_pg_volta'); } catch (er) { /* ok */ }
      raiz.classList.add('pg-saindo');
      setTimeout(() => window.GambyteIr(u.href), 140);
      setTimeout(tirar, 2500);
    });
  }

  function iniciar() { montarPular(); montar(); perfil(); seguirConta(); montarInstalar(); carregarFeedback(); carregarFundo(); trocaDePagina(); carregarSons(); carregarMedir();
    if (document.readyState === 'complete') setTimeout(carregarSeqNuvem, 1500); else addEventListener('load', () => setTimeout(carregarSeqNuvem, 1500));
  }
  // O menu.js vem logo depois do </nav>: a barra fica pronta antes da primeira pintura.
  if (document.querySelector('body > .info-nav')) { montar(); perfil(); }
  // Veio de um item à direita no menu: entra pela esquerda (antes da primeira pintura).
  try { if (sessionStorage.getItem('gambyte_pg_volta')) { sessionStorage.removeItem('gambyte_pg_volta'); document.documentElement.classList.add('pg-volta'); } } catch (e) { /* ok */ }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
