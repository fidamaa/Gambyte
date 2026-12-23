/* Página /dna: as abas e, nelas, o histórico e as aberturas.
   Tudo sai dos mesmos resumos do DNA geral (PlayerDNA, só neste aparelho):
   o histórico alimenta o DNA e nada é guardado duas vezes.
   Depende de: player-dna.js, pgn-parser.js; eco-data.js e
   opening-detector.js são carregados só quando a aba Aberturas abre. */
(function () {
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const num = PlayerDNA.num, pct = PlayerDNA.fmtPct;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduzir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(tag, attrs, pai) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (pai) pai.appendChild(e); return e; }
  const partidas = () => PlayerDNA.partidasDe(PlayerDNA.meusNomes());

  /* ── Abas: Visão geral (o essencial), Erros (diagnóstico e plano), Aberturas, Estatísticas, Histórico ──
     Cada aba tem endereço (/dna, #plano, #historico...) e o voltar do
     navegador troca de aba. Endereços antigos continuam valendo:
     #dna-plano e
     #dna-puzzles (o rating de puzzles, que agora fica em /puzzles) abrem Erros. */
  const abas = Array.from(document.querySelectorAll('[data-hub]'));
  const ABAS = ['visao', 'erros', 'aberturas', 'estatisticas', 'historico'];
  const ALIAS = { dna: 'visao', plano: 'erros', 'dna-plano': 'erros', 'dna-puzzles': 'erros' };
  function rolarPara(id) {
    requestAnimationFrame(() => { const e = $(id); if (e) e.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' }); });
  }
  function mostrar(pedido, empurrar, semRolar) {
    let qual = ALIAS[pedido] || pedido;
    if (!ABAS.includes(qual)) qual = 'visao';
    const mudou = document.body.dataset.hub !== qual;
    document.body.dataset.hub = qual;
    abas.forEach(b => { const on = b.dataset.hub === qual; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; });
    // no celular a barra rola de lado: deixa a aba escolhida à vista
    const barra = document.querySelector('.dna-hub'), ativa = abas.find(b => b.dataset.hub === qual);
    if (barra && ativa && barra.scrollWidth > barra.clientWidth) barra.scrollLeft = ativa.offsetLeft - (barra.clientWidth - ativa.offsetWidth) / 2;
    const vazio = !partidas().length;
    document.querySelectorAll('[data-hub-sec]').forEach(s => { s.hidden = vazio || s.dataset.hubSec !== qual; });
    if (empurrar && mudou) { try { history.pushState(null, '', qual === 'visao' ? location.pathname : '#' + qual); } catch (e) { /* ok */ } }
    // os gráficos medem a largura: desenham de novo quando a aba aparece
    if (window.DNAPagina) DNAPagina.render();
    if (vazio) return;
    if (qual === 'historico') renderHistorico();
    if (qual === 'aberturas') abrirExplorador();
    if (semRolar) return;
    else if (empurrar && mudou) {
      // trocou de aba lá embaixo: volta para o começo da aba
      const hub = document.querySelector('.dna-hub');
      if (hub && hub.getBoundingClientRect().top < 0) rolarPara('dna-corpo');
    }
  }
  // Leva da Visão geral ao ponto certo de outra aba (no celular, abre a caixa dele)
  function ir(qual, alvo) {
    mostrar(qual, true, true);
    const e = alvo && document.querySelector(alvo);
    if (!e) { scrollTo(0, 0); return; }
    const cx = e.closest('.cx:not(.aberta)');
    if (cx) cx.firstChild.click();
    requestAnimationFrame(() => (e.closest('.cx') || e).scrollIntoView({ block: 'start' }));
  }
  function verAbertura(cor, nome) {
    exCor = cor; exSel = nome; exCaminho = null;
    document.querySelectorAll('[data-ex-cor]').forEach(x => x.setAttribute('aria-pressed', x.dataset.exCor === cor ? 'true' : 'false'));
    ir('aberturas', '.ex-palco');
  }
  window.DNAHub = { mostrar, ir, verAbertura };
  abas.forEach((b, i) => {
    b.addEventListener('click', () => mostrar(b.dataset.hub, true));
    b.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); const p = abas[(i + d + abas.length) % abas.length]; p.focus(); mostrar(p.dataset.hub, true);
    });
  });
  window.addEventListener('dna:nomes', () => mostrar(document.body.dataset.hub || 'visao'));

  /* ══ HISTÓRICO ═══════════════════════════════════════════════ */
  let tamComp = 10, compEscolhido = false, filtro = 'todas', aberta = null;

  function renderHistorico() {
    const ps = partidas();
    renderRating(ps);
    renderComparacao(ps);
    renderPadroes(ps);
    renderLista(ps);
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
    const ps = hRitmo ? todas.filter(p => PlayerDNA.grupoRitmo(p.ritmo) === hRitmo) : todas;
    const ini = ps.length >= 6 ? 2 : 0;   // os primeiros pontos, com 1 ou 2 partidas, dizem pouco
    let ev = ps.map((p, i) => { const r = PlayerDNA.rating(ps.slice(Math.max(0, i - JANELA + 1), i + 1)); return { i, t: +p.quando || 0, valor: r.valor, min: r.min, max: r.max }; }).slice(ini);
    // Período escolhido: conta a partir da partida mais recente
    if (hPeriodo && ev.length) { const corte = ev[ev.length - 1].t - hPeriodo * DIA; ev = ev.filter(e => e.t >= corte); }
    const W = Math.max(300, Math.round(svg.clientWidth || 800)), H = Math.round(svg.clientHeight || 240), pad = { l: 46, r: 16, t: 26, b: 26 };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const nomeR = { bullet: 'Bullet', blitz: 'Blitz', rapida: 'Rápida' }[hRitmo];
    if (ev.length < 2) {
      resumo.innerHTML = '';
      const t = el('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', class: 'ev-rot' }, svg);
      t.textContent = ps.length ? `Com ${ps.length} ${ps.length === 1 ? 'partida' : 'partidas'}${nomeR ? ' de ' + nomeR : ''}, ainda não dá para mostrar a evolução.` : `Nenhuma partida${nomeR ? ' de ' + nomeR : ''} no DNA ainda.`;
      return;
    }
    const comeco = ev[0], agora = ev[ev.length - 1];
    const t0 = ev[0].t, t1 = ev[ev.length - 1].t, porTempo = t1 - t0 > DIA / 2 && ev.every(e => e.t);
    // Pontos do desenho: partidas juntadas em grupos e média leve, para a linha
    // mostrar a tendência sem degraus. Início e Agora ficam com o valor real.
    const pts = suavizar(ev, porTempo);
    const melhor = pts.reduce((m, e) => e.valor > m.valor ? e : m, pts[0]);
    const dif = agora.valor - comeco.valor;
    const dataDe = e => { const d = new Date(e.t); return !e.t || isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }); };
    const dataLonga = e => { const d = new Date(e.t); return !e.t || isNaN(d) ? '?' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/ de /g, ' ').replace('.', ''); };
    resumo.innerHTML = `
      <div><span>Ponto de partida</span><b>${comeco.valor}</b><small>${dataDe(comeco)}</small></div>
      <div class="h-evo-seta" aria-hidden="true">→</div>
      <div><span>Agora</span><b>${agora.valor}</b><small>${ps.length > JANELA ? `últimas ${JANELA} partidas` : dataDe(agora)}</small></div>
      <div class="h-evo-dif ${dif > 0 ? 'sobe' : dif < 0 ? 'desce' : ''}"><span>Evolução</span><b>${dif > 0 ? '+' : ''}${dif}</b><small>em ${ev.length} partidas</small></div>
      <div><span>Tempo</span><b>${duracao(agora.t - comeco.t)}</b><small>${dataLonga(comeco)} a ${dataLonga(agora)}</small></div>
      <div><span>Melhor momento</span><b>${melhor.valor}</b><small>${dataDe(melhor)}</small></div>`;
    let menor = Math.min(...pts.map(e => e.valor)), maior = Math.max(...pts.map(e => e.valor));
    if (maior - menor < 160) { const m = (maior + menor) / 2; menor = m - 80; maior = m + 80; }
    const { lo, hi, marcas } = DNAPagina.escala(menor, maior + 20, [50, 100, 200, 500]);
    const pos = k => porTempo ? (pts[k].t - t0) / (t1 - t0) : k / (pts.length - 1);
    const X = k => pad.l + pos(k) * (W - pad.l - pad.r);
    // Marcas do tempo embaixo: dias, meses ou anos, conforme o período
    if (porTempo) {
      const passo = escalaTempo(t1 - t0);
      for (const t of passo.marcas(t0, t1)) {
        const x = pad.l + (t - t0) / (t1 - t0) * (W - pad.l - pad.r);
        el('line', { class: 'ev-grade', x1: x, x2: x, y1: pad.t, y2: H - pad.b, opacity: .5 }, svg);
        el('text', { class: 'ev-rot', x, y: H - 6, 'text-anchor': 'middle' }, svg).textContent = passo.rotulo(new Date(t));
      }
    }
    const Y = v => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
    for (const v of marcas) {
      const y = Y(v);
      el('line', { class: 'ev-grade', x1: pad.l, x2: W - pad.r, y1: y, y2: y }, svg);
      el('text', { class: 'ev-rot', x: pad.l - 8, y: y + 4, 'text-anchor': 'end' }, svg).textContent = v;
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
    if (!reduzir && linha.getTotalLength) {
      const c = linha.getTotalLength(); linha.style.strokeDasharray = c; linha.style.strokeDashoffset = c; linha.getBoundingClientRect();
      linha.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.2,.75,.2,1)'; requestAnimationFrame(() => { linha.style.strokeDashoffset = 0; });
      area.style.opacity = 0; area.style.transition = 'opacity .9s ease .35s'; requestAnimationFrame(() => { area.style.opacity = 1; });
    }
    const marca = (k, txt, cls) => {
      el('circle', { cx: P[k][0], cy: P[k][1], r: 5, class: 'h-marca ' + cls }, svg);
      const anc = k === 0 ? 'start' : k === pts.length - 1 ? 'end' : 'middle';
      el('text', { x: P[k][0], y: P[k][1] - 11, 'text-anchor': anc, class: 'h-marca-rot ' + cls }, svg).textContent = txt;
    };
    const kMelhor = pts.indexOf(melhor);
    marca(0, `Início ${comeco.valor}`, 'ini');
    if (kMelhor !== 0 && kMelhor !== pts.length - 1 && melhor.valor > agora.valor) marca(kMelhor, `Melhor ${melhor.valor}`, 'top');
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
      tip.innerHTML = `${quem} · ${isNaN(d) ? '' : d.toLocaleDateString('pt-BR')}<br>Rating estimado <b>${g.valor}</b><br>${desde ? `${desde > 0 ? '+' : ''}${desde} desde o início` : 'igual ao início'}${res}`;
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
      ['Rating estimado', antes.rating.valor, agora.rating.valor, v => String(v), 1, 25],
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

  // Padrões que só aparecem somando partidas
  function renderPadroes(ps) {
    const out = [];
    const soma = (lista, f) => lista.reduce((s, p) => s + (f(p) || 0), 0);
    const med = lista => lista.length ? lista.reduce((s, x) => s + x, 0) / lista.length : null;
    // por cor
    const w = ps.filter(p => p.cor === 'w' && p.pontos != null), b = ps.filter(p => p.cor === 'b' && p.pontos != null);
    if (w.length >= 3 && b.length >= 3) {
      const pw = med(w.map(p => p.pontos)) * 100, pb = med(b.map(p => p.pontos)) * 100;
      if (Math.abs(pw - pb) >= 15) out.push({ t: pw > pb ? 'bom' : 'atencao', h: `Você rende mais de ${pw > pb ? 'brancas' : 'pretas'}`, d: `${Math.round(Math.max(pw, pb))}% dos pontos, contra ${Math.round(Math.min(pw, pb))}% de ${pw > pb ? 'pretas' : 'brancas'} (${w.length} e ${b.length} partidas).` });
    }
    // fase mais fraca
    const fase = k => { const v = ps.map(p => p.eu.fases && p.eu.fases[k]).filter(x => x != null); return v.length >= 3 ? med(v) : null; };
    const fs = [['abertura', fase('opening')], ['meio-jogo', fase('midgame')], ['final', fase('endgame')]].filter(x => x[1] != null).sort((a, c) => a[1] - c[1]);
    const ART = { abertura: ['A abertura', 'na abertura'], 'meio-jogo': ['O meio-jogo', 'no meio-jogo'], final: ['O final', 'no final'] };
    if (fs.length >= 2 && fs[fs.length - 1][1] - fs[0][1] >= 4) out.push({ t: 'atencao', h: `${ART[fs[0][0]][0]} é a fase mais fraca`, d: `${num(fs[0][1])}% de precisão, contra ${num(fs[fs.length - 1][1])}% ${ART[fs[fs.length - 1][0]][1]}.` });
    // erros graves com vantagem e no fim
    const graves = soma(ps, p => p.eu.pad && p.eu.pad.graves);
    if (graves >= 4) {
      const vant = soma(ps, p => p.eu.pad && p.eu.pad.vant), fim = soma(ps, p => p.eu.pad && p.eu.pad.fim);
      if (vant / graves >= .4) out.push({ t: 'atencao', h: 'Erros graves quando já estava melhor', d: `${Math.round(100 * vant / graves)}% dos seus ${graves} erros graves vieram com a posição a seu favor. Na frente, troque peças (não peões) e ache a ameaça dele antes de cada lance.`, l: ['/puzzles?tema=final', '5 puzzles de finais'] });
      if (fim / graves >= .5) out.push({ t: 'atencao', h: 'Os erros se concentram no fim', d: `${Math.round(100 * fim / graves)}% dos erros graves aconteceram no último terço das partidas, o que costuma indicar pressão do relógio.` });
    }
    // aberturas
    const ab = new Map();
    ps.forEach(p => { if (!p.minha || p.pontos == null) return; const a = ab.get(p.minha) || { n: 0, s: 0, w: 0 }; a.n++; a.s += p.pontos; a.w += p.cor === 'w'; ab.set(p.minha, a); });
    const abs = Array.from(ab, ([nome, a]) => ({ nome, n: a.n, s: a.s / a.n, cor: a.w * 2 >= a.n ? 'w' : 'b' })).filter(a => a.n >= 3);
    const pior = abs.slice().sort((a, c) => a.s - c.s)[0], melhor = abs.slice().sort((a, c) => c.s - a.s)[0];
    // o guia da abertura, do lado em que a pessoa a joga; sem guia, o treino das linhas
    const M = pior && DNAVisao.materialAb(pior);
    if (pior && pior.s <= .35) out.push({ t: 'atencao', h: `Dificuldade n${DNAVisao.artigo(pior.nome)} ${pior.nome}`, d: `${Math.round(pior.s * 100)}% dos pontos em ${pior.n} partidas. Veja onde você sai da teoria na aba Aberturas.`,
      l: M.guia ? ['/aprender/' + M.guia, 'Ler o guia'] : M.id ? ['/aberturas#' + M.id, 'Treinar as linhas'] : null });
    if (melhor && melhor.s >= .7 && melhor !== pior) out.push({ t: 'bom', h: `A ${melhor.nome} funciona para você`, d: `${Math.round(melhor.s * 100)}% dos pontos em ${melhor.n} partidas.` });
    // ritmo
    const rit = new Map(), no = r => (/a$/.test(r) ? 'na ' : 'no ') + r;
    ps.forEach(p => { const r = PlayerDNA.ritmoDe(p.ritmo); if (!r || p.eu.acc == null) return; (rit.get(r) || rit.set(r, []).get(r)).push(p.eu.acc); });
    const rs = Array.from(rit, ([r, v]) => ({ r, n: v.length, a: med(v) })).filter(x => x.n >= 3).sort((a, c) => c.a - a.a);
    if (rs.length >= 2 && rs[0].a - rs[rs.length - 1].a >= 4) out.push({ t: 'info', h: `Mais precisão ${no(rs[0].r)}`, d: `${num(rs[0].a)}% ${no(rs[0].r)} e ${num(rs[rs.length - 1].a)}% ${no(rs[rs.length - 1].r)}.` });
    // saída do livro
    const saidas = ps.filter(p => p.saida).map(p => Math.floor(p.saida.ply / 2) + 1);
    if (saidas.length >= 3) out.push({ t: 'info', h: `Você sai da teoria por volta do lance ${Math.round(med(saidas))}`, d: 'Média das partidas com os lances guardados. Na aba Aberturas, dá para ver exatamente onde.' });

    $('h-padroes').innerHTML = out.length
      ? out.map(p => `<li class="hp-${p.t}"><b>${esc(p.h)}</b><span>${esc(p.d)}${p.l ? ` <a href="${p.l[0]}">${esc(p.l[1])}</a>` : ''}</span></li>`).join('')
      : '<li class="hp-vazio"><span>Ainda não há padrões claros. Eles aparecem com mais partidas analisadas.</span></li>';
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
    $('h-lista').innerHTML = lista.length ? '<li class="hl-cab" aria-hidden="true"><span>Data</span><span></span><span>Adversário e abertura</span><span></span><span>Precisão</span><span>Nível</span></li>' + lista.map(p => {
      const d = new Date(p.quando);
      const res = p.pontos === 1 ? ['v', 'V'] : p.pontos === 0 ? ['d', 'D'] : p.pontos === .5 ? ['e', 'E'] : ['s', '–'];
      const ab = aberta === p.id;
      const dif = todos.precisao != null && p.eu.acc != null ? p.eu.acc - todos.precisao : null;
      const fase = (k, n) => p.eu.fases && p.eu.fases[k] != null ? `<span>${n} <b>${Math.round(p.eu.fases[k])}%</b></span>` : '';
      return `<li class="hl${ab ? ' aberta' : ''}">
        <button type="button" class="hl-btn" data-partida="${p.id}" aria-expanded="${ab}">
          <span class="hl-data">${isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })}${PlayerDNA.ritmoRotulo && PlayerDNA.ritmoRotulo(p.ritmo) ? `<small class="hl-ritmo">${esc(PlayerDNA.ritmoRotulo(p.ritmo).split(' · ')[0])}</small>` : ''}</span>
          <span class="hl-cor hl-${p.cor}" title="${p.cor === 'w' ? 'Você de brancas' : 'Você de pretas'}"></span>
          <span class="hl-adv">${esc(p.adv.nome)}${p.adv.elo ? ` <small>${p.adv.elo}</small>` : ''}<small class="hl-ab">${esc(p.minha || '')}${p.deles && p.deles !== p.minha ? ` · contra ${esc(p.deles)}` : ''}</small></span>
          <span class="hl-res hl-res-${res[0]}">${res[1]}</span>
          <span class="hl-num">${pct(p.eu.acc)}</span>
          <span class="hl-num hl-niv">${p.eu.nivel || '—'}</span>
        </button>
        ${ab ? `<div class="hl-det">
          <div class="hl-fases">${fase('opening', 'Abertura')}${fase('midgame', 'Meio-jogo')}${fase('endgame', 'Final')}<span>Gafes <b>${(p.eu.cont && p.eu.cont.blunder) || 0}</b></span><span>Erros <b>${(p.eu.cont && p.eu.cont.mistake) || 0}</b></span></div>
          ${dif != null ? `<p class="hl-comp">Precisão ${dif >= 0 ? `<em class="melhor">${num(dif)} pontos acima</em>` : `<em class="pior">${num(-dif)} pontos abaixo</em>`} da sua média (${pct(todos.precisao)}).</p>` : ''}
          <div class="hl-acoes">${p.temPgn ? (pro ? `<a class="dna-btn" href="/?abrir=${p.id}">Abrir a análise</a>` : `<a class="dna-btn dna-btn-sec" href="/gambyte-premium">Reabrir a análise é do Pro</a>`) : '<span class="dna-sub">Partida antiga: os lances não foram guardados.</span>'}
          ${p.inicio ? `<button type="button" class="dna-btn dna-btn-sec" data-ver-abertura="${p.id}">Ver na aba Aberturas</button>` : ''}</div>
        </div>` : ''}
      </li>`;
    }).join('') : '<li class="hp-vazio"><span>Nenhuma partida com esse filtro.</span></li>';
  }

  $('h-lista').addEventListener('click', e => {
    const v = e.target.closest('[data-ver-abertura]');
    if (v) { const p = partidas().find(x => String(x.id) === v.dataset.verAbertura); if (p) { exCor = p.cor; exSel = p.minha; exCaminho = (p.inicio || []).slice(0, p.saida ? p.saida.ply + 1 : 8); mostrar('aberturas', true); } return; }
    const b = e.target.closest('[data-partida]');
    if (!b) return;
    aberta = aberta === +b.dataset.partida ? null : +b.dataset.partida;
    renderLista(partidas());
  });
  document.querySelectorAll('[data-comp]').forEach(b => b.addEventListener('click', () => {
    tamComp = +b.dataset.comp; compEscolhido = true;
    document.querySelectorAll('[data-comp]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    renderComparacao(partidas());
  }));
  document.querySelectorAll('[data-filtro]').forEach(b => b.addEventListener('click', () => {
    filtro = b.dataset.filtro;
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
    let html = '';
    for (let rr = 0; rr < 8; rr++) for (let cc = 0; cc < 8; cc++) {
      const r = flip ? 7 - rr : rr, c = flip ? 7 - cc : cc;
      const p = st.board[r][c];
      const mudou = antes && antes.board[r][c] !== p;
      const claro = (r + c) % 2 === 0;
      html += `<span class="ex-c ${claro ? 'cl' : 'cd'}${mudou ? ' ult' : ''}">${p ? `<img src="/pieces/${PECA[p.toLowerCase()]}-${p === p.toUpperCase() ? 'w' : 'b'}.svg" alt="">` : ''}</span>`;
    }
    $('ex-tab').innerHTML = html;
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

  function linhaPrincipal(nome) {
    if (typeof ECO_RAW === 'undefined') return [];
    const cand = ECO_RAW.filter(e => e[2] === nome);
    if (!cand.length) return [];
    cand.sort((a, b) => (a[3] ? 1 : 0) - (b[3] ? 1 : 0) || a[0].length - b[0].length);
    return cand[0][0].split(' ');
  }

  function abrirExplorador() {
    renderListaAberturas();
    garantirEco().then(renderPalco, renderPalco);
  }

  function renderListaAberturas() {
    const ps = partidas(), abs = aberturasDe(ps), V = DNAVisao.aberturas(ps);
    const selo = n => [['pior', 'a que mais custa'], ['melhor', 'a melhor']].filter(([k]) => V[k] && V[k].cor === exCor && V[k].nome === n).map(([k, t]) => ` <em class="ex-ab-${k}">${t}</em>`).join('');
    if (!exSel || !abs.some(a => a.nome === exSel)) { exSel = abs[0] ? abs[0].nome : null; exCaminho = null; }
    const mx = Math.max(1, ...abs.map(a => a.n));
    $('ex-aberturas').innerHTML = abs.length ? abs.map(a => {
      const p = a.nPts ? Math.round(100 * a.pts / a.nPts) : null;
      return `<li><button type="button" class="ex-ab${a.nome === exSel ? ' on' : ''}" data-ab="${esc(a.nome)}">
        <span class="ex-ab-nome">${esc(a.nome)}${selo(a.nome)}</span>
        <span class="ex-ab-freq"><i style="width:${(100 * a.n / mx).toFixed(0)}%"></i></span>
        <span class="ex-ab-num">${a.n} ${a.n === 1 ? 'jogo' : 'jogos'} · ${p == null ? '—' : p + '% dos pontos'}</span>
        ${contraTxt(a)}
      </button></li>`;
    }).join('') : `<li class="dna-sub">Nenhuma partida de ${exCor === 'w' ? 'brancas' : 'pretas'} com a abertura reconhecida.</li>`;
  }

  // "contra Philidor 2, Siciliana 1": o que o adversário jogou nessas partidas.
  function contraTxt(a) {
    const l = Array.from(a.contra || [], ([n, q]) => ({ n, q })).filter(x => x.n !== a.nome).sort((x, y) => y.q - x.q);
    if (!l.length) return '';
    const txt = l.slice(0, 3).map(x => `${x.n}${x.q > 1 ? ' ' + x.q : ''}`).join(', ') + (l.length > 3 ? '…' : '');
    return `<span class="ex-ab-contra">contra ${esc(txt)}</span>`;
  }

  function renderPalco() {
    const ps = partidas().filter(p => p.cor === exCor && p.minha === exSel);
    $('ex-nome').textContent = exSel || 'Nenhuma abertura';
    const qtd = `${ps.length} ${ps.length === 1 ? 'partida sua' : 'partidas suas'}`;
    const ecos = [...new Set(ps.map(p => p.eco).filter(Boolean))];
    const accs = ps.map(p => p.eu.fases && p.eu.fases.opening).filter(x => x != null);
    const prec = accs.length ? ` · precisão na abertura ${Math.round(accs.reduce((s, x) => s + x, 0) / accs.length)}%` : '';
    $('ex-eco').textContent = (ecos.length === 1 ? `${ecos[0]} · ${qtd}` : qtd) + prec;
    const M = exSel ? DNAVisao.materialAb({ cor: exCor, nome: exSel }) : {};
    $('ex-acoes').innerHTML = (M.id ? `<a class="dna-btn" href="/aberturas#${M.id}">Treinar as linhas</a>` : '') + (M.guia ? `<a class="dna-btn dna-btn-sec" href="/aprender/${M.guia}">Ler o guia</a>` : '');
    // Linha principal: a do livro com esse nome (as aberturas de brancas pelos
    // seus lances não têm uma; o tabuleiro começa no caminho que a pessoa mais joga).
    const principal = linhaPrincipal(exSel);
    const comLances = ps.filter(p => p.inicio);
    if (exCaminho == null) {
      const ok = principal.length && comLances.some(p => principal.every((m, i) => p.inicio[i] === m));
      exCaminho = ok ? principal.slice() : DNAVisao.caminhoAb(ps).sans;
    }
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
        livro = `<span class="ex-selo ${dentro ? 'dentro' : 'fora'}">${dentro ? 'Teoria' : 'Fora da teoria'}</span>${nome ? `<span class="ex-var">${esc(typeof AberturaPT !== 'undefined' ? AberturaPT.nome(nome.name) : nome.name)}${nome.variation ? ': ' + esc(nome.variation) : ''}</span>` : ''}`;
      }
    } catch (e) { /* sem livro */ }
    if (principal.length) livro += `<p class="ex-princ"><span class="dna-rot">Linha principal</span> ${principal.map((m, i) => `${i % 2 === 0 ? (i / 2 + 1) + '.' : ''}<button type="button" data-linha="${i + 1}">${esc(m)}</button>`).join(' ')}</p>`;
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
    exSel = b.dataset.ab; exCaminho = null; renderListaAberturas(); renderPalco();
  });
  document.querySelectorAll('[data-ex-cor]').forEach(b => b.addEventListener('click', () => {
    exCor = b.dataset.exCor; exSel = null; exCaminho = null;
    document.querySelectorAll('[data-ex-cor]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    abrirExplorador();
  }));
  $('sec-aberturas').addEventListener('click', e => {
    const ir = e.target.closest('[data-ir]'); if (ir) { exCaminho = exCaminho.slice(0, +ir.dataset.ir); renderPalco(); return; }
    const pr = e.target.closest('[data-prox]'); if (pr) { exCaminho = exCaminho.concat(pr.dataset.prox); renderPalco(); return; }
    const li = e.target.closest('[data-linha]'); if (li) { exCaminho = linhaPrincipal(exSel).slice(0, +li.dataset.linha); renderPalco(); return; }
    const sa = e.target.closest('[data-saida]');
    if (sa) { const p = partidas().find(x => String(x.id) === sa.dataset.saida); if (p && p.inicio) { exCaminho = p.inicio.slice(0, p.saida.ply + 1); renderPalco(); } }
  });
  $('ex-voltar').addEventListener('click', () => { if (exCaminho && exCaminho.length) { exCaminho = exCaminho.slice(0, -1); renderPalco(); } });
  $('ex-inicio').addEventListener('click', () => { exCaminho = []; renderPalco(); });

  let t = 0;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (document.body.dataset.hub === 'historico') renderRating(partidas()); }, 200); });

  // Estado pelo endereço, também ao trocar só o "#" e no voltar do navegador
  // (um "#" de outra coisa, como #metodo, não troca de aba)
  const peloEndereco = () => {
    const h = location.hash.replace('#', '');
    if (h && !ABAS.includes(h) && !ALIAS[h]) { if (!document.body.dataset.hub) mostrar('visao', false); return; }
    mostrar(h, false);
  };
  window.addEventListener('hashchange', peloEndereco);
  peloEndereco();
})();
