/* ==============================================================
   MODULE: live-engine.js
   Análise ao vivo da posição do tabuleiro, no estilo dos grandes sites:

   - Resposta imediata: se a posição já foi vista, o resultado guardado
     aparece na hora; se o lance jogado é o que o motor previa, a linha
     anterior é reaproveitada (o próximo lance dela vira a nova seta)
     antes mesmo de a busca nova começar.
   - Aprofundamento contínuo: a busca entrega a linha inteira a cada
     profundidade nova, e a seta, a barra e a linha prevista acompanham.
   - Prioridade: a busca ao vivo fura a fila do motor (ver
     StockfishManager.analyzeLive), então nunca espera a classificação
     dos lances ou a análise da partida terminarem.

   Depende de: stockfish-manager.js, pgn-parser.js, evaluation-bar.js,
               engine-suggestion.js, auth-system.js (opcional)
   ============================================================== */
const LiveEngine = (() => {
  const DEPTH_FREE = 18;
  const DEPTH_PRO  = 22;
  const MAX_PLIES  = 10;      // lances mostrados na linha prevista
  const cache = new Map();    // fen → { cp, pv, depth }  (cp do ponto de vista de quem joga)
  const CACHE_MAX = 400;
  // A seta do melhor lance só aparece firme: vinda de uma busca desta posição
  // (nunca da prévia) com profundidade SETA_PROF, e não antes de SETA_MS. Sai
  // antes disso se na profundidade SETA_JA o mesmo lance já vem há FIRME
  // profundidades. A barra, a linha e a nota não esperam. Resultado já guardado
  // sai na hora.
  // Aparelho lento: aos SETA_MAX_MS aceita 12.
  const SETA_MS = 800, SETA_PROF = 14, SETA_MAX_MS = 1200, FIRME = 3, SETA_JA = 16;
  // Depois de aparecer, só troca se o lance mostrado ficou pior que o novo por
  // PIOR de chance de vitória, o limite de "Excelente" (ou se há mate e ele não dá). A nota dele vem da
  // posição depois dele ou das alternativas; enquanto ela não chega, troca só
  // se a avaliação saltar (SALTO) ou o novo se mantiver por INSISTE
  // profundidades. Dois lances que valem o mesmo não trocam a seta.
  const PIOR = 0.02, SALTO = 0.10, INSISTE = 6, NOTA_PROF = 14;
  const mostradas = new Map();   // fen → { uci, cp, depth } da seta que a pessoa viu
  const DESVANTAGEM_CLARA = 150; // centipeões: abaixo de −1,50 repetir para empatar é aceitável

  // Posição inicial já calculada (Stockfish 18, motor recém-aberto), para o
  // site abrir com a avaliação e a seta na hora, sem esperar o motor. Uma
  // por plano, porque o melhor lance muda com a profundidade: até a 21 o
  // motor prefere 1. e4; da 22 em diante, 1. d4.
  const INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const INICIAL_PRONTA = {
    [DEPTH_FREE]: { cp: 49, depth: DEPTH_FREE, pv: 'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 c2c4 g7g6 b1c3 g8f6 g1f3'.split(' ') },
    [DEPTH_PRO]:  { cp: 27, depth: DEPTH_PRO,  pv: 'd2d4 g8f6 c2c4 e7e6 g1f3 d7d5 g2g3 d5c4 d1a4 b8c6 a2a3 f8e7 f1g2'.split(' ') },
  };

  const GRUPO = 'ao-vivo-extra';   // buscas que só valem para a posição mostrada
  let token = 0;
  let timer = null;
  let setaTimer = null;
  let setaDe = null;     // resultado mais novo que já pode virar seta
  let setaDesde = 0;     // quando a posição apareceu
  let seta = null;       // a seta que está na tela
  let conferir = null;   // pede a nota do lance mostrado (posição depois dele)
  let finas = null;      // setas alternativas na tela: { lances, fora, prof }
  let fenSeta = '';
  let modo = { arrow: true, evalBar: true };

  const $ = id => document.getElementById(id);

  // Chave "Alternativas" ligada: a busca ao vivo traz 2 a 4 linhas (setas finas).
  function querAlts() {
    const c = $('show-alt-arrows');
    if (c) return c.checked;
    try { return localStorage.getItem('gambyte_alternativas') === '1'; } catch (e) { return false; }
  }

  // Quantas alternativas a pessoa quer ver (1 a 3).
  function qtdAlts() {
    try { const n = parseInt(localStorage.getItem('gambyte_alternativas_qtd'), 10); return n >= 1 && n <= 3 ? n : 2; } catch (e) { return 2; }
  }

  function alvo() {
    const pro = typeof AuthSystem !== 'undefined' && AuthSystem.isPremium && AuthSystem.isPremium();
    return pro ? DEPTH_PRO : DEPTH_FREE;
  }

  function guardar(fen, r) {
    const old = cache.get(fen);
    if (old && old.depth > r.depth) return;
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(fen, r);
  }

  // Posições de abertura já calculadas com o Stockfish 18 completo, na mesma
  // profundidade da busca ao vivo (um arquivo por plano): a seta e a nota saem
  // na hora. Sem o arquivo, ou fora dele, tudo segue pelo motor.
  let prontas = null, prontasDe = 0;
  function buscarProntas() {
    const d = alvo();
    if (prontasDe === d) return;
    prontasDe = d; prontas = null;
    fetch(`js/data/aberturas-${d}.json?v=1`).then(r => r.ok ? r.json() : null)
      .then(j => { if (prontasDe === d) prontas = j; }).catch(() => {});
  }
  // Peças, vez, roques e en passant (este só quando há peão para capturar).
  function chavePronta(fen) {
    const [pecas, vez, roques, ep] = fen.split(' ');
    const fila = pecas.split('/')[vez === 'w' ? 3 : 4].replace(/\d/g, n => '.'.repeat(n));
    const c = 'abcdefgh'.indexOf(ep[0]), peao = vez === 'w' ? 'P' : 'p';
    return `${pecas} ${vez} ${roques} ${c >= 0 && (fila[c - 1] === peao || fila[c + 1] === peao) ? ep : '-'}`;
  }
  // O resultado guardado desta posição; se faltar, o do arquivo.
  function guardado(fen) {
    const r = cache.get(fen) || null, x = prontas && !(r && r.depth >= prontasDe) && prontas[chavePronta(fen)];
    if (!x) return r;
    const [cp, ...pv] = x.split(' ');
    guardar(fen, { cp: +cp, pv, depth: prontasDe, seq: FIRME });
    return cache.get(fen);
  }
  if (window.requestIdleCallback) addEventListener('load', () => setTimeout(() => requestIdleCallback(buscarProntas), 1500));

  // Linha prevista em notação de partida: "12. Nf3 Nc6 13. Bb5 a6 …"
  function linhaSAN(fen, pv) {
    if (!pv || !pv.length) return '';
    let st = PGNParser.fenToBoard(fen);
    if (!st) return '';
    const partes = fen.split(' ');
    let n = parseInt(partes[5], 10) || 1;
    let brancas = partes[1] === 'w';
    const out = [];
    for (const u of pv.slice(0, MAX_PLIES)) {
      let san = null, prox = null;
      try { san = PGNParser.uciToSan(st, u); prox = PGNParser.applyMoveUCI(st, u); } catch (e) { /* lance inválido */ }
      if (!san || !prox) break;
      if (brancas) out.push(`${n}. ${san}`);
      else out.push(out.length ? san : `${n}… ${san}`);
      if (!brancas) n++;
      brancas = !brancas;
      st = prox;
    }
    return out.join(' ');
  }

  function fmt(cpW) {
    const abs = Math.abs(cpW);
    if (abs >= 29000) {
      const n = Math.max(1, 30000 - abs);
      return (cpW > 0 ? '+M' : '−M') + n;
    }
    return (cpW > 0 ? '+' : cpW < 0 ? '−' : '') + (abs / 100).toFixed(2).replace('.', ',');
  }

  function setas(r) {
    let uci = r && r.pv && r.pv[0] ? r.pv[0] : null, alts = (r && r.alts) || null;
    // Seta mantida: as alternativas não podem repetir nem esconder o lance dela.
    if (uci && seta && seta.uci !== uci) {
      if (alts) alts = [{ uci: seta.uci }, ...alts.filter(a => a.uci !== seta.uci)];
      uci = seta.uci;
    }
    EngineSuggestion.updateArrow(uci);
    if (EngineSuggestion.updateAlts) EngineSuggestion.updateAlts(alts && firmarAlts(uci, alts, r));
  }

  // Alternativas: cada seta fina fica no lugar e só sai se o lance dela ficar
  // FIRME profundidades seguidas fora das linhas (ou virar a seta principal).
  function firmarAlts(uci, alts, r) {
    const novos = alts.map(a => a.uci).filter(u => u && u !== uci), qtd = r.pedido ? r.pedido - 1 : novos.length;
    if (!finas) finas = { lances: [], fora: {}, prof: 0 };
    if (r.altsProf !== finas.prof) {
      finas.prof = r.altsProf;
      for (const u of finas.lances) finas.fora[u] = novos.includes(u) ? 0 : (finas.fora[u] || 0) + 1;
    }
    const entra = () => novos.find(u => !finas.lances.includes(u));
    finas.lances = finas.lances.map(u => u === uci || finas.fora[u] >= FIRME ? null : u);
    finas.lances.forEach((u, i) => { if (!u) { finas.lances[i] = entra() || null; if (finas.lances[i]) finas.fora[finas.lances[i]] = 0; } });
    finas.lances = finas.lances.filter(Boolean);
    while (finas.lances.length < qtd && entra()) finas.lances.push(entra());
    return [{ uci }, ...finas.lances.map(u => ({ uci: u }))];
  }

  function semSeta() { clearTimeout(setaTimer); setaTimer = null; setaDe = null; seta = null; conferir = null; finas = null; }

  const chance = cp => 1 / (1 + Math.exp(-0.00368208 * cp));
  const depois = (fen, uci) => { try { return PGNParser.boardToFen(PGNParser.applyMoveUCI(PGNParser.fenToBoard(fen), uci)); } catch (e) { return null; } };

  // Quanto o lance perde para o melhor resultado `r` da posição (null = ainda sem nota).
  function notaDe(fen, uci, r) {
    const f = cache.get(depois(fen, uci)), a = r.alts && r.altsProf >= NOTA_PROF && r.alts.find(x => x.uci === uci && x.ev != null);
    let cp = null, melhor = r.cp, prof = r.altsProf;
    if (f && f.depth >= NOTA_PROF && !(a && r.altsProf > f.depth)) { cp = -f.cp; prof = f.depth + 1; }
    else if (a) { cp = a.ev; melhor = Math.max(...r.alts.map(x => x.ev == null ? -Infinity : x.ev)); }
    if (cp == null) return null;
    return { perda: melhor >= 29000 && cp < 29000 ? 1 : chance(melhor) - chance(cp), prof: Math.min(prof, r.depth) };
  }

  // Põe a seta no resultado mais novo, ou mantém o lance já mostrado.
  function mirar() {
    const r = setaDe;
    if (!r) return;
    const lance = r.pv[0];
    let troca = !seta || seta.uci === lance;
    if (!troca) {
      if (conferir) conferir(seta.uci);
      const nota = notaDe(fenSeta, seta.uci, r);
      if (nota) troca = nota.perda >= PIOR;
      else {
        seta.vistos[r.depth] = lance;
        troca = r.cp >= 29000 || Math.abs(chance(r.cp) - chance(seta.cp)) >= SALTO;
        if (!troca) { troca = true; for (let d = 0; d < INSISTE; d++) if (seta.vistos[r.depth - d] !== lance) troca = false; }
      }
    }
    if (troca) {
      seta = { uci: lance, cp: r.cp, depth: r.depth, pv: r.pv, vistos: {} };
      if (mostradas.size > CACHE_MAX) mostradas.delete(mostradas.keys().next().value);
      mostradas.set(fenSeta, seta);
    } else {
      // Seta mantida: a linha escrita também continua a do lance dela.
      const el = $('live-line');
      if (el) el.textContent = linhaSAN(fenSeta, seta.pv) || '—';
    }
    setas(r);
  }

  function apontar(r) {
    if (r.depth < 12) return;
    setaDe = r;
    const jaFirme = r.depth >= SETA_JA && r.seq >= FIRME;
    const falta = seta || jaFirme ? 0 : (r.depth >= SETA_PROF ? SETA_MS : SETA_MAX_MS) - (performance.now() - setaDesde);
    clearTimeout(setaTimer);
    if (falta <= 0) mirar();
    else setaTimer = setTimeout(mirar, falta);
  }

  function mostrar(fen, r, previa) {
    const evalEl = $('free-play-eval'), linhaEl = $('live-line'), profEl = $('live-depth');
    if (!r) {
      if (linhaEl) linhaEl.textContent = 'Calculando…';
      if (profEl) profEl.textContent = '';
      return;
    }
    const brancasJogam = fen.split(' ')[1] === 'w';
    const cpW = brancasJogam ? r.cp : -r.cp;
    const mate = Math.abs(cpW) >= 29000;
    if (evalEl) {
      evalEl.textContent = fmt(cpW);
      evalEl.classList.toggle('neg', cpW < 0);
    }
    if (linhaEl) linhaEl.textContent = linhaSAN(fen, r.pv) || '—';
    if (profEl) profEl.textContent = previa ? 'prévia' : `prof. ${r.depth}`;
    if (modo.evalBar) {
      const n = mate ? Math.max(1, 30000 - Math.abs(cpW)) : 0;
      EvalBar.update(mate ? 0 : cpW, mate, mate ? (cpW > 0 ? n : -n) : 0);
    }
    if (modo.arrow && !previa) apontar(r);
  }

  // Havendo mais de um motor, o que não é a seta vai para outro.
  function temReforco(n = 2) {
    const i = StockfishManager.getEngineInfo();
    return i.kind === 'full' && i.max >= n;
  }

  // Quantas profundidades seguidas o mesmo lance vem na frente (seta firme).
  const comSeq = (res, ant) => {
    res.seq = ant && ant.pv[0] === res.pv[0] ? ant.seq + (res.depth > ant.depth ? 1 : 0) : 1;
    return res;
  };

  // Calcula, nos motores livres, as posições de depois destes lances: se um
  // deles for jogado, a seta sai na hora. Serve também de nota do lance mostrado.
  const adiantadas = new Map();   // posição → profundidade pedida
  function adiantar(fen, hist, lances, tok, prof = DEPTH_FREE) {
    for (const uci of lances) {
      const filha = depois(fen, uci);
      if (!filha) continue;
      const ja = guardado(filha);
      if (adiantadas.get(filha) >= prof || (ja && ja.depth >= prof)) continue;
      adiantadas.set(filha, prof);
      let ant = null;
      StockfishManager.analyzePosition(hist ? hist.inicio : filha, prof, 1, hist ? [...hist.lances, uci] : [], u => {
        if (tok !== token || !u || !u.pv || !u.pv.length) return;
        guardar(filha, ant = comSeq({ cp: u.eval, pv: u.pv, depth: u.depth }, ant));
        if (seta && seta.uci === uci && setaDe && setaDe.pv[0] !== uci) mirar();
      }, { fundo: true, grupo: GRUPO, chave: filha });
    }
  }

  /**
   * Analisa a posição mostrada no tabuleiro.
   * opts.played / opts.fenBefore: o lance que levou até aqui (para
   *   reaproveitar a linha prevista na posição anterior).
   * opts.arrow / opts.evalBar: se esta análise controla a seta e a barra
   *   (na revisão da partida, a seta continua sendo a da análise completa).
   */
  function analyze(fen, opts = {}) {
    aviso(null);
    const tok = ++token;
    StockfishManager.cancelar(GRUPO);
    adiantadas.clear();
    modo = { arrow: opts.arrow !== false, evalBar: opts.evalBar !== false };
    if (timer) clearTimeout(timer);
    semSeta();
    if (modo.arrow) setas(null);

    // Repetição (Modo Livre): o motor recebe a linha jogada até aqui, para
    // enxergar as posições repetidas. Se algum lance repetiria a posição
    // (ver FreePlay), a busca fica só com os outros lances — a não ser que
    // eles deixem quem joga em desvantagem clara; aí repetir (empatar) vale.
    const hist = opts.historico || null;
    const evitar = (opts.evitar && opts.evitar.length && opts.alternativas && opts.alternativas.length) ? opts.evitar : null;
    const chave = evitar ? `${fen}|sem:${[...evitar].sort().join(',')}` : fen;

    // 1) Resposta imediata
    if (fen !== INICIAL) buscarProntas();   // jogou antes da folga da página, ou o plano mudou
    let r = (evitar ? cache.get(chave) : guardado(fen)) || null, previa = false;
    if (fen === INICIAL && (!r || r.depth < alvo())) r = INICIAL_PRONTA[alvo()] || r;
    if (!r && opts.played && opts.fenBefore) {
      const ant = cache.get(opts.fenBefore);
      if (ant && ant.pv && ant.pv[0] === opts.played && ant.pv.length > 1 && !(evitar && evitar.includes(ant.pv[1]))) {
        r = { cp: -ant.cp, pv: ant.pv.slice(1), depth: Math.max(1, ant.depth - 1) };
        previa = true;
      }
    }
    // vista: profundidade já mostrada. Quando outra busca fura a fila, a ao
    // vivo recomeça do zero, e esses resultados rasos não voltam para a tela.
    let vista = r && !previa ? r.depth : 0;
    setaDesde = vista >= alvo() || (vista >= SETA_PROF && r.seq >= FIRME) ? -Infinity : performance.now();
    fenSeta = fen;
    // De volta a uma posição já vista: parte da seta que a pessoa viu nela.
    if (modo.arrow && !evitar && r && !previa && mostradas.has(fen)) seta = { ...mostradas.get(fen), vistos: {} };
    // Outro lance passou à frente do mostrado: calcula a posição depois dele. Com
    // um motor só, isso espera a busca ao vivo acabar e vai menos fundo.
    if (modo.arrow && !evitar) conferir = uci => adiantar(fen, hist, [uci], tok, temReforco() ? alvo() - 1 : NOTA_PROF + 2);
    mostrar(fen, r, previa);
    let altLinhas = null, altProf = 0;   // alternativas vindas do outro motor
    const ver = res => {
      if (altLinhas) { res.alts = altLinhas; res.altsProf = altProf; res.pedido = linhas; }
      if (res.depth < Math.max(8, vista)) return;
      vista = res.depth;
      mostrar(fen, res, false);
    };

    // 2) Busca ao vivo (pequena espera para juntar cliques rápidos)
    const profundidade = alvo();
    const alts = querAlts(), linhas = qtdAlts() + 1;
    // Os lances mais prováveis: com quatro motores ou mais, os 3 primeiros de uma
    // busca rasa, já no começo; com menos, só o melhor, no fim da busca (em 4
    // núcleos, três buscas juntas atrasam a seta).
    const prever = () => {
      if (!temReforco(4)) { const m = cache.get(fen) || r; if (m && temReforco()) adiantar(fen, hist, [m.pv[0]], tok); return; }
      StockfishManager.analyzePosition(hist ? hist.inicio : fen, 10, 3, hist ? hist.lances : [], null, { grupo: GRUPO }).then(fim => {
        if (tok === token && fim && !fim.cancelled) adiantar(fen, hist, (fim.pvLines || []).filter(Boolean).map(pv => pv.split(' ')[0]), tok);
      });
    };
    if (r && !previa && r.depth >= profundidade && (!alts || (r.alts && r.pedido >= linhas))) {
      if (modo.arrow && !evitar) prever();
      return;
    }
    // As linhas chegam uma a uma: só vale o conjunto de uma profundidade inteira.
    const inteiras = usar => { let ant = null; return u => { if (ant && u.depth > ant.depth && ant.linhas.length > 1) usar(ant.linhas, ant.depth); ant = u; }; };
    // Alternativas em outro motor: a seta sai de uma busca de 1 linha.
    const buscarAlts = (k, extra) => {
      const lista = (l, prof) => { altLinhas = l; altProf = prof; const r2 = cache.get(k); if (r2) { r2.alts = l; r2.altsProf = prof; r2.pedido = linhas; if (tok === token) mostrar(fen, r2, false); } };
      const chegou = inteiras(lista);
      StockfishManager.analyzePosition(hist ? hist.inicio : fen, profundidade, linhas, hist ? hist.lances : [], u => {
        if (tok === token && u && u.linhas) chegou(u);
      }, { grupo: GRUPO, linhasVivas: true, ...extra }).then(fim => {
        if (tok !== token || !fim || fim.cancelled || !fim.pvLines) return;
        const l = fim.pvLines.map((pv, i) => ({ uci: pv ? pv.split(' ')[0] : null, ev: fim.evals[i] })).filter(a => a.uci);
        if (l.length > 1) lista(l, fim.reachedDepth);
      });
    };
    const buscar = (k, extra) => {
      let ultimo = null;
      const separar = alts && temReforco();
      if (separar) buscarAlts(k, extra);
      const juntas = alts && !separar;
      let prontas = null;
      const chegou = inteiras((l, prof) => { prontas = { alts: l, altsProf: prof, pedido: linhas }; });
      const pr = StockfishManager.analyzeLive(hist ? hist.inicio : fen, profundidade, u => {
        if (tok !== token || !u || !u.pv || !u.pv.length) return;
        const res = comSeq({ cp: u.eval, pv: u.pv, depth: u.depth }, ultimo);
        // Alternativas já durante a busca (ver StockfishManager.handleMessage).
        if (juntas && u.linhas) { chegou(u); Object.assign(res, prontas); }
        ultimo = res;
        guardar(k, res);
        ver(res);
      }, { movesUCI: hist ? hist.lances : [], multiPV: juntas ? linhas : 1, chave: k, ...extra });
      if (!pr) return pr;
      // Fim da busca: as linhas extras viram as setas das alternativas.
      return pr.then(fim => {
        if (juntas && tok === token && fim && !fim.cancelled && fim.pvLines && ultimo) {
          const lista = fim.pvLines.map((pv, i) => ({ uci: pv ? pv.split(' ')[0] : null, ev: fim.evals ? fim.evals[i] : null })).filter(a => a.uci);
          if (lista.length > 1) { ultimo.alts = lista; ultimo.altsProf = fim.reachedDepth; ultimo.pedido = linhas; guardar(k, ultimo); ver(ultimo); }
        }
        return fim;
      });
    };
    timer = setTimeout(() => {
      if (tok !== token) return;
      if (!evitar) {
        const pr = buscar(chave);
        if (!modo.arrow) return;
        if (temReforco(4)) prever();
        else pr.then(fim => { if (tok === token && fim && !fim.cancelled) prever(); });
        return;
      }
      buscar(chave, { searchMoves: opts.alternativas }).then(fim => {
        if (tok !== token || !fim || fim.cancelled) return;
        const cp = fim.evals && fim.evals[0];
        // Sem repetir, quem joga fica claramente pior: mostra o melhor de verdade.
        if (cp != null && cp <= -DESVANTAGEM_CLARA) { cache.delete(chave); buscar(fen); }
      });
    }, 30);
  }

  // Xeque-mate: selo com o rei de quem perdeu tombado, no canto de cima da
  // casa dele (como o selo de classificação). Some na próxima posição.
  // shortcut: não se reposiciona se o tabuleiro virar com o mate na tela.
  function aviso(vencedor, fen) {
    const ref = $('move-class-overlay');
    const pai = ref && ref.parentElement;
    let el = $('board-mate');
    if (!vencedor) { if (el) el.hidden = true; return; }
    if (!pai || typeof BoardUI === 'undefined') return;
    const rei = vencedor === 'white' ? 'k' : 'K';
    let casa = null;
    (fen || '').split(' ')[0].split('/').forEach((linha, r) => {
      let c = 0;
      for (const ch of linha) { if (ch === rei) casa = 'abcdefgh'[c] + (8 - r); c += /\d/.test(ch) ? +ch : 1; }
    });
    if (!casa) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'board-mate';
      el.setAttribute('role', 'status');
      pai.appendChild(el);
    }
    const { x, y } = BoardUI.sqToXY(casa);
    const sq = BoardUI.sqSize();
    const lado = Math.round(Math.max(22, Math.min(36, sq * 0.42)));
    el.style.width = el.style.height = lado + 'px';
    el.style.left = (x + sq - lado * 0.3) + 'px';
    el.style.top = Math.max(y + lado * 0.3, lado / 2) + 'px';
    const txt = `Xeque-mate: ${vencedor === 'white' ? 'brancas vencem' : 'pretas vencem'}`;
    el.setAttribute('aria-label', txt);
    el.title = txt;
    el.innerHTML = `<img src="${BoardUI.pieceSrc(rei)}" alt="">`;
    el.hidden = false;
  }

  // Xeque-mate na posição mostrada: quem está para jogar levou mate. Para a
  // busca, mostra o aviso e põe a barra inteira para quem venceu.
  function fimDeJogo(fen) {
    const vencedor = fen.split(' ')[1] === 'w' ? 'black' : 'white';
    parar(`Xeque-mate — ${vencedor === 'white' ? 'brancas vencem' : 'pretas vencem'}`);
    const evalEl = $('free-play-eval');
    if (evalEl) {
      evalEl.textContent = vencedor === 'white' ? '1-0' : '0-1';
      evalEl.classList.toggle('neg', vencedor === 'black');
    }
    EngineSuggestion.updateArrow(null);
    EvalBar.fim(vencedor);
    aviso(vencedor, fen);
  }

  // Fim de jogo ou nada para analisar: limpa a linha e mostra o motivo.
  function parar(texto) {
    aviso(null);
    token++;
    StockfishManager.cancelar(GRUPO);
    if (timer) clearTimeout(timer);
    semSeta();
    const linhaEl = $('live-line'), profEl = $('live-depth'), evalEl = $('free-play-eval');
    if (linhaEl) linhaEl.textContent = texto || '';
    if (profEl) profEl.textContent = '';
    if (evalEl && texto) evalEl.textContent = '—';
  }

  // O que a análise ao vivo mostrou para esta posição (seta = pv[0]), ou null.
  function melhorDe(fen) {
    const r = cache.get(fen), m = mostradas.get(fen);
    if (m && (!r || !r.pv || r.pv[0] !== m.uci)) {
      // Seta mantida: conferida mais fundo e valendo o mesmo, conta essa profundidade.
      const nota = r && r.pv && notaDe(fen, m.uci, r);
      return { pv: [m.uci], cp: m.cp, depth: nota && nota.perda < PIOR ? Math.max(m.depth, nota.prof) : m.depth };
    }
    return r && r.pv && r.pv.length ? r : null;
  }

  return { analyze, parar, fimDeJogo, linhaSAN, melhorDe };
})();
