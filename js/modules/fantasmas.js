/* ==============================================================
   MODULE: fantasmas.js
   Peças fantasmas: uma previsão do que vem a seguir na posição do
   tabuleiro, jogada por peças translúcidas no próprio tabuleiro.

   - Lance do adversário: o que uma pessoa do nível dele jogaria de fato.
     O Stockfish dá os 10 melhores candidatos; cada um recebe uma chance
     por um modelo humano medido em partidas reais (ver P, abaixo): perde
     chance quanto mais avaliação o lance entrega (com tolerância maior
     nos níveis baixos) e ganha ou perde pelo jeito do lance (captura,
     xeque, retomar, avanço, recuo, roque, peão, dama, peça entregue, peça
     atacada que foge, desenvolvimento e o livro de aberturas do banco).
     Com o perfil do jogador (perfis-jogador.js), entra também o que ele
     mesmo costuma jogar naquela posição. O estilo (mais capturas, mais
     xeques) foi medido e não melhorou a previsão, por isso não entra.
   - Seus lances: o melhor lance do motor.
   - 2 ou 3 ramos (as respostas mais prováveis do adversário), cada um
     com 4 lances.

   Depende de: stockfish-manager.js, pgn-parser.js, free-play.js (regras),
               bot-engine.js (perdaDe, feitio, ingenuo), board-ui.js,
               ui-controller.js
   ============================================================== */
const Fantasmas = (() => {
  const K = 10;            // candidatos por posição (MultiPV)
  const DEPTH = 10;
  const MOVETIME = 700;

  // Modelo humano, medido em partidas reais (bancada local
  // _prints/fantasmas/medir.html). z = (rating − 1500) / 500.
  // Chance de cada candidato ∝ exp(−perda/T + Σ peso·traço), com
  // T = exp(t0 + t1·z) e cada peso = w0 + w1·z.
  // Medido em 3.706 lances de partidas reais (Lichess até 2000 e torneios
  // 2200+); ajustado em 70% das partidas e conferido nas outras 30%. Sem
  // perfil do jogador: acerta o lance jogado em 41,9% (motor puro: 37,9%)
  // e ele fica entre os 3 mais prováveis em 69,6%. Com o repertório do
  // jogador tirado das outras partidas dele: 43,5% no geral, 44,7% com 5 a
  // 19 partidas no perfil e 55,8% com 20 ou mais. A chance mostrada bate
  // com o acerto real. Medidos e descartados (não melhoraram): capturas e
  // xeques fora dos 10 melhores; a frequência de capturas/xeques/avanços
  // de cada jogador (estilo).
  const P = {
    t0: 2.33, t1: -0.73,
    w: { captura: [1.31, -0.37], xeque: [0.77, -0.38], retoma: [0.73, -0.05], avanco: [0.18, -0.07], recuo: [-0.24, -0.01],
         roque: [1.91, -0.08], peao: [0.19, -0.18], dama: [-0.12, 0.01], ingenuo: [-1.3, 0.41], foge: [0.51, -0.16],
         desenvolve: [0.67, -0.08], livro: [3.39, -0.74], foraLivro: [-0.56, -1.43], meu: [2.55, -0.6], foraMeu: [-1.5, 0.41] }
  };
  const TRACOS = Object.keys(P.w);

  const fenDepois = (fen, u) => {
    const st = PGNParser.applyMoveUCI(PGNParser.fenToBoard(fen), u);
    return st ? PGNParser.boardToFen(st) : null;
  };

  // Livro de aberturas próprio: o que se jogou em cada posição nas partidas
  // do banco (/partidas), até o 7º lance (ver _prints/fantasmas/livro.mjs).
  let livroUrl = 'js/data/livro-fantasmas.json?v=1', livroP = null;
  function livro() {
    if (!livroP) livroP = fetch(livroUrl).then(r => (r.ok ? r.json() : {})).catch(() => ({}));
    return livroP;
  }
  function doLivro(L, fen) {
    const v = L[fen.split(' ').slice(0, 3).join(' ')];
    if (!v) return null;
    const m = {}; let tot = 0;
    for (const x of v.split(' ')) { const [u, n] = x.split(':'); m[u] = +n; tot += +n; }
    return { m, tot };
  }

  // O que o lance é: traços que pesam na escolha de uma pessoa.
  function tracos(fen, st, uci, ultimo, lv) {
    const f = BotEngine.feitio(fen, st, uci);
    const de = uci.slice(0, 2), branco = fen.split(' ')[1] === 'w';
    const pc = st.board[8 - +de[1]][de.charCodeAt(0) - 97];
    const share = lv ? (lv.m[uci] || 0) / lv.tot : 0;
    return {
      captura: +f.captura, xeque: +f.xeque, avanco: +f.avanco, recuo: +f.recuo, roque: +f.roque,
      peao: +(f.peca === 'p'), dama: +(f.peca === 'q'),
      retoma: +(f.captura && !!ultimo && ultimo.slice(2, 4) === uci.slice(2, 4)),
      ingenuo: +BotEngine.ingenuo(fen, uci),
      // A peça estava atacada e sai do lugar.
      foge: +(!!pc && !'pPkK'.includes(pc) && PGNParser.isSquareAttacked(st.board, de, !branco)),
      desenvolve: +('nNbB'.includes(f.peca || '?') && de[1] === (branco ? '1' : '8')),
      livro: Math.round(share * 100) / 100,
      foraLivro: +(!!lv && !share)
    };
  }

  // Os K melhores lances da posição, com o que cada um é.
  // ultimo: o lance que levou à posição (para "retomar").
  const cache = new Map();
  // Com o modo ligado, o F5 pede a previsão antes de o motor subir: espera.
  async function motorPronto() {
    for (let i = 0; i < 120 && !(StockfishManager.isReady && StockfishManager.isReady()); i++) await new Promise(r => setTimeout(r, 250));
  }
  async function candidatos(fen, ultimo) {
    const chave = fen + '|' + (ultimo || '');
    if (cache.has(chave)) return cache.get(chave);
    const legais = FreePlay.regras.lancesLegais(fen);
    if (!legais.length) return [];
    await motorPronto();
    const [res, L] = await Promise.all([StockfishManager.analyzePosition(fen, DEPTH, Math.min(K, legais.length), [], null, { movetime: MOVETIME }), livro()]);
    const out = [];
    if (res && res.pvLines) {
      res.pvLines.forEach((pv, k) => {
        const cp = res.evals ? res.evals[k] : null;
        const uci = pv ? pv.split(' ')[0] : null;
        if (uci && cp != null && legais.includes(uci) && !out.some(c => c.uci === uci)) out.push({ uci, cp, pv: pv.split(' ') });
      });
    }
    if (!out.length) return [];
    const st = PGNParser.fenToBoard(fen);
    const melhor = out[0].cp, lv = doLivro(L, fen);
    for (const c of out) {
      c.perda = BotEngine.perdaDe(melhor, c.cp);
      c.t = tracos(fen, st, c.uci, ultimo, lv);
    }
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    cache.set(chave, out);
    return out;
  }

  // Chance de cada candidato para um jogador desse rating.
  function chances(cands, rating, p = P) {
    const z = ((rating || 1500) - 1500) / 500;
    const T = Math.exp(p.t0 + p.t1 * z);
    const logit = cands.map(c => {
      let s = -c.perda / T;
      for (const k of TRACOS) if (c.t[k]) s += c.t[k] * (p.w[k][0] + p.w[k][1] * z);
      return s;
    });
    const m = Math.max(...logit);
    const e = logit.map(s => Math.exp(s - m));
    const tot = e.reduce((a, b) => a + b, 0);
    return e.map(x => x / tot);
  }

  // ── Previsão: até 3 ramos de 2 lances ──────────────────────────
  const RAMOS = 3, MIN_RAMO = 0.08;
  const vez = fen => fen.split(' ')[1];
  const lanceEntre = (antes, depois) => {
    const b = depois.split(' ').slice(0, 4).join(' ');
    return FreePlay.regras.lancesLegais(antes).find(u => { const f = fenDepois(antes, u); return f && f.split(' ').slice(0, 4).join(' ') === b; }) || null;
  };
  const passo = (fen, uci, quem, p) => {
    let san = uci;
    try { san = PGNParser.uciToSan(PGNParser.fenToBoard(fen), uci) || uci; } catch (e) { /* fica o UCI */ }
    return { uci, san, quem, p, antes: fen, depois: fenDepois(fen, uci) };
  };

  // Chance do lance mais provável do adversário e a linha que segue.
  async function lanceDele(fen, ult, perfil) {
    const c = await candidatos(fen, ult);
    if (!c.length) return null;
    const cc = perfil.pf ? c.map(x => ({ ...x, t: { ...x.t, ...PerfisJogador.tracos(perfil.pf, fen, x.uci) } })) : c;
    const pr = chances(cc, perfil.rating);
    return c.map((x, i) => ({ uci: x.uci, p: pr[i] })).sort((a, b) => b.p - a.p);
  }
  async function lanceSeu(fen, ult) {
    const c = await candidatos(fen, ult);
    return c.length ? c[0].uci : null;
  }

  // Raiz: devolve os ramos já com o primeiro lance dele; cada ramo tem
  // .pronto, uma promessa que completa os 4 lances.
  // Cada ramo: o lance provável de quem joga agora e a melhor resposta a ele.
  async function prever(fen, ult, lados, nRamos = RAMOS) {
    const lista = await lanceDele(fen, ult, lados[vez(fen)]);
    if (!lista) return [];
    const escolhidos = lista.filter((x, i) => i === 0 || x.p >= MIN_RAMO).slice(0, nRamos);
    let fila = Promise.resolve();
    return escolhidos.map(x => {
      const ramo = { lances: [passo(fen, x.uci, 'ele', x.p)], ponto: 0 };
      // Um ramo de cada vez, para o primeiro ficar pronto antes.
      ramo.pronto = fila = fila.then(async () => {
        const ff = ramo.lances[0].depois;
        if (!ff || !FreePlay.regras.lancesLegais(ff).length) return;
        const m = await lanceSeu(ff, x.uci);
        if (m) ramo.lances.push(passo(ff, m, 'voce'));
      }).catch(() => {});
      return ramo;
    });
  }

  // ── Interface ──────────────────────────────────────────────────
  const CHAVE = 'gambyte_fantasmas';
  const $ = id => document.getElementById(id);
  let ligado = false;
  try { ligado = localStorage.getItem(CHAVE) === '1'; } catch (e) { /* ok */ }
  let fenVista = null, token = 0, timer = null, ramos = [], ativo = -1, escolhido = 0, abertos = false;
  let camada = null, anims = [];

  // O que se sabe de cada lado: Elo da partida, ou o DNA (se o nome tem partidas suficientes).
  const dnaCache = new Map();
  function doDNA(nome) {
    if (!nome || typeof PlayerDNA === 'undefined') return null;
    if (dnaCache.has(nome)) return dnaCache.get(nome);
    let r = null;
    try {
      const d = PlayerDNA.calcular([nome]);
      if (d && d.suficiente) r = { rating: d.rating && d.rating.valor };
    } catch (e) { /* sem DNA */ }
    dnaCache.set(nome, r);
    return r;
  }
  function lados() {
    const g = UIController.partida && UIController.partida();
    const h = (g && g.headers) || {};
    const lado = (nome, elo) => {
      const d = doDNA(nome);
      const r = +elo || (d && d.rating) || 0;
      return { rating: r || 1500, informado: !!r };
    };
    const ld = { w: lado(h.White, h.WhiteElo), b: lado(h.Black, h.BlackElo) };
    // Perfil de cada lado (perfis-jogador.js): só numa partida com nomes.
    if (typeof PerfisJogador !== 'undefined') for (const cor of ['w', 'b']) ld[cor].k = PerfisJogador.chaveDe(h, cor);
    return ld;
  }

  // O lance que levou à posição mostrada (para "retomar").
  function ultimoLance() {
    try {
      const l = UIController.lancesAtuais();
      if (!l || !l.i) return null;
      let st = PGNParser.fenToBoard(l.ini || PGNParser.INITIAL_FEN);
      for (let k = 0; k < l.i - 1; k++) { st = PGNParser.applyMove(st, l.sans[k]); if (!st) return null; }
      const depois = PGNParser.applyMove(st, l.sans[l.i - 1]);
      return depois ? lanceEntre(PGNParser.boardToFen(st), PGNParser.boardToFen(depois)) : null;
    } catch (e) { return null; }
  }

  // Grátis: o ramo mais provável. Pro: os 3 ramos e tocar para ir à linha.
  const pro = () => typeof AuthSystem !== 'undefined' && !!AuthSystem.isPremium && AuthSystem.isPremium();
  const pct = p => (p >= .995 ? '99' : Math.max(1, Math.round(p * 100))) + '%';

  function faixa() {
    const el = $('fant');
    if (!el) return;
    el.hidden = !ligado;
    const b = $('btn-fantasmas');
    if (b) b.setAttribute('aria-pressed', ligado ? 'true' : 'false');
  }

  // Um caminho por vez (o escolhido, de início o mais provável); os outros
  // só aparecem num toque em "Outros".
  function escreverRamos(msg) {
    const box = $('fant-ramos');
    if (!box) return;
    if (msg) { box.innerHTML = `<span class="fant-msg${msg === 'Calculando…' ? ' fant-calc' : ''}">${msg}</span>`; return; }
    box.innerHTML = '';
    ramos.forEach((r, i) => {
      if (i !== escolhido && !abertos) return;
      const x = r.lances[r.ponto];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fant-ramo';
      b.dataset.i = i;
      b.style.setProperty('--p', pct(x.p));
      b.setAttribute('aria-pressed', i === escolhido ? 'true' : 'false');
      const y = r.lances[1];
      b.innerHTML = `<b>${x.san}</b> ${pct(x.p)}` + (y ? `<span class="fant-resp">→ ${y.san}</span>` : '');
      b.title = 'Linha: ' + r.lances.map(l => l.san).join(' ') + (pro() && i === escolhido ? '. Toque para levar o tabuleiro para esta linha.' : '. Toque para ver.');
      box.appendChild(b);
    });
    if (pro() && ramos.length > 1 && !abertos) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fant-outros';
      b.textContent = `Outros (${ramos.length - 1})`;
      box.appendChild(b);
    } else if (!pro()) {
      const a = document.createElement('a');
      a.className = 'fant-pro';
      a.href = '/gambyte-premium';
      a.innerHTML = 'Outros caminhos <span class="menu-pro">Pro</span>';
      box.appendChild(a);
    }
  }

  function escreverQuem(ld, voce) {
    const el = $('fant-quem');
    if (!el) return;
    const ele = ld[voce === 'w' ? 'b' : 'w'];
    const pf = !ele.k ? '' : ele.montando ? ', montando o perfil…' : ele.pf && ele.pf.n ? `, perfil de ${ele.pf.n} ${ele.pf.n === 1 ? 'partida' : 'partidas'}${ele.pf.n < 5 ? ', ainda fraco' : ''}` : ', sem perfil ainda';
    const nivel = `(${ele.informado ? '≈' + Math.round(ele.rating) : 'nível 1500, não informado'}${pf})`;
    el.textContent = 'Lance provável' + (ele.informado ? ` (≈${Math.round(ele.rating)})` : '') + ' e a melhor resposta';
    el.title = `Nível de quem joga ${nivel}`;
  }

  async function recalcular() {
    const tok = ++token;
    parar();
    ramos = []; ativo = -1; escolhido = 0; abertos = false;
    const fen = UIController.fenAtual();
    fenVista = fen;
    if (!fen) return;
    if (!FreePlay.regras.lancesLegais(fen).length) { escreverRamos('Fim de jogo.'); return; }
    const voce = vez(fen) === 'w' ? 'b' : 'w'; // quem responde
    const ld = lados();
    for (const cor of ['w', 'b']) if (ld[cor].k) ld[cor].pf = await PerfisJogador.perfil(ld[cor].k);
    if (tok !== token) return;
    const ele = ld[voce === 'w' ? 'b' : 'w'];
    // Sem perfil bom: busca as partidas públicas do adversário e refaz a previsão.
    if (ele.k && ele.k.publico && !(ele.pf && ele.pf.n >= 20)) {
      ele.montando = true;
      PerfisJogador.buscar(ele.k).then(novos => { ele.montando = false; if (tok !== token) return; if (novos) { fenVista = null; agendar(); } else escreverQuem(ld, voce); });
    }
    escreverQuem(ld, voce);
    escreverRamos('Calculando…');
    let rs;
    try { rs = await prever(fen, ultimoLance(), ld, pro() ? RAMOS : 1); } catch (e) { rs = []; }
    if (tok !== token) return;
    ramos = rs;
    if (!ramos.length) { escreverRamos('Sem previsão para esta posição.'); return; }
    escreverRamos();
    // A resposta chega depois: refaz os botões com ela.
    ramos.forEach(r => r.pronto.then(() => { if (tok === token) escreverRamos(); }));
    tocar([0], tok);
  }

  // Lida um instante depois da mudança: na hora do desenho, o lance
  // mostrado ainda pode não ter sido atualizado.
  let checar = 0;
  function agendar() {
    if (!ligado) return;
    clearTimeout(checar);
    checar = setTimeout(() => {
      const fen = UIController.fenAtual();
      if (fen === fenVista) return;
      token++; parar(); fenVista = fen;
      escreverRamos('Calculando…');
      clearTimeout(timer);
      timer = setTimeout(recalcular, 300);
    }, 30);
  }

  // ── Animação no tabuleiro ──────────────────────────────────────
  // Cada peça fantasma é uma imagem por cima do tabuleiro que desliza da
  // casa de origem à de destino (só transform e opacity, leve no celular).
  // As peças reais ficam onde estão.
  const tabDe = fen => PGNParser.fenToBoard(fen).board;
  const peca = (b, sq) => b[8 - +sq[1]][sq.charCodeAt(0) - 97];

  function preparar() {
    const bc = $('board-canvas');
    if (!bc) return false;
    if (!camada) {
      camada = document.createElement('div');
      camada.id = 'fant-camada';
      camada.setAttribute('aria-hidden', 'true');
      bc.insertAdjacentElement('afterend', camada);
    }
    const st = camada.style;
    st.left = bc.offsetLeft + 'px'; st.top = bc.offsetTop + 'px';
    st.width = bc.offsetWidth + 'px'; st.height = bc.offsetHeight + 'px';
    return true;
  }

  function limpar() { anims.forEach(a => a.cancel()); anims = []; if (camada) camada.textContent = ''; }
  function parar() { limpar(); marcar(-1); }
  function marcar(i) { ativo = i; }

  // Posição da casa em % do tamanho da peça (a imagem ocupa 1/8 do tabuleiro).
  const pos = sq => { const { x, y } = BoardUI.sqToXY(sq), s = BoardUI.sqSize(); return `translate(${Math.round(x / s) * 100}%,${Math.round(y / s) * 100}%)`; };

  // As peças que um lance move: a que anda e, no roque, a torre.
  function movimentos(l) {
    const b = tabDe(l.antes), de = l.uci.slice(0, 2), para = l.uci.slice(2, 4), pc = peca(b, de);
    const ms = [{ de, para, pc: peca(tabDe(l.depois), para) || pc }];
    if ((pc === 'k' || pc === 'K') && Math.abs(de.charCodeAt(0) - para.charCodeAt(0)) === 2) {
      const curto = para[0] === 'g', r = para[1];
      ms.push({ de: (curto ? 'h' : 'a') + r, para: (curto ? 'f' : 'd') + r, pc: peca(b, (curto ? 'h' : 'a') + r) });
    }
    return ms;
  }

  const MOVE = 900, PAUSA = 450;
  const espera = ms => new Promise(r => setTimeout(r, ms));

  // O holograma de um movimento: feixe até o destino, rastro, a peça e a mira
  // que trava na casa (com a chance, no lance do adversário).
  const no = (classe, pai) => { const e = document.createElement('div'); e.className = classe; pai.appendChild(e); return e; };
  const anima = (el, quadros, op) => anims.push(el.animate(quadros, { fill: 'forwards', ...op }));
  const centro = sq => { const { x, y } = BoardUI.sqToXY(sq), s = BoardUI.sqSize(); return { x: (Math.round(x / s) + .5) * 12.5, y: (Math.round(y / s) + .5) * 12.5 }; };

  function holograma(m, l) {
    const g = no('fant-lance' + (l.quem === 'voce' ? ' fant-sua' : ''), camada);
    const src = BoardUI.pieceSrc(m.pc), de = pos(m.de), para = pos(m.para);
    // Sai da origem e chega ao destino no mesmo ritmo do feixe.
    const trajeto = (a, b, o) => [{ transform: a, opacity: 0 }, { transform: a, opacity: o, offset: 0.2 }, { transform: b, opacity: o }];
    const ritmo = { duration: MOVE, easing: 'ease-in-out' };

    const a = centro(m.de), b = centro(m.para), ang = Math.atan2(b.y - a.y, b.x - a.x);
    const feixe = no('fant-feixe', g), giro = `translateY(-50%) rotate(${ang}rad)`;
    feixe.style.left = a.x + '%'; feixe.style.top = a.y + '%';
    feixe.style.width = Math.hypot(b.x - a.x, b.y - a.y) + '%';
    anima(feixe, trajeto(giro + ' scaleX(0)', giro + ' scaleX(1)', 0.85), ritmo);

    // Dois ecos um pouco atrasados, que somem ao chegar.
    for (const k of [1, 2]) {
      const eco = document.createElement('img');
      eco.src = src; eco.alt = ''; eco.className = 'fant-eco';
      g.appendChild(eco);
      anima(eco, [{ transform: de, opacity: 0 }, { transform: de, opacity: 0.4 / k, offset: 0.2 }, { transform: para, opacity: 0 }], { ...ritmo, delay: 90 * k });
    }

    const peca_ = no('fant-peca', g);
    no('fant-base', peca_);
    const im = document.createElement('img');
    im.src = src; im.alt = '';
    peca_.appendChild(im);
    const scan = no('fant-scan', peca_);
    scan.style.webkitMaskImage = scan.style.maskImage = `url("${src}")`;
    anima(peca_, trajeto(de + ' scale(1.3)', para, 1).map((q, i) => (i === 1 ? { ...q, transform: de } : q)), ritmo);

    const mira = no('fant-mira', g);
    if (l.p) no('fant-tag', mira).textContent = pct(l.p);
    anima(mira, [{ transform: para + ' scale(1.7)', opacity: 0 }, { transform: para, opacity: 1 }], { duration: 320, delay: MOVE * 0.7, easing: 'ease-out' });
    anima(no('fant-onda', g), [{ transform: para + ' scale(.4)', opacity: 1 }, { transform: para + ' scale(1.5)', opacity: 0 }], { duration: 600, delay: MOVE, easing: 'ease-out' });
  }

  // Joga o ramo: primeiro anda a peça dele, depois a da resposta; as duas
  // ficam paradas no destino até a posição mudar ou o ramo ser trocado.
  async function tocar(lista, tok) {
    parar();
    if (!preparar()) return;
    const fen = fenVista, i = lista[0], r = ramos[i];
    if (!r) return;
    await r.pronto;
    if (tok !== token || UIController.fenAtual() !== fen) return;
    marcar(i);
    for (const l of r.lances) {
      for (const m of movimentos(l)) holograma(m, l);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) anims.forEach(a => a.finish());
      await espera(MOVE + PAUSA);
      if (tok !== token) return;
    }
    marcar(-1);
  }

  // Leva o tabuleiro até o lance dele neste ramo.
  function irPara(i) {
    const r = ramos[i];
    if (!r) return;
    token++; parar();
    const ate = r.ponto >= 0 ? r.ponto : r.lances.length - 1;
    for (let k = 0; k <= ate; k++) {
      const u = r.lances[k].uci;
      UIController.jogarLance(u.slice(0, 2), u.slice(2, 4), u[4]);
    }
  }

  function ligar(v) {
    ligado = v;
    try { localStorage.setItem(CHAVE, v ? '1' : '0'); } catch (e) { /* ok */ }
    faixa();
    if (v) { fenVista = null; agendar(); } else { token++; parar(); fenVista = null; }
  }

  function init() {
    if (!$('fant') || typeof BoardUI === 'undefined' || typeof UIController === 'undefined') return;
    faixa();
    $('btn-fantasmas').addEventListener('click', () => ligar(!ligado));
    $('fant-rep').addEventListener('click', () => { if (ramos.length) { token++; tocar([escolhido], token); } });
    const box = $('fant-ramos');
    box.addEventListener('click', e => {
      if (e.target.closest('.fant-outros')) { abertos = true; escreverRamos(); return; }
      const b = e.target.closest('.fant-ramo');
      if (!b) return;
      const i = +b.dataset.i;
      if (i === escolhido && pro() && ativo < 0) { irPara(i); return; }
      escolhido = i; escreverRamos();
      token++; tocar([i], token);
    });
    // Toda vez que o tabuleiro muda de posição (ou vira), a previsão recomeça.
    for (const nome of ['render', 'renderWithAnim', 'setFlipped']) {
      const orig = BoardUI[nome];
      BoardUI[nome] = function () {
        const r = orig.apply(this, arguments);
        if (ligado) {
          if (nome === 'setFlipped') { fenVista = null; agendar(); } else agendar();
        }
        return r;
      };
    }
    // O tabuleiro muda de tamanho (girar o celular, janela): a camada acompanha.
    addEventListener('resize', () => { if (camada) preparar(); });
    // Entrou (ou saiu) do Pro: a previsão refaz com os ramos do plano.
    let eraPro = pro();
    if (typeof AuthSystem !== 'undefined' && AuthSystem.onChange) AuthSystem.onChange(() => { if (pro() !== eraPro) { eraPro = pro(); if (ligado) { fenVista = null; agendar(); } } });
    if (ligado) agendar();
  }
  // Na hora (o script vem depois do tabuleiro): com o modo ligado, o F5 já abre com a faixa.
  if (document.getElementById('fant')) init(); else document.addEventListener('DOMContentLoaded', init);

  return { candidatos, chances, fenDepois, prever, tracos, livro, doLivro, usarLivro: u => { livroUrl = u; livroP = null; }, P, TRACOS, K, DEPTH };
})();
