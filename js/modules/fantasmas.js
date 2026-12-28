/* ==============================================================
   MODULE: fantasmas.js
   Peças fantasmas: uma previsão do que vem a seguir na posição do
   tabuleiro, jogada por peças translúcidas no próprio tabuleiro.

   - Lance do adversário: o que uma pessoa do nível dele jogaria de fato.
     Quem responde é a rede própria (modelo-humano.js), baixada só com o
     modo ligado. Sem ela (ou enquanto baixa), vale a conta antiga:
     o Stockfish dá os 10 melhores candidatos; cada um recebe uma chance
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

   Depende de: modelo-humano.js, stockfish-manager.js, pgn-parser.js, free-play.js (regras),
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
  // As buscas daqui furam a fila do motor (inclusive a do melhor lance, que
  // volta em seguida): a chance do lance provável não precisa esperar por ela.
  const GRUPO = 'fantasmas';
  const buscar = (fen, linhas) => StockfishManager.analyzePosition(fen, DEPTH, linhas, [], null, { movetime: MOVETIME, urgente: true, grupo: GRUPO });
  async function candidatos(fen, ultimo) {
    const chave = fen + '|' + (ultimo || '');
    if (cache.has(chave)) return cache.get(chave);
    const legais = FreePlay.regras.lancesLegais(fen);
    if (!legais.length) return [];
    await motorPronto();
    const [res, L] = await Promise.all([buscar(fen, Math.min(K, legais.length)), livro()]);
    const out = [];
    if (res && !res.cancelled && res.pvLines) {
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
    return softmax(cands.map(c => {
      let s = -c.perda / T;
      for (const k of TRACOS) if (c.t[k]) s += c.t[k] * (p.w[k][0] + p.w[k][1] * z);
      return s;
    }));
  }
  function softmax(logit) {
    const m = Math.max(...logit), e = logit.map(s => Math.exp(s - m)), tot = e.reduce((a, b) => a + b, 0);
    return e.map(x => x / tot);
  }

  // A rede própria, com o livro e o perfil do jogador por cima. Pesos [rede, livro,
  // fora do livro, meu, fora do meu] = w0 + w1·z, ajustados e medidos nas mesmas
  // partidas de cima (_prints/fantasmas/medir-h1.mjs): 55,7% do lance exato e
  // 82,4% entre os 3, contra 43,5% da conta antiga com o mesmo perfil.
  const H1 = [[0.98, -0.04], [0.68, -0.42], [0.07, -1.15], [2.53, -0.71], [-1.02, 0.29]];
  const ESPERA_REDE = 2500;          // na 1ª vez o modelo é baixado: se demorar, vale o motor
  let naRede = Promise.resolve();    // uma conta por vez; posição que já passou nem entra
  // null: sem a rede (vale a conta antiga). []: a pessoa já mudou de posição.
  async function pelaRede(fen, perfil, pos) {
    if (typeof ModeloHumano === 'undefined') return null;
    const legais = FreePlay.regras.lancesLegais(fen);
    if (!legais.length) return null;
    const conta = naRede = naRede.then(() => (fen === fenVista ? ModeloHumano.lances({ ...pos, legais, nivel: perfil.rating }) : null));
    const [ls, L] = await Promise.all([Promise.race([conta, espera(ESPERA_REDE).then(() => null)]), livro()]);
    if (fen !== fenVista) return [];
    if (!ls) return null;
    const lv = doLivro(L, fen), z = (perfil.rating - 1500) / 500, w = H1.map(([a, b]) => a + b * z);
    const pr = softmax(ls.map(({ uci, p }) => {
      const share = lv ? (lv.m[uci] || 0) / lv.tot : 0;
      const t = perfil.pf ? PerfisJogador.tracos(perfil.pf, fen, uci) : { meu: 0, foraMeu: 0 };
      return w[0] * Math.log(p + 1e-12) + w[1] * share + w[2] * +(!!lv && !share) + w[3] * t.meu + w[4] * t.foraMeu;
    }));
    return ls.map((l, i) => ({ uci: l.uci, p: pr[i] })).sort((a, b) => b.p - a.p);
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
  async function lanceDele(fen, ult, perfil, pos) {
    const r = await pelaRede(fen, perfil, pos);
    if (r) return r.length ? r : null;
    const c = await candidatos(fen, ult);
    if (!c.length) return null;
    const cc = perfil.pf ? c.map(x => ({ ...x, t: { ...x.t, ...PerfisJogador.tracos(perfil.pf, fen, x.uci) } })) : c;
    const pr = chances(cc, perfil.rating);
    return c.map((x, i) => ({ uci: x.uci, p: pr[i] })).sort((a, b) => b.p - a.p);
  }
  // Sua resposta é só o melhor lance: uma linha, bem mais rápida que as K.
  async function lanceSeu(fen, ult) {
    const c = cache.get(fen + '|' + (ult || ''));
    if (c) return c[0].uci;
    const res = await buscar(fen, 1);
    const uci = res && !res.cancelled && res.pvLines && res.pvLines[0] ? res.pvLines[0].split(' ')[0] : null;
    return FreePlay.regras.lancesLegais(fen).includes(uci) ? uci : null;
  }

  // Raiz: devolve os ramos já com o primeiro lance dele; cada ramo tem
  // .pronto, uma promessa que completa os 4 lances.
  // Cada ramo: o lance provável de quem joga agora e a melhor resposta a ele.
  // fens: as posições até a atual (a rede olha as últimas 8).
  async function prever(fen, ult, lados, nRamos = RAMOS, fens = [fen]) {
    const outro = lados[vez(fen) === 'w' ? 'b' : 'w'];
    const lista = await lanceDele(fen, ult, lados[vez(fen)], { fens, adversario: outro.rating, ritmo: lados.ritmo });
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
    const tc = /^(\d+)(?:\+(\d+))?/.exec(h.TimeControl || ''), seg = tc && +tc[1] + 40 * +(tc[2] || 0);
    if (tc) ld.ritmo = seg < 180 ? 'bullet' : seg < 480 ? 'blitz' : seg < 1500 ? 'rapida' : 'classica';
    // Perfil de cada lado (perfis-jogador.js): só numa partida com nomes.
    if (typeof PerfisJogador !== 'undefined') for (const cor of ['w', 'b']) ld[cor].k = PerfisJogador.chaveDe(h, cor);
    return ld;
  }

  // As posições até a mostrada (a atual por último), no máximo 8.
  function historico(fen) {
    try {
      const l = UIController.lancesAtuais();
      if (!l || !l.i) return [fen];
      let st = PGNParser.fenToBoard(l.ini || PGNParser.INITIAL_FEN);
      const fens = [PGNParser.boardToFen(st)];
      for (let k = 0; k < l.i; k++) { st = PGNParser.applyMove(st, l.sans[k]); if (!st) return [fen]; fens.push(PGNParser.boardToFen(st)); }
      // A lista pode estar um passo atrás do tabuleiro: aí o passado não serve.
      return fens.at(-1).split(' ')[0] === fen.split(' ')[0] ? fens.slice(-8) : [fen];
    } catch (e) { return [fen]; }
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
    if (msg) { box.innerHTML = `<span class="fant-msg">${msg}</span>`; return; }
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

  // A posição mudou: o que estava sendo calculado já não serve.
  const soltar = () => { if (StockfishManager.cancelar) StockfishManager.cancelar(GRUPO); };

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
    const fens = historico(fen), ult = fens.length > 1 ? lanceEntre(fens.at(-2), fen) : null;
    let rs;
    try { rs = await prever(fen, ult, ld, pro() ? RAMOS : 1, fens); } catch (e) { rs = []; }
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
      token++; parar(); soltar(); fenVista = fen;
      escreverRamos('Calculando…');
      clearTimeout(timer);
      timer = setTimeout(recalcular, 120);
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
  // A mira do Pro, fina, em volta da casa de destino.
  const MIRA = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linecap="round"><circle cx="32" cy="32" r="28" stroke-width="2"/><path d="M32 1v9M32 54v9M1 32h9M54 32h9" stroke-width="3.5"/></svg>';
  const espera = ms => new Promise(r => setTimeout(r, ms));

  // Um movimento fantasma: rastro fino, a peça que desliza e o contorno na casa
  // de destino (com a chance, no lance do adversário).
  const no = (classe, pai) => { const e = document.createElement('div'); e.className = classe; pai.appendChild(e); return e; };
  const anima = (el, quadros, op) => anims.push(el.animate(quadros, { fill: 'forwards', ...op }));
  const centro = sq => { const { x, y } = BoardUI.sqToXY(sq), s = BoardUI.sqSize(); return { x: (Math.round(x / s) + .5) * 12.5, y: (Math.round(y / s) + .5) * 12.5 }; };

  function fantasma(m, l) {
    const g = no('fant-lance' + (l.quem === 'voce' ? ' fant-sua' : ''), camada);
    const de = pos(m.de), para = pos(m.para);
    // Sai da origem e chega ao destino no mesmo ritmo do rastro.
    const trajeto = (a, b, o) => [{ transform: a, opacity: 0 }, { transform: a, opacity: o, offset: 0.2 }, { transform: b, opacity: o }];
    const ritmo = { duration: MOVE, easing: 'ease-in-out' };

    const a = centro(m.de), b = centro(m.para), giro = `translateY(-50%) rotate(${Math.atan2(b.y - a.y, b.x - a.x)}rad)`;
    const rastro = no('fant-rastro', g);
    rastro.style.left = a.x + '%'; rastro.style.top = a.y + '%';
    rastro.style.width = Math.hypot(b.x - a.x, b.y - a.y) + '%';
    anima(rastro, trajeto(giro + ' scaleX(0)', giro + ' scaleX(1)', 0.55), ritmo);

    const im = document.createElement('img');
    im.src = BoardUI.pieceSrc(m.pc); im.alt = ''; im.className = 'fant-peca';
    g.appendChild(im);
    anima(im, trajeto(de, para, 0.75), ritmo);

    const casa = no('fant-casa', g);
    casa.innerHTML = MIRA;
    casa.style.transform = para;
    if (l.p) no('fant-tag', casa).textContent = pct(l.p);
    anima(casa, [{ transform: para + ' scale(1.35)', opacity: 0 }, { transform: para, opacity: 1 }], { duration: 320, delay: MOVE * 0.7, easing: 'ease-out' });
  }

  // Joga o ramo: primeiro anda a peça dele (sem esperar a resposta ficar
  // pronta), depois a da resposta; as duas ficam paradas no destino até a
  // posição mudar ou o ramo ser trocado.
  async function tocar(lista, tok) {
    parar();
    if (!preparar()) return;
    const fen = fenVista, i = lista[0], r = ramos[i];
    if (!r) return;
    if (UIController.fenAtual() !== fen) return;
    marcar(i);
    for (let k = 0; k < 2; k++) {
      if (k) {
        await r.pronto;
        if (tok !== token || UIController.fenAtual() !== fen) return;
      }
      const l = r.lances[k];
      if (!l) break;
      for (const m of movimentos(l)) fantasma(m, l);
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
    if (v) { fenVista = null; agendar(); } else { token++; parar(); soltar(); fenVista = null; }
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
