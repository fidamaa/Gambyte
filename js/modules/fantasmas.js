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

  // ── Previsão: 2 ou 3 ramos de 4 lances ──────────────────────────
  const PLIES = 4, RAMOS = 3, MIN_RAMO = 0.08;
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
  async function prever(fen, ult, lados, voce, nRamos = RAMOS) {
    const pre = [];
    let f = fen, u = ult;
    if (vez(f) === voce) {
      const m = await lanceSeu(f, u);
      if (!m) return [];
      pre.push(passo(f, m, 'voce'));
      u = m; f = pre[0].depois;
    }
    const lista = await lanceDele(f, u, lados[vez(f)]);
    if (!lista) return pre.length ? [{ lances: pre, ponto: -1, pronto: Promise.resolve() }] : [];
    const escolhidos = lista.filter((x, i) => i === 0 || x.p >= MIN_RAMO).slice(0, nRamos);
    let fila = Promise.resolve();
    return escolhidos.map(x => {
      const ramo = { lances: pre.concat(passo(f, x.uci, 'ele', x.p)), ponto: pre.length };
      // Um ramo de cada vez, para o primeiro ficar pronto antes.
      ramo.pronto = fila = fila.then(async () => {
        while (ramo.lances.length < PLIES) {
          const ul = ramo.lances[ramo.lances.length - 1];
          const ff = ul.depois;
          if (!ff || !FreePlay.regras.lancesLegais(ff).length) break;
          if (vez(ff) === voce) {
            const m = await lanceSeu(ff, ul.uci);
            if (!m) break;
            ramo.lances.push(passo(ff, m, 'voce'));
          } else {
            const l = await lanceDele(ff, ul.uci, lados[vez(ff)]);
            if (!l) break;
            ramo.lances.push(passo(ff, l[0].uci, 'ele', l[0].p));
          }
        }
      }).catch(() => {});
      return ramo;
    });
  }

  // ── Interface ──────────────────────────────────────────────────
  const CHAVE = 'gambyte_fantasmas';
  const $ = id => document.getElementById(id);
  let ligado = false;
  try { ligado = localStorage.getItem(CHAVE) === '1'; } catch (e) { /* ok */ }
  let fenVista = null, token = 0, timer = null, ramos = [], ativo = -1;
  let cv = null, cx = null, raf = 0, cores = null;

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

  function escreverRamos(msg) {
    const box = $('fant-ramos');
    if (!box) return;
    if (msg) { box.innerHTML = `<span class="fant-msg">${msg}</span>`; return; }
    box.innerHTML = '';
    ramos.forEach((r, i) => {
      const x = r.lances[r.ponto];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fant-ramo';
      b.dataset.i = i;
      b.setAttribute('aria-pressed', i === ativo ? 'true' : 'false');
      if (x) b.innerHTML = `<b>${x.san}</b> ${pct(x.p)}`;
      else b.innerHTML = `<b>${r.lances[0].san}</b>`;
      b.title = 'Linha: ' + r.lances.map(l => l.san).join(' ') + (pro() ? '. Toque para levar o tabuleiro para esta linha.' : '. Toque para ver de novo.');
      box.appendChild(b);
    });
    if (!pro()) {
      const a = document.createElement('a');
      a.className = 'fant-pro';
      a.href = '/gambyte-premium';
      a.innerHTML = 'Mais ramos e ir para a linha <span class="menu-pro">Pro</span>';
      box.appendChild(a);
    }
  }

  function escreverQuem(ld, voce, seu) {
    const el = $('fant-quem');
    if (!el) return;
    const ele = ld[voce === 'w' ? 'b' : 'w'];
    const pf = !ele.k ? '' : ele.montando ? ', montando o perfil…' : ele.pf && ele.pf.n ? `, perfil de ${ele.pf.n} ${ele.pf.n === 1 ? 'partida' : 'partidas'}${ele.pf.n < 5 ? ', ainda fraco' : ''}` : ', sem perfil ainda';
    const nivel = `(${ele.informado ? '≈' + Math.round(ele.rating) : 'nível 1500, não informado'}${pf})`;
    el.textContent = seu ? `Seu lance: ${seu}. Se ele responder ${nivel}` : `Se ele jogar ${nivel}`;
  }

  async function recalcular() {
    const tok = ++token;
    parar();
    ramos = []; ativo = -1;
    const fen = UIController.fenAtual();
    fenVista = fen;
    if (!fen) return;
    if (!FreePlay.regras.lancesLegais(fen).length) { escreverRamos('Fim de jogo.'); return; }
    const voce = BoardUI.isFlipped() ? 'b' : 'w';
    const ld = lados();
    for (const cor of ['w', 'b']) if (ld[cor].k) ld[cor].pf = await PerfisJogador.perfil(ld[cor].k);
    if (tok !== token) return;
    const ele = ld[voce === 'w' ? 'b' : 'w'];
    // Sem perfil bom: busca as partidas públicas do adversário e refaz a previsão.
    if (ele.k && ele.k.publico && !(ele.pf && ele.pf.n >= 20)) {
      ele.montando = true;
      PerfisJogador.buscar(ele.k).then(novos => { ele.montando = false; if (tok !== token) return; if (novos) { fenVista = null; agendar(); } else escreverQuem(ld, voce, ramos[0] && ramos[0].ponto === 1 ? ramos[0].lances[0].san : null); });
    }
    escreverQuem(ld, voce);
    escreverRamos('Calculando…');
    let rs;
    try { rs = await prever(fen, ultimoLance(), ld, voce, pro() ? RAMOS : 1); } catch (e) { rs = []; }
    if (tok !== token) return;
    ramos = rs;
    if (!ramos.length) { escreverRamos('Sem previsão para esta posição.'); return; }
    if (ramos[0].ponto === 1) escreverQuem(ld, voce, ramos[0].lances[0].san);
    escreverRamos();
    tocar(ramos.map((r, i) => i), tok);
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
  const imgs = {};
  const img = pc => { const s = BoardUI.pieceSrc(pc); if (!imgs[s]) { imgs[s] = new Image(); imgs[s].src = s; } return imgs[s]; };
  const tabDe = fen => PGNParser.fenToBoard(fen).board;
  const peca = (b, sq) => b[8 - +sq[1]][sq.charCodeAt(0) - 97];
  const CASAS = []; for (let r = 1; r <= 8; r++) for (let c = 0; c < 8; c++) CASAS.push('abcdefgh'[c] + r);

  function preparar() {
    const bc = $('board-canvas');
    if (!bc) return false;
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'fant-canvas';
      cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;';
      bc.insertAdjacentElement('afterend', cv);
      cx = cv.getContext('2d');
    }
    if (cv.width !== bc.width || cv.height !== bc.height) { cv.width = bc.width; cv.height = bc.height; }
    cv.style.width = bc.style.width; cv.style.height = bc.style.height;
    cv.style.left = bc.offsetLeft + 'px'; cv.style.top = bc.offsetTop + 'px';
    // Cor de cada casa (num canto, sem peça), para "tirar" a peça real do lugar.
    const k = bc.width / (BoardUI.sqSize() * 8);
    const bx = bc.getContext('2d');
    cores = {};
    for (const sq of CASAS) {
      const { x, y } = BoardUI.sqToXY(sq);
      const d = bx.getImageData(Math.round(x * k) + 2, Math.round(y * k) + 2, 1, 1).data;
      cores[sq] = `rgb(${d[0]},${d[1]},${d[2]})`;
    }
    return true;
  }

  function limpar() { if (cx) cx.clearRect(0, 0, cv.width, cv.height); }
  function parar() { cancelAnimationFrame(raf); raf = 0; limpar(); marcar(-1); }
  function marcar(i) {
    ativo = i;
    document.querySelectorAll('#fant-ramos .fant-ramo').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i ? 'true' : 'false'));
  }

  // Desenha a posição prevista por cima da real: casas que a linha
  // esvaziou ganham a cor da casa; peças novas entram translúcidas.
  function quadro(b0, bk, voando, t, alpha, feitos) {
    const sq = BoardUI.sqSize(), k = cv.width / (sq * 8);
    cx.setTransform(k, 0, 0, k, 0, 0);
    cx.clearRect(0, 0, sq * 8, sq * 8);
    cx.globalAlpha = alpha;
    const pad = sq * 0.04;
    for (const s of CASAS) {
      const a = peca(b0, s), b = voando && s === voando.de ? null : peca(bk, s);
      if (a === b) continue;
      const { x, y } = BoardUI.sqToXY(s);
      if (a) { cx.fillStyle = cores[s]; cx.fillRect(x, y, sq, sq); }
      if (b) {
        if (!a) { cx.fillStyle = cores[s]; cx.fillRect(x, y, sq, sq); }
        cx.globalAlpha = alpha * 0.52;
        cx.drawImage(img(b), x + pad, y + pad, sq - pad * 2, sq - pad * 2);
        cx.globalAlpha = alpha;
      }
    }
    // Número de cada lance já feito, no canto da casa de destino.
    cx.font = `600 ${Math.round(sq * 0.22)}px Outfit, sans-serif`;
    cx.textBaseline = 'top';
    feitos.forEach((l, i) => {
      const { x, y } = BoardUI.sqToXY(l.uci.slice(2, 4));
      cx.fillStyle = l.quem === 'voce' ? '#3fd69a' : '#e9eef0';
      cx.fillText(String(i + 1), x + sq * 0.07, y + sq * 0.05);
    });
    if (voando) {
      const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const p0 = BoardUI.sqToXY(voando.de), p1 = BoardUI.sqToXY(voando.para);
      cx.globalAlpha = alpha * 0.52;
      cx.drawImage(img(voando.pc), p0.x + (p1.x - p0.x) * e + pad, p0.y + (p1.y - p0.y) * e + pad, sq - pad * 2, sq - pad * 2);
    }
    cx.globalAlpha = 1;
  }

  const MOVE = 520, PAUSA = 380, FIM = 1300, SOME = 350;

  // Toca os ramos em sequência (cada um com os seus lances).
  async function tocar(lista, tok) {
    parar();
    if (!preparar()) return;
    const fen = fenVista;
    const b0 = tabDe(fen);
    for (const i of lista) {
      const r = ramos[i];
      if (!r) continue;
      await r.pronto;
      if (tok !== token) return;
      marcar(i);
      const ls = r.lances;
      const tabs = [b0].concat(ls.map(l => tabDe(l.depois)));
      const total = ls.length * (MOVE + PAUSA) + FIM + SOME;
      const ok = await new Promise(fim => {
        const t0 = performance.now();
        const bc = $('board-canvas');
        const frame = agora => {
          if (tok !== token) { fim(false); return; }
          // Nunca desenhar a previsão por cima de outra posição.
          if (UIController.fenAtual() !== fen) { limpar(); fim(false); agendar(); return; }
          // O tabuleiro mudou de tamanho (girar o celular, janela): acompanha.
          if (cv.width !== bc.width || cv.style.width !== bc.style.width) preparar();
          const dt = agora - t0;
          if (dt >= total) { limpar(); fim(true); return; }
          const passoN = Math.floor(dt / (MOVE + PAUSA));
          if (passoN >= ls.length) {
            const alpha = dt > total - SOME ? Math.max(0, (total - dt) / SOME) : 1;
            quadro(b0, tabs[ls.length], null, 0, alpha, ls);
          } else {
            const dentro = dt - passoN * (MOVE + PAUSA);
            const l = ls[passoN];
            if (dentro < MOVE) {
              const de = l.uci.slice(0, 2);
              quadro(b0, tabs[passoN], { de, para: l.uci.slice(2, 4), pc: peca(tabs[passoN], de) }, dentro / MOVE, 1, ls.slice(0, passoN));
            } else quadro(b0, tabs[passoN + 1], null, 0, 1, ls.slice(0, passoN + 1));
          }
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      });
      if (!ok) return;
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
    $('fant-rep').addEventListener('click', () => { if (ramos.length) { token++; tocar(ramos.map((r, i) => i), token); } });
    const box = $('fant-ramos');
    box.addEventListener('click', e => {
      const b = e.target.closest('.fant-ramo');
      if (!b) return;
      if (pro()) irPara(+b.dataset.i); else { token++; tocar([+b.dataset.i], token); }
    });
    box.addEventListener('mouseover', e => {
      const b = e.target.closest('.fant-ramo');
      if (b && pro() && +b.dataset.i !== ativo && matchMedia('(hover:hover)').matches) { token++; tocar([+b.dataset.i], token); }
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
    // Entrou (ou saiu) do Pro: a previsão refaz com os ramos do plano.
    let eraPro = pro();
    if (typeof AuthSystem !== 'undefined' && AuthSystem.onChange) AuthSystem.onChange(() => { if (pro() !== eraPro) { eraPro = pro(); if (ligado) { fenVista = null; agendar(); } } });
    if (ligado) agendar();
  }
  // Na hora (o script vem depois do tabuleiro): com o modo ligado, o F5 já abre com a faixa.
  if (document.getElementById('fant')) init(); else document.addEventListener('DOMContentLoaded', init);

  return { candidatos, chances, fenDepois, prever, tracos, livro, doLivro, usarLivro: u => { livroUrl = u; livroP = null; }, P, TRACOS, K, DEPTH };
})();
