/* Aprender xadrez: o que deixa os guias com cara de app.
   - Índice: trilha por nível com progresso (guardado só neste aparelho),
     "continuar de onde parou", busca e filtros dos guias.
   - Artigo: barra de leitura, folha com o sumário e a trilha inteira,
     diagramas que passam os lances com ◀ ▶, "marcar como lido" e os
     exercícios do tema.
   - Exercícios dos guias: o tabuleiro e a correção vêm de js/puzzles-motor.js.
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
    trilha: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/>',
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
    if (document.querySelector('.ap-sum-btn.vis')) t.style.marginBottom = '60px';   // não cobrir o Sumário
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
    const filhos = [...tab.children].filter(e => e.tagName !== 'svg');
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
    if (feitos) txt.textContent = feitos === total ? `Você leu os ${total} guias. Que tal rever um deles ou resolver puzzles?` : `${feitos} de ${total} guias lidos. Continue de onde parou.`;
    if (alvo) { btn.href = '/aprender/' + alvo; btn.textContent = rotulo + titulo(alvo); }
    else if (feitos === total && total) { btn.href = '/puzzles'; btn.textContent = 'Resolver puzzles'; }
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

  /* ══ Celular: o guia em páginas ═════════════════════════════════
     As colunas vêm do CSS (aprender-figuras.css); aqui, o tamanho das figuras, as setas, o número da página e
     o lugar em que a pessoa parou. */
  const EM_PAGINAS = matchMedia('(max-width: 760px) and (scripting: enabled)');
  let guia = null;
  function paginar(slug) {
    const rolo = document.querySelector('.ap-content'), MENOR = 208;   // tabuleiro menor que isto não divide a página com o parágrafo
    const rodape = document.querySelector('body>.info-footer');
    if (rodape) rolo.append(rodape);
    const pe = document.createElement('div');
    pe.className = 'guia-pe';
    pe.innerHTML = `<button type="button" aria-label="Página anterior">${svg('ant')}</button><button type="button" class="guia-sum" aria-haspopup="dialog">${svg('lista')}<span>Sumário</span><small role="status"></small></button><button type="button" aria-label="Próxima página">${svg('prox')}</button>`;
    rolo.after(pe);
    const [antes, sum, depois] = pe.children, conta = sum.querySelector('small');
    const partes = [...rolo.querySelectorAll('p,h1,h2,h3,li,tr,dt,dd,figure,.pz')];
    let pag = 0, total = 1, larg = 0, alt = 0, paginas = [], figuras = [], guardar = 0;
    const ouvir = [];
    rolo.querySelectorAll('table').forEach(t => { const c = [...t.rows[0].cells].map(h => h.textContent.trim()); [...t.rows].forEach(l => [...l.cells].forEach((d, i) => { d.dataset.col = c[i]; })); });
    const paginaDe = el => { const r = el.getClientRects()[0] || el.getBoundingClientRect(); return Math.max(0, Math.min(total - 1, Math.floor((r.left - rolo.getBoundingClientRect().left + rolo.scrollLeft) / larg + .01))); };

    // Cada figura ganha o maior tabuleiro que ainda deixa a legenda (e o parágrafo que a apresenta, se der) na mesma página.
    function ajustar() {
      const cs = getComputedStyle(rolo), H = rolo.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), L = rolo.clientWidth - 2 * parseFloat(cs.paddingLeft);
      const deitado = L > H * 1.6;
      rolo.querySelectorAll('table').forEach(t => { t.classList.remove('em-cartoes'); t.classList.toggle('em-cartoes', t.offsetWidth > L + 1 || (!deitado && t.rows[0].cells.length > 2)); });
      // deitado, o desenho da abertura fica ao lado do título; se o resumo for comprido demais para isso, sai (ele se repete no texto)
      const cab = rolo.querySelector('.ap-cab'), res = cab && cab.querySelector('.info-summary');
      if (cab) { cab.classList.remove('solta'); if (deitado && res && res.offsetTop + res.offsetHeight > H - 14) cab.classList.add('solta'); }
      // parágrafo que não cabe numa página junto do próprio título continua na seguinte
      partes.forEach(e => { if (e.matches('p,li')) { const h = e.previousElementSibling; e.classList.toggle('longo', e.offsetHeight + (h && h.matches('h1,h2,h3') ? h.offsetHeight + 24 : 0) > H); } });
      // cada legenda da demonstração tem um tamanho: vale a maior, e nada pula durante a cena
      rolo.querySelectorAll('.demo-leg').forEach(l => { const t = l.textContent; let m = 0; l.style.minHeight = ''; l.closest('.demo').querySelectorAll('.demo-cena').forEach(c => { l.textContent = c.dataset.leg || ''; m = Math.max(m, l.offsetHeight); }); l.textContent = t; l.style.minHeight = m + 'px'; });
      const esqs = [...rolo.querySelectorAll('.esq')]; esqs.forEach(e => { e.style.zoom = ''; }); esqs.map(e => e.offsetHeight).forEach((h, i) => { if (h > H) esqs[i].style.zoom = H / h; });
      const medidas = [...rolo.querySelectorAll('.tab-fig,.demo,.pz')].filter(f => f.checkVisibility()).map(f => {
        const t = f.querySelector('.tab,.demo-palco'), pz = f.matches('.pz');
        const p = pz ? null : f.previousElementSibling || (f.parentElement.matches('.tab-par') ? f.parentElement.previousElementSibling : null);
        let ini = p && p.matches('p,h2,h3') ? p : null;
        while (ini && ini.previousElementSibling && ini.previousElementSibling.matches('h2,h3')) ini = ini.previousElementSibling;
        return { f, p: ini && p, forma: t.offsetHeight / t.offsetWidth, resto: deitado ? 0 : f.offsetHeight - t.offsetHeight + (pz ? 6 : 0), chega: ini ? f.getBoundingClientRect().top - ini.getBoundingClientRect().top : 0 };
      });
      // solução que deixaria o tabuleiro pequeno demais vai para a página seguinte
      for (const m of medidas) { const x = m.f.matches('.pz') && m.f.querySelector('.pz-expl'), duas = !!x && x.offsetHeight > 0 && (deitado ? x.parentElement.offsetHeight > H : H - m.resto < MENOR); if (duas && !deitado) m.resto -= x.offsetHeight - 14; m.f.classList.toggle('duas', duas); }
      for (const { f, p, forma, resto, chega } of medidas) {
        const junto = !!p && (p.matches('h2,h3') || chega + resto + MENOR <= H), sobra = H - resto - (junto ? chega : 0);
        const lado = Math.min(deitado ? L * (f.matches('.demo') ? .42 : .5) : Math.min(L, 420), Math.max(f.matches('.demo') ? 170 : 120, sobra) / forma);
        f.style.setProperty('--lado', Math.floor(lado / 8) * 8 + 'px');
        if (p) p.classList.toggle('junto', junto);
      }
    }
    // a última coisa do texto diz quantas páginas são
    const contar = () => Math.max(0, ...[...rolo.querySelectorAll('.ap-corpo>*,.ap-cta,.ap-card,.info-footer>*')].map(paginaReal)) + 1;
    const paginaReal = e => { const r = [...e.getClientRects()].pop(); return r ? Math.floor((r.left - rolo.getBoundingClientRect().left + rolo.scrollLeft) / rolo.clientWidth + .01) : 0; };
    function montar(onde) {
      const ali = onde === undefined ? lugar() : onde;
      rolo.querySelectorAll('.guia-marca').forEach(m => m.remove());
      rolo.classList.add('medindo');
      rolo.querySelectorAll('.pz.duas').forEach(z => z.classList.remove('duas'));
      ajustar();
      rolo.classList.remove('medindo');
      larg = rolo.clientWidth; alt = rolo.clientHeight;
      // o Chrome às vezes guarda a divisão anterior: trocar o número de colunas obriga a dividir de novo
      rolo.style.columnCount = 2; rolo.offsetWidth; rolo.style.columnCount = '';
      const x0 = rolo.getBoundingClientRect().left - rolo.scrollLeft, qual = e => { const r = e.getClientRects()[0]; return r ? Math.floor((r.left - x0) / larg + .01) : -1; };
      paginas = partes.map(qual);
      total = contar();
      figuras = [...rolo.querySelectorAll('.tab-fig,.pz,.ap-card')].map(f => [qual(f), f]);
      rolo.insertAdjacentHTML('beforeend', Array.from({ length: total }, (_, k) => `<i class="guia-marca" style="left:${k * 100}%"></i>`).join(''));
      ir(ali instanceof Element ? paginaDe(ali) : ali ? Math.max(0, paginas[ali[0]] || 0) + ali[1] : 0, 'instant');
    }
    // a parte que abre a página de agora (a página muda de número com a tela e a letra; a parte, não)
    function lugar() {
      if (!paginas.length) return null;
      let k = paginas.indexOf(pag);
      if (k < 0) { k = 0; paginas.forEach((p, i) => { if (p >= 0 && p < pag) k = i; }); }
      return [k, pag - paginas[k]];
    }
    function virou() {
      conta.textContent = `${pag + 1} de ${total}`;
      antes.disabled = !pag; depois.disabled = pag >= total - 1;
      for (const [p, f] of figuras) if (p >= pag - 1 && p <= pag + 2) f.querySelectorAll('img[loading=lazy]').forEach(i => { i.loading = 'eager'; });
      ouvir.forEach(f => f());
      clearTimeout(guardar);
      guardar = setTimeout(anotar, 400);
    }
    const anotar = () => { estado.pag = estado.pag || {}; estado.pag[slug] = lugar(); gravar(); };
    function ir(p, modo) {
      pag = Math.max(0, Math.min(total - 1, p));
      rolo.scrollTo({ left: pag * larg, top: 0, behavior: modo || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth') });
      virou();
    }
    const mostrar = el => ir(paginaDe(el), 'instant');
    let indo = 0;
    pe.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b === antes || b === depois) { indo = Date.now(); ir(pag + (b === depois ? 1 : -1)); }
    });
    // arrastar para o lado, busca do navegador, Tab e links: quem anda é o navegador; aqui só se acompanha
    rolo.addEventListener('scroll', () => {
      if (rolo.clientWidth !== larg) return;   // girando: quem acerta é montar()
      const p = Math.round(rolo.scrollLeft / larg);
      if (p !== pag && Date.now() - indo > 700) { pag = p; virou(); }
    }, { passive: true });
    rolo.addEventListener('scrollend', () => { indo = 0; if (rolo.clientWidth !== larg) return; const p = Math.round(rolo.scrollLeft / larg); if (p !== pag) { pag = p; virou(); } });
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]'), alvo = a && document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!alvo || !rolo.contains(alvo) || e.defaultPrevented) return;
      e.preventDefault();
      mostrar(alvo);
      history.replaceState(null, '', a.hash);
    });
    document.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1, PageDown: 1, PageUp: -1 }[e.key];
      if (d && !e.defaultPrevented && !document.querySelector('dialog[open]')) { e.preventDefault(); ir(pag + d); }
    });
    addEventListener('pagehide', anotar);
    let pedido = 0;
    const refazer = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; if (EM_PAGINAS.matches) montar(); }); };
    function vigiar() {
      new ResizeObserver(() => { if (rolo.clientWidth !== larg || rolo.clientHeight !== alt) refazer(); }).observe(rolo);
      rolo.addEventListener('toggle', e => requestAnimationFrame(() => montar(e.target.open ? e.target.lastElementChild : undefined)), true);   // a resposta aberta aparece
      const alturas = new WeakMap(), muda = new ResizeObserver(es => { for (const { target: t } of es) { const h = t.offsetHeight; if (alturas.has(t) && alturas.get(t) !== h) refazer(); alturas.set(t, h); } });
      rolo.querySelectorAll('.pz-lado').forEach(e => muda.observe(e));
      // a letra pode chegar depois da conta (rede lenta)
      document.fonts?.addEventListener('loadingdone', refazer);
      addEventListener('load', () => { if (contar() !== total) refazer(); });
    }
    return { montar, vigiar, mostrar, sum, ouvir, paginaDe, agora: () => pag, parte: () => (total > 1 ? pag / (total - 1) : 1) };
  }

  /* ══ Artigo ══════════════════════════════════════════════════════ */
  function artigo() {
    const slug = document.body.dataset.slug;
    const corpo = document.querySelector('.ap-corpo');
    if (!slug || !corpo) return;
    estado.ultimo = slug;
    gravar();
    if (EM_PAGINAS.matches && window.GambyteFolha) guia = paginar(slug);
    EM_PAGINAS.addEventListener('change', e => { if (e.matches && !guia) location.reload(); });

    /* Vindo do DNA (?de=dna&ponto=pecas): no fim do guia, o treino com as
       posições desse ponto e a volta ao diagnóstico */
    const q = new URLSearchParams(location.search);
    const ponto = q.get('de') === 'dna' && /^[a-z.-]{2,30}$/.test(q.get('ponto') || '') ? q.get('ponto') : '';
    const volta = document.querySelector('.ap-dna-volta');
    if (ponto && volta) {
      const causa = ponto.startsWith('ctx.') ? '' : ponto.split('.')[0];
      document.querySelectorAll('[data-posicoes]').forEach(a => { if (causa) a.href = '/puzzles?posicoes=1&ponto=' + encodeURIComponent(causa); });
      volta.innerHTML = 'Você chegou aqui pelo diagnóstico do seu DNA. Terminou a leitura? Treine abaixo e depois <a href="/dna#plano">volte ao seu diagnóstico</a> para acompanhar a evolução.';
      volta.hidden = false;
      // Quem leu até o bloco de treino estudou o ponto: o DNA compara o erro antes e depois dessa data
      const sec = document.getElementById('treinar');
      if (causa && sec && 'IntersectionObserver' in window) new IntersectionObserver((es, o) => {
        if (!es.some(e => e.isIntersecting)) return;
        o.disconnect();
        try {
          let uid = '';
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!/^sb-.+-auth-token$/.test(k)) continue;
            const v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession || {}).user);
            if (u && u.id) { uid = ':' + u.id; break; }
          }
          const chave = 'gambyte_estudo_v1' + uid; // mesma chave por conta que o treino (GambytePuzzle.chave)
          const e = JSON.parse(localStorage.getItem(chave) || '{}');
          if (!e[causa]) { e[causa] = Date.now(); localStorage.setItem(chave, JSON.stringify(e)); }
        } catch (err) { /* sem armazenamento */ }
      }).observe(sec);
    }

    /* Barra de leitura no topo */
    const barra = document.createElement('div');
    barra.className = 'ap-barra';
    barra.setAttribute('aria-hidden', 'true');
    barra.innerHTML = '<span></span>';
    document.body.appendChild(barra);
    const fio = barra.firstChild;
    const progresso = () => {
      if (guia && EM_PAGINAS.matches) return guia.parte();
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
        if (es.some(e => e.isIntersecting) && !estado.lidos[slug] && !desmarcou) { marcar(true, !guia); obs.disconnect(); }
      });
      obs.observe(fim);
    }

    folha(progresso, slug);
    if (guia) guia.ouvir.push(() => { fio.style.transform = `scaleX(${progresso()})`; });
    addEventListener('scroll', () => { fio.style.transform = `scaleX(${progresso()})`; }, { passive: true });
    if (!guia) fio.style.transform = `scaleX(${progresso()})`;

    document.querySelectorAll('.tab-fig[data-passos]').forEach(diagramaVivo);
    if (window.GambytePuzzle) document.querySelectorAll('.pz[data-pz]').forEach(el => { const d = (dados().pz || {})[el.dataset.pz]; if (d) new GambytePuzzle.Puzzle(el, d, { dica: true }); });
    if (guia) {
      const trecho = performance.getEntriesByType('navigation')[0]?.name.includes(':~:');   // link para um trecho do texto (Google): quem leva é o navegador
      const alvo = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      // depois do script inteiro: as demonstrações, lá embaixo, ainda escolhem a versão de celular; e só então o texto entra (.montado)
      queueMicrotask(() => { guia.montar(alvo || (!trecho && (estado.pag || {})[slug]) || null); guia.vigiar(); document.querySelector('.ap-content').classList.add('montado'); });
    }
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
    if (guia) return sumarioEmFolha();
    // No celular o mesmo conteúdo abre na folha do site, que vira páginas em vez de rolar.
    function sumarioEmFolha() {
      const listas = [...el.querySelectorAll('[data-painel]')], abas = el.querySelector('.ap-folha-abas');
      const d = window.GambyteFolha(temSum ? 'Neste guia' : 'Trilha de estudo', ...listas);
      d.classList.add('guia-folha');
      if (abas) d.querySelector('strong').replaceWith(abas);
      document.body.append(d);
      const trocar = a => { listas.forEach(l => { l.hidden = l.dataset.painel !== a; }); abas?.querySelectorAll('[data-aba]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.aba === a))); };
      abas?.addEventListener('click', e => { const b = e.target.closest('[data-aba]'); if (b) trocar(b.dataset.aba); });
      guia.sum.addEventListener('click', () => {
        let k = -1;
        itens.forEach((h, n) => { if (guia.paginaDe(h) <= guia.agora()) k = n; });
        d.querySelectorAll('[data-painel="sum"] a').forEach((a, n) => { a.classList.toggle('atual', n === k); if (n === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
        d.showModal();
      });
      d.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) d.close(); });
    }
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
      if (alvo) { alvo.scrollIntoView({ behavior: suave(), block: 'start' }); setTimeout(() => history.replaceState(null, '', a.getAttribute('href')), 300); }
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
    const vez = fig.querySelector('.tab-vez');
    const ctrl = document.createElement('div');
    ctrl.className = 'tab-ctrl';
    ctrl.innerHTML = `<button type="button" data-ir="inicio" aria-label="Voltar ao início">${svg('inicio')}</button>`
      + `<button type="button" data-ir="ant" aria-label="Lance anterior">${svg('ant')}</button>`
      + `<span class="tab-lance" aria-live="polite"></span>`
      + `<button type="button" data-ir="prox" aria-label="Próximo lance">${svg('prox')}</button>`
      + `<button type="button" data-ir="fim" aria-label="Ir ao último lance">${svg('fim')}</button>`;
    const acoes = document.createElement('div');
    acoes.className = 'tab-acoes';
    acoes.append(ctrl);
    tab.after(acoes);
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
      if (anterior) animar(cel, anterior, agora, imgsAntes);
      const seta = tab.querySelector('.tab-setas');
      if (seta) seta.style.display = i === ini ? '' : 'none';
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
    if (document.querySelector('.ap-hub .ap-sec')) { indice(); busca(); }
    if (document.body.classList.contains('ap-art')) artigo();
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
  const CURSOR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 8-6 2-3 6z" fill="#fff" stroke="#150c0f" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  const CLIQUE = 300 + 850 + 80;   // ms até o cursor chegar e clicar (ver aprender.css)
  document.querySelectorAll('.demo').forEach(fig => {
    const palco = fig.querySelector('.demo-palco');
    if (!palco) return;
    // Celular (tela de toque ou estreita): cenas próprias, de app, e o dedo no lugar da seta.
    const temCel = !!fig.querySelector('.demo-cena[data-tela="cel"]');
    const deitado = matchMedia('(min-width: 561px) and (max-width: 760px) and (max-height: 500px)').matches;   // a cena alta do celular não cabe
    const cel = temCel && !deitado && (matchMedia('(hover: none) and (pointer: coarse)').matches || palco.clientWidth < 500);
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
