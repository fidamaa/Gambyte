/* Aprender xadrez: o que deixa os guias com cara de app.
   - Índice: trilha por nível com progresso (guardado só neste aparelho),
     "continuar de onde parou", busca e filtros dos guias.
   - Artigo: barra de leitura, folha com o sumário e a trilha inteira,
     diagramas que passam os lances com ◀ ▶, "marcar como lido" e os
     exercícios do tema.
   - Puzzles: o jogador faz os lances no tabuleiro e recebe a correção na
     hora; a página /aprender/puzzles encadeia todos, com filtros e placar.
   Todo o texto já está no HTML; isto só acrescenta os controles. */
(function () {
  const CHAVE = 'gambyte_aprender';
  function ler() {
    try { const d = JSON.parse(localStorage.getItem(CHAVE) || '{}'); return d && typeof d === 'object' ? d : {}; }
    catch (e) { return {}; }
  }
  const estado = ler();
  function arrumar() {
    if (!estado.lidos || typeof estado.lidos !== 'object') estado.lidos = {};
    if (!estado.pz || typeof estado.pz !== 'object') estado.pz = {};
  }
  arrumar();
  function gravar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* sem armazenamento */ } }
  let DADOS = null;
  const dados = () => {
    if (DADOS) return DADOS;
    try { DADOS = JSON.parse(document.getElementById('ap-dados').textContent); } catch (e) { DADOS = {}; }
    DADOS.guias = DADOS.guias || []; DADOS.pz = DADOS.pz || {};
    return DADOS;
  };
  const NIVEL_NOME = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };

  const IC = {
    lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    fechar: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    inicio: '<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/>',
    ant: '<path d="m15 18-6-6 6-6"/>',
    prox: '<path d="m9 18 6-6-6-6"/>',
    fim: '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    luz: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/>',
    olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    refazer: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    trilha: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/>',
    tabuleiro: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    robo: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 17h6"/>',
    livro: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14z"/><path d="M6.5 17A2.5 2.5 0 0 0 4 19.5 2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  };
  const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const suave = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function aviso(msg) {
    document.querySelectorAll('.app-aviso.ap-av').forEach(a => a.remove());
    const t = document.createElement('div');
    t.className = 'app-aviso ap-av';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  /* ══ Tabuleiro: peças a partir do FEN e animação entre posições ═══ */
  const NOMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const CASAS = [];
  for (let r = 8; r >= 1; r--) for (const f of 'abcdefgh') CASAS.push(f + r);
  const idx = sq => CASAS.indexOf(sq);
  function tabuleiroDe(fen) {
    const casas = [];
    for (const fil of fen.split(' ')[0].split('/')) for (const ch of fil) {
      if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) casas.push('');
      else casas.push(ch);
    }
    return casas;
  }
  // células na ordem a8..h1, com ou sem tabuleiro virado (data-sq)
  function celulas(tab) {
    const filhos = [...tab.children];
    if (!filhos[0] || !filhos[0].dataset.sq) return filhos;
    const cel = [];
    filhos.forEach(c => { cel[idx(c.dataset.sq)] = c; });
    return cel;
  }
  function pintar(cel, casas) {
    const antes = cel.map(c => c.querySelector('img:not(.fantasma)'));
    cel.forEach((c, k) => {
      const p = casas[k];
      let img = c.querySelector('img:not(.fantasma)');
      if (p) {
        const src = `/pieces/${NOMES[p.toLowerCase()]}-${p === p.toUpperCase() ? 'w' : 'b'}.svg`;
        if (!img) { img = document.createElement('img'); img.alt = ''; img.width = 60; img.height = 60; img.decoding = 'async'; img.draggable = false; c.appendChild(img); }
        if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      } else if (img) img.remove();
    });
    return antes;
  }
  // Peças deslizam da casa antiga para a nova (avançando ou voltando);
  // a peça capturada some aos poucos.
  function animar(cel, de, para, imgsAntes) {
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
      const iguais = livres.filter(x => de[x] === p);
      const cand = iguais.length ? iguais : livres.filter(x => de[x] === (p === p.toUpperCase() ? 'P' : 'p'));
      const img = cel[k].querySelector('img:not(.fantasma)');
      if (!img) return;
      if (de[k] && imgsAntes[k]) {
        const fantasma = imgsAntes[k].cloneNode();
        fantasma.classList.add('fantasma');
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
      if (n) rot.textContent = `${n} de ${tot} lidos`;
      t.querySelector('.ap-tema-barra span').style.width = tot ? `${(n / tot) * 100}%` : '0';
      t.classList.toggle('completo', tot > 0 && n === tot);
    });
    // ordem de estudo (a trilha): guias de consulta ficam de fora
    const guias = dados().guias, ordem = guias.filter(g => g.n !== 'consulta').map(g => g.s);
    const titulo = s => (guias.find(g => g.s === s) || {}).t || '';
    let alvo = null, rotulo = '';
    const feitosTrilha = ordem.filter(lido).length;
    if (estado.ultimo && ordem.includes(estado.ultimo) && !lido(estado.ultimo)) { alvo = estado.ultimo; rotulo = 'Continuar: '; }
    else if (feitosTrilha) { alvo = ordem.find(s => !lido(s)); rotulo = 'Próximo: '; }
    trilhaIndice(lido, alvo || ordem.find(s => !lido(s)));
    // progresso geral
    const caixa = document.querySelector('.ap-prog');
    if (!caixa) return;
    const total = slugs.length, feitos = slugs.filter(lido).length, pct = total ? Math.round((feitos / total) * 100) : 0;
    caixa.querySelector('.ap-prog-arco').setAttribute('stroke-dasharray', `${pct} 100`);
    caixa.querySelector('.ap-prog-pct').textContent = pct + '%';
    const txt = caixa.querySelector('.ap-prog-txt'), btn = caixa.querySelector('.ap-prog-btn');
    if (feitos) txt.textContent = feitos === total ? `Você leu os ${total} guias. Que tal rever um deles ou treinar com os puzzles?` : `${feitos} de ${total} guias lidos. Continue de onde parou.`;
    if (alvo) { btn.href = '/aprender/' + alvo; btn.textContent = rotulo + titulo(alvo); }
    else if (feitos === total && total) { btn.href = '/aprender/puzzles'; btn.textContent = 'Treinar com os puzzles'; }
    const pz = caixa.querySelector('.ap-prog-pz small'), nPz = dados().nPz || 0;
    if (pz && nPz) {
      const ids = dados().pzIds || [];
      const resolvidos = ids.filter(id => estado.pz[id] && estado.pz[id].r).length;
      pz.textContent = `${resolvidos}/${nPz}`;
    }
    const pzN = document.querySelector('.ap-pz-cta-n');
    if (pzN && nPz) {
      const resolvidos = (dados().pzIds || []).filter(id => estado.pz[id] && estado.pz[id].r).length;
      if (resolvidos) pzN.textContent = `${resolvidos} de ${nPz} resolvidos · continue treinando`;
    }
  }

  /* Trilha: um nível de cada vez (abas), com o próximo guia em destaque */
  let abaEscolhida = null;
  function trilhaIndice(lido, proximo) {
    const trilha = document.querySelector('.ap-trilha');
    if (!trilha) return;
    const niveis = [...trilha.querySelectorAll('.ap-nivel')];
    niveis.forEach(nv => {
      const passos = [...nv.querySelectorAll('.ap-passo')];
      const n = passos.filter(a => lido(a.dataset.slug)).length;
      passos.forEach(a => {
        a.classList.toggle('lido', lido(a.dataset.slug));
        a.classList.toggle('atual', a.dataset.slug === proximo);
        if (a.dataset.slug === proximo) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      });
      nv.querySelector('.ap-nivel-barra span').style.width = passos.length ? `${(n / passos.length) * 100}%` : '0';
      const aba = trilha.querySelector(`.ap-nivel-aba[data-nivel="${nv.dataset.nivel}"]`);
      if (aba) {
        aba.querySelector('.ap-nivel-aba-n').textContent = n ? `${n} de ${passos.length}` : `${passos.length} guias`;
        aba.classList.toggle('completo', n === passos.length);
      }
    });
    const abas = trilha.querySelector('.ap-niveis-abas');
    if (!abas) return;
    if (abas.hidden) {
      abas.hidden = false;
      abas.setAttribute('role', 'tablist');
      abas.setAttribute('aria-label', 'Nível');
      trilha.classList.add('com-abas');
      abas.querySelectorAll('.ap-nivel-aba').forEach(b => {
        b.setAttribute('role', 'tab');
        b.id = 'aba-' + b.dataset.nivel;
        b.setAttribute('aria-controls', 'trilha-' + b.dataset.nivel);
        b.addEventListener('click', () => { abaEscolhida = b.dataset.nivel; mostrarAba(abaEscolhida); });
      });
      abas.addEventListener('keydown', e => {
        const bs = [...abas.querySelectorAll('.ap-nivel-aba')], i = bs.indexOf(document.activeElement);
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (i < 0 || !d) return;
        e.preventDefault();
        const b = bs[(i + d + bs.length) % bs.length];
        b.focus(); abaEscolhida = b.dataset.nivel; mostrarAba(abaEscolhida);
      });
      niveis.forEach(nv => { nv.setAttribute('role', 'tabpanel'); nv.setAttribute('aria-labelledby', 'aba-' + nv.dataset.nivel); });
      // link direto para um nível (#trilha-intermediario) abre a aba dele
      const doLink = () => { const m = location.hash.match(/^#trilha-(\w+)/); if (m && trilha.querySelector(`.ap-nivel[data-nivel="${m[1]}"]`)) { abaEscolhida = m[1]; mostrarAba(m[1]); trilha.scrollIntoView({ block: 'start' }); } };
      addEventListener('hashchange', doLink);
      if (/^#trilha-/.test(location.hash)) setTimeout(doLink, 0);
    }
    const doProximo = proximo && niveis.find(nv => nv.querySelector(`.ap-passo[data-slug="${proximo}"]`));
    mostrarAba(abaEscolhida || (doProximo ? doProximo.dataset.nivel : niveis[0].dataset.nivel));
    function mostrarAba(id) {
      niveis.forEach(nv => { nv.hidden = nv.dataset.nivel !== id; });
      abas.querySelectorAll('.ap-nivel-aba').forEach(b => {
        const sim = b.dataset.nivel === id;
        b.setAttribute('aria-selected', String(sim));
        b.tabIndex = sim ? 0 : -1;
      });
    }
  }

  /* Busca e filtros dos guias (índice) */
  function busca() {
    const caixa = document.querySelector('.ap-busca');
    if (!caixa) return;
    caixa.hidden = false;
    const campo = caixa.querySelector('input'), vazio = document.querySelector('.ap-busca-vazio');
    const secoes = [...document.querySelectorAll('.ap-hub .ap-sec')];
    let filtro = '';
    const texto = c => semAcento(c.textContent);
    function aplicar() {
      const q = semAcento(campo.value.trim()).split(/\s+/).filter(Boolean);
      let algum = false;
      secoes.forEach(sec => {
        let n = 0;
        sec.querySelectorAll('.ap-card').forEach(c => {
          const ok = q.every(p => texto(c).includes(p))
            && (!filtro || (filtro === 'naolidos' ? !estado.lidos[c.dataset.slug] : c.dataset.nivel === filtro));
          c.hidden = !ok;
          if (ok) n++;
        });
        sec.hidden = !n;
        if (n) algum = true;
      });
      vazio.hidden = algum;
      document.querySelector('.ap-temas').hidden = !!(q.length || filtro);
    }
    campo.addEventListener('input', aplicar);
    caixa.querySelector('.ap-filtros').addEventListener('click', e => {
      const b = e.target.closest('[data-filtro]');
      if (!b) return;
      filtro = b.dataset.filtro;
      caixa.querySelectorAll('[data-filtro]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      aplicar();
    });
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

    folha(progresso, slug);
    addEventListener('scroll', () => { fio.style.transform = `scaleX(${progresso()})`; }, { passive: true });
    fio.style.transform = `scaleX(${progresso()})`;

    document.querySelectorAll('.tab-fig[data-passos]').forEach(diagramaVivo);
    document.querySelectorAll('.pz[data-pz]').forEach(el => { const d = dados().pz[el.dataset.pz]; if (d) new Puzzle(el, d, {}); });
  }

  /* Folha flutuante: o sumário do guia e a trilha inteira (índice lateral) */
  function folha(progresso, slug) {
    const toc = document.querySelector('.ap-toc');
    const titulos = [...document.querySelectorAll('.ap-corpo h2[id]')];
    const pratica = document.getElementById('pratique-t');
    const itens = titulos.length >= 3 ? titulos.concat(pratica ? [pratica] : []) : [];
    const guias = dados().guias;
    if (!itens.length && !guias.length) return;
    const temSum = itens.length > 0;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ap-sum-btn';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.innerHTML = `${svg(temSum ? 'lista' : 'trilha')}<span>${temSum ? 'Sumário' : 'Trilha'}</span><small class="ap-sum-n"></small>`;
    const fundo = document.createElement('div');
    fundo.className = 'ap-folha-fundo';
    const el = document.createElement('div');
    el.className = 'ap-folha';
    el.id = 'ap-folha';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'ap-folha-t');
    const grupos = ['iniciante', 'intermediario', 'avancado', 'consulta'].map(n => [n, guias.filter(g => g.n === n)]).filter(([, l]) => l.length);
    const listaTrilha = grupos.map(([n, l]) => `<li class="ap-folha-grupo">${n === 'consulta' ? 'Consulta' : NIVEL_NOME[n]}</li>`
      + l.map((g, k) => `<li><a href="/aprender/${g.s}" data-slug="${g.s}"${g.s === slug ? ' class="atual" aria-current="page"' : ''}><span class="ap-folha-num">${estado.lidos[g.s] ? svg('check') : k + 1}</span><span>${esc(g.t)}</span></a></li>`).join('')).join('');
    el.innerHTML = `<div class="ap-folha-alca" aria-hidden="true"></div><div class="ap-folha-topo"><div><strong id="ap-folha-t">${temSum ? 'Neste guia' : 'Trilha de estudo'}</strong><small class="ap-folha-pct"></small></div><button type="button" class="ap-folha-x" aria-label="Fechar">${svg('fechar')}</button></div>`
      + (temSum && guias.length ? `<div class="ap-folha-abas" role="tablist"><button type="button" role="tab" data-aba="sum" aria-selected="true">Neste guia</button><button type="button" role="tab" data-aba="trilha" aria-selected="false">Todos os guias</button></div>` : '')
      + (temSum ? `<ol class="ap-folha-lista" data-painel="sum">${itens.map((h, n) => `<li><a href="#${h.id}"><span class="ap-folha-num">${h === pratica ? svg('check') : n + 1}</span><span>${esc(h.textContent)}</span></a></li>`).join('')}</ol>` : '')
      + (guias.length ? `<ol class="ap-folha-lista ap-folha-trilha" data-painel="trilha"${temSum ? ' hidden' : ''}>${listaTrilha}</ol>` : '');
    btn.setAttribute('aria-controls', el.id);
    document.body.append(btn, fundo, el);
    const links = [...el.querySelectorAll('[data-painel="sum"] a')];
    let aba = temSum ? 'sum' : 'trilha';
    function trocarAba(a) {
      aba = a;
      el.querySelectorAll('[data-painel]').forEach(p => { p.hidden = p.dataset.painel !== a; });
      el.querySelectorAll('[data-aba]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.aba === a)));
      el.querySelector('#ap-folha-t').textContent = a === 'sum' ? 'Neste guia' : 'Trilha de estudo';
      const atual = el.querySelector(`[data-painel="${a}"] a.atual`);
      if (atual) atual.scrollIntoView({ block: 'nearest' });
    }
    el.querySelector('.ap-folha-abas')?.addEventListener('click', e => { const b = e.target.closest('[data-aba]'); if (b) trocarAba(b.dataset.aba); });

    const atual = () => { let k = -1; for (let n = 0; n < itens.length; n++) if (itens[n].getBoundingClientRect().top < innerHeight * 0.35) k = n; return k; };
    function pintarF() {
      const k = atual();
      links.forEach((a, n) => { a.classList.toggle('atual', n === k); if (n === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      btn.querySelector('.ap-sum-n').textContent = temSum && k >= 0 && k < titulos.length ? `${k + 1}/${titulos.length}` : '';
      el.querySelector('.ap-folha-pct').textContent = `${Math.round(progresso() * 100)}% lido`;
      const visivel = toc ? toc.getBoundingClientRect().bottom < 0 : scrollY > 500;
      btn.classList.toggle('vis', visivel);
    }
    const raiz = document.documentElement;
    function abrir() {
      pintarF();
      // a trilha mostra o que foi lido até agora
      el.querySelectorAll('.ap-folha-trilha a[data-slug]').forEach(a => {
        const g = guias.find(x => x.s === a.dataset.slug);
        const grupo = guias.filter(x => x.n === g.n);
        a.querySelector('.ap-folha-num').innerHTML = estado.lidos[g.s] ? svg('check') : grupo.indexOf(g) + 1;
        a.classList.toggle('lido', !!estado.lidos[g.s]);
      });
      raiz.classList.add('ap-folha-aberta');
      btn.setAttribute('aria-expanded', 'true');
      trocarAba(aba);
      const a = el.querySelector(`[data-painel="${aba}"] a.atual`) || el.querySelector(`[data-painel="${aba}"] a`);
      a && a.scrollIntoView({ block: 'nearest' });
      el.querySelector('.ap-folha-x').focus({ preventScroll: true });
    }
    function fechar(volta) {
      if (!raiz.classList.contains('ap-folha-aberta')) return;
      raiz.classList.remove('ap-folha-aberta');
      btn.setAttribute('aria-expanded', 'false');
      if (volta) btn.focus({ preventScroll: true });
    }
    btn.addEventListener('click', abrir);
    fundo.addEventListener('click', () => fechar(true));
    el.querySelector('.ap-folha-x').addEventListener('click', () => fechar(true));
    el.addEventListener('click', e => {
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
        const f = [...el.querySelectorAll('a,button')].filter(x => x.offsetParent), i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    // arrastar a folha para baixo fecha (celular)
    let y0 = null;
    el.addEventListener('touchstart', e => { const l = e.target.closest('.ap-folha-lista'); y0 = !l || l.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
    el.addEventListener('touchend', e => { if (y0 != null && e.changedTouches[0].clientY - y0 > 80) fechar(true); y0 = null; }, { passive: true });
    let pedido = 0;
    addEventListener('scroll', () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; pintarF(); }); }, { passive: true });
    pintarF();
  }

  /* Diagrama que passa os lances: ◀ ▶, toque no tabuleiro, teclas ← → */
  function diagramaVivo(fig) {
    let d;
    try { d = JSON.parse(fig.dataset.passos); } catch (e) { return; }
    const fens = d.f, lances = d.l, ini = d.i, ult = fens.length - 1;
    if (!Array.isArray(fens) || fens.length < 2) return;
    const tab = fig.querySelector('.tab'), cel = celulas(tab);
    const marcasOriginais = cel.map(c => c.classList.contains('m'));
    const abrir = fig.querySelector('.tab-abrir:not(.tab-jogar)'), jogar = fig.querySelector('.tab-jogar');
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
      const anterior = exibido;
      exibido = agora;
      const imgsAntes = pintar(cel, agora);
      cel.forEach((c, k) => {
        c.classList.toggle('m', i === ini && marcasOriginais[k]);
        c.classList.toggle('u', !!antes && antes[k] !== agora[k]);
      });
      const brancas = fens[i].split(' ')[1] === 'w';
      if (vez) { vez.classList.toggle('vb', brancas); vez.classList.toggle('vp', !brancas); vez.textContent = brancas ? 'Jogam as brancas' : 'Jogam as pretas'; }
      rot.innerHTML = i === 0 ? `<b>Posição inicial</b><small>toque ▶ para jogar</small>` : `<b>${lances[i]}</b><small>lance ${i} de ${ult}</small>`;
      ctrl.querySelector('[data-ir="inicio"]').disabled = ctrl.querySelector('[data-ir="ant"]').disabled = i === 0;
      ctrl.querySelector('[data-ir="prox"]').disabled = ctrl.querySelector('[data-ir="fim"]').disabled = i === ult;
      if (abrir) abrir.href = '/?fen=' + encodeURIComponent(fens[i]);
      if (jogar) jogar.href = '/jogar?fen=' + encodeURIComponent(fens[i]);
      if (anterior) animar(cel, anterior, agora, imgsAntes);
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

  /* ══ Puzzle: o jogador faz os lances e recebe a correção ═════════ */
  // d = { id, f: [FEN após cada meio-lance], u: [uci], s: [lance com número],
  //       ok: [lances aceitos em cada vez do jogador], lg: [lances legais] }
  function Puzzle(raiz, d, op) {
    const tab = raiz.querySelector('.tab'), cel = celulas(tab);
    const msgEl = raiz.querySelector('.pz-msg'), bts = raiz.querySelector('.pz-bts');
    const dicaEl = raiz.querySelector('.pz-dica'), explEl = raiz.querySelector('.pz-expl');
    const cor = d.f[0].split(' ')[1];
    let k = 0, casas = tabuleiroDe(d.f[0]), sel = null, travado = false, fim = false;
    let erros = 0, usouDica = false, viu = false, timers = [], arrasto = null;
    raiz.classList.add('vivo');
    bts.innerHTML = `<button type="button" class="pz-bt" data-acao="dica">${svg('luz')}<span>Dica</span></button>`
      + `<button type="button" class="pz-bt" data-acao="resposta">${svg('olho')}<span>Ver resposta</span></button>`
      + `<button type="button" class="pz-bt" data-acao="recomecar" hidden>${svg('refazer')}<span>Tentar de novo</span></button>`;
    const reg = estado.pz[d.id];
    if (reg && reg.r) raiz.classList.add('ja-resolvido');

    function msg(t, tipo) {
      msgEl.textContent = t;
      msgEl.className = 'pz-msg' + (tipo ? ' ' + tipo : '');
    }
    function marcas(cls, lista) {
      cel.forEach(c => c.classList.remove(cls));
      (lista || []).forEach(sq => cel[idx(sq)] && cel[idx(sq)].classList.add(cls));
    }
    function mostrar(nova, animado) {
      const antes = casas;
      casas = nova;
      const imgs = pintar(cel, casas);
      if (animado !== false) animar(cel, antes, casas, imgs);
    }
    // aplica um lance qualquer (o tabuleiro só mostra; quem confere é o build)
    function aplicar(base, uci) {
      const b = base.slice(), de = idx(uci.slice(0, 2)), para = idx(uci.slice(2, 4)), p = b[de];
      if (/[Kk]/.test(p) && Math.abs(de - para) === 2) { // roque
        const torreDe = para > de ? de + 3 : de - 4, torrePara = para > de ? de + 1 : de - 1;
        b[torrePara] = b[torreDe]; b[torreDe] = '';
      }
      if (/[Pp]/.test(p) && de % 8 !== para % 8 && !b[para]) b[para + (p === 'P' ? 8 : -8)] = ''; // en passant
      b[para] = uci[4] ? (p === 'P' ? uci[4].toUpperCase() : uci[4]) : p;
      b[de] = '';
      return b;
    }
    const legaisDe = sq => { const s = (d.lg[k >> 1] || {})[sq] || ''; return s.match(/../g) || []; };
    function selecionar(sq) {
      sel = sq;
      marcas('sel', [sq]);
      const ds = legaisDe(sq);
      marcas('alvo', ds.filter(x => !casas[idx(x)]));
      marcas('alvo-cap', ds.filter(x => casas[idx(x)]));
    }
    function soltar() { sel = null; marcas('sel'); marcas('alvo'); marcas('alvo-cap'); }
    function ultimo(uci) { marcas('u', uci ? [uci.slice(0, 2), uci.slice(2, 4)] : []); }
    const espera = (ms, f) => timers.push(setTimeout(f, ms));
    const limpar = () => { timers.forEach(clearTimeout); timers = []; };

    function tentar(de, para, arrastado) {
      if (travado || fim) return;
      soltar();
      marcas('h');
      const p = casas[idx(de)], sol = d.u[k];
      let uci = de + para;
      if (/[Pp]/.test(p) && /[18]$/.test(para)) uci += sol.slice(0, 4) === uci && sol[4] ? sol[4] : 'q';
      if ((d.ok[k >> 1] || []).includes(uci)) {
        mostrar(uci === sol ? tabuleiroDe(d.f[k + 1]) : aplicar(casas, uci), !arrastado);
        ultimo(uci);
        marcas('certo', [para]);
        k++;
        if (k >= d.u.length) { terminar(true); return; }
        travado = true;
        msg('Isso! Agora o adversário responde…', 'ok');
        espera(650, () => {
          marcas('certo');
          mostrar(tabuleiroDe(d.f[k + 1]));
          ultimo(d.u[k]);
          k++;
          travado = false;
          msg(`O adversário jogou ${d.s[k - 1].replace(/^\d+\.+\s*/, '')}. Sua vez: continue a sequência.`, 'info');
        });
      } else {
        erros++;
        if (op.aoErrar) op.aoErrar();
        travado = true;
        const voltar = casas;
        mostrar(aplicar(casas, uci), !arrastado);
        marcas('errado', [para]);
        msg(erros > 2 ? 'Ainda não é esse. Use a dica, se quiser.' : 'Não é esse lance. Tente de novo.', 'erro');
        raiz.classList.remove('treme'); void raiz.offsetWidth; raiz.classList.add('treme');
        espera(800, () => {
          marcas('errado');
          mostrar(voltar);
          ultimo(k ? d.u[k - 1] : null);
          travado = false;
        });
      }
    }
    function terminar(acertou) {
      fim = true; travado = true;
      const limpo = acertou && !erros && !usouDica && !viu;
      if (acertou) msg(limpo ? 'Resolvido de primeira! Muito bem.' : 'Resolvido!', 'ok');
      else msg('Esta é a solução. Tente de novo mais tarde.', 'info');
      explEl.hidden = false;
      raiz.classList.add('feito');
      raiz.classList.toggle('ja-resolvido', acertou || raiz.classList.contains('ja-resolvido'));
      bts.querySelector('[data-acao="dica"]').hidden = true;
      bts.querySelector('[data-acao="resposta"]').hidden = true;
      bts.querySelector('[data-acao="recomecar"]').hidden = false;
      const antes = estado.pz[d.id] || {};
      estado.pz[d.id] = { r: acertou || !!antes.r ? 1 : 0, l: limpo ? 1 : 0, v: viu ? 1 : 0, t: Date.now() };
      gravar();
      if (op.aoTerminar) op.aoTerminar({ acertou, limpo });
    }
    function verResposta() {
      if (fim) return;
      viu = true; travado = true;
      soltar(); marcas('h');
      msg('Veja a sequência certa…', 'info');
      const passo = () => {
        if (k >= d.u.length) { terminar(false); return; }
        mostrar(tabuleiroDe(d.f[k + 1]));
        ultimo(d.u[k]);
        k++;
        espera(750, passo);
      };
      espera(250, passo);
    }
    function recomecar() {
      limpar();
      k = 0; erros = 0; usouDica = false; viu = false; fim = false; travado = false;
      raiz.classList.remove('feito');
      soltar(); marcas('h'); marcas('u'); marcas('certo'); marcas('errado');
      mostrar(tabuleiroDe(d.f[0]), false);
      dicaEl.hidden = true; explEl.hidden = true;
      bts.querySelector('[data-acao="dica"]').hidden = false;
      bts.querySelector('[data-acao="resposta"]').hidden = false;
      bts.querySelector('[data-acao="recomecar"]').hidden = true;
      msg(inicial);
    }
    const inicial = `${cor === 'w' ? 'Brancas' : 'Pretas'} jogam. Toque na peça e depois na casa, ou arraste.`;
    msg(inicial);
    bts.addEventListener('click', e => {
      const b = e.target.closest('[data-acao]');
      if (!b) return;
      if (b.dataset.acao === 'dica' && !fim) {
        usouDica = true;
        dicaEl.hidden = false;
        if (!travado) marcas('h', [d.u[k].slice(0, 2)]);
        msg('A peça marcada é a que se mexe.', 'info');
        if (op.aoErrar) op.aoErrar();
      }
      if (b.dataset.acao === 'resposta') { if (op.aoErrar) op.aoErrar(); verResposta(); }
      if (b.dataset.acao === 'recomecar') recomecar();
    });

    /* toque ou arrasto: toque na peça e na casa, ou arraste a peça */
    const casaEm = (x, y) => { const el = document.elementFromPoint(x, y); const c = el && el.closest('[data-sq]'); return c && tab.contains(c) ? c.dataset.sq : null; };
    tab.addEventListener('pointerdown', e => {
      if (travado || fim || e.button > 0) return;
      const c = e.target.closest('[data-sq]');
      if (!c) return;
      const sq = c.dataset.sq;
      if (sel && legaisDe(sel).includes(sq)) { e.preventDefault(); tentar(sel, sq); return; }
      if (legaisDe(sq).length) {
        e.preventDefault();
        if (sel !== sq) selecionar(sq);
        const img = c.querySelector('img:not(.fantasma)');
        arrasto = { sq, x: e.clientX, y: e.clientY, img, mov: false };
        try { tab.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
      } else soltar();
    });
    tab.addEventListener('pointermove', e => {
      if (!arrasto || !arrasto.img) return;
      const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
      if (!arrasto.mov && Math.hypot(dx, dy) < 6) return;
      arrasto.mov = true;
      arrasto.img.style.zIndex = 5;
      arrasto.img.style.pointerEvents = 'none';
      arrasto.img.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;
      const s = casaEm(e.clientX, e.clientY);
      marcas('sobre', s && legaisDe(arrasto.sq).includes(s) ? [s] : []);
    });
    function fimArrasto(e, valido) {
      if (!arrasto) return;
      const a = arrasto;
      arrasto = null;
      marcas('sobre');
      if (a.img) { a.img.style.transform = ''; a.img.style.zIndex = ''; a.img.style.pointerEvents = ''; }
      if (!valido || !a.mov) return;
      const s = casaEm(e.clientX, e.clientY);
      if (s && s !== a.sq && legaisDe(a.sq).includes(s)) tentar(a.sq, s, true);
    }
    tab.addEventListener('pointerup', e => fimArrasto(e, true));
    tab.addEventListener('pointercancel', e => fimArrasto(e, false));
    tab.addEventListener('dragstart', e => e.preventDefault());
    this.parar = limpar;
  }

  // Caixa de um puzzle montada no navegador (página de treino)
  function caixaPuzzle(d) {
    const virado = d.f[0].split(' ')[1] === 'b', casas = tabuleiroDe(d.f[0]);
    let cel = '';
    for (let i = 0; i < 64; i++) {
      const k = virado ? 63 - i : i, sq = CASAS[k], r = k >> 3, c = k & 7, p = casas[k];
      const coord = ((i & 7) === 0 ? ` data-r="${sq[1]}"` : '') + ((i >> 3) === 7 ? ` data-f="${sq[0]}"` : '');
      const img = p ? `<img src="/pieces/${NOMES[p.toLowerCase()]}-${p === p.toUpperCase() ? 'w' : 'b'}.svg" alt="" width="60" height="60" draggable="false">` : '';
      cel += `<span class="c ${(r + c) % 2 ? 'cd' : 'cl'}" data-sq="${sq}"${coord}>${img}</span>`;
    }
    const fen = encodeURIComponent(d.f[0]);
    const tema = { mate: 'Padrões de mate', garfo: 'Garfo', cravada: 'Cravada e espeto', descoberto: 'Ataque descoberto', finais: 'Finais', aberturas: 'Aberturas e armadilhas', classicos: 'Partidas clássicas' }[d.tema] || '';
    const nivel = ['', 'Iniciante', 'Intermediário', 'Avançado'][d.n] || '';
    return `<div class="pz pz-grande" data-pz="${d.id}"><div class="pz-tab"><div class="tab" role="group" aria-label="Tabuleiro do puzzle">${cel}</div></div><div class="pz-lado">`
      + `<p class="pz-kicker">${esc(tema)} · ${nivel}</p><h2 class="pz-tit">${esc(d.t)}</h2>`
      + `<p class="pz-obj"><span class="tab-vez ${virado ? 'vp' : 'vb'}">${virado ? 'Jogam as pretas' : 'Jogam as brancas'}</span>${esc(d.obj)}</p>`
      + `<p class="pz-msg" role="status" aria-live="polite"></p>`
      + `<p class="pz-dica" hidden><strong>Dica:</strong> ${esc(d.dica || '')}</p>`
      + `<div class="pz-expl" hidden><strong>Solução</strong> <span class="lances">${esc(d.s.join(' '))}</span><p>${esc(d.ex || '')}</p>${d.a ? `<a class="pz-guia" href="/aprender/${d.a}">${svg('livro')}Leia o guia: ${esc(d.ar)}</a>` : ''}</div>`
      + `<div class="pz-bts"></div>`
      + `<div class="pz-links"><a href="/?fen=${fen}">${svg('tabuleiro')}Abrir no analisador</a><a href="/jogar?fen=${fen}">${svg('robo')}Jogar contra o bot</a></div>`
      + `</div></div>`;
  }

  /* ══ Página de puzzles: um atrás do outro, com filtros e placar ════ */
  function treino() {
    const palco = document.querySelector('.pzt-palco');
    if (!palco) return;
    const todos = dados().pz, ids = Object.keys(todos);
    const f = Object.assign({ tema: '', nivel: '', modo: '' }, estado.pzf || {});
    let atual = null, inst = null;
    const reg = id => estado.pz[id] || {};
    const revisar = id => { const r = reg(id); return (r.t && !r.l) || !!r.v; };
    function fila() {
      const l = ids.filter(id => (!f.tema || todos[id].tema === f.tema) && (!f.nivel || String(todos[id].n) === f.nivel)
        && (f.modo !== 'novos' || !reg(id).r) && (f.modo !== 'revisar' || revisar(id)));
      // primeiro o que ainda não foi resolvido, do mais fácil ao mais difícil
      return l.sort((a, b) => (!!reg(a).r - !!reg(b).r) || (todos[a].n - todos[b].n));
    }
    function placar() {
      const feitos = ids.filter(id => reg(id).r).length;
      const tentados = ids.filter(id => reg(id).t), limpos = tentados.filter(id => reg(id).l);
      document.querySelector('.pzt-resolvidos').textContent = feitos;
      document.querySelector('.pzt-seq').textContent = estado.pzSeq || 0;
      document.querySelector('.pzt-recorde').textContent = estado.pzRecorde || 0;
      document.querySelector('.pzt-prec').textContent = tentados.length ? Math.round(limpos.length / tentados.length * 100) + '%' : '–';
      document.querySelectorAll('.pzt-lista a[data-pz]').forEach(a => {
        const r = reg(a.dataset.pz);
        a.classList.toggle('ok', !!r.r && !!r.l);
        a.classList.toggle('rev', revisar(a.dataset.pz));
        a.classList.toggle('atual', a.dataset.pz === atual);
        a.querySelector('.pzt-est').title = r.r && r.l ? 'Resolvido de primeira' : revisar(a.dataset.pz) ? 'Para revisar' : 'Ainda não resolvido';
      });
    }
    function carregar(id, rolar) {
      if (inst) inst.parar();
      atual = id;
      if (!id) {
        palco.innerHTML = `<div class="pzt-vazio"><strong>${f.modo === 'novos' ? 'Você resolveu todos os puzzles deste filtro.' : f.modo === 'revisar' ? 'Nada para revisar aqui. Muito bem!' : 'Nenhum puzzle com esse filtro.'}</strong><p>Troque o tema, o nível ou o que mostrar para continuar treinando.</p><button type="button" class="btn-ap btn-ap-solid" data-limpar>Ver todos os puzzles</button></div>`;
        palco.querySelector('[data-limpar]').addEventListener('click', () => { Object.assign(f, { tema: '', nivel: '', modo: '' }); salvarF(); pintarF(); carregar(fila()[0]); });
        placar();
        return;
      }
      palco.innerHTML = caixaPuzzle(todos[id]);
      const el = palco.firstElementChild;
      const bts = el.querySelector('.pz-bts');
      const prox = document.createElement('button');
      prox.type = 'button';
      prox.className = 'pz-bt pz-prox';
      prox.innerHTML = `<span>Pular</span>${svg('prox')}`;
      prox.addEventListener('click', proximo);
      let errou = false;
      inst = new Puzzle(el, todos[id], {
        aoErrar: () => { if (!errou) { errou = true; estado.pzSeq = 0; gravar(); placar(); } },
        aoTerminar: r => {
          if (r.limpo) { estado.pzSeq = (estado.pzSeq || 0) + 1; estado.pzRecorde = Math.max(estado.pzRecorde || 0, estado.pzSeq); }
          gravar(); placar();
          prox.innerHTML = `<span>Próximo puzzle</span>${svg('prox')}`;
          prox.classList.add('pronto');
          prox.focus({ preventScroll: true });
        },
      });
      bts.appendChild(prox);
      history.replaceState(null, '', '#' + id);
      placar();
      if (rolar) document.getElementById('treino').scrollIntoView({ behavior: suave(), block: 'start' });
    }
    function proximo() {
      const l = fila();
      const i = l.indexOf(atual);
      // o próximo da fila que ainda não foi resolvido; se não houver, o seguinte
      const depois = l.slice(i + 1).concat(l.slice(0, Math.max(0, i)));
      carregar(depois.find(id => !reg(id).r) || depois[0] || (l.includes(atual) && f.modo === '' ? atual : null));
    }
    function salvarF() { estado.pzf = f; gravar(); }
    function pintarF() {
      document.querySelectorAll('.pzt-filtros [data-nivel]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.nivel === f.nivel)));
      document.querySelectorAll('.pzt-filtros select[data-f]').forEach(s => { s.value = f[s.dataset.f]; });
    }
    document.querySelector('.pzt-filtros').addEventListener('click', e => {
      const b = e.target.closest('[data-nivel]');
      if (!b) return;
      f.nivel = b.dataset.nivel;
      salvarF(); pintarF();
      carregar(fila()[0]);
    });
    document.querySelectorAll('.pzt-filtros select[data-f]').forEach(s => s.addEventListener('change', () => { f[s.dataset.f] = s.value; salvarF(); carregar(fila()[0]); }));
    document.querySelector('.pzt-lista').addEventListener('click', e => {
      const a = e.target.closest('a[data-pz]');
      if (!a) return;
      e.preventDefault();
      carregar(a.dataset.pz, true);
    });
    pintarF();
    const doHash = decodeURIComponent(location.hash.slice(1));
    carregar(todos[doHash] ? doHash : fila()[0]);
  }

  function iniciar() {
    if (document.querySelector('.ap-hub .ap-sec')) { indice(); busca(); }
    if (document.body.classList.contains('ap-art')) artigo();
    if (document.body.classList.contains('ap-pz-page')) treino();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
  // voltar pelo histórico (bfcache) mostra o progresso atualizado
  addEventListener('pageshow', e => {
    if (!e.persisted || !document.querySelector('.ap-hub .ap-sec')) return;
    Object.assign(estado, ler());
    arrumar();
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
