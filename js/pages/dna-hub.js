/* Página /dna: as seções que abrem e fecham e, nelas, a evolução, a lista de partidas e as aberturas.
   Tudo sai dos mesmos resumos do DNA (PlayerDNA) e nada é guardado duas vezes.
   Depende de: player-dna.js, pgn-parser.js; eco-data.js e
   opening-detector.js são carregados só quando a seção Aberturas abre. */
(function () {
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const num = PlayerDNA.num, pct = PlayerDNA.fmtPct;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduzir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, attrs, pai) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (pai) pai.appendChild(e); return e; }
  const partidas = () => PlayerDNA.partidasDe(PlayerDNA.meusNomes());

  /* ── Seções que abrem e fecham: uma por vez (<details name>) ──
     Cada uma tem endereço (#erros, #aberturas, #evolucao, #metodo), então o F5
     e a volta de um guia acham a mesma seção aberta. Os endereços das abas de
     antes continuam valendo. Só a seção aberta é desenhada. */
  const secoes = Array.from(document.querySelectorAll('.dna-sec'));
  const ALIAS = { plano: 'erros', 'dna-plano': 'erros', 'dna-puzzles': 'erros', estatisticas: 'evolucao', historico: 'evolucao', partidas: 'evolucao', dna: '', visao: '' };
  const PARTE = { historico: '#sec-partidas', partidas: '#sec-partidas' };   // endereço de uma parte da seção
  const raiz = document.documentElement;
  const conhece = h => h in ALIAS || secoes.some(s => s.dataset.sec === h);
  const secao = q => secoes.find(s => s.dataset.sec === q);
  function mostrar(pedido) {
    const qual = pedido in ALIAS ? ALIAS[pedido] : secao(pedido) ? pedido : '';
    document.body.dataset.hub = qual;
    secoes.forEach(s => { s.open = s.dataset.sec === qual; });
    if (window.DNACelular) DNACelular.abrir(qual);
    if (window.DNAQuadros) DNAQuadros.abrir(qual);
    // os gráficos medem a largura: desenham com a seção já aberta
    if (window.DNAPagina) DNAPagina.render();
    if (!partidas().length) return;
    if (qual === 'evolucao') { renderNivel(); renderLista(partidas()); }
    if (qual === 'aberturas') abrirExplorador();
  }
  // celular: a seção é uma folha por cima da página (js/pages/dna-celular.js) e não fica no endereço: quem a fecha é o Voltar (menu.js)
  const folha = () => !!window.DNACelular && DNACelular.vale();
  const url = q => location.pathname + location.search + (q && !folha() ? '#' + q : '');
  const estado = (novo, q) => { try { history.replaceState(Object.assign({}, history.state, novo), '', q == null ? location.href : url(q)); } catch (e) { /* ok */ } };
  // O que foi tocado fica no mesmo lugar da tela, e com o foco, enquanto a página muda em volta
  function noLugar(achar, mudar) {
    // celular e janelas do computador: o conteúdo rola por dentro, a página não se mexe
    if (folha() || (window.DNAQuadros && DNAQuadros.vale())) {   // o foco volta depois que tudo se arruma
      const foco = document.activeElement === achar();
      mudar();
      if (foco) requestAnimationFrame(() => { const e = achar(); if (e) e.focus({ preventScroll: true }); });
      return;
    }
    const antes = achar(), y = antes.getBoundingClientRect().top, foco = document.activeElement === antes;
    raiz.classList.add('dna-parado');   // sem a âncora do navegador, que contaria duas vezes
    mudar();
    const e = achar();
    if (e) {
      if (foco) e.focus({ preventScroll: true });
      // o título da seção aberta pode estar preso no alto: vale o lugar da seção
      const s = e.matches('summary') && e.parentElement;
      scrollBy({ top: (s ? s.getBoundingClientRect().top + s.clientTop : e.getBoundingClientRect().top) - y, behavior: 'instant' });
    }
    requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.remove('dna-parado')));
  }
  function rolarAte(e) { if (e) e.scrollIntoView({ behavior: 'instant', block: 'start' }); }
  // Leva a um ponto de uma seção (no celular, abre a caixa dele); o voltar desfaz
  function ir(qual, alvo) {
    estado({ y: scrollY });
    if (document.body.dataset.hub !== qual && !folha()) { try { history.pushState({}, '', url(qual)); } catch (e) { /* ok */ } }
    mostrar(qual);
    const e = (alvo && document.querySelector(alvo)) || secao(qual);
    const cx = e.closest('.cx:not(.aberta)');
    if (cx) cx.firstChild.click();
    rolarAte(e.closest('.cx') || e);
    const foco = e.closest('button') || secao(qual).firstElementChild;
    foco.focus({ preventScroll: true });
  }
  function verAbertura(cor, nome, caminho) {
    exCor = cor; exSel = nome; exCaminho = caminho || null;
    document.querySelectorAll('[data-ex-cor]').forEach(x => x.setAttribute('aria-pressed', x.dataset.exCor === cor ? 'true' : 'false'));
    ir('aberturas', '.ex-palco');
  }
  // o quadro "Evolução e partidas" leva direto à partida tocada, já aberta
  function verPartida(id) {
    aberta = +id; filtro = 'todas'; quantas = LOTE;
    document.querySelectorAll('[data-filtro]').forEach(x => x.setAttribute('aria-pressed', x.dataset.filtro === filtro ? 'true' : 'false'));
    ir('evolucao', `[data-partida="${id}"]`);
  }
  secoes.forEach(s => {
    const tit = s.firstElementChild;
    tit.addEventListener('click', e => {
      e.preventDefault();
      const qual = s.open ? '' : s.dataset.sec;
      s.classList.add('tocada');   // só anima quando a pessoa abre
      noLugar(() => tit, () => mostrar(qual));
      estado({}, qual);
    });
    s.addEventListener('animationend', e => { if (e.target === s.lastElementChild) s.classList.remove('tocada'); });
    // aberta pelo próprio navegador (a busca na página abre a seção que tem a palavra)
    s.addEventListener('toggle', () => { if (s.open && document.body.dataset.hub !== s.dataset.sec) { mostrar(s.dataset.sec); estado({}, s.dataset.sec); } });
  });
  document.addEventListener('click', e => { if (e.target.closest('a[href="#metodo"]')) { e.preventDefault(); ir('metodo'); } });

  /* ══ EVOLUÇÃO E PARTIDAS ═════════════════════════════════════ */
  const LOTE = 10;   // partidas na lista antes do "Mostrar mais"
  let tamComp = 10, compEscolhido = false, filtro = 'todas', aberta = null, quantas = LOTE;

  function renderNivel() {
    const ps = partidas();
    renderRating(ps);
    renderComparacao(ps);
  }

  // Evolução do rating: em cada ponto, o rating estimado com as 10 partidas
  // mais recentes até ali (assim a curva mostra o progresso, em vez de
  // ficar presa às primeiras partidas). Marca o ponto de partida, o melhor
  // momento e o agora. Pode ser só de um ritmo.
  let hRitmo = '', hPeriodo = 0;   // período em dias (0 = tudo)
  const DIA = 86400000;
  const JANELA = 10;
  function renderRating(todas) {
    const svg = $('h-rating'); svg.innerHTML = '';
    const tip = $('h-rating-tip'); tip.hidden = true;
    const resumo = $('h-evo-resumo');
    const ps = PlayerDNA.paraNivel(hRitmo ? todas.filter(p => PlayerDNA.grupoRitmo(p.ritmo) === hRitmo) : todas);
    const ini = ps.length >= 6 ? 2 : 0;   // os primeiros pontos, com 1 ou 2 partidas, dizem pouco
    let ev = ps.map((p, i) => { const r = PlayerDNA.rating(ps.slice(Math.max(0, i - JANELA + 1), i + 1)); return { i, t: +p.quando || 0, valor: r.valor, min: r.min, max: r.max }; }).slice(ini);
    // Período escolhido: conta a partir da partida mais recente
    if (hPeriodo && ev.length) { const corte = ev[ev.length - 1].t - hPeriodo * DIA; ev = ev.filter(e => e.t >= corte); }
    const W = Math.max(300, Math.round(svg.clientWidth || 800)), H = Math.round(svg.clientHeight || 240), dq = document.body.classList.contains('dq'), pad = { l: dq ? 8 : 46, r: dq ? 8 : 16, t: 26, b: 26 };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const nomeR = { bullet: 'Bullet', blitz: 'Blitz', rapida: 'Rápida' }[hRitmo];
    if (ev.length < 2) {
      resumo.innerHTML = '';
      const t = el('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', class: 'ev-rot' }, svg);
      t.textContent = dq ? 'Poucas partidas ainda' : ps.length ? `Com ${ps.length} ${ps.length === 1 ? 'partida' : 'partidas'}${nomeR ? ' de ' + nomeR : ''}, ainda não dá para mostrar a evolução.` : `Nenhuma partida${nomeR ? ' de ' + nomeR : ''} no DNA ainda.`;
      return;
    }
    const comeco = ev[0], agora = ev[ev.length - 1];
    const t0 = ev[0].t, t1 = ev[ev.length - 1].t, porTempo = t1 - t0 > DIA / 2 && ev.every(e => e.t);
    // Pontos do desenho: partidas juntadas em grupos e média leve, para a linha
    // mostrar a tendência sem degraus. Início e Agora ficam com o valor real.
    const pts = suavizar(ev, porTempo);
    const melhor = pts.reduce((m, e) => e.valor > m.valor ? e : m, pts[0]), nMelhor = Math.round(melhor.valor / 25) * 25;   // de 25 em 25, como todo nível
    const dif = agora.valor - comeco.valor;
    const mes = e => { const d = new Date(e.t); return !e.t || isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
    const tempo = duracao(agora.t - comeco.t);
    resumo.innerHTML = `Nas ${ps.length > JANELA ? `suas últimas ${JANELA} partidas` : 'suas partidas até agora'}${nomeR ? ' de ' + nomeR.toLowerCase() : ''}, você jogou no nível <b>${agora.valor}</b>: ${Math.abs(dif) < 25 ? 'o mesmo do começo' : `<b class="${dif > 0 ? 'sobe' : 'desce'}">${Math.abs(dif)} ${dif > 0 ? 'acima' : 'abaixo'}</b> do começo`}${tempo === 'hoje' ? '' : `, há ${tempo}`}.${melhor.valor > agora.valor + 25 && mes(melhor) ? ` O melhor momento foi em ${mes(melhor)}: ${nMelhor}.` : ''}`;
    let menor = Math.min(...pts.map(e => e.valor)), maior = Math.max(...pts.map(e => e.valor));
    if (maior - menor < 160) { const m = (maior + menor) / 2; menor = m - 80; maior = m + 80; }
    const { lo, hi, marcas } = DNAPagina.escala(menor, maior + 20, [50, 100, 200, 500]);
    const pos = k => porTempo ? (pts[k].t - t0) / (t1 - t0) : k / (pts.length - 1);
    const X = k => pad.l + pos(k) * (W - pad.l - pad.r);
    // Marcas do tempo embaixo: dias, meses ou anos, conforme o período
    if (porTempo) {
      const passo = escalaTempo(t1 - t0);
      const datas = passo.marcas(t0, t1);
      for (const t of dq && datas.length > 2 ? [datas[0], datas[datas.length - 1]] : datas) {
        const x = pad.l + (t - t0) / (t1 - t0) * (W - pad.l - pad.r);
        el('line', { class: 'ev-grade', x1: x, x2: x, y1: pad.t, y2: H - pad.b, opacity: .5 }, svg);
        el('text', { class: 'ev-rot', x: dq ? (t === datas[0] ? pad.l : W - pad.r) : x, y: H - 6, 'text-anchor': !dq ? 'middle' : t === datas[0] ? 'start' : 'end' }, svg).textContent = passo.rotulo(new Date(t));
      }
    }
    const Y = v => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
    for (const v of marcas) {
      const y = Y(v);
      el('line', { class: 'ev-grade', x1: pad.l, x2: W - pad.r, y1: y, y2: y }, svg);
      if (!dq) el('text', { class: 'ev-rot', x: pad.l - 8, y: y + 4, 'text-anchor': 'end' }, svg).textContent = v;   // nos quadros só Início e Agora levam número
    }
    const P = pts.map((e, k) => [X(k), Y(e.valor)]);
    const caminho = curva(P);
    // área com degradê embaixo da linha
    const gid = 'h-evo-grad';
    const defs = el('defs', {}, svg), lg = el('linearGradient', { id: gid, x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
    el('stop', { offset: '0', 'stop-color': '#f6c3bd', 'stop-opacity': '.28' }, lg);
    el('stop', { offset: '1', 'stop-color': '#f6c3bd', 'stop-opacity': '0' }, lg);
    const area = el('path', { d: `${caminho}L${P[P.length - 1][0].toFixed(1)},${H - pad.b}L${P[0][0].toFixed(1)},${H - pad.b}Z`, fill: `url(#${gid})` }, svg);
    // linha tracejada do ponto de partida, para ver o quanto subiu
    el('line', { x1: pad.l, x2: W - pad.r, y1: Y(comeco.valor), y2: Y(comeco.valor), stroke: 'rgba(255,255,255,.22)', 'stroke-dasharray': '4 5' }, svg);
    const linha = el('path', { class: 'ev-linha', d: caminho }, svg);
    if (!reduzir && !document.body.classList.contains('dq') && linha.getTotalLength) {
      const c = linha.getTotalLength(); linha.style.strokeDasharray = c; linha.style.strokeDashoffset = c; linha.getBoundingClientRect();
      linha.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.2,.75,.2,1)'; requestAnimationFrame(() => { linha.style.strokeDashoffset = 0; });
      area.style.opacity = 0; area.style.transition = 'opacity .9s ease .35s'; requestAnimationFrame(() => { area.style.opacity = 1; });
    }
    const marca = (k, txt, cls) => {
      el('circle', { cx: P[k][0], cy: P[k][1], r: 5, class: 'h-marca ' + cls }, svg);
      const anc = k === 0 ? 'start' : k === pts.length - 1 ? 'end' : 'middle';
      // nos quadros a letra é maior: o nome fica acima do traço todo que passa embaixo dele
      const y = dq ? Math.max(14, Math.min(...P.filter(q => Math.abs(q[0] - P[k][0]) < 115).map(q => q[1])) - 11) : P[k][1] - 11;
      el('text', { x: P[k][0], y, 'text-anchor': anc, class: 'h-marca-rot ' + cls }, svg).textContent = txt;
    };
    const kMelhor = pts.indexOf(melhor);
    marca(0, `Início ${comeco.valor}`, 'ini');
    if (kMelhor !== 0 && kMelhor !== pts.length - 1 && melhor.valor > agora.valor) marca(kMelhor, dq ? '' : `Melhor ${nMelhor}`, 'top');
    marca(pts.length - 1, `Agora ${agora.valor}`, 'fim');
    const cursor = el('line', { class: 'ev-cursor', y1: pad.t, y2: H - pad.b, visibility: 'hidden' }, svg);
    const pt = el('circle', { class: 'ev-pt on', r: 5, visibility: 'hidden' }, svg);
    const alvo = el('rect', { x: pad.l, y: 0, width: W - pad.l - pad.r, height: H, fill: 'transparent' }, svg);
    const mover = e => {
      const r = svg.getBoundingClientRect();
      const xm = (e.clientX - r.left) / r.width * W;
      let k = 0; P.forEach((q, j) => { if (Math.abs(q[0] - xm) < Math.abs(P[k][0] - xm)) k = j; });
      const g = pts[k], p = ps[g.i], d = new Date(g.t || p.quando);
      cursor.setAttribute('x1', P[k][0]); cursor.setAttribute('x2', P[k][0]); cursor.setAttribute('visibility', 'visible');
      pt.setAttribute('cx', P[k][0]); pt.setAttribute('cy', P[k][1]); pt.setAttribute('visibility', 'visible');
      const desde = g.valor - comeco.valor;
      const quem = g.n > 1 ? `${g.n} partidas${nomeR ? ' de ' + nomeR : ''}` : `Partida ${g.i + 1}${nomeR ? ' de ' + nomeR : ''}`;
      const res = g.n > 1 ? '' : ` · contra ${esc(p.adv.nome)} · ${p.pontos === 1 ? 'vitória' : p.pontos === 0 ? 'derrota' : p.pontos === .5 ? 'empate' : 'sem resultado'}`;
      tip.innerHTML = `${quem} · ${isNaN(d) ? '' : d.toLocaleDateString('pt-BR')}<br>Nível estimado <b>${g.valor}</b><br>${desde ? `${desde > 0 ? '+' : ''}${desde} desde o início` : 'igual ao início'}${res}`;
      tip.style.left = (P[k][0] / W * r.width) + 'px'; tip.style.top = (P[k][1] / H * r.height) + 'px'; tip.hidden = false;
    };
    alvo.addEventListener('pointermove', mover); alvo.addEventListener('pointerdown', mover);
    alvo.addEventListener('pointerleave', () => { tip.hidden = true; cursor.setAttribute('visibility', 'hidden'); pt.setAttribute('visibility', 'hidden'); });
  }
  // Junta as partidas em até 40 grupos (pelo tempo, ou pela ordem) e tira a
  // média de cada um; depois uma média móvel leve (pesos 1-2-3-2-1).
  function suavizar(ev, porTempo) {
    const N = 40;
    let grupos;
    if (ev.length <= N) grupos = ev.map(e => [e]);
    else {
      grupos = Array.from({ length: N }, () => []);
      const t0 = ev[0].t, t1 = ev[ev.length - 1].t;
      ev.forEach((e, k) => { const f = porTempo ? (e.t - t0) / (t1 - t0) : k / (ev.length - 1); grupos[Math.min(N - 1, Math.floor(f * N))].push(e); });
      grupos = grupos.filter(g => g.length);
    }
    const media = (g, c) => g.reduce((s, e) => s + e[c], 0) / g.length;
    const pts = grupos.map(g => ({ i: g[g.length - 1].i, t: media(g, 't'), valor: media(g, 'valor'), n: g.length }));
    const v = pts.map(x => x.valor);
    pts.forEach((x, k) => {
      if (k === 0 || k === pts.length - 1) return;
      let s = 0, w = 0;
      for (let j = -2; j <= 2; j++) { const q = v[k + j]; if (q == null) continue; const peso = 3 - Math.abs(j); s += q * peso; w += peso; }
      x.valor = s / w;
    });
    const a = ev[0], b = ev[ev.length - 1];
    Object.assign(pts[0], { valor: a.valor, t: a.t });
    Object.assign(pts[pts.length - 1], { valor: b.valor, t: b.t, i: b.i });
    pts.forEach(x => { x.valor = Math.round(x.valor); });
    return pts;
  }
  // Curva suave que passa por todos os pontos sem inventar picos (cúbica monótona).
  function curva(P) {
    const f = n => n.toFixed(1), n = P.length;
    if (n < 3) return P.map((q, k) => `${k ? 'L' : 'M'}${f(q[0])},${f(q[1])}`).join('');
    const d = [], m = [];
    for (let k = 0; k < n - 1; k++) d.push((P[k + 1][1] - P[k][1]) / ((P[k + 1][0] - P[k][0]) || 1e-6));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let k = 1; k < n - 1; k++) m[k] = d[k - 1] * d[k] <= 0 ? 0 : (d[k - 1] + d[k]) / 2;
    for (let k = 0; k < n - 1; k++) {
      if (d[k] === 0) { m[k] = m[k + 1] = 0; continue; }
      const a = m[k] / d[k], b = m[k + 1] / d[k], s = a * a + b * b;
      if (s > 9) { const t = 3 / Math.sqrt(s); m[k] = t * a * d[k]; m[k + 1] = t * b * d[k]; }
    }
    let s = `M${f(P[0][0])},${f(P[0][1])}`;
    for (let k = 0; k < n - 1; k++) {
      const h = (P[k + 1][0] - P[k][0]) / 3;
      s += `C${f(P[k][0] + h)},${f(P[k][1] + m[k] * h)} ${f(P[k + 1][0] - h)},${f(P[k + 1][1] - m[k + 1] * h)} ${f(P[k + 1][0])},${f(P[k + 1][1])}`;
    }
    return s;
  }
  function duracao(ms) {
    const dias = Math.max(0, Math.round(ms / DIA));
    if (dias < 1) return 'hoje';
    if (dias < 60) return `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
    const meses = Math.round(dias / 30.4);
    if (meses < 24) return `${meses} meses`;
    const anos = dias / 365.25;
    return `${anos.toFixed(1).replace('.', ',').replace(',0', '')} anos`;
  }
  // Escala do eixo do tempo: até ~2 meses, dias; até ~2 anos, meses; depois, anos.
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function escalaTempo(ms) {
    const dias = ms / DIA;
    if (dias <= 62) {
      const cada = dias <= 8 ? 1 : dias <= 16 ? 2 : dias <= 35 ? 7 : 14;
      return { rotulo: d => `${d.getDate()}/${d.getMonth() + 1}`, marcas: (a, b) => { const out = []; const d = new Date(a); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1); for (; +d <= b; d.setDate(d.getDate() + cada)) out.push(+d); return out; } };
    }
    if (dias <= 730) {
      const cada = dias <= 200 ? 1 : dias <= 400 ? 2 : 3;
      // com mais de ~6 meses, todo mês leva o ano ("set/25"), para não confundir
      return { rotulo: d => `${MES[d.getMonth()]}${dias > 200 || d.getMonth() === 0 ? '/' + String(d.getFullYear()).slice(2) : ''}`, marcas: (a, b) => { const out = []; const d = new Date(a); d.setDate(1); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() + 1); for (; +d <= b; d.setMonth(d.getMonth() + cada)) out.push(+d); return out; } };
    }
    const cada = dias <= 3650 ? 1 : 2;
    return { rotulo: d => String(d.getFullYear()), marcas: (a, b) => { const out = []; const d = new Date(new Date(a).getFullYear() + 1, 0, 1); for (; +d <= b; d.setFullYear(d.getFullYear() + cada)) out.push(+d); return out; } };
  }
  document.querySelectorAll('[data-hper]').forEach(b => b.addEventListener('click', () => {
    hPeriodo = +b.dataset.hper;
    document.querySelectorAll('[data-hper]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    renderRating(partidas());
  }));
  document.querySelectorAll('[data-hrit]').forEach(b => b.addEventListener('click', () => {
    hRitmo = b.dataset.hrit;
    document.querySelectorAll('[data-hrit]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    renderRating(partidas());
  }));

  // Últimas N partidas contra as N anteriores
  function renderComparacao(ps) {
    const box = $('h-comp');
    // Sem escolha da pessoa: o maior período que os dados permitem
    if (!compEscolhido) {
      tamComp = ps.length >= 40 ? 20 : ps.length >= 20 ? 10 : 5;
      document.querySelectorAll('[data-comp]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.comp === tamComp ? 'true' : 'false'));
    }
    if (ps.length < tamComp * 2) {
      $('h-comp-sub').textContent = `Precisa de ${tamComp * 2} partidas (há ${ps.length}). Escolha um período menor ou analise mais partidas.`;
      box.innerHTML = '';
      return;
    }
    $('h-comp-sub').textContent = `Suas últimas ${tamComp} partidas contra as ${tamComp} anteriores.`;
    const nomes = PlayerDNA.meusNomes(), todos = PlayerDNA.ler();
    const sub = arr => { const ids = new Set(arr.map(p => p.id)); return PlayerDNA.calcular(nomes, todos.filter(x => ids.has(x.id))); };
    const agora = sub(ps.slice(-tamComp)), antes = sub(ps.slice(-tamComp * 2, -tamComp));
    const linhas = [
      // só um dos lados com o rating dos adversários: não dá para comparar
      ...(antes.rating.palpite === agora.rating.palpite ? [['Nível', antes.rating.valor, agora.rating.valor, v => String(v), 1, 25]] : []),
      ['Precisão', antes.precisao, agora.precisao, v => pct(v), 1, 1],
      ['Pontos', antes.pontos == null ? null : antes.pontos * 100, agora.pontos == null ? null : agora.pontos * 100, v => v == null ? '—' : Math.round(v) + '%', 1, 5],
      ['Gafes por partida', antes.erros.blunder, agora.erros.blunder, v => num(v), -1, .15],
      ['Erros por partida', antes.erros.mistake, agora.erros.mistake, v => num(v), -1, .2],
      ['Achou o único lance bom', antes.tatica.pct == null ? null : antes.tatica.pct * 100, agora.tatica.pct == null ? null : agora.tatica.pct * 100, v => v == null ? '—' : Math.round(v) + '%', 1, 5],
    ];
    box.innerHTML = `<div class="hc-cab"><span></span><span>Antes</span><span>Agora</span></div>` + linhas.map(([n, a, b, f, bom, min]) => {
      const d = a == null || b == null ? null : b - a;
      const cls = d == null || Math.abs(d) < min ? 'igual' : (d * bom > 0 ? 'melhor' : 'pior');
      const seta = cls === 'igual' ? '=' : d > 0 ? '▲' : '▼';
      return `<div class="hc-linha ${cls}"><span>${n}</span><span>${f(a)}</span><span><b>${f(b)}</b><i aria-label="${cls}">${seta}</i></span></div>`;
    }).join('');
  }

  function ehPro() {
    try {
      const c = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null');
      if (!c || !c.pro) return false;
      for (let i = 0; i < localStorage.length; i++) if (/^sb-.*-auth-token$/.test(localStorage.key(i))) return true;
    } catch (e) { /* ok */ }
    return false;
  }

  function renderLista(ps) {
    const todos = PlayerDNA.calcular(PlayerDNA.meusNomes());
    let lista = ps.slice().reverse();
    if (filtro === 'v') lista = lista.filter(p => p.pontos === 1);
    if (filtro === 'd') lista = lista.filter(p => p.pontos === 0);
    if (filtro === 'w' || filtro === 'b') lista = lista.filter(p => p.cor === filtro);
    const pro = ehPro();
    $('h-lista').innerHTML = lista.length ? '<li class="hl-cab" aria-hidden="true"><span>Data</span><span></span><span>Adversário e abertura</span><span></span><span>Precisão</span><span>Nível</span></li>' + lista.slice(0, quantas).map(p => {
      const d = new Date(p.quando);
      const res = p.pontos === 1 ? ['v', 'V'] : p.pontos === 0 ? ['d', 'D'] : p.pontos === .5 ? ['e', 'E'] : ['s', '–'];
      const ab = aberta === p.id;
      const dif = todos.precisao != null && p.eu.acc != null ? p.eu.acc - todos.precisao : null;
      const fase = (k, n) => p.eu.fases && p.eu.fases[k] != null ? `<span>${n} <b>${Math.round(p.eu.fases[k])}%</b></span>` : '';
      return `<li class="hl${ab ? ' aberta' : ''}">
        <button type="button" class="hl-btn" data-partida="${p.id}" aria-expanded="${ab}">
          <span class="hl-data">${isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })}${PlayerDNA.ritmoRotulo(p.ritmo) ? `<small class="hl-ritmo">${esc(PlayerDNA.ritmoRotulo(p.ritmo).split(' · ')[0])}</small>` : ''}</span>
          <span class="hl-cor hl-${p.cor}" title="${p.cor === 'w' ? 'Você de brancas' : 'Você de pretas'}"></span>
          <span class="hl-adv">${esc(p.adv.nome)}${p.adv.elo ? ` <small>${p.adv.elo}</small>` : ''}<small class="hl-ab">${esc(p.minha || '')}${p.deles && p.deles !== p.minha ? ` · contra ${esc(p.deles)}` : ''}</small></span>
          <span class="hl-res hl-res-${res[0]}" title="${{ v: 'Vitória', d: 'Derrota', e: 'Empate', s: 'Sem resultado' }[res[0]]}">${res[1]}</span>
          <span class="hl-num">${pct(p.eu.acc)}</span>
          <span class="hl-num hl-niv">${p.eu.nivel || '—'}</span>
        </button>
        ${ab ? `<div class="hl-det">
          <div class="hl-fases"><span class="hl-so-cel">${isNaN(d) ? '' : d.toLocaleDateString('pt-BR')}${PlayerDNA.ritmoRotulo(p.ritmo) ? ' · ' + esc(PlayerDNA.ritmoRotulo(p.ritmo)) : ''}</span><span class="hl-so-cel">Nível <b>${p.eu.nivel || '—'}</b></span>${fase('opening', 'Abertura')}${fase('midgame', 'Meio-jogo')}${fase('endgame', 'Final')}<span>Gafes <b>${(p.eu.cont && p.eu.cont.blunder) || 0}</b></span><span>Erros <b>${(p.eu.cont && p.eu.cont.mistake) || 0}</b></span></div>
          ${dif && Math.abs(dif) >= .05 ? `<p class="hl-comp">Precisão ${dif >= 0 ? `<em class="melhor">${num(dif)} pontos acima</em>` : `<em class="pior">${num(-dif)} pontos abaixo</em>`} da sua média (${pct(todos.precisao)}).</p>` : ''}
          <div class="hl-acoes">${p.temPgn ? (pro ? `<a class="dna-btn" href="/?abrir=${p.id}">Abrir a análise</a>` : `<a class="dna-btn dna-btn-sec" href="/gambyte-premium">Reabrir a análise é do Pro</a>`) : '<span class="dna-sub">Partida antiga: os lances não foram guardados.</span>'}
          ${p.inicio ? `<button type="button" class="dna-btn dna-btn-sec" data-ver-abertura="${p.id}">Ver a abertura</button>` : ''}</div>
        </div>` : ''}
      </li>`;
    }).join('') + (lista.length > quantas ? `<li class="hl-mais"><button type="button" class="dna-btn dna-btn-sec" data-mais>Mostrar mais ${Math.min(30, lista.length - quantas)}</button></li>` : '') : '<li class="dna-sub">Nenhuma partida com esse filtro.</li>';
  }

  $('h-lista').addEventListener('click', e => {
    if (e.target.closest('[data-mais]')) { quantas += 30; renderLista(partidas()); return; }
    const v = e.target.closest('[data-ver-abertura]');
    if (v) { const p = partidas().find(x => String(x.id) === v.dataset.verAbertura); if (p) { verAbertura(p.cor, p.minha, (p.inicio || []).slice(0, p.saida ? p.saida.ply + 1 : 8)); } return; }
    const b = e.target.closest('[data-partida]');
    if (!b) return;
    const id = b.dataset.partida;
    aberta = aberta === +id ? null : +id;
    noLugar(() => $('h-lista').querySelector(`[data-partida="${id}"]`), () => renderLista(partidas()));
  });
  document.querySelectorAll('[data-comp]').forEach(b => b.addEventListener('click', () => {
    tamComp = +b.dataset.comp; compEscolhido = true;
    document.querySelectorAll('[data-comp]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    renderComparacao(partidas());
  }));
  document.querySelectorAll('[data-filtro]').forEach(b => b.addEventListener('click', () => {
    filtro = b.dataset.filtro; quantas = LOTE;
    document.querySelectorAll('[data-filtro]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    renderLista(partidas());
  }));

  /* ══ EXPLORADOR DE ABERTURAS ═════════════════════════════════ */
  let exCor = 'w', exSel = null, exCaminho = [], ecoPronto = null;
  const PECA = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

  function carregar(src) { return new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.appendChild(s); }); }
  function garantirEco() {
    if (!ecoPronto) ecoPronto = (typeof ECO_RAW !== 'undefined' ? Promise.resolve() : carregar('js/data/eco-data.js'))
      .then(() => typeof OpeningDetector !== 'undefined' ? null : carregar('js/modules/opening-detector.js'));
    return ecoPronto;
  }

  function estadoDe(sans) {
    let st = PGNParser.fenToBoard(PGNParser.INITIAL_FEN), antes = null;
    for (const s of sans) { const n = PGNParser.applyMove(st, s); if (!n) break; antes = st; st = n; }
    return { st, antes };
  }
  function desenharTabuleiro(sans) {
    const { st, antes } = estadoDe(sans);
    const flip = exCor === 'b';
    // as peças andam, como nos outros tabuleiros do site (js/puzzles-motor.js)
    const G = window.GambytePuzzle, tab = $('ex-tab'), eraImgs = [...tab.children].map(c => c.querySelector('img')), era = tab.peças;
    let html = '';
    for (let rr = 0; rr < 8; rr++) for (let cc = 0; cc < 8; cc++) {
      const r = flip ? 7 - rr : rr, c = flip ? 7 - cc : cc;
      const p = st.board[r][c];
      const mudou = antes && antes.board[r][c] !== p;
      const claro = (r + c) % 2 === 0;
      html += `<span class="ex-c ${claro ? 'cl' : 'cd'}${mudou ? ' ult' : ''}">${p ? `<img src="/pieces/${PECA[p.toLowerCase()]}-${p === p.toUpperCase() ? 'w' : 'b'}.svg" alt="">` : ''}</span>`;
    }
    tab.innerHTML = html;
    tab.peças = st.board.flat().map(p => p || '');
    if (G && era && tab.offsetParent) {
      // casas e peças na ordem a8..h1, qualquer que seja o lado de baixo
      const vira = l => (flip ? l.slice().reverse() : l);
      G.animar(vira([...tab.children]), era, tab.peças, vira(eraImgs));
    }
    return st;
  }

  function aberturasDe(ps) {
    const m = new Map();
    ps.filter(p => p.cor === exCor && p.minha).forEach(p => {
      const a = m.get(p.minha) || { nome: p.minha, eco: p.eco, n: 0, pts: 0, nPts: 0, comLances: 0, contra: new Map() };
      if (p.deles) a.contra.set(p.deles, (a.contra.get(p.deles) || 0) + 1);
      a.n++; if (p.pontos != null) { a.pts += p.pontos; a.nPts++; }
      if (p.inicio) a.comLances++;
      if (!a.eco && p.eco) a.eco = p.eco;
      m.set(p.minha, a);
    });
    return Array.from(m.values()).sort((a, b) => b.n - a.n);
  }

  function abrirExplorador(escolheu) {
    // quem só joga de uma cor já cai nela
    const outra = exCor === 'w' ? 'b' : 'w', ps = partidas(), tem = c => ps.some(p => p.cor === c && p.minha);
    if (!escolheu && !tem(exCor) && tem(outra)) { exCor = outra; exSel = exCaminho = null; document.querySelectorAll('[data-ex-cor]').forEach(x => x.setAttribute('aria-pressed', x.dataset.exCor === exCor ? 'true' : 'false')); }
    renderListaAberturas();
    garantirEco().then(renderPalco, renderPalco);
  }

  function renderListaAberturas() {
    const ps = partidas(), abs = aberturasDe(ps), V = DNAVisao.aberturas(ps);
    const selo = n => [['pior', 'sua pior'], ['melhor', 'sua melhor']].filter(([k]) => V[k] && V[k].cor === exCor && V[k].nome === n).map(([k, t]) => ` <em class="ex-ab-${k}">${t}</em>`).join('');
    if (!exSel || !abs.some(a => a.nome === exSel)) { exSel = abs[0] ? abs[0].nome : null; exCaminho = null; }
    const mx = Math.max(1, ...abs.map(a => a.n));
    $('ex-cor-txt').textContent = corTxt(ps);
    $('ex-aberturas').innerHTML = abs.length ? abs.map(a => {
      const p = a.nPts ? Math.round(100 * a.pts / a.nPts) : null;
      return `<li><button type="button" class="ex-ab${a.nome === exSel ? ' on' : ''}" data-ab="${esc(a.nome)}">
        <span class="ex-ab-nome">${esc(a.nome)}${selo(a.nome)}</span>
        <span class="ex-ab-freq"><i style="width:${(100 * a.n / mx).toFixed(0)}%"></i></span>
        <span class="ex-ab-num">${a.n} ${a.n === 1 ? 'partida' : 'partidas'} · ${p == null ? '—' : p + '% dos pontos'}</span>
        ${contraTxt(a)}
      </button></li>`;
    }).join('') : `<li class="dna-sub">Nenhuma partida sua de ${exCor === 'w' ? 'brancas' : 'pretas'}${ps.some(p => p.cor === exCor) ? ' com a abertura reconhecida' : ' até agora'}.</li>`;
  }

  // A diferença entre as cores e até onde vai a teoria, somando todas as partidas
  function corTxt(ps) {
    const med = l => l.reduce((s, x) => s + x, 0) / l.length, pts = c => ps.filter(p => p.cor === c && p.pontos != null).map(p => p.pontos), w = pts('w'), b = pts('b'), out = [];
    if (w.length >= 3 && b.length >= 3) {
      const pw = Math.round(med(w) * 100), pb = Math.round(med(b) * 100);
      if (Math.abs(pw - pb) >= 15) out.push(`Você rende mais de ${pw > pb ? 'brancas' : 'pretas'}: ${Math.max(pw, pb)}% dos pontos, contra ${Math.min(pw, pb)}%.`);
    }
    const t = teoria(ps);
    if (t) out.push(t);
    return out.join(' ');
  }
  function teoria(ps) {
    const saidas = ps.filter(p => p.saida).map(p => Math.floor(p.saida.ply / 2) + 1);
    return saidas.length >= 3 ? `Suas partidas seguem a teoria (os lances já estudados) até o lance ${Math.round(saidas.reduce((s, x) => s + x, 0) / saidas.length)}, em média.` : '';
  }

  // "contra Philidor 2, Siciliana 1": o que o adversário jogou nessas partidas.
  function contraTxt(a) {
    const l = Array.from(a.contra || [], ([n, q]) => ({ n, q })).filter(x => x.n !== a.nome).sort((x, y) => y.q - x.q);
    if (!l.length) return '';
    const txt = l.slice(0, 3).map(x => `${x.n}${x.q > 1 ? ' ' + x.q : ''}`).join(', ') + (l.length > 3 ? '…' : '');
    return `<span class="ex-ab-contra">contra ${esc(txt)}</span>`;
  }

  function renderPalco() {
    document.querySelector('.ex-palco').hidden = !exSel;
    const ps = partidas().filter(p => p.cor === exCor && p.minha === exSel);
    $('ex-nome').textContent = exSel || '';
    const ecos = [...new Set(ps.map(p => p.eco).filter(Boolean))];
    $('ex-eco').textContent = (exCor === 'w' ? 'De brancas' : 'De pretas') + (ecos.length === 1 ? ` · ${ecos[0]}` : '');
    $('ex-resumo').innerHTML = exSel ? DNAVisao.resumoAb(partidas(), exCor, exSel) : '';
    const M = exSel ? DNAVisao.materialAb({ cor: exCor, nome: exSel }) : {};
    $('ex-acoes').innerHTML = (M.id ? `<a class="dna-btn" href="/aberturas?treinar=1#${M.id}">Treinar as linhas</a>` : '') + (M.guia ? `<a class="dna-btn dna-btn-sec" href="/aprender/${M.guia}">Ler o guia</a>` : '') + (M.aula ? `<a class="dna-btn dna-btn-sec" href="/aprender/aula-${M.aula}">Ver a aulinha</a>` : '');
    $('ex-planos').innerHTML = M.planos && M.planos.length ? `<h3 class="dna-rot">Os planos ${exCor === 'w' ? 'das brancas' : 'das pretas'}</h3><ul class="dc-lista">${M.planos.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
    // o tabuleiro começa no caminho que a pessoa mais joga
    const comLances = ps.filter(p => p.inicio);
    if (exCaminho == null) exCaminho = DNAVisao.caminhoAb(ps).sans;
    const st = desenharTabuleiro(exCaminho);

    // caminho clicável
    $('ex-caminho').innerHTML = exCaminho.length
      ? exCaminho.map((m, i) => `${i % 2 === 0 ? `<span class="ex-n">${i / 2 + 1}.</span>` : ''}<button type="button" data-ir="${i + 1}" class="${i === exCaminho.length - 1 ? 'on' : ''}">${esc(m)}</button>`).join(' ')
      : '<span class="dna-sub">Posição inicial</span>';

    // está no livro?
    let livro = '';
    try {
      if (typeof OpeningDetector !== 'undefined' && exCaminho.length) {
        const dentro = OpeningDetector.isBookPosition(PGNParser.boardToFen(st));
        const nome = OpeningDetector.detect(exCaminho);
        livro = `<span class="ex-selo ${dentro ? 'dentro' : 'fora'}">${dentro ? 'Teoria' : 'Fora da teoria'}</span>${nome ? `<span class="ex-var">${esc(typeof AberturaPT !== 'undefined' ? AberturaPT.nome(nome.name) : nome.name)}${nome.variation ? ': ' + esc(typeof AberturaPT !== 'undefined' ? AberturaPT.variante(nome.variation) : nome.variation) : ''}</span>` : ''}`;
      }
    } catch (e) { /* sem livro */ }
    $('ex-livro').innerHTML = livro;

    // próximos lances das suas partidas a partir daqui
    const prox = new Map();
    comLances.forEach(p => {
      if (!exCaminho.every((m, i) => p.inicio[i] === m)) return;
      const nx = p.inicio[exCaminho.length]; if (!nx) return;
      const a = prox.get(nx) || { san: nx, n: 0, pts: 0, nPts: 0, meu: (exCaminho.length % 2 === 0) === (exCor === 'w') };
      a.n++; if (p.pontos != null) { a.pts += p.pontos; a.nPts++; }
      prox.set(nx, a);
    });
    const lista = Array.from(prox.values()).sort((a, b) => b.n - a.n);
    const mx = Math.max(1, ...lista.map(a => a.n));
    document.querySelector('.ex-dica').hidden = !lista.length;
    $('ex-prox').innerHTML = lista.length ? lista.map(a => {
      const p = a.nPts ? Math.round(100 * a.pts / a.nPts) : null;
      return `<li><button type="button" data-prox="${esc(a.san)}"><b>${esc(a.san)}</b><span class="ex-quem">${a.meu ? 'você' : 'adversário'}</span>
        <span class="ex-bar"><i style="width:${(100 * a.n / mx).toFixed(0)}%"></i></span><span class="ex-pn">${a.n}× · ${p == null ? '—' : p + '%'}</span><svg class="ex-ir" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button></li>`;
    }).join('') : `<li class="dna-sub">${comLances.length ? 'Nenhuma das suas partidas seguiu por aqui.' : 'As partidas desta abertura foram analisadas antes de o Gambyte guardar os lances. As próximas análises entram aqui.'}</li>`;

    // onde a partida saiu da teoria
    const saidas = new Map();
    comLances.forEach(p => {
      if (!p.saida) return;
      const k = p.saida.ply + ':' + p.saida.san;
      const a = saidas.get(k) || { ply: p.saida.ply, san: p.saida.san, meu: p.saida.cor === p.cor, n: 0, ex: p };
      a.n++; saidas.set(k, a);
    });
    const ss = Array.from(saidas.values()).sort((a, b) => b.n - a.n).slice(0, 4);
    $('ex-saidas').innerHTML = ss.length ? `<h3 class="dna-rot">Onde saiu da teoria</h3><ul>${ss.map(s => `<li><button type="button" data-saida="${s.ex.id}">
      <b>${Math.floor(s.ply / 2) + 1}${s.ply % 2 === 0 ? '.' : '...'} ${esc(s.san)}</b> <span>${s.meu ? 'você saiu' : 'o adversário saiu'} · ${s.n} ${s.n === 1 ? 'partida' : 'partidas'}</span></button></li>`).join('')}</ul>` : '';
  }

  $('ex-aberturas').addEventListener('click', e => {
    const b = e.target.closest('[data-ab]'); if (!b) return;
    const foco = document.activeElement === b;
    exSel = b.dataset.ab; exCaminho = null; renderListaAberturas(); renderPalco();
    if (foco) $('ex-aberturas').querySelector('.on').focus({ preventScroll: true });
  });
  document.querySelectorAll('[data-ex-cor]').forEach(b => b.addEventListener('click', () => {
    exCor = b.dataset.exCor; exSel = null; exCaminho = null;
    document.querySelectorAll('[data-ex-cor]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    abrirExplorador(true);
  }));
  $('sec-aberturas').addEventListener('click', e => {
    const ir = e.target.closest('[data-ir]'); if (ir) { exCaminho = exCaminho.slice(0, +ir.dataset.ir); renderPalco(); return; }
    const pr = e.target.closest('[data-prox]'); if (pr) { exCaminho = exCaminho.concat(pr.dataset.prox); renderPalco(); return; }
    const sa = e.target.closest('[data-saida]');
    if (sa) { const p = partidas().find(x => String(x.id) === sa.dataset.saida); if (p && p.inicio) { exCaminho = p.inicio.slice(0, p.saida.ply + 1); renderPalco(); } }
  });
  $('ex-voltar').addEventListener('click', () => { if (exCaminho && exCaminho.length) { exCaminho = exCaminho.slice(0, -1); renderPalco(); } });
  $('ex-inicio').addEventListener('click', () => { exCaminho = []; renderPalco(); });

  let t = 0;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (document.body.dataset.hub === 'evolucao') renderRating(partidas()); }, 200); });

  // A linha da seção fechada: o nível de agora contra o do começo (a mesma conta do gráfico)
  function resumo(todas) {
    const ps = PlayerDNA.paraNivel(todas), n = ps.length, em = i => PlayerDNA.rating(ps.slice(Math.max(0, i - JANELA + 1), i + 1)).valor;
    const agora = em(n - 1);
    if (n < 6) return `Nível ${agora} até agora.`;   // com tão poucas, não há começo para comparar
    const dif = agora - em(2);
    return `Nível ${agora} ${n > JANELA ? `nas últimas ${JANELA}` : 'até agora'}, ${Math.abs(dif) < 25 ? 'o mesmo do começo' : `${Math.abs(dif)} ${dif > 0 ? 'acima' : 'abaixo'} do começo`}.`;
  }
  window.DNAHub = { mostrar, ir, verAbertura, verPartida, noLugar, estado, resumo, teoria, renderNivel };

  // Seção pelo endereço: ao chegar, no voltar do navegador e ao trocar só o "#"
  const pedido = () => { const h = location.hash.slice(1); return conhece(h) ? h : ''; };
  const alvo = h => document.querySelector(PARTE[h] || 'x-nada') || secao(document.body.dataset.hub);
  window.addEventListener('popstate', e => {
    if (folha()) { const h = pedido(); if (h) { estado({}, ''); mostrar(h); rolarAte(alvo(h)); } return; }
    mostrar(pedido());
    if (e.state && e.state.y != null) scrollTo({ top: e.state.y, behavior: 'instant' });
    else if (pedido()) rolarAte(alvo(pedido()));
  });
  // Para onde a página rola ao aparecer: o mesmo lugar de antes (F5 e voltar) ou a
  // seção do link. Vale enquanto as partidas da conta chegam e a pessoa não mexe.
  const K_LUGAR = 'gambyte_dna_lugar', nav = performance.getEntriesByType('navigation')[0];
  let rolar = null;
  const inicial = pedido();
  if (nav && nav.type !== 'navigate') {
    try { const [url, y] = JSON.parse(sessionStorage.getItem(K_LUGAR)); if (url === location.href) rolar = () => scrollTo({ top: y, behavior: 'instant' }); } catch (e) { /* o navegador devolve o lugar */ }
  } else if (inicial) rolar = () => rolarAte(alvo(inicial));
  window.addEventListener('pagehide', () => { try { sessionStorage.setItem(K_LUGAR, JSON.stringify([location.href, scrollY])); } catch (e) { /* ok */ } });
  ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(t => window.addEventListener(t, () => { rolar = null; }, { once: true, passive: true, capture: true }));
  window.addEventListener('dna:nomes', () => {
    mostrar(document.body.dataset.hub || '');
    // no quadro seguinte, quando o alto da página já foi escrito
    if (rolar && !document.body.classList.contains('dna-carregando')) requestAnimationFrame(() => { if (rolar) rolar(); });
  });
  mostrar(inicial);
  if (inicial && folha()) estado({}, '');
})();
