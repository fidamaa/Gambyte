/* Motor dos puzzles do Gambyte (página /puzzles e exercícios dos guias).
   - Regras: lances legais e mate, em cima do pgn-parser.js do analisador.
   - Puzzle: o jogador faz os lances no tabuleiro (toque ou arrasto) e
     recebe a correção na hora; o adversário responde sozinho.
   - Rating de puzzles guardado no aparelho (gambyte_puzzles), que o DNA mostra.
   Depende de: js/modules/pgn-parser.js */
(function () {
  /* ── Regras ─────────────────────────────────────────────────────── */
  const CASAS = [];
  for (let r = 8; r >= 1; r--) for (const f of 'abcdefgh') CASAS.push(f + r);
  const idx = sq => CASAS.indexOf(sq);
  const branca = p => p !== '' && p === p.toUpperCase();

  function legais(fen) {
    const st = PGNParser.fenToBoard(fen), brancas = st.turn === 'w', out = [];
    for (let i = 0; i < 64; i++) {
      const p = st.board[i >> 3][i & 7];
      if (!p || branca(p) !== brancas) continue;
      const t = p.toUpperCase();
      for (let j = 0; j < 64; j++) {
        if (i === j) continue;
        const dx = Math.abs((i & 7) - (j & 7)), dy = Math.abs((i >> 3) - (j >> 3));
        if (t === 'N' && dx * dy !== 2) continue;
        if (t === 'B' && dx !== dy) continue;
        if (t === 'R' && dx && dy) continue;
        if (t === 'Q' && dx && dy && dx !== dy) continue;
        if (t === 'K' && (dy > 1 || dx > 2)) continue;
        if (t === 'P' && (dx > 1 || dy > 2 || (brancas ? j > i : j < i))) continue;
        const de = CASAS[i], para = CASAS[j];
        if (t === 'K' && dx === 2) {
          if (dy || PGNParser.isInCheck(st.board, brancas) || PGNParser.isSquareAttacked(st.board, CASAS[(i + j) / 2], !brancas)) continue;
        }
        const uci = de + para + (t === 'P' && /[18]$/.test(para) ? 'q' : '');
        let novo = null;
        try { novo = PGNParser.applyMoveUCI(st, uci); } catch (e) { novo = null; }
        if (novo && !PGNParser.isInCheck(novo.board, brancas)) out.push({ uci, fen: PGNParser.boardToFen(novo) });
      }
    }
    return out;
  }
  function jogar(fen, uci) {
    const st = PGNParser.fenToBoard(fen);
    const novo = PGNParser.applyMoveUCI(st, uci);
    return novo ? PGNParser.boardToFen(novo) : null;
  }
  const emXeque = fen => { const st = PGNParser.fenToBoard(fen); return PGNParser.isInCheck(st.board, st.turn === 'w'); };
  const ehMate = fen => emXeque(fen) && legais(fen).length === 0;
  const san = (fen, uci) => PGNParser.uciToSan(PGNParser.fenToBoard(fen), uci);

  /* ── Tabuleiro ──────────────────────────────────────────────────── */
  const NOMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  // Estilo das peças escolhido no tabuleiro de análise (gambyte_pecas_v1)
  const ESTILOS = ['merida', 'olinda', 'madeira-merida', 'brasilia', 'facetada'];
  function dirPecas() {
    let e = '';
    try { e = localStorage.getItem('gambyte_pecas_v1') || ''; } catch (er) { /* ok */ }
    return ESTILOS.includes(e) ? `/pieces/${e}/` : '/pieces/';
  }
  const pecaSrc = p => `${dirPecas()}${NOMES[p.toLowerCase()]}-${branca(p) ? 'w' : 'b'}.svg`;
  function casasDe(fen) {
    const c = [];
    for (const fil of fen.split(' ')[0].split('/')) for (const ch of fil) {
      if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) c.push('');
      else c.push(ch);
    }
    return c;
  }
  function tabuleiroHTML(fen, virado) {
    const casas = casasDe(fen);
    let cel = '';
    for (let i = 0; i < 64; i++) {
      const k = virado ? 63 - i : i, sq = CASAS[k], p = casas[k];
      const coord = ((i & 7) === 0 ? ` data-r="${sq[1]}"` : '') + ((i >> 3) === 7 ? ` data-f="${sq[0]}"` : '');
      const img = p ? `<img src="${pecaSrc(p)}" alt="" width="60" height="60" draggable="false" decoding="sync">` : '';
      cel += `<span class="c ${((k >> 3) + (k & 7)) % 2 ? 'cd' : 'cl'}" data-sq="${sq}"${coord}>${img}</span>`;
    }
    return `<div class="tab" role="group" aria-label="Tabuleiro do puzzle">${cel}</div>`;
  }
  function pintar(cel, casas) {
    const antes = cel.map(c => c.querySelector('img:not(.fantasma)'));
    cel.forEach((c, k) => {
      const p = casas[k];
      let img = c.querySelector('img:not(.fantasma)');
      if (p) {
        const src = pecaSrc(p);
        if (!img) { img = document.createElement('img'); img.alt = ''; img.width = 60; img.height = 60; img.draggable = false; img.decoding = 'sync'; c.appendChild(img); }
        if ((img.getAttribute('src') || '').replace(/[?&]r=\d+$/, '') !== src) { img.setAttribute('src', src); delete img.dataset.tentou; }
      } else if (img) img.remove();
    });
    return antes;
  }
  function animar(cel, de, para, imgsAntes, tempo = 240) {
    if (!cel[0].animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sairam = [], chegaram = [];
    for (let k = 0; k < 64; k++) {
      if (de[k] && de[k] !== para[k]) sairam.push(k);
      if (para[k] && para[k] !== de[k]) chegaram.push(k);
    }
    if (!chegaram.length || chegaram.length > 16) return;
    const pos = k => cel[k].getBoundingClientRect();
    const dist = (a, b) => Math.abs(a % 8 - b % 8) + Math.abs((a >> 3) - (b >> 3));
    const livres = sairam.slice(), curva = 'cubic-bezier(.2,.75,.2,1)';
    chegaram.forEach(k => {
      const p = para[k];
      const iguais = livres.filter(x => de[x] === p);
      const cand = iguais.length ? iguais : livres.filter(x => de[x] === (branca(p) ? 'P' : 'p'));
      const img = cel[k].querySelector('img:not(.fantasma)');
      if (!img) return;
      if (de[k] && imgsAntes[k]) {
        const f = imgsAntes[k].cloneNode();
        f.classList.add('fantasma');
        f.src = pecaSrc(de[k]);
        f.style.zIndex = 1;
        cel[k].insertBefore(f, img);
        f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: tempo, easing: 'ease-out' }).onfinish = () => f.remove();
      }
      if (!cand.length) return;
      const origem = cand.sort((a, b) => dist(a, k) - dist(b, k))[0];
      livres.splice(livres.indexOf(origem), 1);
      const a = pos(origem), b = pos(k);
      img.style.zIndex = 3;
      img.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: tempo, easing: curva })
        .onfinish = () => { img.style.zIndex = ''; };
    });
  }
  // Peça que não carregou (muitos F5 seguidos deixam pedidos pendurados e a
  // imagem vira o ícone de quebrada): tenta de novo, até 4 vezes, com intervalo crescente.
  document.addEventListener('error', e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || !img.closest('.tab')) return;
    const n = +(img.dataset.tentou || 0);
    if (n >= 4) return;
    img.dataset.tentou = n + 1;
    const src = (img.getAttribute('src') || '').replace(/[?&]r=\d+$/, '');
    if (!/\/pieces\//.test(src)) return;
    setTimeout(() => { if (img.isConnected) img.setAttribute('src', src + (src.includes('?') ? '&' : '?') + 'r=' + (n + 1)); }, 300 * (n + 1));
  }, true);

  /* ── Cores: as mesmas do "Cor do tabuleiro" (js/modules/tabuleiro-cores.js) ── */
  const CORES_TAB = { vinho: ['#f1e6df', '#9a6d6c'], esmeralda: ['#e4e9e3', '#6f8c80'], classico: ['#f0d9b5', '#b58863'], azul: ['#dee3e6', '#7d96a8'], oliva: ['#ecebd4', '#86a06a'], lavanda: ['#ece6f3', '#9282b0'], grafite: ['#c9ced3', '#5f6b75'] };
  function aplicarCores() {
    let id = 'vinho';
    try { id = localStorage.getItem('gambyte_tabuleiro_v1') || id; } catch (e) { /* sem armazenamento */ }
    const c = CORES_TAB[id] || CORES_TAB.vinho, raiz = document.documentElement.style;
    raiz.setProperty('--tab-cl', c[0]);
    raiz.setProperty('--tab-cd', c[1]);
  }
  aplicarCores();
  addEventListener('storage', e => { if (e.key === 'gambyte_tabuleiro_v1') aplicarCores(); });

  /* ── Setas e marcas com o botão direito, como no Jogar ────────────
     Arrastar com o botão direito desenha uma seta (de novo, apaga);
     clicar com o direito marca a casa. Shift, Ctrl ou Alt mudam a cor.
     Um clique esquerdo ou um lance apaga tudo. */
  // Mesmas cores, medidas e transparência das setas da análise (js/modules/arrow-system.js)
  const COR_SETA = { padrao: 'rgb(255,170,0)', verde: 'rgb(159,207,63)', vermelho: 'rgb(248,85,63)', azul: 'rgb(72,193,249)' };
  const COR_MARCA = { padrao: 'rgba(235,97,80,0.80)', verde: 'rgba(172,206,89,0.80)', vermelho: 'rgba(248,85,63,0.80)', azul: 'rgba(82,176,220,0.80)' };
  function Setas(tab) {
    const NS = 'http://www.w3.org/2000/svg';
    const camada = document.createElementNS(NS, 'svg');
    camada.setAttribute('class', 'pz-setas');
    camada.setAttribute('viewBox', '0 0 8 8');
    camada.setAttribute('aria-hidden', 'true');
    tab.appendChild(camada);
    const pos = {}, celDe = {};
    [...tab.querySelectorAll('[data-sq]')].forEach((c, i) => { pos[c.dataset.sq] = [(i & 7) + 0.5, (i >> 3) + 0.5]; celDe[c.dataset.sq] = c; });
    let setas = [], marcas = [], previa = null, de = null, cor = 'padrao';
    const corDe = e => (e.shiftKey ? 'verde' : e.ctrlKey || e.metaKey ? 'vermelho' : e.altKey ? 'azul' : 'padrao');
    const casaEm = e => { const el = document.elementFromPoint(e.clientX, e.clientY); const c = el && el.closest('[data-sq]'); return c && tab.contains(c) ? c.dataset.sq : null; };

    // Seta como a da análise: haste 0,24 da casa, ponta 0,56 × 0,44, sai a
    // 0,28 do centro de origem e para 0,10 antes do centro do destino;
    // cavalo em L (primeiro no eixo mais longo). Opaca e com 82% no grupo.
    function seta([a, b, c]) {
      const [x1, y1] = pos[a], [x2, y2] = pos[b];
      const dx = x2 - x1, dy = y2 - y1;
      const pts = Math.abs(dx * dy) === 2
        ? (Math.abs(dx) > Math.abs(dy) ? [[x1, y1], [x2, y1], [x2, y2]] : [[x1, y1], [x1, y2], [x2, y2]])
        : [[x1, y1], [x2, y2]];
      const bodyW = 0.24, headW = 0.56, headLen = 0.44, startPad = 0.28, tipBack = 0.10;
      const [ax, ay] = pts[0], [bx0, by0] = pts[1];
      const fl = Math.hypot(bx0 - ax, by0 - ay) || 1;
      const sx = ax + (bx0 - ax) / fl * startPad, sy = ay + (by0 - ay) / fl * startPad;
      const [lx, ly] = pts[pts.length - 1], [px0, py0] = pts[pts.length - 2];
      const ll = Math.hypot(lx - px0, ly - py0) || 1;
      const ux = (lx - px0) / ll, uy = (ly - py0) / ll;
      const tx = lx - ux * tipBack, ty = ly - uy * tipBack;
      const bx = tx - ux * headLen, by = ty - uy * headLen;
      const px = -uy, py = ux;
      const haste = [[sx, sy]].concat(pts.slice(1, -1)).concat([[bx + ux * 0.01, by + uy * 0.01]]).map(q => q.join(',')).join(' ');
      const ponta = [[bx + px * headW / 2, by + py * headW / 2], [tx, ty], [bx - px * headW / 2, by - py * headW / 2]].map(q => q.join(',')).join(' ');
      return `<g opacity=".82"><polyline points="${haste}" fill="none" stroke="${COR_SETA[c]}" stroke-width="${bodyW}" stroke-linejoin="miter" stroke-linecap="butt"/><polygon points="${ponta}" fill="${COR_SETA[c]}"/></g>`;
    }
    function desenhar() {
      // Casas marcadas: pintadas por baixo das peças, como na análise
      Object.keys(celDe).forEach(sq => { celDe[sq].style.boxShadow = ''; });
      marcas.forEach(([sq, c]) => { celDe[sq].style.boxShadow = `inset 0 0 0 999px ${COR_MARCA[c]}`; });
      camada.innerHTML = setas.concat(previa ? [previa] : []).map(seta).join('');
    }
    function limpar() { if (!setas.length && !marcas.length && !previa) return; setas = []; marcas = []; previa = null; de = null; desenhar(); }
    tab.addEventListener('contextmenu', e => e.preventDefault());
    tab.addEventListener('pointerdown', e => {
      if (e.button === 2) {
        de = casaEm(e); cor = corDe(e);
        if (de) { e.preventDefault(); try { tab.setPointerCapture(e.pointerId); } catch (er) { /* ok */ } }
      } else if (e.button === 0) limpar();
    });
    tab.addEventListener('pointermove', e => {
      if (!de) return;
      const s = casaEm(e);
      previa = s && s !== de ? [de, s, cor] : null;
      desenhar();
    });
    tab.addEventListener('pointerup', e => {
      if (!de || e.button !== 2) return;
      const s = casaEm(e), a = de;
      de = null; previa = null;
      if (s === a) {
        const i = marcas.findIndex(m => m[0] === a);
        if (i >= 0 && marcas[i][1] === cor) marcas.splice(i, 1);
        else { if (i >= 0) marcas.splice(i, 1); marcas.push([a, cor]); }
      } else if (s) {
        const i = setas.findIndex(x => x[0] === a && x[1] === s);
        if (i >= 0 && setas[i][2] === cor) setas.splice(i, 1);
        else { if (i >= 0) setas.splice(i, 1); setas.push([a, s, cor]); }
      }
      desenhar();
    });
    return { limpar };
  }

  const ICONES = {
    luz: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z"/>',
    olho: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    refazer: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    prox: '<path d="m9 18 6-6-6-6"/>',
  };
  const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n]}</svg>`;

  /* ── Puzzle ─────────────────────────────────────────────────────────
     d = { f: FEN inicial, m: [lances UCI], o: true se o 1º lance é do
     adversário (puzzles de partidas reais: o lance dele cria a chance) }
     op = { dica: mostra o botão Dica, aoErrar(), aoTerminar({acertou, limpo}),
            inicio: texto enquanto o 1º lance (d.o) é jogado,
            aceitar(uci, k): outro lance que também vale (encerra o puzzle),
            aoLance(k, certo): a cada tentativa do jogador (k = índice em d.m),
            desvio(uci, k): lances novos (d.m inteiro) se este também vale e a linha muda daqui em diante,
            aoRever(): a pessoa voltou a um lance já jogado }
     A cada passo a raiz recebe "pz-passo" {i, n, livre}: a posição mostrada, a última jogada e se dá para rever agora. */
  function Puzzle(raiz, d, op) {
    op = op || {};
    raiz.classList.remove('treme');
    const tab = raiz.querySelector('.tab');
    const cel = [];
    [...tab.children].forEach(c => { cel[idx(c.dataset.sq)] = c; });
    const msgEl = raiz.querySelector('.pz-msg'), bts = raiz.querySelector('.pz-bts');
    const dicaEl = raiz.querySelector('.pz-dica'), explEl = raiz.querySelector('.pz-expl');
    const o = d.o ? 1 : 0;
    let m = d.m;
    const fens = [d.f];
    for (const u of m) fens.push(jogar(fens[fens.length - 1], u));
    const meu = fens[o].split(' ')[1];
    const nome = meu === 'w' ? 'Brancas' : 'Pretas';
    let k = 0, fen = d.f, casas = casasDe(d.f), sel = null, travado = true, fim = false, mapa = {};
    let erros = 0, usouDica = false, viu = false, timers = [], arrasto = null;
    // Pré-lance: enquanto o adversário vai jogar (esperaAdv), o jogador já marca
    // o próximo lance (pre = [de, para]); ele sai quando chega a vez.
    let esperaAdv = false, pre = null, preSel = null;
    // Rever: só as posições por que o puzzle já passou ([fen, lance]); vendo = a mostrada, null = a atual.
    let hist = [[d.f, null]], vendo = null, dicaEm = -1;
    const livre = () => vendo !== null || fim || !travado;
    const avisar = () => raiz.dispatchEvent(new CustomEvent('pz-passo', { detail: { i: vendo === null ? hist.length - 1 : vendo, n: hist.length - 1, livre: livre() } }));
    function ir(i) {
      const n = hist.length - 1, de = vendo === null ? n : vendo;
      if (!livre() || i === de || !hist[i]) return;
      soltar(); setas.limpar(); ['h', 'certo'].forEach(c => marcas(c));
      vendo = i === n ? null : i;
      travado = fim || vendo !== null;
      mostrar(hist[i][0], Math.abs(i - de) === 1);
      ultimo(hist[i][1]);
      if (vendo === null && !fim && dicaEm === k) marcas('h', [m[k].slice(0, 2)]);
      if (vendo !== null && op.aoRever) op.aoRever();
      avisar();
    }
    const aoAtual = () => { if (vendo !== null) ir(hist.length - 1); };
    const preLigado = () => { try { return localStorage.getItem('gambyte_prelance_v1') !== '0'; } catch (e) { return true; } };
    const minha = sq => { const p = casas[idx(sq)]; return !!p && (branca(p) ? 'w' : 'b') === meu; };
    function preLimpar() { pre = null; preSel = null; marcas('pre'); marcas('sel'); }
    raiz.classList.add('vivo');
    const setas = Setas(tab);
    bts.innerHTML = (op.dica ? `<button type="button" class="pz-bt" data-acao="dica">${svg('luz')}<span>Dica</span></button>` : '')
      + `<button type="button" class="pz-bt" data-acao="resposta">${svg(op.rotuloVer ? 'prox' : 'olho')}<span>${op.rotuloVer || 'Ver solução'}</span></button>`
      + `<button type="button" class="pz-bt" data-acao="recomecar" hidden>${svg('refazer')}<span>Tentar de novo</span></button>`;

    const msg = (t, tipo) => { msgEl.textContent = t; msgEl.className = 'pz-msg' + (tipo ? ' ' + tipo : ''); };
    function marcas(cls, lista) {
      cel.forEach(c => c.classList.remove(cls));
      (lista || []).forEach(sq => cel[idx(sq)] && cel[idx(sq)].classList.add(cls));
    }
    function mostrar(novoFen, animado) {
      const antes = casas;
      // Som do lance (js/modules/sons.js), quando a posição anda um lance.
      if (animado !== false && window.Sons && fen && novoFen !== fen) {
        try {
          const qtd = f => f.split(' ')[0].replace(/[^a-z]/gi, '').length;
          Sons.tocar(ehMate(novoFen) ? 'mate' : emXeque(novoFen) ? 'xeque' : qtd(novoFen) < qtd(fen) ? 'captura' : 'lance');
        } catch (e) { /* sem som */ }
      }
      fen = novoFen; casas = casasDe(novoFen);
      const imgs = pintar(cel, casas);
      if (animado !== false) animar(cel, antes, casas, imgs);
    }
    function preparar() {
      mapa = {};
      for (const l of legais(fen)) (mapa[l.uci.slice(0, 2)] = mapa[l.uci.slice(0, 2)] || []).push(l.uci.slice(2, 4));
    }
    const ultimo = u => marcas('u', u ? [u.slice(0, 2), u.slice(2, 4)] : []);
    const espera = (ms, f) => timers.push(setTimeout(f, ms));
    const limpar = () => { timers.forEach(clearTimeout); timers = []; };
    function selecionar(sq) {
      sel = sq;
      marcas('sel', [sq]);
      const ds = mapa[sq] || [];
      marcas('alvo', ds.filter(x => !casas[idx(x)]));
      marcas('alvo-cap', ds.filter(x => casas[idx(x)]));
    }
    function soltar() { sel = null; marcas('sel'); marcas('alvo'); marcas('alvo-cap'); }

    // lance do adversário (o primeiro, nos puzzles reais, ou a resposta)
    function adversario(depois) {
      mostrar(fens[k + 1]);
      ultimo(m[k]);
      hist.push([fen, m[k]]);
      k++;
      depois && depois();
      avisar();
    }
    function suaVez(primeira) {
      travado = false; esperaAdv = false;
      avisar();
      preparar();
      const pl = pre;
      preLimpar();
      // pré-lance que ficou ilegal: só some, sem contar como erro
      if (pl && (mapa[pl[0]] || []).includes(pl[1])) { tentar(pl[0], pl[1], false, 'q'); return; }
      msg(primeira ? `${nome} jogam. ${d.obj || 'Ache o melhor lance.'}` : 'Continue: qual é o próximo lance?', primeira ? '' : 'info');
    }
    function tentar(de, para, arrastado, promo) {
      if (travado || fim) return;
      setas.limpar();
      soltar(); marcas('h');
      const p = casas[idx(de)];
      let sol = m[k];
      let uci = de + para;
      if (/[Pp]/.test(p) && /[18]$/.test(para)) {
        const casa = tab.querySelector(`[data-sq="${para}"]`);
        if (!promo && window.Promocao && casa && jogar(fen, uci + 'q')) {
          // Escolha da peça (js/modules/promocao.js): a promoção certa também conta.
          Promocao.escolher({ casa: casa.getBoundingClientRect(), tabuleiro: tab.getBoundingClientRect(), branca: p === 'P', src: pecaSrc })
            .then(l => { if (l) tentar(de, para, arrastado, l); else mostrar(fen); });
          return;
        }
        uci += promo || (sol.slice(0, 4) === uci && sol[4] ? sol[4] : 'q');
      }
      const depois = jogar(fen, uci), nova = uci !== sol && op.desvio ? op.desvio(uci, k) : null;
      if (nova) {
        m = nova; sol = uci; fens.length = k + 1;
        for (const u of m.slice(k)) fens.push(jogar(fens[fens.length - 1], u));
      }
      const outro = uci !== sol && !!depois && !ehMate(depois) && !!op.aceitar && op.aceitar(uci, k);
      const certo = uci === sol || (depois && ehMate(depois)) || outro;
      if (op.aoLance) op.aoLance(k, certo);
      if (certo) {
        mostrar(depois, !arrastado);
        ultimo(uci);
        marcas('certo', [para]);
        hist.push([depois, uci]);
        k++;
        if (k >= m.length || ehMate(depois) || outro) { terminar(true); return; }
        travado = true; esperaAdv = true;
        avisar();
        msg('Isso!', 'ok');
        espera(550, () => { marcas('certo'); adversario(() => suaVez(false)); });
      } else {
        erros++;
        if (window.Sons) setTimeout(() => Sons.tocar('erro'), 150);
        if (op.aoErrar) op.aoErrar();
        travado = true;
        avisar();
        const voltar = fen;
        mostrar(depois, !arrastado);
        marcas('errado', [para]);
        msg(op.erro || 'Não é esse lance. Tente de novo.', 'erro');
        raiz.classList.remove('treme'); void raiz.offsetWidth; raiz.classList.add('treme');
        setTimeout(() => raiz.classList.remove('treme'), 400);   // senão o próximo puzzle treme ao montar
        espera(800, () => { marcas('errado'); mostrar(voltar); ultimo(k ? m[k - 1] : null); travado = false; avisar(); });
      }
    }
    function terminar(acertou) {
      fim = true; travado = true; esperaAdv = false; preLimpar();
      const limpo = acertou && !erros && !usouDica && !viu;
      if (acertou && window.Sons) setTimeout(() => Sons.tocar('acerto'), 250);  // depois do som do último lance
      msg(acertou ? (limpo ? 'Resolvido de primeira!' : 'Resolvido!') : 'Esta é a solução.', acertou ? 'ok' : 'info');
      if (explEl) {
        explEl.hidden = false;
        const linha = explEl.querySelector('.pz-linha');
        if (linha && !linha.textContent) {
          let f0 = d.f;
          linha.textContent = m.map((u, i) => { const s = san(f0, u); const b = f0.split(' ')[1] === 'w', n = f0.split(' ')[5]; f0 = fens[i + 1]; return (b ? `${n}. ` : i === 0 ? `${n}... ` : '') + s; }).join(' ');
        }
      }
      raiz.classList.add('feito');
      bts.querySelectorAll('[data-acao="dica"],[data-acao="resposta"]').forEach(b => { b.hidden = true; });
      bts.querySelector('[data-acao="recomecar"]').hidden = false;
      avisar();
      if (op.aoTerminar) op.aoTerminar({ acertou, limpo, dica: usouDica, erros });
    }
    function verSolucao() {
      if (fim) return;
      aoAtual();
      viu = true; travado = true; avisar(); esperaAdv = false; preLimpar();
      soltar(); marcas('h');
      if (op.aoErrar) op.aoErrar();
      const passo = () => { if (k >= m.length) { terminar(false); return; } mostrar(fens[k + 1]); ultimo(m[k]); hist.push([fen, m[k]]); k++; espera(750, passo); };
      espera(200, passo);
    }
    function comecar() {
      limpar();
      hist = [[d.f, null]]; vendo = null; dicaEm = -1;
      k = 0; erros = 0; usouDica = false; viu = false; fim = false; travado = true; esperaAdv = !!o; preLimpar();
      raiz.classList.remove('feito');
      soltar(); setas.limpar(); ['h', 'u', 'certo', 'errado'].forEach(c => marcas(c));
      mostrar(d.f, false);
      if (dicaEl) dicaEl.hidden = true;
      if (explEl) explEl.hidden = true;
      bts.querySelectorAll('[data-acao="dica"],[data-acao="resposta"]').forEach(b => { b.hidden = false; });
      bts.querySelector('[data-acao="recomecar"]').hidden = true;
      avisar();
      if (o) { msg(op.inicio || 'O adversário joga…'); espera(600, () => adversario(() => suaVez(true))); }
      else suaVez(true);
    }
    bts.addEventListener('click', e => {
      const b = e.target.closest('[data-acao]');
      if (!b) return;
      if (b.dataset.acao === 'dica') aoAtual();
      if (b.dataset.acao === 'dica' && !fim && !travado) {
        usouDica = true; dicaEm = k;
        if (dicaEl) dicaEl.hidden = false;
        marcas('h', [m[k].slice(0, 2)]);
        msg('A peça marcada é a que se mexe.', 'info');
      }
      if (b.dataset.acao === 'resposta') verSolucao();
      if (b.dataset.acao === 'recomecar') { if (op.aoRecomecar) op.aoRecomecar(); comecar(); }
    });

    const casaEm = (x, y) => { const el = document.elementFromPoint(x, y); const c = el && el.closest('[data-sq]'); return c && tab.contains(c) ? c.dataset.sq : null; };
    function prePonteiro(e) {
      const c = e.target.closest('[data-sq]');
      const sq = c && c.dataset.sq;
      e.preventDefault();
      // com pré-lance marcado, qualquer toque cancela
      if (pre || !sq || sq === preSel) { preLimpar(); return; }
      if (preSel && !minha(sq)) { pre = [preSel, sq]; preSel = null; marcas('sel'); marcas('pre', pre); return; }
      if (!minha(sq)) { preLimpar(); return; }
      preSel = sq; marcas('sel', [sq]);
      arrasto = { sq, x: e.clientX, y: e.clientY, img: c.querySelector('img:not(.fantasma)'), mov: false, pre: true };
      try { tab.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
    }
    // toque fora do tabuleiro cancela o pré-lance
    document.addEventListener('pointerdown', e => { if (pre && tab.isConnected && !tab.contains(e.target) && !e.target.closest('.pz-bts')) preLimpar(); });
    tab.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      if (vendo !== null) { e.preventDefault(); aoAtual(); return; }   // revendo: o toque volta à posição atual
      if (travado && esperaAdv && !fim && preLigado()) { prePonteiro(e); return; }
      if (travado || fim) return;
      const c = e.target.closest('[data-sq]');
      if (!c) return;
      const sq = c.dataset.sq;
      if (sel && (mapa[sel] || []).includes(sq)) { e.preventDefault(); tentar(sel, sq); return; }
      if (mapa[sq]) {
        e.preventDefault();
        if (sel !== sq) selecionar(sq);
        arrasto = { sq, x: e.clientX, y: e.clientY, img: c.querySelector('img:not(.fantasma)'), mov: false };
        try { tab.setPointerCapture(e.pointerId); } catch (er) { /* ok */ }
      } else soltar();
    });
    tab.addEventListener('pointermove', e => {
      if (!arrasto || !arrasto.img) return;
      const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
      if (!arrasto.mov && Math.hypot(dx, dy) < 6) return;
      arrasto.mov = true;
      Object.assign(arrasto.img.style, { zIndex: 5, pointerEvents: 'none', transform: `translate(${dx}px, ${dy}px) scale(1.12)` });
      const s = casaEm(e.clientX, e.clientY);
      marcas('sobre', s && (arrasto.pre ? s !== arrasto.sq : (mapa[arrasto.sq] || []).includes(s)) ? [s] : []);
    });
    function fimArrasto(e, valido) {
      if (!arrasto) return;
      const a = arrasto;
      arrasto = null;
      marcas('sobre');
      if (a.img) Object.assign(a.img.style, { transform: '', zIndex: '', pointerEvents: '' });
      if (!valido || !a.mov) return;
      const s = casaEm(e.clientX, e.clientY);
      if (a.pre) {
        if (s && s !== a.sq && preSel === a.sq && esperaAdv) { pre = [a.sq, s]; preSel = null; marcas('sel'); marcas('pre', pre); }
        else if (!esperaAdv && s && s !== a.sq && (mapa[a.sq] || []).includes(s)) tentar(a.sq, s, true); // a vez chegou no meio do arrasto
        return;
      }
      if (s && s !== a.sq && (mapa[a.sq] || []).includes(s)) tentar(a.sq, s, true);
    }
    tab.addEventListener('pointerup', e => fimArrasto(e, true));
    tab.addEventListener('pointercancel', e => fimArrasto(e, false));
    tab.addEventListener('dragstart', e => e.preventDefault());
    this.parar = limpar;
    this.ir = ir;
    // Lance digitado (teclado e leitor de tela); false se não é legal aqui, null se não é a vez.
    this.digitar = txt => {
      aoAtual();
      if (travado || fim) return null;
      const uci = PGNParser.lanceDoTexto(txt, fen, legais(fen).flatMap(({ uci: u }) => (u[4] ? ['q', 'r', 'b', 'n'].map(x => u.slice(0, 4) + x) : [u])));
      if (!uci) return false;
      tentar(uci.slice(0, 2), uci.slice(2, 4), false, 'rbn'.includes(uci[4] || '-') ? uci[4] : null);
      return true;
    };
    this.lado = meu;
    comecar();
  }

  /* ── Rating de puzzles (no aparelho) ─────────────────────────────── */
  // Cada conta tem o seu rating: a chave leva o id do usuário logado (a sessão
  // do Supabase fica em localStorage "sb-...-auth-token" e some ao sair).
  // Logado, o rating também vai para a conta (js/modules/puzzles-nuvem.js, só na página /puzzles).
  function chave(base) {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!/^sb-.+-auth-token$/.test(k)) continue;
        const v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession || {}).user);
        if (u && u.id) return base + ':' + u.id;
      }
    } catch (e) { /* sem armazenamento */ }
    return base;
  }
  function lerRating() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(chave('gambyte_puzzles')) || 'null'); } catch (e) { s = null; }
    s = s && typeof s === 'object' ? s : {};
    return Object.assign({ r: 800, n: 0, ok: 0, seq: 0, rec: 0, hist: [], vistos: {}, temas: {} }, s);
  }
  function gravarRating(s) { try { localStorage.setItem(chave('gambyte_puzzles'), JSON.stringify(s)); } catch (e) { /* sem armazenamento */ } }
  // Elo com passo maior no começo: o rating encontra o seu nível rápido
  // acertou: true/false, ou uma nota entre 0 e 1 (resolveu usando a dica = 0,5).
  function registrar(s, puzzle, acertou) {
    const pts = acertou === true ? 1 : acertou === false ? 0 : acertou;
    acertou = pts === 1;
    const esperado = 1 / (1 + Math.pow(10, (puzzle.r - s.r) / 400));
    const K = s.n < 10 ? 60 : s.n < 30 ? 40 : s.n < 100 ? 24 : 16;
    const antes = s.r;
    s.r = Math.max(100, Math.round(s.r + K * (pts - esperado)));
    s.n++;
    if (acertou) { s.ok++; s.seq++; s.rec = Math.max(s.rec, s.seq); } else s.seq = 0;
    s.hist.push([Date.now(), s.r, puzzle.i, acertou ? 1 : 0, s.r - antes]);
    if (s.hist.length > 400) s.hist = s.hist.slice(-400);
    // por tema: [acertos, feitos, soma das dificuldades, feitos com dificuldade] (o radar dos Puzzles usa)
    for (const t of puzzle.t) { const v = s.temas[t] || [0, 0]; v[1]++; if (acertou) v[0]++; v[2] = (v[2] || 0) + puzzle.r; v[3] = (v[3] || 0) + 1; s.temas[t] = v; }
    gravarRating(s);
    return s.r - antes;
  }

  window.GambytePuzzle = { chave, Puzzle, tabuleiroHTML, pecaSrc, legais, ehMate, jogar, lerRating, gravarRating, registrar, casasDe, pintar, animar };
})();
