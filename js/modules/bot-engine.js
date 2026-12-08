/* ==============================================================
   MODULE: bot-engine.js
   O lance do bot no "Jogar contra o bot", em cada nível.

   - 1500 em diante: o próprio Stockfish com a força limitada
     (UCI_LimitStrength + UCI_Elo), ligada só na busca do bot (ver
     StockfishManager: a busca seguinte sem elo volta à força total).
     2500+ é o motor sem limite, com pouco tempo por lance.
   - Até 1300 (o UCI_Elo do Stockfish não desce tanto): o bot joga como
     gente desse nível, não como um motor que às vezes erra (ver _humano):
     todos os lances são avaliados e ele sorteia um, com mais peso para os
     que perdem pouco. Raramente acha o melhor, quase sempre joga um lance
     médio, deixa passar muitas peças soltas e ameaças; subindo o nível,
     defende melhor, cuida do rei e pega mais o que está solto. Cada bot
     com personalidade tem o seu gosto (capturas, xeques, ataque, peões).
     O 400 ainda joga, em parte dos lances, o "xadrez da esperança" de
     quem está começando: escolhe a jogada pensando só no que ele vai
     fazer depois, como se o adversário não fosse responder (ataca a dama
     com o cavalo e leva o mate pastor, deixa a peça atacada onde está).
     Assim nem os lances "bons" dele são de computador: não vê o mate que
     vem e não acha a defesa salvadora toda vez.
   - Repetição: o bot não volta a uma posição repetida (empate) quando
     não está claramente pior, igual à sugestão do Modo Livre.

   As chances de cada nível foram ajustadas jogando bot contra bot e
   medindo com a própria análise do Gambyte (precisão e nível estimado).
   (bancada local, fora do site: _prints/calibrar-bot.html).

   Depende de: stockfish-manager.js, pgn-parser.js, free-play.js (regras)
   ============================================================== */
const BotEngine = (() => {
  // Níveis calibrados (bot contra bot). A barra do Jogar vai de 100 a 2600,
  // de 50 em 50: os níveis entre dois calibrados misturam os dois perfis.
  const NIVEIS = [400, 800, 1200, 1500, 1800, 2200, 2500];
  const MIN = 100, MAX = 2600, PASSO = 50;
  const valido = n => typeof n === 'number' && n >= MIN && n <= MAX && n % PASSO === 0;
  const DESVANTAGEM_CLARA = 150; // centipeões: abaixo disso, repetir para empatar vale

  // Perda de cada tipo de lance, em pontos de CHANCE DE VITÓRIA (0–100), a
  // mesma escala da precisão da análise (MoveClassifier). Em centipeões, um
  // bot ganhando por +8 podia "errar" dois peões sem que isso contasse na
  // precisão, e o 800 saía com 90%; em chance de vitória, cada tipo de erro
  // custa o mesmo na precisão em qualquer posição.
  const FAIXAS = {
    melhor:     [0, 1.5],
    bom:        [1.5, 5],
    imprecisao: [5, 11],
    erro:       [11, 22],
    gafe:       [22, Infinity]
  };
  const TIPOS = Object.keys(FAIXAS);
  const limitar = cp => Math.max(-2000, Math.min(2000, cp));
  const chance = cp => { const v = limitar(cp); return 100 / (1 + Math.exp(-0.3 * Math.sign(v) * Math.pow(Math.abs(v) / 100, 1.3))); };

  // Até 1300 o bot joga "como gente" (ver _humano):
  //   temp: quanto ele se afasta do melhor lance. Cada lance legal recebe um
  //         peso exp(-perda/temp): com temp alta, os lances "mais ou menos"
  //         (que são muitos) somam bem mais que o melhor (que é um só), então
  //         ele raramente acha o melhor e quase sempre joga um lance médio;
  //         os que perdem muito ficam raros, mas existem. Subindo o nível, a
  //         temp cai: ele defende mais, cuida do rei e pega mais peças soltas.
  //   abertura: quantos lances do começo saem entre os 4 melhores do motor.
  //   esperanca: chance de jogar sem olhar a resposta (ver _esperanca).
  //   cuidado: chance de não levar a peça para onde ela é capturada de graça.
  //   recaptura: chance de retomar quando o adversário acabou de capturar.
  const PERFIS = {
    100:  { depth: 2, temp: 45,  abertura: 1, esperanca: .3,  cuidado: .6,  recaptura: .55 },
    400:  { depth: 4, temp: 15,  abertura: 2, esperanca: .12, cuidado: .8,  recaptura: .7 },
    800:  { depth: 5, temp: 10,  abertura: 3, cuidado: .93, recaptura: .82 },
    1200: { depth: 6, temp: 6,   abertura: 4, cuidado: 1,   recaptura: .92 },
    1300: { depth: 7, temp: 4.5, abertura: 5, cuidado: 1,   recaptura: .95 },
    1350: { elo: 1320, depth: 12, movetime: 700 },
    1500: { elo: 1400, depth: 12, movetime: 700 },
    1800: { elo: 1800, depth: 14, movetime: 900 },
    2200: { elo: 2650, depth: 16, movetime: 1100 },
    2450: { elo: 3150, depth: 16, movetime: 1100 },
    2500: { depth: 16, movetime: 1000 },
    2600: { depth: 18, movetime: 1600 }
  };
  // Até 1300 o bot joga como gente; de 1350 em diante é o Stockfish com a
  // força limitada (o UCI_Elo não desce abaixo de 1320); 2500+ é sem limite.
  const COM_ERROS = [100, 400, 800, 1200, 1300];
  const FORCA = [1350, 1500, 1800, 2200, 2450, 2500, 2600];

  // Diagnóstico (calibração): troca o perfil de um nível.
  function ajustar(nivel, perfil) { PERFIS[nivel] = { ...PERFIS[nivel], ...perfil }; }
  function perfil(nivel) {
    if (!valido(nivel)) nivel = 1200;
    if (PERFIS[nivel]) return PERFIS[nivel];
    const lista = nivel <= 1300 ? COM_ERROS : FORCA;
    let k = 0;
    while (k < lista.length - 2 && lista[k + 1] < nivel) k++;
    const a = PERFIS[lista[k]], b = PERFIS[lista[k + 1]];
    const t = (nivel - lista[k]) / (lista[k + 1] - lista[k]);
    const mix = (x, y) => (x || 0) + ((y || 0) - (x || 0)) * t;
    const p = {};
    for (const c of ['depth', 'abertura', 'movetime']) if (a[c] != null || b[c] != null) p[c] = Math.round(mix(a[c], b[c]));
    if (a.elo && b.elo) p.elo = Math.round(mix(a.elo, b.elo));
    for (const c of ['temp', 'esperanca', 'cuidado', 'recaptura']) if (a[c] != null || b[c] != null) p[c] = mix(a[c], b[c]);
    return p;
  }

  const sortear = lista => lista[Math.floor(Math.random() * lista.length)];

  // ── O mínimo de qualquer jogador ──────────────────────────────
  // Até um 400 não leva uma peça para onde ela é capturada de graça (ou por
  // uma peça mais barata) e não passeia com o rei. Os erros do bot são os de
  // gente: deixar uma peça que já estava atacada, não ver o garfo ou o mate.
  const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const pecaEm = (board, sq) => board[8 - +sq[1]][sq.charCodeAt(0) - 97];
  const valor = pc => (pc ? VALOR[pc.toLowerCase()] : 0);
  function ingenuo(fen, u) {
    const st = PGNParser.fenToBoard(fen);
    const eu = fen.split(' ')[1];
    const de = u.slice(0, 2), para = u.slice(2, 4);
    const peca = pecaEm(st.board, de);
    if (!peca) return false;
    // Rei andando à toa no meio-jogo (o roque e a captura com o rei valem;
    // no final, com poucas peças, o rei pode e deve andar).
    if (peca.toLowerCase() === 'k') {
      const pecas = st.board.flat().filter(x => x && !'pPkK'.includes(x)).length;
      return pecas > 6 && Math.abs(de.charCodeAt(0) - para.charCodeAt(0)) < 2 && !pecaEm(st.board, para);
    }
    const depois = PGNParser.applyMoveUCI(st, u);
    if (!depois) return false;
    const fenDepois = PGNParser.boardToFen(depois);
    const movida = u.length > 4 ? (eu === 'w' ? u[4].toUpperCase() : u[4]) : peca;
    const ganho = valor(pecaEm(st.board, para));
    // Capturas que ganham ou trocam material ficam de fora.
    if (ganho >= valor(movida)) return false;
    const capturas = FreePlay.regras.lancesLegais(fenDepois).filter(m => m.slice(2, 4) === para);
    if (!capturas.length) return false;
    const menor = Math.min(...capturas.map(m => valor(pecaEm(depois.board, m.slice(0, 2)))));
    if (menor < valor(movida) - ganho) return true;
    // Atacada por peça igual ou maior: só é ruim se ninguém defende a casa.
    const teste = PGNParser.fenToBoard(fenDepois);
    teste.board[8 - +para[1]][para.charCodeAt(0) - 97] = eu === 'w' ? 'q' : 'Q';
    const f = PGNParser.boardToFen(teste).split(' ');
    f[1] = eu; f[3] = '-';
    const defesa = FreePlay.regras.lancesLegais(f.join(' ')).some(m => m.slice(2, 4) === para);
    return !defesa;
  }
  // Tira os lances ingênuos da lista (se sobrar algum).
  function semIngenuos(fen, lista, uci = c => c.uci) {
    const bons = lista.filter(c => !ingenuo(fen, uci(c)));
    return bons.length ? bons : lista;
  }

  // Posições da partida, lances legais e os que repetiriam posição.
  function contexto(inicio, lances) {
    const R = FreePlay.regras;
    const fens = [inicio];
    let st = PGNParser.fenToBoard(inicio);
    for (const u of lances) { st = PGNParser.applyMoveUCI(st, u); fens.push(PGNParser.boardToFen(st)); }
    const fen = fens[fens.length - 1];
    const vistas = new Map();
    for (const f of fens) { const s = R.assinatura(f); vistas.set(s, (vistas.get(s) || 0) + 1); }
    const aqui = vistas.get(R.assinatura(fen)) || 0;
    const legais = R.lancesLegais(fen);
    const evitar = legais.filter(u => {
      let n = 0;
      try { n = vistas.get(R.assinatura(PGNParser.boardToFen(PGNParser.applyMoveUCI(st, u)))) || 0; } catch (e) { /* lance inválido */ }
      return n >= 2 || (aqui >= 2 && n >= 1);
    });
    return { fen, fens, legais, evitar, alternativas: legais.filter(u => !evitar.includes(u)) };
  }

  // Linhas de uma busca: [{ uci, cp }] com cp do ponto de vista de quem joga.
  function linhas(res, legais) {
    const out = [];
    if (!res || !res.pvLines) return out;
    for (let k = 0; k < res.pvLines.length; k++) {
      const pv = res.pvLines[k], cp = res.evals[k];
      if (!pv || cp == null) continue;
      const uci = pv.split(' ')[0];
      if (legais.includes(uci) && !out.some(l => l.uci === uci)) out.push({ uci, cp });
    }
    return out;
  }

  // Perda de um lance, em pontos de chance de vitória. Ganhando com folga,
  // quase todo lance perde ~0 de chance; aí a perda vem do material (e da
  // distância do mate), senão o bot passeava sem nunca dar o mate.
  function perdaDe(melhor, cp) {
    let d = Math.max(0, chance(melhor) - chance(cp));
    if (melhor >= 400) {
      d = Math.max(d, (Math.min(melhor, 3000) - Math.min(cp, 3000)) / 50);
      if (melhor > 20000) d = Math.max(d, cp > 20000 ? (melhor - cp) * 1.5 : 25);
    }
    return Math.min(d, 60);
  }
  const tipoDe = perda => TIPOS.find(t => perda < FAIXAS[t][1]) || 'gafe';

  // Personalidade: o que o lance é (captura, xeque, peça, avanço, roque),
  // para cada bot preferir o seu jeito entre lances parecidos.
  function feitio(fen, st, u) {
    const de = u.slice(0, 2), para = u.slice(2, 4);
    const peca = pecaEm(st.board, de), alvo = pecaEm(st.board, para);
    const eu = fen.split(' ')[1];
    const t = peca ? peca.toLowerCase() : '';
    const depois = PGNParser.applyMoveUCI(st, u);
    const frente = eu === 'w' ? +para[1] - +de[1] : +de[1] - +para[1];
    return {
      captura: !!alvo || (t === 'p' && de[0] !== para[0]),
      troca: !!alvo && valor(alvo) === valor(peca),
      xeque: !!depois && PGNParser.isInCheck(depois.board, eu !== 'w'),
      peca: t,
      avanco: frente > 0 && (eu === 'w' ? +para[1] >= 5 : +para[1] <= 4),
      recuo: frente < 0,
      roque: t === 'k' && Math.abs(de.charCodeAt(0) - para.charCodeAt(0)) === 2
    };
  }
  function pesoEstilo(estilo, f) {
    if (!estilo) return 1;
    let w = 1;
    if (f.captura) w *= estilo.captura || 1;
    if (f.troca) w *= estilo.troca || 1;
    if (f.xeque) w *= estilo.xeque || 1;
    if (f.avanco) w *= estilo.ataque || 1;
    if (f.recuo) w *= estilo.recuo || 1;
    if (f.roque) w *= estilo.roque || 1;
    if (f.peca === 'p') w *= estilo.peao || 1;
    if (f.peca === 'q') w *= estilo.dama || 1;
    return w;
  }

  // Até 1300: o bot joga como gente desse nível, não como um motor que às
  // vezes erra. Todos os lances legais são avaliados (busca rasa, uma linha
  // por lance) e o lance sai de um sorteio com peso exp(-perda/temp), vezes
  // o gosto da personalidade. Assim:
  //   • o melhor lance é só um entre muitos "mais ou menos": raramente sai;
  //   • o mais comum é um lance médio, que não muda muito a partida;
  //   • o pior lance nunca é escolhido de propósito, só fica menos raro
  //     nos níveis baixos;
  //   • a peça solta do adversário muitas vezes passa batido (capturar é
  //     um lance entre os outros), e a ameaça contra ele também.
  //   • Recaptura: quando dá para retomar sem perder nada, quase sempre ele
  //     retoma (ninguém esquece de recapturar).
  async function _humano(p, inicio, lances, permitidos, estilo) {
    const res = await StockfishManager.analyzePosition(inicio, p.depth, Math.min(permitidos.length, 60), lances, null,
      { movetime: 1800, searchMoves: permitidos });
    const cands = linhas(res, permitidos);
    if (!cands.length) return { uci: res && permitidos.includes(res.bestMove) ? res.bestMove : sortear(permitidos), melhor: null };
    const melhor = cands[0].cp;
    cands.forEach(c => { c.perda = perdaDe(melhor, c.cp); });
    const fen = PGNParser.boardToFen(lances.reduce((st, u) => PGNParser.applyMoveUCI(st, u), PGNParser.fenToBoard(inicio)));
    const st = PGNParser.fenToBoard(fen);
    const fim = c => ({ uci: c.uci, melhor, tipo: c === cands[0] ? 'melhor' : tipoDe(c.perda), perda: c.perda });
    // Recaptura
    const ult = lances[lances.length - 1];
    if (ult && Math.random() < (p.recaptura ?? .85)) {
      const antes = PGNParser.fenToBoard(PGNParser.boardToFen(lances.slice(0, -1).reduce((s, u) => PGNParser.applyMoveUCI(s, u), PGNParser.fenToBoard(inicio))));
      if (pecaEm(antes.board, ult.slice(2, 4))) {
        const retoma = cands.filter(c => c.uci.slice(2, 4) === ult.slice(2, 4) && c.perda < FAIXAS.bom[1]);
        if (retoma.length) return fim(retoma.reduce((a, b) => (b.perda < a.perda ? b : a)));
      }
    }
    let lista = cands;
    const temp = p.temp || 8;
    // Abertura: só lances naturais (os 6 melhores do motor), sem invenção
    // (nada de a3, h4, Ca3). A peça solta continua passando batido às vezes.
    if (Math.floor(lances.length / 2) < (p.abertura || 0)) lista = cands.slice(0, 6);
    // O mínimo (ingenuo): não levar a peça para onde ela é tomada de graça.
    if (Math.random() < (p.cuidado ?? 1)) {
      const limpos = lista.filter(c => c === cands[0] || !ingenuo(fen, c.uci));
      if (limpos.length) lista = limpos;
    }
    const pesos = lista.map(c => Math.exp(-c.perda / temp) * pesoEstilo(estilo, feitio(fen, st, c.uci)));
    const total = pesos.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < lista.length; i++) { r -= pesos[i]; if (r <= 0) return fim(lista[i]); }
    return fim(lista[0]);
  }

  // "Xadrez da esperança": para cada lance, o bot olha só a posição depois
  // dele como se fosse a vez dele de novo (o adversário "passa"): o que ele
  // ganha, o que passa a atacar. A ameaça do adversário e a peça que fica
  // solta não entram na conta. Busca de 1 lance por jogada, bem rápida.
  // O lance que dá xeque é avaliado normalmente (com a resposta), porque a
  // posição "passando" seria ilegal.
  async function _esperanca(ctx, permitidos) {
    const st = PGNParser.fenToBoard(ctx.fen);
    const eu = ctx.fen.split(' ')[1];
    const notas = [];
    for (const u of semIngenuos(ctx.fen, permitidos, u => u)) {
      const depois = PGNParser.applyMoveUCI(st, u);
      if (!depois) continue;
      const fen = PGNParser.boardToFen(depois).split(' ');
      let cp = null;
      if (PGNParser.isInCheck(depois.board, eu !== 'w')) {
        const r = await StockfishManager.analyzePosition(fen.join(' '), 1, 1, [], null, {});
        cp = r && r.evals && r.evals[0] != null ? -r.evals[0] : null;
      } else {
        fen[1] = eu; fen[3] = '-';
        const r = await StockfishManager.analyzePosition(fen.join(' '), 1, 1, [], null, {});
        cp = r && r.evals ? r.evals[0] : null;
      }
      if (cp != null) notas.push({ uci: u, cp: limitar(cp) });
    }
    if (!notas.length) return null;
    notas.sort((a, b) => b.cp - a.cp);
    // Quase sempre a "melhor esperança"; às vezes a segunda ou a terceira.
    const r = Math.random();
    return (r < .65 ? notas[0] : r < .88 ? notas[1] : notas[2]) || notas[0];
  }

  // 1500 em diante: o Stockfish com a força limitada (ou total, no 2500+).
  async function _limitado(p, inicio, lances, permitidos) {
    const res = await StockfishManager.analyzePosition(inicio, p.depth, 1, lances, null,
      { movetime: p.movetime, elo: p.elo || 0, searchMoves: permitidos.length ? permitidos : null });
    const uci = res && permitidos.includes(res.bestMove) ? res.bestMove : null;
    return { uci: uci || sortear(permitidos), melhor: res && res.evals ? res.evals[0] : null };
  }

  /**
   * Lance do bot na posição depois de `lances` (UCI) a partir de `inicio`.
   * Resolve com { uci, melhor (avaliação do bot, cp do lado dele), tipo }.
   */
  async function escolher({ inicio, lances, nivel, estilo }) {
    const p = perfil(nivel);
    const ctx = contexto(inicio, lances);
    if (!ctx.legais.length) return null;
    if (ctx.legais.length === 1) return { uci: ctx.legais[0], melhor: null, tipo: 'unico' };
    // Fora da abertura, às vezes o 400 joga sem olhar a resposta do adversário.
    if (p.esperanca && Math.floor(lances.length / 2) >= (p.abertura || 0) && Math.random() < p.esperanca) {
      const e = await _esperanca(ctx, ctx.alternativas.length ? ctx.alternativas : ctx.legais);
      if (e) return { uci: e.uci, melhor: null, tipo: 'esperanca' };
    }
    const buscar = permitidos => (p.temp ? _humano : _limitado)(p, inicio, lances, permitidos, estilo);
    if (ctx.evitar.length && ctx.alternativas.length) {
      const r = await buscar(ctx.alternativas);
      // Sem repetir, o bot ficaria claramente pior: aí repetir (empatar) vale.
      if (r && r.melhor != null && r.melhor < -DESVANTAGEM_CLARA) return buscar(ctx.legais);
      return r;
    }
    return buscar(ctx.legais);
  }

  // Desistência: gente desiste quando a partida está perdida de vez, em
  // vez de levar o mate. `avaliacoes` são as avaliações do próprio bot nos
  // lances dele (cp do lado dele, a mais recente por último). Desiste com
  // ~6 peões ou mais de desvantagem em 3 lances seguidos, nunca antes do
  // lance 15. Sem isso, os últimos lances de uma partida perdida (que a
  // análise conta quase todos como 100%) inflavam a precisão e o nível
  // estimado do bot.
  const DESISTE_CP = -600, DESISTE_SEGUIDOS = 3, DESISTE_LANCE = 15;
  function deveDesistir(avaliacoes, lances) {
    // Lances sem avaliação (o "xadrez da esperança" do 400, lance único) não contam.
    const av = (avaliacoes || []).filter(v => v != null);
    if (av.length < DESISTE_SEGUIDOS || Math.floor((lances || 0) / 2) < DESISTE_LANCE) return false;
    return av.slice(-DESISTE_SEGUIDOS).every(v => v <= DESISTE_CP);
  }

  // Avaliação da posição para o lado `cor` ('w' ou 'b'), força total.
  async function avaliar({ inicio, lances, cor }) {
    const res = await StockfishManager.analyzePosition(inicio, 12, 1, lances, null, { movetime: 900 });
    const cp = res && res.evals ? res.evals[0] : null;
    if (cp == null) return null;
    const vez = contexto(inicio, lances).fen.split(' ')[1];
    return vez === cor ? cp : -cp;
  }

  // perdaDe e feitio também servem às peças fantasmas (fantasmas.js).
  return { NIVEIS, MIN, MAX, PASSO, valido, escolher, avaliar, contexto, ajustar, perfil, ingenuo, deveDesistir, perdaDe, feitio };
})();
