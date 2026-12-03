/* Aprender xadrez: o que deixa os guias com cara de app.
   - Índice: progresso de leitura (guardado só neste aparelho), "continuar
     de onde parou" e quantos guias de cada tema já foram lidos.
   - Artigo: barra de leitura no topo, sumário flutuante, diagramas que
     passam os lances com ◀ ▶ e "marcar como lido".
   Todo o texto já está no HTML; isto só acrescenta os controles. */
(function () {
  const CHAVE = 'gambyte_aprender';
  function ler() {
    try { const d = JSON.parse(localStorage.getItem(CHAVE) || '{}'); return d && typeof d === 'object' ? d : {}; }
    catch (e) { return {}; }
  }
  const estado = ler();
  if (!estado.lidos || typeof estado.lidos !== 'object') estado.lidos = {};
  function gravar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* sem armazenamento */ } }

  const IC = {
    lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    fechar: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    inicio: '<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>',
    ant: '<path d="m15 18-6-6 6-6"/>',
    prox: '<path d="m9 18 6-6-6-6"/>',
    fim: '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
  };
  const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
  const suave = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

  function aviso(msg) {
    document.querySelectorAll('.app-aviso.ap-av').forEach(a => a.remove());
    const t = document.createElement('div');
    t.className = 'app-aviso ap-av';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  /* ══ Índice ══════════════════════════════════════════════════════ */
  function indice() {
    const cartoes = [...document.querySelectorAll('.ap-hub .ap-sec .ap-card[data-slug]')];
    const slugs = [...new Set(cartoes.map(c => c.dataset.slug))];
    const lido = s => !!estado.lidos[s];
    cartoes.forEach(c => c.classList.toggle('lido', lido(c.dataset.slug)));
    // temas
    document.querySelectorAll('.ap-tema[data-cat]').forEach(t => {
      const doTema = [...new Set(cartoes.filter(c => c.closest(`.ap-sec[data-cat="${t.dataset.cat}"]`)).map(c => c.dataset.slug))];
      const n = doTema.filter(lido).length, tot = doTema.length;
      const rot = t.querySelector('.ap-tema-n');
      if (n) rot.textContent = n === tot ? `${tot} de ${tot} lidos` : `${n} de ${tot} lidos`;
      t.querySelector('.ap-tema-barra span').style.width = tot ? `${(n / tot) * 100}%` : '0';
      t.classList.toggle('completo', tot > 0 && n === tot);
    });
    // progresso geral
    const caixa = document.querySelector('.ap-prog');
    if (!caixa) return;
    const total = slugs.length, feitos = slugs.filter(lido).length, pct = total ? Math.round((feitos / total) * 100) : 0;
    caixa.querySelector('.ap-prog-arco').setAttribute('stroke-dasharray', `${pct} 100`);
    caixa.querySelector('.ap-prog-pct').textContent = pct + '%';
    const txt = caixa.querySelector('.ap-prog-txt'), btn = caixa.querySelector('.ap-prog-btn');
    const titulo = s => { const c = cartoes.find(x => x.dataset.slug === s); return c ? c.querySelector('strong').textContent : ''; };
    if (feitos) txt.textContent = feitos === total ? `Você leu os ${total} guias. Que tal rever um deles?` : `${feitos} de ${total} guias lidos. Continue de onde parou.`;
    let alvo = null, rotulo = '';
    if (estado.ultimo && slugs.includes(estado.ultimo) && !lido(estado.ultimo)) { alvo = estado.ultimo; rotulo = 'Continuar: '; }
    else if (feitos) { alvo = slugs.find(s => !lido(s)); rotulo = 'Próximo: '; }
    if (alvo) { btn.href = '/aprender/' + alvo; btn.textContent = rotulo + titulo(alvo); }
    else if (feitos === total && total) { btn.href = '/aprender/glossario'; btn.textContent = 'Revisar com o glossário'; }
  }

  /* ══ Artigo ══════════════════════════════════════════════════════ */
  function artigo() {
    const slug = document.body.dataset.slug;
    const corpo = document.querySelector('.ap-corpo');
    if (!slug || !corpo) return;
    estado.ultimo = slug;
    gravar();

    /* Barra de leitura no topo */
    const barra = document.createElement('div');
    barra.className = 'ap-barra';
    barra.setAttribute('aria-hidden', 'true');
    barra.innerHTML = '<span></span>';
    document.body.appendChild(barra);
    const fio = barra.firstChild;
    const progresso = () => {
      const r = corpo.getBoundingClientRect();
      const total = r.height - innerHeight * 0.6;
      return Math.min(1, Math.max(0, total > 0 ? (-r.top + innerHeight * 0.4) / total : 1));
    };

    /* Marcar como lido */
    const btnLido = document.querySelector('[data-lido]');
    let desmarcou = false;
    function pintarLido() {
      if (!btnLido) return;
      const sim = !!estado.lidos[slug];
      btnLido.hidden = false;
      btnLido.classList.toggle('on', sim);
      btnLido.setAttribute('aria-pressed', String(sim));
      btnLido.querySelector('span').textContent = sim ? 'Lido' : 'Marcar como lido';
    }
    function marcar(sim, avisar) {
      if (sim) estado.lidos[slug] = Date.now(); else delete estado.lidos[slug];
      gravar();
      pintarLido();
      if (avisar) aviso(sim ? 'Guia marcado como lido.' : 'Marcação de lido removida.');
    }
    pintarLido();
    btnLido?.addEventListener('click', () => { const sim = !estado.lidos[slug]; if (!sim) desmarcou = true; marcar(sim, true); });
    const fim = document.querySelector('.ap-fim');
    if (fim && 'IntersectionObserver' in window) {
      const obs = new IntersectionObserver(es => {
        if (es.some(e => e.isIntersecting) && !estado.lidos[slug] && !desmarcou) { marcar(true, true); obs.disconnect(); }
      });
      obs.observe(fim);
    }

    sumario(progresso);
    addEventListener('scroll', () => { fio.style.transform = `scaleX(${progresso()})`; }, { passive: true });
    fio.style.transform = `scaleX(${progresso()})`;

    document.querySelectorAll('.tab-fig[data-passos]').forEach(diagramaVivo);
  }

  /* Sumário flutuante: botão que abre a lista de seções */
  function sumario(progresso) {
    const toc = document.querySelector('.ap-toc');
    const titulos = [...document.querySelectorAll('.ap-corpo h2[id]')];
    if (!toc || titulos.length < 3) return;
    const itens = titulos;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ap-sum-btn';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.innerHTML = `${svg('lista')}<span>Sumário</span><small class="ap-sum-n"></small>`;
    const fundo = document.createElement('div');
    fundo.className = 'ap-folha-fundo';
    const folha = document.createElement('div');
    folha.className = 'ap-folha';
    folha.id = 'ap-folha';
    folha.setAttribute('role', 'dialog');
    folha.setAttribute('aria-modal', 'true');
    folha.setAttribute('aria-labelledby', 'ap-folha-t');
    folha.innerHTML = `<div class="ap-folha-alca" aria-hidden="true"></div><div class="ap-folha-topo"><div><strong id="ap-folha-t">Neste artigo</strong><small class="ap-folha-pct"></small></div><button type="button" class="ap-folha-x" aria-label="Fechar o sumário">${svg('fechar')}</button></div>`
      + `<ol class="ap-folha-lista">${itens.map((h, n) => `<li><a href="#${h.id}"><span class="ap-folha-num">${n + 1}</span><span>${h.textContent}</span></a></li>`).join('')}</ol>`;
    btn.setAttribute('aria-controls', folha.id);
    document.body.append(btn, fundo, folha);
    const links = [...folha.querySelectorAll('a')];

    const atual = () => { let k = -1; for (let n = 0; n < itens.length; n++) if (itens[n].getBoundingClientRect().top < innerHeight * 0.35) k = n; return k; };
    function pintar() {
      const k = atual();
      links.forEach((a, n) => { a.classList.toggle('atual', n === k); if (n === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      btn.querySelector('.ap-sum-n').textContent = k >= 0 && k < titulos.length ? `${k + 1}/${titulos.length}` : '';
      folha.querySelector('.ap-folha-pct').textContent = `${Math.round(progresso() * 100)}% lido`;
      const visivel = toc.getBoundingClientRect().bottom < 0;
      btn.classList.toggle('vis', visivel);
    }
    const raiz = document.documentElement;
    function abrir() {
      pintar();
      raiz.classList.add('ap-folha-aberta');
      btn.setAttribute('aria-expanded', 'true');
      const a = folha.querySelector('a.atual') || links[0];
      a.scrollIntoView({ block: 'nearest' });
      folha.querySelector('.ap-folha-x').focus({ preventScroll: true });
    }
    function fechar(volta) {
      if (!raiz.classList.contains('ap-folha-aberta')) return;
      raiz.classList.remove('ap-folha-aberta');
      btn.setAttribute('aria-expanded', 'false');
      if (volta) btn.focus({ preventScroll: true });
    }
    btn.addEventListener('click', abrir);
    fundo.addEventListener('click', () => fechar(true));
    folha.querySelector('.ap-folha-x').addEventListener('click', () => fechar(true));
    folha.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      e.preventDefault();
      fechar(false);
      const alvo = document.getElementById(a.getAttribute('href').slice(1));
      if (alvo) { alvo.scrollIntoView({ behavior: suave(), block: 'start' }); history.replaceState(null, '', a.getAttribute('href')); }
    });
    document.addEventListener('keydown', e => {
      if (!raiz.classList.contains('ap-folha-aberta')) return;
      if (e.key === 'Escape') { e.preventDefault(); fechar(true); }
      if (e.key === 'Tab') {
        const f = [...folha.querySelectorAll('a,button')], i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    // arrastar a folha para baixo fecha (celular)
    let y0 = null;
    folha.addEventListener('touchstart', e => { y0 = folha.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    folha.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 80) fechar(true); y0 = null; }, { passive: true });
    let pedido = 0;
    addEventListener('scroll', () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; pintar(); }); }, { passive: true });
    pintar();
  }

  /* Diagrama que passa os lances: ◀ ▶, toque no tabuleiro, teclas ← → */
  const NOMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  function tabuleiroDe(fen) {
    const casas = [];
    for (const fil of fen.split(' ')[0].split('/')) for (const ch of fil) {
      if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) casas.push('');
      else casas.push(ch);
    }
    return casas;
  }
  function diagramaVivo(fig) {
    let dados;
    try { dados = JSON.parse(fig.dataset.passos); } catch (e) { return; }
    const fens = dados.f, lances = dados.l, ini = dados.i, ult = fens.length - 1;
    if (!Array.isArray(fens) || fens.length < 2) return;
    const tab = fig.querySelector('.tab'), cel = [...tab.children];
    const marcasOriginais = cel.map(c => c.classList.contains('m'));
    const abrir = fig.querySelector('.tab-abrir');
    const vez = fig.querySelector('.tab-vez');
    const ctrl = document.createElement('div');
    ctrl.className = 'tab-ctrl';
    ctrl.innerHTML = `<button type="button" data-ir="inicio" aria-label="Voltar ao início">${svg('inicio')}</button>`
      + `<button type="button" data-ir="ant" aria-label="Lance anterior">${svg('ant')}</button>`
      + `<span class="tab-lance" aria-live="polite"></span>`
      + `<button type="button" data-ir="prox" aria-label="Próximo lance">${svg('prox')}</button>`
      + `<button type="button" data-ir="fim" aria-label="Ir ao último lance">${svg('fim')}</button>`;
    fig.querySelector('.tab-acoes').prepend(ctrl);
    fig.classList.add('vivo');
    tab.setAttribute('title', 'Toque para ver o próximo lance');
    const rot = ctrl.querySelector('.tab-lance');
    let i = ini, exibido = null;

    function mostrar(n) {
      i = Math.max(0, Math.min(ult, n));
      const agora = tabuleiroDe(fens[i]), antes = i > 0 ? tabuleiroDe(fens[i - 1]) : null;
      const anterior = exibido, imgsAntes = cel.map(c => c.querySelector('img'));
      exibido = agora;
      cel.forEach((c, k) => {
        const p = agora[k];
        let img = c.querySelector('img');
        if (p) {
          const src = `/pieces/${NOMES[p.toLowerCase()]}-${p === p.toUpperCase() ? 'w' : 'b'}.svg`;
          if (!img) { img = document.createElement('img'); img.alt = ''; img.width = 60; img.height = 60; img.decoding = 'async'; c.appendChild(img); }
          if (img.getAttribute('src') !== src) img.setAttribute('src', src);
        } else if (img) img.remove();
        c.classList.toggle('m', i === ini && marcasOriginais[k]);
        c.classList.toggle('u', !!antes && antes[k] !== p);
      });
      const brancas = fens[i].split(' ')[1] === 'w';
      if (vez) { vez.classList.toggle('vb', brancas); vez.classList.toggle('vp', !brancas); vez.textContent = brancas ? 'Jogam as brancas' : 'Jogam as pretas'; }
      rot.innerHTML = i === 0 ? `<b>Posição inicial</b><small>toque ▶ para jogar</small>` : `<b>${lances[i]}</b><small>lance ${i} de ${ult}</small>`;
      ctrl.querySelector('[data-ir="inicio"]').disabled = ctrl.querySelector('[data-ir="ant"]').disabled = i === 0;
      ctrl.querySelector('[data-ir="prox"]').disabled = ctrl.querySelector('[data-ir="fim"]').disabled = i === ult;
      if (abrir) abrir.href = '/?fen=' + encodeURIComponent(fens[i]);
      if (anterior) animar(anterior, agora, imgsAntes);
    }

    // Peças deslizam da casa antiga para a nova (avançando ou voltando);
    // a peça capturada some aos poucos.
    function animar(de, para, imgsAntes) {
      if (!cel[0].animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const sairam = [], chegaram = [];
      for (let k = 0; k < 64; k++) {
        if (de[k] && de[k] !== para[k]) sairam.push(k);
        if (para[k] && para[k] !== de[k]) chegaram.push(k);
      }
      if (!chegaram.length || chegaram.length > 16) return;
      const pos = k => cel[k].getBoundingClientRect();
      const dist = (a, b) => Math.abs(a % 8 - b % 8) + Math.abs((a >> 3) - (b >> 3));
      const livres = sairam.slice();
      const tempo = 260, curva = 'cubic-bezier(.2,.75,.2,1)';
      chegaram.forEach(k => {
        const p = para[k];
        // de onde veio: a mesma peça mais perto; na promoção, um peão da mesma cor
        const iguais = livres.filter(x => de[x] === p);
        const cand = iguais.length ? iguais : livres.filter(x => de[x] === (p === p.toUpperCase() ? 'P' : 'p'));
        const img = cel[k].querySelector('img');
        if (!img) return;
        // peça capturada nesta casa: um fantasma que some
        if (de[k] && imgsAntes[k]) {
          const fantasma = imgsAntes[k].cloneNode();
          fantasma.style.zIndex = 1;
          cel[k].insertBefore(fantasma, img);
          fantasma.animate([{ opacity: 1 }, { opacity: 0 }], { duration: tempo, easing: 'ease-out' }).onfinish = () => fantasma.remove();
        }
        if (!cand.length) { img.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: tempo, easing: curva }); return; }
        const origem = cand.sort((a, b) => dist(a, k) - dist(b, k))[0];
        livres.splice(livres.indexOf(origem), 1);
        const a = pos(origem), b = pos(k);
        img.style.zIndex = 3;
        img.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: tempo, easing: curva })
          .onfinish = () => { img.style.zIndex = ''; };
      });
    }
    ctrl.addEventListener('click', e => {
      const b = e.target.closest('[data-ir]');
      if (!b) return;
      const ir = b.dataset.ir;
      mostrar(ir === 'inicio' ? 0 : ir === 'fim' ? ult : ir === 'ant' ? i - 1 : i + 1);
      if (b.disabled) ctrl.querySelector(ir === 'inicio' || ir === 'ant' ? '[data-ir="prox"]' : '[data-ir="ant"]').focus();
    });
    ctrl.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); mostrar(i - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); mostrar(i + 1); }
    });
    tab.addEventListener('click', () => mostrar(i === ult ? 0 : i + 1));
    mostrar(ini);
  }

  function iniciar() {
    if (document.querySelector('.ap-hub')) indice();
    if (document.body.classList.contains('ap-art')) artigo();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
  // voltar pelo histórico (bfcache) mostra o progresso atualizado
  addEventListener('pageshow', e => {
    if (!e.persisted || !document.querySelector('.ap-hub')) return;
    Object.assign(estado, ler());
    if (!estado.lidos) estado.lidos = {};
    indice();
  });
})();

/* Demonstrações animadas das aulas ("vídeos"). Cada cena pode ter um alvo
   ([data-alvo]): o cursor sai de onde parou na cena anterior, anda até o
   centro do alvo (medido de verdade, não chutado), clica, e só então a
   cena ganha .clicou (o que muda depois do clique: .d-pos / .d-pre). */
(function () {
  const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  const CURSOR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 8-6 2-3 6z" fill="#fff" stroke="#0b1012" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const CLIQUE = 300 + 850 + 80;   // ms até o cursor chegar e clicar (ver aprender.css)
  document.querySelectorAll('.demo').forEach(fig => {
    const palco = fig.querySelector('.demo-palco');
    if (!palco) return;
    // Celular (tela de toque ou estreita): cenas próprias, de app, e o dedo no lugar da seta.
    const temCel = !!fig.querySelector('.demo-cena[data-tela="cel"]');
    const cel = temCel && (matchMedia('(hover: none) and (pointer: coarse)').matches || palco.clientWidth < 500);
    palco.classList.toggle('cel', cel);
    const cenas = [...fig.querySelectorAll('.demo-cena')].filter(c => !c.dataset.tela || c.dataset.tela === (cel ? 'cel' : 'pc'));
    const leg = fig.querySelector('.demo-leg'), pontos = fig.querySelector('.demo-pontos'), btn = fig.querySelector('.demo-play');
    if (!cenas.length || !btn) return;
    cenas.forEach(c => {
      if (!c.querySelector('[data-alvo]') || c.querySelector('.d-cursor,.d-dedo')) return;
      c.insertAdjacentHTML('beforeend', cel ? '<span class="d-dedo"></span>' : `<span class="d-cursor">${CURSOR}</span>`);
    });
    const total = cenas.reduce((s, c) => s + (+c.dataset.t || 3200), 0);
    const rotulo = t => `${PLAY}<span>${t}</span>`;
    btn.innerHTML = rotulo(`Assistir (${Math.round(total / 1000)} s)`);
    if (pontos) pontos.innerHTML = cenas.map(() => '<i></i>').join('');
    let k = -1, timers = [], cursor = { x: 50, y: 88 };
    const limpar = () => { timers.forEach(clearTimeout); timers = []; };
    // Ponta do cursor no centro do alvo, em % do palco (medido com a cena visível).
    function mirar(cena) {
      const alvo = cena.querySelector('[data-alvo]'), cur = cena.querySelector('.d-cursor');
      const p = palco.getBoundingClientRect();
      const dedo = cena.querySelector('.d-dedo');
      if (alvo && dedo) {
        const a = alvo.getBoundingClientRect();
        dedo.style.setProperty('--x', ((a.left + a.width / 2) - p.left) / p.width * 100 + '%');
        dedo.style.setProperty('--y', ((a.top + a.height / 2) - p.top) / p.height * 100 + '%');
        return;
      }
      if (!alvo || !cur) return;
      const a = alvo.getBoundingClientRect();
      // a ponta da seta fica em (5,3) do desenho de 24×24: desconta isso
      const pontaX = cur.offsetWidth * 5 / 24, pontaY = cur.offsetHeight * 3 / 24;
      const x = ((a.left + a.width * .5) - pontaX - p.left) / p.width * 100, y = ((a.top + a.height * .5) - pontaY - p.top) / p.height * 100;
      cur.style.setProperty('--de-x', cursor.x + '%'); cur.style.setProperty('--de-y', cursor.y + '%');
      cur.style.setProperty('--x', x + '%'); cur.style.setProperty('--y', y + '%');
      cursor = { x, y };
    }
    function mostrar(i, rodando) {
      k = i;
      cenas.forEach((c, j) => { c.classList.toggle('on', j === i); c.classList.remove('clicou'); });
      if (pontos) [...pontos.children].forEach((p, j) => p.classList.toggle('on', j <= i));
      if (leg) leg.textContent = cenas[i].dataset.leg || '';
      if (!rodando) return;
      // janela que sobe de baixo: mira depois que ela para no lugar
      if (cenas[i].querySelector('.c-sobe')) timers.push(setTimeout(() => mirar(cenas[i]), 380));
      else mirar(cenas[i]);
      if (cenas[i].querySelector('[data-alvo]')) timers.push(setTimeout(() => cenas[i].classList.add('clicou'), CLIQUE));
    }
    function passo() {
      if (k + 1 >= cenas.length) {
        fig.classList.remove('rodando');
        btn.innerHTML = rotulo('Ver de novo');
        btn.hidden = false;
        return;
      }
      mostrar(k + 1, true);
      timers.push(setTimeout(passo, +cenas[k].dataset.t || 3200));
    }
    btn.addEventListener('click', () => {
      limpar();
      cenas.forEach(c => c.classList.remove('on', 'clicou'));
      void fig.offsetWidth;
      k = -1; cursor = { x: 50, y: 88 };
      btn.hidden = true; fig.classList.add('rodando');
      passo();
    });
    mostrar(0, false);
    if (leg) leg.textContent = fig.dataset.capa || leg.textContent;
  });
})();
