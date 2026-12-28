/* ==============================================================
   PAGE: partidas.js — Banco de partidas (/partidas)
   Os dados vêm de banco/, gerado por tools/banco-partidas.mjs:
   meses.json (lista), AAAA-MM.json (índice de um mês) e
   AAAA-MM/N.txt (lances, 500 partidas por arquivo).
   Ao abrir, só o mês mais novo é baixado (mais o anterior, se ele
   ainda tem poucas partidas); ao tocar na busca ou num
   filtro, os outros meses. Os lances só vêm ao abrir uma partida.
   O estado da busca fica no endereço (?j=...&eco=...), dá para compartilhar.
   Depende de: torneios.js (grupos e força), pgn-parser.js (posições) e compartilhar.js (link da análise).
   ============================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const POR_TELA = 50;
  const RES_TXT = ['1-0', '0-1', '½-½'];
  const RES_PGN = ['1-0', '0-1', '1/2-1/2'];
  const sem = t => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => n.toLocaleString('pt-BR');
  const ICX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const telaPc = matchMedia('(min-width: 900px) and (min-height: 560px)');   // computador numa tela só (css/partidas.css)
  const largo = matchMedia('(min-width: 1061px), (min-width: 900px) and (min-height: 560px)');

  // ── Estado da busca ───────────────────────────────────────────
  const VAZIO = { j: [], cor: '', q: '', eco: '', ab: '', ev: '', res: '', elo: '', mes: '', dur: '', ord: '', t: [], tp: '' };   // t: torneios (Torneios.chave); tp: tipos (e elite, c r b ritmo, t equipes)
  let F = { ...VAZIO, j: [], t: [] };
  // Nome da abertura em português só na tela; filtros e PGN usam o original.
  const PT = n => (typeof AberturaPT !== 'undefined' ? AberturaPT.nome(n) : n);
  const algumFiltro = () => F.j.length || F.q || F.eco || F.ab || F.ev || F.res || F.elo || F.mes || F.dur || F.ord || F.t.length || F.tp;
  const ELITE = 2550;   // média de rating das partidas do torneio
  // Torneios que a pessoa não quer ver: só neste aparelho
  const K_OC = 'gambyte_palavraocultos';
  let ocultos = new Set();
  try { ocultos = new Set(JSON.parse(localStorage.getItem(K_OC)) || []); } catch (e) { /* sem armazenamento */ }
  const guardarOcultos = () => { try { localStorage.setItem(K_OC, JSON.stringify([...ocultos])); } catch (e) { /* sem armazenamento */ } };

  // ── Dados ─────────────────────────────────────────────────────
  let lista = null, porArquivo = 500, tudo = false;
  const meses = new Map(); // mes → Promise<partidas[]>
  let contagem = null;     // { jog, ev, ab, eco }: Map nome → nº de partidas (ev: por torneio, com as seções juntas)

  function carregarMes(mes) {
    if (!meses.has(mes)) {
      const p = fetch(`/banco/${mes}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(ix => {
        const gr = ix.eventos.map(Torneios.chave);
        return ix.p.map((l, i) => {
          const g = { mes, i, b: ix.jogadores[l[0]], p: ix.jogadores[l[1]], r: l[2], eco: l[3], d: l[4], eb: l[5], ep: l[6], ev: ix.eventos[l[7]], gr: gr[l[7]], tp: ix.tipos?.[l[7]] || '', ab: ix.aberturas[l[8]] || '', n: l[9] || 0 };
          g.s = sem(`${g.b}|${g.p}|${g.ev}|${g.ab}|${PT(g.ab)}|${g.eco}`);
          return g;
        });
      });
      meses.set(mes, p);
      p.catch(() => meses.delete(mes)); // tenta de novo na próxima vez
    }
    return meses.get(mes);
  }
  // No começo do mês, o mês novo ainda tem poucas partidas: vai até o primeiro que enche a lista.
  const mesCheio = () => Math.max(0, lista.meses.findIndex(m => m.n >= 1500));
  const mesesAlvo = () => (tudo ? lista.meses : lista.meses.slice(0, mesCheio() + 1)).map(m => m.mes);
  async function partidas() {
    const alvo = mesesAlvo();
    return (await Promise.all(alvo.map(carregarMes))).flat();
  }
  // Primeiro toque na busca/filtros: traz todos os meses.
  function querTudo() {
    if (tudo) return;
    tudo = true;
    contagem = null;
    filtrar();
  }
  async function contar() {
    if (contagem && contagem.tudo === tudo) return contagem;
    const c = { tudo, jog: new Map(), ev: new Map(), ab: new Map(), eco: new Map() };
    const mais = (m, k) => { if (k) m.set(k, (m.get(k) || 0) + 1); };
    for (const g of await partidas()) { mais(c.jog, g.b); mais(c.jog, g.p); mais(c.ev, g.gr); mais(c.ab, g.ab); mais(c.eco, g.eco); }
    return (contagem = c);
  }

  // ── Filtro ────────────────────────────────────────────────────
  let achadas = [], escondidas = 0, forca = new Map(), nomeDe = new Map(), grupos = [], base = null, mostrando = POR_TELA, pedido = 0;
  function passa(g) {
    const [j0, j1] = F.j;
    if (j0 && g.b !== j0 && g.p !== j0) return false;
    if (j1 && g.b !== j1 && g.p !== j1) return false;
    if (j0 && F.cor && (F.cor === 'b' ? g.b : g.p) !== j0) return false;
    if (F.q && !g.s.includes(F.q_)) return false;
    if (F.eco && !g.eco.startsWith(F.eco)) return false;
    if (F.ab && g.ab !== F.ab) return false;
    if (F.ev && g.ev !== F.ev) return false;
    if (F.t.length && !F.t.includes(g.gr)) return false;
    for (const k of F.tp) if (k === 'e' ? forca.get(g.ev).media < ELITE : !g.tp.includes(k)) return false;
    if (F.elo && Math.min(g.eb, g.ep) < +F.elo) return false;
    if (F.mes && g.mes !== F.mes) return false;
    if (F.dur === 'c' && g.n > 60 || F.dur === 'm' && (g.n <= 60 || g.n > 120) || F.dur === 'l' && g.n <= 120) return false;
    switch (F.res) {
      case 'b': return g.r === 0;
      case 'p': return g.r === 1;
      case 'e': return g.r === 2;
      case 'd': return g.r !== 2;
      case 'v': return j0 && (g.b === j0 ? g.r === 0 : g.r === 1);
      case 'r': return j0 && (g.b === j0 ? g.r === 1 : g.r === 0);
    }
    return true;
  }
  const escolhido = () => F.t.length || F.ev;   // torneio pedido aparece mesmo se estiver escondido
  // Um torneio por linha, os mais fortes primeiro (vale a seção mais forte)
  function agrupar(todas) {
    forca = Torneios.forcas(todas);
    const m = new Map();
    for (const g of todas) {
      let x = m.get(g.gr);
      if (!x) m.set(g.gr, x = { k: g.gr, n: 0, nome: Torneios.nome(g.ev), f: 0, media: 0, evs: new Set(), tp: new Set() });
      x.n++;
      if (!x.evs.has(g.ev)) { x.evs.add(g.ev); for (const k of g.tp) x.tp.add(k); const e = forca.get(g.ev); if (e.forca > x.f) { x.f = e.forca; x.media = e.media; } }
    }
    nomeDe = new Map([...m].map(([k, x]) => [k, x.nome]));
    grupos = [...m.values()].sort((a, b) => b.f - a.f);
  }
  const ORDEM = {
    rec: (a, b) => b.d - a.d,
    ant: (a, b) => a.d - b.d,
    elo: (a, b) => (b.eb + b.ep) - (a.eb + a.ep),
    cur: (a, b) => a.n - b.n || b.d - a.d,
    lon: (a, b) => b.n - a.n || b.d - a.d,
  };

  async function filtrar() {
    const meu = ++pedido;
    if (algumFiltro()) tudo = true;
    F.q_ = sem(F.q);
    gravarEndereco();
    desenharControles();
    const faltam = mesesAlvo().some(m => !meses.has(m));
    if (faltam) $('bp-estado').innerHTML = CARREGADOR + 'Carregando as partidas…';
    let todas;
    try { todas = await partidas(); }
    catch (e) { if (meu === pedido) $('bp-estado').textContent = 'Não consegui carregar o banco. Confira a internet e tente de novo.'; return; }
    if (meu !== pedido) return;
    if (base !== tudo) { base = tudo; agrupar(todas); }
    const passaram = todas.filter(passa);
    achadas = escolhido() ? passaram : passaram.filter(g => !ocultos.has(g.gr));
    escondidas = passaram.length - achadas.length;
    // sem busca: semana a semana, os torneios fortes na frente. Com jogador, texto, abertura ou torneio: por data
    if (F.ord || F.j.length || F.q || F.eco || F.ab || escolhido()) achadas.sort(ORDEM[F.ord] || ORDEM.rec);
    else achadas = Torneios.misturar(achadas, forca);
    desenharControles();   // agora com os nomes dos torneios
    desenharTorneios();
    mostrando = POR_TELA;
    desenharLista();
    desenharFicha();
    if (paginas) paginas(0);
    desenharExplorar();
    if (largo.matches && achadas.length && (!atual || !achadas.includes(atual))) mostrar(achadas[0], false);
  }

  // ── Endereço (?j=...&eco=...) ─────────────────────────────────
  function gravarEndereco() {
    const u = new URLSearchParams();
    F.j.forEach(j => u.append('j', j));
    F.t.forEach(k => u.append('t', k));
    for (const k of ['cor', 'q', 'eco', 'ab', 'ev', 'res', 'elo', 'mes', 'dur', 'tp', 'ord']) if (F[k]) u.set(k, F[k]);
    const s = u.toString();
    history.replaceState(history.state, '', location.pathname + (s ? '?' + s : ''));
  }
  function lerEndereco() {
    const u = new URLSearchParams(location.search);
    F = { ...VAZIO, j: u.getAll('j').slice(0, 2), t: u.getAll('t').slice(0, 20) };
    for (const k of ['cor', 'q', 'eco', 'ab', 'ev', 'res', 'elo', 'mes', 'dur', 'ord', 'tp']) if (u.get(k)) F[k] = u.get(k);
    F.tp = [...new Set(F.tp)].filter(k => 'ecrbt'.includes(k)).join('');
    if (!(F.ord in ORDEM)) F.ord = '';
  }

  // ── Desenho: filtros ativos e selects ─────────────────────────
  function desenharControles() {
    const chips = [];
    F.j.forEach((j, k) => chips.push([k === 0 ? 'Jogador' : 'Contra', j, () => { F.j.splice(k, 1); if (!F.j.length) F.cor = ''; }]));
    if (F.q) chips.push(['Texto', F.q, () => { F.q = ''; }]);
    if (F.eco) chips.push(['ECO', F.eco, () => { F.eco = ''; }]);
    if (F.ab) chips.push(['Abertura', PT(F.ab), () => { F.ab = ''; }]);
    if (F.ev) chips.push(['Torneio', F.ev, () => { F.ev = ''; }]);
    F.t.forEach(k => chips.push(['Torneio', nomeDe.get(k) || k, () => { F.t = F.t.filter(x => x !== k); }]));
    $('bp-chips').innerHTML = chips.map(([rot, val], k) => `<button type="button" class="bp-chip" data-chip="${k}" aria-label="Tirar o filtro ${esc(rot)}: ${esc(val)}"><span>${esc(rot)}</span><b>${esc(val)}</b>${ICX}</button>`).join('');
    $('bp-chips').onclick = e => { const b = e.target.closest('[data-chip]'); if (b) { chips[+b.dataset.chip][2](); filtrar(); $('bp-q').focus(); } };
    const temJog = F.j.length > 0;
    $('bp-cor-l').hidden = !temJog;
    for (const o of $('bp-res').options) if (o.value === 'v' || o.value === 'r') o.hidden = !temJog;
    if (!temJog && (F.res === 'v' || F.res === 'r')) F.res = '';
    for (const k of ['cor', 'res', 'elo', 'mes', 'dur', 'ord']) $('bp-' + k).value = F[k];
    $('bp-limpar').hidden = !algumFiltro();
    const nSel = ['cor', 'res', 'elo', 'mes', 'dur'].filter(k => F[k]).length + (F.ord ? 1 : 0);
    $('bp-filtros-btn').textContent = nSel ? `Filtros e ordem (${nSel})` : 'Filtros e ordem';
    $('bp-t-btn').textContent = F.t.length ? `Torneios (${F.t.length})` : 'Torneios';
    $('bp-t-btn').setAttribute('aria-pressed', String(F.t.length > 0));
    for (const b of document.querySelectorAll('#bp-tipos [data-tp]')) b.setAttribute('aria-pressed', String(F.tp.includes(b.dataset.tp)));
    $('bp-ocultos').hidden = !ocultos.size;
    $('bp-ocultos').textContent = `${ocultos.size} ${ocultos.size === 1 ? 'escondido' : 'escondidos'}`;
  }

  const dataTxt = d => { const s = String(d); return s.length === 8 && +s.slice(4, 6) ? `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}` : s.slice(0, 4); };
  const nomeMes = m => { const t = new Date(`${m}-15T12:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };

  function desenharLista() {
    const n = num(achadas.length), palavra = achadas.length === 1 ? 'partida' : 'partidas';
    const atualizado = `Atualizado em ${lista.atualizado.slice(8, 10)}/${lista.atualizado.slice(5, 7)}`;
    $('bp-estado').textContent = algumFiltro()
      ? (achadas.length ? `${n} ${palavra} · ${atualizado}` : escondidas ? 'Só há partidas de torneios que você escondeu. Toque em “escondidos” para mostrar.' : 'Nenhuma partida com esses filtros. Tire um filtro ou busque outro nome.')
      : `${atualizado} · ${num(lista.meses.reduce((s, m) => s + m.n, 0))} partidas`;
    $('bp-lista').innerHTML = '';
    document.querySelector('.bp-col').scrollTop = 0;
    porLinhas(0);
  }
  // Acrescenta à lista as partidas de `de` até `mostrando`.
  function porLinhas(de) {
    const jog = (nome, elo, venceu, cls, cor) => `<span class="bp-jog ${cls}${venceu ? ' bp-venceu' : ''}"><i class="bp-cor ${cor}" aria-hidden="true"></i>${esc(nome)}<span class="bp-elo">${elo || ''}</span></span>`;
    $('bp-lista').insertAdjacentHTML('beforeend', achadas.slice(de, mostrando).map((g, n) => {
      const k = de + n;
      return `<li><button type="button" data-k="${k}"${g === atual ? ' aria-current="true"' : ''} aria-label="${esc(g.b)} contra ${esc(g.p)}, ${RES_TXT[g.r]}, ${dataTxt(g.d)}">` +
        `<span class="bp-data">${dataTxt(g.d)}</span>` +
        jog(g.b, g.eb, g.r === 0, 'bp-b', 'br') + `<span class="bp-res">${RES_TXT[g.r]}</span>` + jog(g.p, g.ep, g.r === 1, 'bp-p', 'pr') +
        `<span class="bp-ev">${g.eco ? `<span class="bp-eco">${esc(g.eco)}</span>` : ''}${esc(PT(g.ab) || '')}${g.ab ? ' · ' : ''}${esc(g.ev)}${g.n ? ` · ${Math.ceil(g.n / 2)} lances` : ''}</span></button></li>`;
    }).join(''));
    $('bp-mais').hidden = achadas.length <= mostrando;
  }

  // Explorar: atalhos e destaques do mês mais novo (já baixado), só sem filtro.
  async function desenharExplorar() {
    const caixa = $('bp-explorar');
    if (algumFiltro()) { caixa.hidden = true; return; }
    const mes = lista.meses[mesCheio()].mes, doMes = await carregarMes(mes);
    if (algumFiltro()) return;
    const contar = (chaves) => { const m = new Map(); chaves.forEach(k => k && m.set(k, (m.get(k) || 0) + 1)); return [...m].sort((a, b) => b[1] - a[1]); };
    const elo = new Map();
    for (const g of doMes) { elo.set(g.b, Math.max(elo.get(g.b) || 0, g.eb)); elo.set(g.p, Math.max(elo.get(g.p) || 0, g.ep)); }
    const fortes = [...elo].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const noMes = new Set(doMes.map(g => g.gr)), evs = grupos.filter(x => noMes.has(x.k) && !ocultos.has(x.k)).slice(0, 6).map(x => [x.k, x.nome]), abs = contar(doMes.map(g => g.ab)).slice(0, 8);
    const tag = (attr, val, txt, extra) => `<button type="button" class="bp-tag" ${attr}="${esc(val)}">${esc(txt)}${extra ? `<small>${extra}</small>` : ''}</button>`;
    caixa.innerHTML = `<h2 id="bp-exp-t">Explorar</h2><p>Não sabe por onde começar? Toque num atalho, num jogador, torneio ou abertura.</p>` +
      `<div class="bp-atalhos">${[['sorte', 'Partida aleatória'], ['elite', 'Só jogadores 2700+'], ['curtas', 'Partidas curtas'], ['pretas', 'Vitórias das pretas'], ['longas', 'As mais longas']]
        .map(([k, t]) => `<button type="button" class="bp-atalho" data-atalho="${k}">${t}</button>`).join('')}</div>` +
      `<div class="bp-exp-grupo"><h3>Jogadores mais fortes de ${nomeMes(mes).toLowerCase()}</h3><div>${fortes.map(([n, e]) => tag('data-j', n, n, e)).join('')}</div></div>` +
      `<div class="bp-exp-grupo"><h3>Torneios mais fortes do mês</h3><div>${evs.map(([k, n]) => tag('data-ev', k, n)).join('')}</div></div>` +
      `<div class="bp-exp-grupo"><h3>Aberturas mais jogadas</h3><div>${abs.map(([n, k]) => tag('data-ab', n, PT(n), k)).join('')}</div></div>`;
    caixa.hidden = false;
  }
  const soTorneio = ev => { F.ev = ''; F.t = [Torneios.chave(ev)]; };
  $('bp-explorar').addEventListener('click', e => {
    const b = e.target.closest('[data-atalho],[data-j],[data-ev],[data-ab]');
    if (!b) return;
    const d = b.dataset;
    if (folhas.explorar) folhas.explorar.close();
    if (d.atalho === 'sorte') {
      const g = achadas[Math.floor(Math.random() * achadas.length)];
      if (g) { mostrar(g); if (largo.matches) $('bp-visor').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      return;
    }
    if (d.atalho) Object.assign(F, { elite: { elo: '2700' }, curtas: { dur: 'c' }, pretas: { res: 'p' }, longas: { ord: 'lon' } }[d.atalho]);
    else if (d.j) F.j = [d.j];
    else if (d.ev) soTorneio(d.ev);
    else F.ab = d.ab;
    filtrar();
  });

  // Celular: a página é uma tela só, com a lista rolando por dentro; o resto abre em folhas (GambyteFolha, menu.js)
  const folhas = {}, mq = matchMedia('(max-width: 760px)');
  function montarFolhas() {
    if (!mq.matches && !telaPc.matches) return;
    const main = document.querySelector('main.bp');
    if (!folhas.explorar) {
      folhas.explorar = GambyteFolha('Explorar', $('bp-explorar'));
      folhas.filtros = GambyteFolha('Filtros e ordem', $('bp-filtros'));
      main.append(folhas.explorar, folhas.filtros);
      main.classList.add('com-folhas');
      $('bp-lista').before($('bp-ficha'));   // a ficha do jogador rola junto com a lista
      folhas.torneios = GambyteFolha('Torneios', $('bp-torneios'));
      folhas.torneios.classList.add('bp-f-torneios');
      main.append(folhas.torneios);
      $('bp-torneios').hidden = false;
      for (const x of main.querySelectorAll('.bp-bts,.bp-tipos,.bp-barra')) x.addEventListener('click', e => { const b = e.target.closest('[data-folha]'); if (b && folhas[b.dataset.folha]) { if (b.dataset.folha === 'torneios') { querTudo(); desenharTorneios(true); } folhas[b.dataset.folha].showModal(); } });
    }
    if (mq.matches && !folhas.sobre) {   // no computador o texto abre em "Sobre esta página" (sobre-pagina.js)
      folhas.sobre = GambyteFolha('Banco de partidas', ...main.querySelectorAll('.info-summary, .est-abas, .bp-nota, .ap-sobre'), document.querySelector('body>.info-footer'));
      main.append(folhas.sobre);
    }
  }
  montarFolhas();
  mq.addEventListener('change', montarFolhas);
  telaPc.addEventListener('change', montarFolhas);

  /* Celular: a lista em páginas de partidas inteiras, que viram nas setas ou com o dedo (css/partidas.css).
     Quantas cabem sai da altura da tela; as partidas entram na página aos poucos, antes de a pessoa chegar nelas. */
  let paginas = null;
  function montarPaginas() {
    if (!mq.matches || paginas) return;
    const col = document.querySelector('.bp-col'), ul = $('bp-lista'), MENOR = 64;   // altura menor de uma partida
    const seta = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';
    col.insertAdjacentHTML('afterend', `<div class="folha-pe bp-pe vazio"><button type="button" aria-label="Página anterior">${seta}</button><span role="status"></span><button type="button" aria-label="Próxima página">${seta}</button></div>`);
    const pe = col.nextElementSibling, [antes, n, depois] = pe.children;
    let pag = 0, total = 0, por = 1, larg = 0, alt = 0, indo = 0;
    const fichas = () => ($('bp-ficha').hidden ? 0 : 1);
    function pintar() {
      while ((pag - fichas() + 3) * por > mostrando && mostrando < achadas.length) { const de = mostrando; mostrando += POR_TELA; porLinhas(de); marcarInicio(de); }
      n.textContent = total ? `${num(pag + 1)} de ${num(total)}` : '';
      antes.disabled = !pag; depois.disabled = pag >= total - 1;
      pe.classList.toggle('vazio', total < 2);
    }
    const marcarInicio = de => { for (let k = Math.ceil(de / por) * por; k < ul.children.length; k += por) ul.children[k].classList.add('ini'); ul.style.width = `calc(${Math.ceil(ul.children.length / por)} * 100cqw)`; };   // sempre páginas inteiras
    function ir(p, behavior = 'instant') { pag = Math.max(0, Math.min(p, total - 1)); pintar(); col.scrollTo({ left: pag * col.clientWidth, behavior }); }
    paginas = p => {
      const primeira = p === undefined ? Math.max(0, pag - fichas()) * por : 0, naFicha = fichas() && !pag;
      larg = col.clientWidth; alt = col.clientHeight;
      const lados = larg > 560 ? 2 : 1, linhas = Math.max(1, Math.floor(alt / MENOR));
      por = linhas * lados;
      ul.style.setProperty('--linhas', linhas); ul.style.setProperty('--lados', lados);
      total = fichas() + Math.ceil(achadas.length / por);
      ul.querySelectorAll('.ini').forEach(l => l.classList.remove('ini'));
      marcarInicio(0);
      ir(p === undefined && !naFicha ? fichas() + Math.floor(primeira / por) : 0);
    };
    pe.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { indo = Date.now(); ir(pag + (b === depois ? 1 : -1), matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'); } });
    const seguir = () => { if (col.clientWidth !== larg) return; const p = Math.round(col.scrollLeft / larg); if (p !== pag && total) { pag = p; pintar(); } };
    col.addEventListener('scroll', () => { if (Date.now() - indo > 700) seguir(); }, { passive: true });
    col.addEventListener('scrollend', () => { indo = 0; seguir(); });
    new ResizeObserver(() => { if (total && (col.clientWidth !== larg || col.clientHeight !== alt)) paginas(); }).observe(col);
    if (achadas.length) paginas(0);
  }
  montarPaginas();
  mq.addEventListener('change', montarPaginas);
  addEventListener('gambyte:voltou', () => { if (lista) gravarEndereco(); });   // fechar uma janela volta um passo (menu.js): o endereço continua com os filtros

  // Ficha: um jogador (placar, aberturas, torneios) ou o confronto de dois.
  function desenharFicha() {
    const ficha = $('bp-ficha');
    const [j0, j1] = F.j;
    if (!j0 || !achadas.length) { ficha.hidden = true; return; }
    let v = 0, e = 0, d = 0, br = 0, ultimoElo = 0;
    const abs = new Map(), evs = new Map();
    for (const g of achadas) {
      const deBrancas = g.b === j0;
      if (deBrancas) br++;
      if (g.r === 2) e++; else if ((g.r === 0) === deBrancas) v++; else d++;
      if (!ultimoElo) ultimoElo = deBrancas ? g.eb : g.ep;
      const ka = `${g.eco}|${g.ab}`; abs.set(ka, (abs.get(ka) || 0) + 1);
      evs.set(g.gr, (evs.get(g.gr) || 0) + 1);
    }
    const tot = achadas.length, pts = ((v + e / 2) / tot * 100).toFixed(0);
    const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k);
    const placar = j1
      ? `<div><strong>${v}</strong><span>vitórias de ${esc(j0.split(',')[0])}</span></div><div><strong>${e}</strong><span>empates</span></div><div><strong>${d}</strong><span>vitórias de ${esc(j1.split(',')[0])}</span></div>`
      : `<div><strong>${num(tot)}</strong><span>partidas</span></div><div><strong>${v}</strong><span>vitórias</span></div><div><strong>${e}</strong><span>empates</span></div><div><strong>${d}</strong><span>derrotas</span></div><div><strong>${pts}%</strong><span>dos pontos</span></div>${ultimoElo ? `<div><strong>${ultimoElo}</strong><span>rating mais recente</span></div>` : ''}`;
    ficha.innerHTML = `<h2>${esc(j0)}${j1 ? ` <span style="color:#9b8a90">contra</span> ${esc(j1)}` : ''}</h2>` +
      `<p>${j1 ? `${num(tot)} ${tot === 1 ? 'partida' : 'partidas'} entre os dois.` : `De brancas em ${num(br)}, de pretas em ${num(tot - br)}.`} Toque num item para filtrar.</p>` +
      `<div class="bp-placar">${placar}</div>` +
      `<div class="bp-ficha-lin">Aberturas: ${top(abs, 5).map(([k, n]) => { const [eco, ab] = k.split('|'); return `<button type="button" class="bp-tag" data-ab="${esc(ab)}" data-eco="${esc(eco)}"><em>${esc(eco)}</em>${esc(PT(ab) || 'sem nome')}<small>${n}</small></button>`; }).join('')}</div>` +
      `<div class="bp-ficha-lin">Torneios: ${top(evs, 4).map(([ev, n]) => `<button type="button" class="bp-tag" data-ev="${esc(ev)}">${esc(nomeDe.get(ev) || ev)}<small>${n}</small></button>`).join('')}</div>`;
    ficha.hidden = false;
  }
  $('bp-ficha').addEventListener('click', e => {
    const t = e.target.closest('.bp-tag');
    if (!t) return;
    if (t.dataset.ev != null) soTorneio(t.dataset.ev);
    else if (t.dataset.ab) { F.ab = t.dataset.ab; F.eco = ''; }
    else F.eco = t.dataset.eco;
    filtrar();
  });

  // ── Torneios: escolher, esconder e filtrar por tipo ───────────
  const RIT = { c: 'clássico', r: 'rápido', b: 'blitz' };
  const OLHO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="risco" d="M4 20 20 4"/></svg>';
  let cabem = 60;
  function desenharTorneios(aoAbrir) {
    const ul = $('bp-t-lista'), t = sem($('bp-t-q').value.trim());
    if (!aoAbrir && !(folhas.torneios && folhas.torneios.open)) return;
    if (aoAbrir) { $('bp-t-q').value = ''; cabem = 60; ul.scrollTop = 0; return desenharLinhas(''); }
    desenharLinhas(t);
  }
  function desenharLinhas(t) {
    // os escolhidos e os escondidos sobem para o topo, para desfazer fácil
    const peso = x => (F.t.includes(x.k) ? 2 : ocultos.has(x.k) ? 1 : 0);
    const l = grupos.filter(x => !t || sem(x.nome).includes(t) || [...x.evs].some(e => sem(e).includes(t))).sort((a, b) => peso(b) - peso(a) || b.f - a.f);
    $('bp-t-lista').innerHTML = l.slice(0, cabem).map(x => {
      const fora = ocultos.has(x.k), info = [`média ${Math.round(x.media)}`, ...['c', 'r', 'b'].filter(k => x.tp.has(k)).map(k => RIT[k]), ...(x.tp.has('t') ? ['equipes'] : []), ...(x.evs.size > 1 ? [`${x.evs.size} seções`] : [])];
      return `<li${fora ? ' class="fora"' : ''}><button type="button" class="bp-t-nome" data-t="${esc(x.k)}" aria-pressed="${F.t.includes(x.k)}"><i aria-hidden="true"></i><span><b>${esc(x.nome)}</b><small>${fora ? 'escondido' : info.join(' · ')}</small></span><em>${num(x.n)}</em></button>` +
        `<button type="button" class="bp-t-olho" data-olho="${esc(x.k)}" aria-pressed="${fora}" aria-label="${fora ? 'Mostrar' : 'Esconder'} ${esc(x.nome)}" title="${fora ? 'Mostrar de novo' : 'Não quero ver este'}">${OLHO}</button></li>`;
    }).join('') || `<li class="bp-t-nada">${grupos.length ? 'Nenhum torneio com esse nome.' : 'Carregando…'}</li>`;
  }
  $('bp-t-q').addEventListener('input', () => { cabem = 60; $('bp-t-lista').scrollTop = 0; desenharTorneios(); });
  $('bp-t-lista').addEventListener('scroll', e => { const u = e.currentTarget; if (cabem < grupos.length && u.scrollTop + u.clientHeight > u.scrollHeight - 300) { cabem += 60; desenharTorneios(); } }, { passive: true });
  $('bp-t-lista').addEventListener('click', e => {
    const b = e.target.closest('[data-t],[data-olho]');
    if (!b) return;
    const k = b.dataset.t || b.dataset.olho, topo = $('bp-t-lista').scrollTop, olho = !!b.dataset.olho;
    if (olho) { if (!ocultos.delete(k)) { ocultos.add(k); F.t = F.t.filter(x => x !== k); } guardarOcultos(); }
    else { F.ev = ''; F.t = F.t.includes(k) ? F.t.filter(x => x !== k) : [...F.t, k]; }
    filtrar().then(() => { $('bp-t-lista').scrollTop = topo; $('bp-t-lista').querySelector(`[data-${olho ? 'olho' : 't'}="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); });
  });
  $('bp-t-ok').addEventListener('click', () => folhas.torneios.close());
  $('bp-tipos').addEventListener('click', e => {
    const k = e.target.closest('[data-tp]')?.dataset.tp;
    if (!k) return;
    const tinha = F.tp.includes(k);
    F.tp = [...F.tp].filter(x => x !== k && !('crb'.includes(k) && 'crb'.includes(x))).join('') + (tinha ? '' : k);   // um ritmo por vez
    filtrar();
  });

  // ── Busca única com sugestões ─────────────────────────────────
  const q = $('bp-q'), sug = $('bp-sug');
  let opcoes = [], marcada = -1;
  async function sugerir() {
    const txt = q.value.trim(), t = sem(txt);
    const c = await contar();
    if (sem(q.value.trim()) !== t) return; // a pessoa já digitou outra coisa
    const achar = (m, k) => [...m].filter(([nome]) => !t || sem(nome).includes(t) || (m === c.ab && sem(PT(nome)).includes(t))).sort((a, b) => b[1] - a[1]).slice(0, k);
    const blocos = [];
    const jogs = achar(c.jog, t ? 6 : 8).filter(([n]) => !F.j.includes(n));
    if (jogs.length) blocos.push([t ? 'Jogadores' : 'Jogadores com mais partidas', jogs.map(([n, k]) => ({ tipo: 'j', val: n, txt: n, n: k }))]);
    if (t) {
      if (/^[a-e]\d{0,2}$/.test(t)) {
        const eco = t.toUpperCase();
        let k = 0; for (const [e, n] of c.eco) if (e.startsWith(eco)) k += n;
        if (k) blocos.push(['Código ECO', [{ tipo: 'eco', val: eco, txt: `Aberturas ${eco}${eco.length < 3 ? '…' : ''}`, n: k }]]);
      }
      const abs = achar(c.ab, 4);
      if (abs.length) blocos.push(['Aberturas', abs.map(([n, k]) => ({ tipo: 'ab', val: n, txt: PT(n), n: k }))]);
      const evs = grupos.filter(x => sem(x.nome).includes(t) || [...x.evs].some(e => sem(e).includes(t))).slice(0, 4);
      if (evs.length) blocos.push(['Torneios', evs.map(x => ({ tipo: 't', val: x.k, txt: x.nome, n: x.n }))]);
      blocos.push(['', [{ tipo: 'q', val: txt, txt: `Buscar “${txt}” em tudo` }]]);
    }
    opcoes = blocos.flatMap(g => g[1]);
    marcada = t ? 0 : -1;
    let k = 0;
    sug.innerHTML = blocos.map(([rot, ops]) => (rot ? `<li class="bp-sug-grupo" role="presentation">${esc(rot)}</li>` : '') +
      ops.map(o => `<li role="option" id="bp-op-${k}" data-op="${k}" aria-selected="${k++ === marcada}"><span>${esc(o.txt)}</span>${o.n ? `<small>${num(o.n)} ${o.n === 1 ? 'partida' : 'partidas'}</small>` : ''}</li>`).join('')).join('');
    abrirSug(opcoes.length > 0);
  }
  function abrirSug(sim) {
    sug.hidden = !sim;
    q.setAttribute('aria-expanded', String(sim));
    if (!sim) q.removeAttribute('aria-activedescendant');
  }
  function marcar(k) {
    marcada = k;
    for (const li of sug.querySelectorAll('[role=option]')) li.setAttribute('aria-selected', String(+li.dataset.op === k));
    const li = $('bp-op-' + k);
    if (li) { q.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
  }
  function escolher(o) {
    if (!o) return;
    if (o.tipo === 'j') { if (F.j.length >= 2) F.j[1] = o.val; else F.j.push(o.val); }
    else if (o.tipo === 'eco') { F.eco = o.val; F.ab = ''; }
    else if (o.tipo === 't') { F.ev = ''; if (!F.t.includes(o.val)) F.t.push(o.val); }
    else F[o.tipo] = o.val;
    q.value = '';
    abrirSug(false);
    filtrar();
  }
  let esperaSug = 0;
  q.addEventListener('focus', () => { querTudo(); sugerir(); });
  q.addEventListener('input', () => { clearTimeout(esperaSug); esperaSug = setTimeout(sugerir, 120); });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (sug.hidden) { sugerir(); return; }
      marcar((marcada + (e.key === 'ArrowDown' ? 1 : -1) + opcoes.length) % opcoes.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (marcada >= 0 && !sug.hidden) escolher(opcoes[marcada]);
      else if (q.value.trim()) escolher({ tipo: 'q', val: q.value.trim() });
    } else if (e.key === 'Escape') abrirSug(false);
    else if (e.key === 'Backspace' && !q.value && F.j.length) { F.j.pop(); if (!F.j.length) F.cor = ''; filtrar(); }
  });
  sug.addEventListener('mousedown', e => e.preventDefault()); // não tira o foco da busca
  sug.addEventListener('click', e => { const li = e.target.closest('[data-op]'); if (li) escolher(opcoes[+li.dataset.op]); });
  q.addEventListener('blur', () => setTimeout(() => abrirSug(false), 100));

  for (const k of ['cor', 'res', 'elo', 'mes', 'dur', 'ord']) {
    const s = $('bp-' + k);
    s.addEventListener('focus', querTudo);
    s.addEventListener('change', () => { F[k] = s.value; filtrar(); });
  }
  $('bp-limpar').addEventListener('click', () => { F = { ...VAZIO, j: [], t: [] }; filtrar(); });
  $('bp-mais').addEventListener('click', () => { const de = mostrando; mostrando += POR_TELA; porLinhas(de); });
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { if (es[0].isIntersecting && !$('bp-mais').hidden) $('bp-mais').click(); }, { rootMargin: '300px' }).observe($('bp-mais'));

  // ── Visor: a partida no tabuleiro ─────────────────────────────
  const PECA = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  let atual = null, jogo = null, pos = 0, girado = false, tocando = 0;
  const pedacos = new Map();

  async function lances(g) {
    const arq = `/banco/${g.mes}/${Math.floor(g.i / porArquivo)}.txt`;
    if (!pedacos.has(arq)) {
      const p = fetch(arq).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => t.split(/\r?\n/));
      pedacos.set(arq, p);
      p.catch(() => pedacos.delete(arq));
    }
    return (await pedacos.get(arq))[g.i % porArquivo].split(' ');
  }
  function pgnDe(g, mv) {
    const d = String(g.d), data = d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : '????.??.??';
    const cab = [['Event', g.ev], ['Date', data], ['White', g.b], ['Black', g.p], ['Result', RES_PGN[g.r]], ['WhiteElo', g.eb], ['BlackElo', g.ep], ['ECO', g.eco], ['Opening', g.ab]]
      .filter(([, v]) => v).map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n');
    let txt = '';
    mv.forEach((m, i) => { txt += (i % 2 ? '' : `${i / 2 + 1}. `) + m + ' '; });
    return `${cab}\n\n${txt}${RES_PGN[g.r]}`;
  }

  async function mostrar(g, abrirNoCelular = true) {
    parar();
    atual = g;
    for (const b of $('bp-lista').querySelectorAll('button[data-k]')) b.setAttribute('aria-current', String(achadas[+b.dataset.k] === g));
    if (abrirNoCelular && !largo.matches) abrirVisor();
    let mv;
    try { mv = await lances(g); }
    catch (e) { $('bp-v-vazio').textContent = 'Não consegui baixar essa partida. Confira a internet e toque nela de novo.'; $('bp-v-vazio').hidden = false; $('bp-v-conteudo').hidden = !telaPc.matches; return; }
    if (atual !== g) return;
    const pgn = pgnDe(g, mv);
    const p = PGNParser.parsePGN(pgn);
    jogo = { g, mv, pgn, fens: [PGNParser.INITIAL_FEN, ...p.fensAfter], casas: [null, ...p.moveSquares], sans: p.moves };
    $('bp-v-aviso').hidden = p.moves.length >= mv.length;
    $('bp-v-aviso').textContent = `O lance ${Math.floor(p.moves.length / 2) + 1} desta partida veio com erro da transmissão; o tabuleiro vai até ali. A análise usa a partida inteira.`;
    const jogador = (nome, elo, cor) => `<div class="bp-v-jog"><span style="min-width:0;display:flex;align-items:center"><i class="bp-cor ${cor}" aria-hidden="true"></i><button type="button" data-filtra-j="${esc(nome)}" title="Ver as partidas de ${esc(nome)}">${esc(nome)}</button><span class="bp-elo">${elo || ''}</span></span>`;
    const r = RES_TXT[g.r].split('-');
    $('bp-v-cab').innerHTML = jogador(g.b, g.eb, 'br') + `<strong>${g.r === 2 ? '½' : r[0]}</strong></div>` + jogador(g.p, g.ep, 'pr') + `<strong>${g.r === 2 ? '½' : r[1]}</strong></div>` +
      `<div class="bp-v-info">${g.eco || g.ab ? `<button type="button" class="bp-tag" data-filtra-ab="${esc(g.ab)}" data-filtra-eco="${esc(g.eco)}"><em>${esc(g.eco)}</em>${esc(PT(g.ab) || '')}</button>` : ''}<button type="button" class="bp-tag" data-filtra-ev="${esc(g.ev)}">${esc(g.ev)}<small>${dataTxt(g.d)}</small></button></div>`;
    let html = '';
    for (let i = 0; i < jogo.sans.length; i += 2) {
      html += `<span>${i / 2 + 1}.</span><button type="button" data-pos="${i + 1}">${esc(jogo.sans[i])}</button>` + (jogo.sans[i + 1] ? `<button type="button" data-pos="${i + 2}">${esc(jogo.sans[i + 1])}</button>` : '<i></i>');
    }
    $('bp-lances').innerHTML = html;
    $('bp-v-vazio').hidden = true;
    $('bp-v-conteudo').hidden = false;
    ir(0);
  }

  function desenharTab() {
    const fen = jogo.fens[pos].split(' ')[0], casas = jogo.casas[pos] || {};
    const linhas = fen.split('/').map(l => l.replace(/\d/g, n => '.'.repeat(+n)));
    let html = '';
    for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
      const lin = girado ? 7 - a : a, col = girado ? 7 - b : b;
      const nome = 'abcdefgh'[col] + (8 - lin), pc = linhas[lin][col];
      const cls = ((lin + col) % 2 ? 'e' : '') + (nome === casas.from || nome === casas.to ? ' u' : '');
      html += `<div class="${cls}">` +
        (pc !== '.' ? `<img src="/pieces/${PECA[pc.toLowerCase()]}-${pc === pc.toUpperCase() ? 'w' : 'b'}.svg" alt="" draggable="false">` : '') +
        (a === 7 ? `<span class="co f">${'abcdefgh'[col]}</span>` : '') + (b === 0 ? `<span class="co r">${8 - lin}</span>` : '') + '</div>';
    }
    $('bp-tab').innerHTML = html;
    $('bp-tab').setAttribute('aria-label', pos ? `Tabuleiro depois de ${Math.ceil(pos / 2)}${pos % 2 ? '.' : '...'} ${jogo.sans[pos - 1]}` : 'Tabuleiro na posição inicial');
  }
  function ir(k) {
    if (!jogo) return;
    pos = Math.max(0, Math.min(jogo.sans.length, k));
    desenharTab();
    const caixa = $('bp-lances');
    for (const b of caixa.querySelectorAll('button[aria-current]')) b.removeAttribute('aria-current');
    const b = caixa.querySelector(`[data-pos="${pos}"]`);
    if (b) {
      b.setAttribute('aria-current', 'true');
      // Rola só a caixa dos lances, nunca a página.
      if (b.offsetTop < caixa.scrollTop || b.offsetTop + b.offsetHeight > caixa.scrollTop + caixa.clientHeight) caixa.scrollTop = b.offsetTop - caixa.clientHeight / 2;
      caixa.scrollLeft = b.offsetLeft - caixa.clientWidth / 2;   // no celular os lances ficam numa linha só
    } else if (!pos) caixa.scrollTo(0, 0);
    if (pos >= jogo.sans.length) parar();
  }
  function parar() { clearInterval(tocando); tocando = 0; $('bp-tocar').setAttribute('aria-pressed', 'false'); }
  function tocar() {
    if (tocando) { parar(); return; }
    if (pos >= jogo.sans.length) ir(0);
    $('bp-tocar').setAttribute('aria-pressed', 'true');
    tocando = setInterval(() => ir(pos + 1), 900);
  }
  document.querySelector('.bp-ctrl').addEventListener('click', e => {
    const b = e.target.closest('[data-ir]');
    if (!b || !jogo) return;
    const acao = b.dataset.ir;
    if (acao === 'tocar') return tocar();
    if (acao === 'girar') { girado = !girado; return desenharTab(); }
    parar();
    ir({ inicio: 0, voltar: pos - 1, avancar: pos + 1, fim: Infinity }[acao]);
  });
  $('bp-lances').addEventListener('click', e => { const b = e.target.closest('[data-pos]'); if (b) { parar(); ir(+b.dataset.pos); } });
  document.addEventListener('keydown', e => {
    if (!jogo || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const k = { ArrowLeft: pos - 1, ArrowRight: pos + 1, Home: 0, End: Infinity }[e.key];
    if (k === undefined) { if (e.key === 'Escape' && $('bp-visor').classList.contains('aberto')) fecharVisor(); return; }
    e.preventDefault(); parar(); ir(k);
  });
  if (telaPc.matches) {   // o tabuleiro já aparece montado enquanto o banco carrega
    jogo = { fens: [PGNParser.INITIAL_FEN], casas: [null], sans: [] };
    desenharTab();
    $('bp-v-vazio').hidden = true;
    $('bp-v-conteudo').hidden = false;
  }
  // Nome, abertura ou torneio no visor: vira filtro.
  $('bp-v-cab').addEventListener('click', e => {
    const t = e.target.closest('[data-filtra-j],[data-filtra-ab],[data-filtra-ev]');
    if (!t) return;
    if (t.dataset.filtraJ) { if (!F.j.includes(t.dataset.filtraJ)) F.j = [t.dataset.filtraJ]; }
    else if (t.dataset.filtraEv != null) soTorneio(t.dataset.filtraEv);
    else if (t.dataset.filtraAb) { F.ab = t.dataset.filtraAb; F.eco = ''; }
    else F.eco = t.dataset.filtraEco;
    if (!largo.matches) fecharVisor();
    filtrar();
    $('bp-chips').scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  $('bp-analisar').addEventListener('click', async () => {
    if (!jogo?.g) return;
    const { g, mv } = jogo;
    const d = String(g.d);
    const headers = { White: g.b, Black: g.p, Result: RES_PGN[g.r], WhiteElo: g.eb, BlackElo: g.ep, Date: d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : '' };
    location.href = await Compartilhar.link({ headers, moves: mv }, pos > 0 ? pos - 1 : null);
  });
  $('bp-pgn').addEventListener('click', async () => {
    if (!jogo?.g) return;
    const b = $('bp-pgn');
    try { await navigator.clipboard.writeText(jogo.pgn); b.textContent = 'PGN copiado'; }
    catch (e) { window.prompt('Copie o PGN:', jogo.pgn); }
    setTimeout(() => { b.textContent = 'Copiar PGN'; }, 1600);
  });

  // Celular: o visor cobre a tela; o botão Voltar do aparelho fecha (menu.js, JANELAS).
  function abrirVisor() {
    if ($('bp-visor').classList.contains('aberto')) return;
    $('bp-visor').classList.add('aberto');
    document.documentElement.classList.add('bp-travado');
    $('bp-fechar').focus();
  }
  function fecharVisor() {
    parar();
    $('bp-visor').classList.remove('aberto');
    document.documentElement.classList.remove('bp-travado');
    $('bp-lista').querySelector('button[aria-current="true"]')?.focus();
  }
  $('bp-fechar').addEventListener('click', fecharVisor);

  $('bp-lista').addEventListener('click', e => {
    const b = e.target.closest('button[data-k]');
    if (b) mostrar(achadas[+b.dataset.k]);
  });

  // ── Início ────────────────────────────────────────────────────
  fetch('/banco/meses.json').then(r => r.json()).then(j => {
    lista = j; porArquivo = j.porArquivo || 500;
    $('bp-mes').insertAdjacentHTML('beforeend', j.meses.map(m => `<option value="${m.mes}">${nomeMes(m.mes)}</option>`).join(''));
    lerEndereco();
    filtrar();
  }).catch(() => { $('bp-estado').textContent = 'Não consegui carregar o banco. Confira a internet e recarregue a página.'; });
})();
