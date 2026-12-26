/* ==============================================================
   MODULE: analysis-engine.js
   Orchestrates the two-phase progressive analysis.
   Depende de: stockfish-manager.js, opening-detector.js,
               move-classifier.js
   ============================================================== */
const AnalysisEngine = (() => {

  // Phase 1: quick pass
  const PHASE1_DEPTH = 8;
  // Phase 2: refinement depths — Pro vai mais fundo (mais CPU/tempo) que o
  // modo grátis, pra a análise paga ser de fato mais precisa, não só um
  // rótulo. Threads reais não são possíveis (build single-thread do WASM,
  // sem SharedArrayBuffer) — o ganho de "mais CPU" aqui vem de profundidade
  // e Hash maiores (ver StockfishManager.init), não de paralelismo.
  const PHASE2_DEPTHS_FREE = [12, 16];
  const PHASE2_DEPTHS_PRO  = [14, 18, 22];
  // Firme: entre duas passadas, a chance de vitória mudou menos do que 30
  // centésimos de peão mudam numa posição igual. Numa partida já decidida a
  // avaliação oscila mais que isso sem mudar nota nenhuma.
  const FIRME = 30;
  const MULTIPV = 3;
  // Passada final da Análise Profunda (profundidade 22). Medido no
  // navegador: com 3 linhas (MultiPV 3) cada posição levava ~19 s até a
  // profundidade 22; com 1 linha, ~9 s. As 3 linhas só servem para
  // detectar "lance único" e "peça pendurada", e esses sinais já vêm da
  // passada anterior (profundidade 18, ainda com 3 linhas), reaproveitada
  // do cache. A trava de tempo evita que uma posição patológica segure a
  // análise inteira; a profundidade realmente alcançada fica registrada.
  const DEEP_MULTIPV  = 1;
  const DEEP_MOVETIME = 40000;
  // Trava de tempo das passadas comuns de profundidade alta. Medido no
  // navegador: a maioria das posições chega à profundidade 16 em poucos
  // décimos de segundo, mas algumas posições táticas levam 3–9 s sozinhas
  // e seguravam a análise inteira. Com a trava, elas param um pouco antes
  // (a profundidade alcançada fica registrada) e a análise termina antes.
  const MOVETIME_POR_PROF = { 16: 450, 18: 1800 };
  // Conferência (análise comum): o lance cujo rótulo deu um salto grande na
  // última passada ganha mais uma busca, de 1 linha, que desempata. Com 3
  // linhas e a trava de 450 ms a última passada às vezes perdia o lance que
  // a anterior já tinha achado (Ópera, 15. Bxd7+: +8 na 12, "gafe" na 16).
  // Medido: com 1 linha o motor o acha sempre a partir de 1 s.
  const CONFERIR_DEPTH = 22, CONFERIR_MOVETIME = 2000;

  // Nota do lance jogado pela MESMA busca do melhor lance: se o lance
  // jogado está entre as linhas do motor (MultiPV), a avaliação dele vem
  // dessa linha, não de uma segunda busca feita depois do lance. Duas
  // buscas diferentes chegam a discordar em vários pontos (ex.: Partida da
  // Ópera, 15. Bxd7+: +8,3 antes e +3,5 depois, por ver a defesa Qxd7),
  // e aí o mesmo lance oscilava entre "melhor lance" e "erro".
  // Diagnóstico: ?consistente=0 volta ao jeito antigo.
  const CONSISTENTE = typeof location === 'undefined' || !/[?&]consistente=0/.test(location.search);
  function linhaDoLance(res, uci) {
    if (!CONSISTENTE || !res || !res.pvLines || !uci) return -1;
    for (let k = 0; k < res.pvLines.length; k++) {
      const pv = res.pvLines[k];
      if (pv && res.evals[k] != null && pv.split(' ')[0].slice(0, 4) === uci.slice(0, 4)) return k;
    }
    return -1;
  }

  // Primeiro lance de cada linha MultiPV, com a avaliação dela (para as
  // setas de alternativas). Não participa da classificação.
  // Lance jogado era a 1ª linha, mas a busca depois dele prova mate contra
  // quem jogou: a busca de antes errou o melhor lance (Ópera, 15...Nxd7
  // 16.Qb8+). O melhor de verdade é a próxima linha.
  function melhorSemOLance(res, uci, mateContra) {
    // Só quando a busca de antes não via mate contra quem joga (senão os
    // lances de rei forçados de quem já está levando mate perdiam o "melhor").
    if (!mateContra || linhaDoLance(res, uci) !== 0 || !(res.evals[0] > -29000)) return null;
    const alt = primeirosLances(res)[1];
    return alt && alt.ev != null && alt.ev > -29000 ? alt : null;
  }

  // Os primeiros lances da linha principal (no máximo 6), em UCI.
  function linhaCurta(res, k) {
    const pv = res && res.pvLines && res.pvLines[k || 0];
    return pv ? pv.split(' ').filter(Boolean).slice(0, 8) : null;
  }

  function primeirosLances(res) {
    if (!res || !res.pvLines) return [];
    const out = [];
    res.pvLines.forEach((pv, k) => {
      const uci = pv && pv.split(' ')[0];
      if (uci && uci.length >= 4) out.push({ uci, ev: res.evals ? res.evals[k] : null });
    });
    return out;
  }

  let onProgress = null;
  let onMoveUpdate = null;
  let onComplete = null;
  let aborted = false;
  // Cada chamada de analyze() ganha um número. Uma análise antiga que
  // ainda esteja esperando o motor percebe que foi substituída e para,
  // sem chamar os callbacks da análise nova.
  let runSeq = 0;

  // ── Material real capturável (usado por Gafe e Brilhante) ─────────
  // Extraído da resposta REAL do motor (bestMove da posição pós-lance),
  // não de um gerador de lances próprio — evita reimplementar regras de
  // xeque/pinos/etc. só pra saber "o que está pendurado".
  const PIECE_VALUES = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 0 };

  function pieceValueAtSquare(fen, square) {
    const board = fen.split(' ')[0].split('/');
    const col = square.charCodeAt(0) - 97;
    const row = 8 - parseInt(square[1], 10);
    let file = 0;
    for (const ch of board[row]) {
      if (/\d/.test(ch)) { file += parseInt(ch, 10); }
      else {
        if (file === col) return PIECE_VALUES[ch.toLowerCase()] || 0;
        file++;
      }
    }
    return 0;
  }

  // Valor do que o adversário realmente captura, segundo a própria
  // continuação principal do motor na posição pós-lance (fenAfterOurMove).
  function computeImmediateCaptureValue(fenAfterOurMove, opponentBestMoveUCI) {
    // Stockfish retorna "bestmove (none)" quando não há lances legais
    // (posição de xeque-mate/afogamento) — não é um UCI válido, ignorar.
    if (!opponentBestMoveUCI || !/^[a-h][1-8][a-h][1-8]/.test(opponentBestMoveUCI)) return 0;
    const toSquare = opponentBestMoveUCI.slice(2, 4);
    return pieceValueAtSquare(fenAfterOurMove, toSquare);
  }

  // Material que quem jogou perde seguindo a linha principal do motor depois
  // do lance (até 6 meios-lances, medido depois de cada resposta dele, para
  // contar as recapturas). Pega o que a captura imediata não vê: o garfo, a
  // cravada e o ataque duplo que só levam a peça um lance depois.
  function materialPerdidoNaLinha(fenAfterOurMove, pv, maxPlies = 6) {
    if (!pv) return 0;
    let st = PGNParser.fenToBoard(fenAfterOurMove);
    if (!st) return 0;
    const meu = st.turn === 'w' ? 'b' : 'w';   // quem acabou de jogar
    const saldo = s => {
      let v = 0;
      for (const fila of s.board) for (const p of fila) {
        if (!p) continue;
        const val = PIECE_VALUES[p.toLowerCase()] || 0;
        v += (p === p.toUpperCase()) === (meu === 'w') ? val : -val;
      }
      return v;
    };
    const inicio = saldo(st);
    const lances = pv.split(' ').slice(0, maxPlies);
    let pior = 0;
    for (let k = 0; k < lances.length; k++) {
      if (!/^[a-h][1-8][a-h][1-8]/.test(lances[k])) break;
      const novo = PGNParser.applyMoveUCI(st, lances[k]);
      if (!novo) break;
      st = novo;
      // depois da resposta de quem jogou (k ímpar) ou no fim de uma linha curta
      if (k % 2 === 1 || (k === lances.length - 1 && lances.length === 1)) pior = Math.max(pior, inicio - saldo(st));
    }
    return pior;
  }

  // Alguma das linhas MultiPV do adversário (não só a #1) captura de
  // verdade na casa `toSquare`, com uma avaliação competitiva (perto da
  // melhor linha dele)? Checar só a #1 não bastava: em profundidade rasa
  // o motor às vezes ordena uma recaptura óbvia como #2/#3 em vez de #1
  // mesmo quando ela é claramente boa — o que fazia uma troca banal
  // (Nxd4 Nxd4) escapar da detecção e ser confundida com sacrifício.
  function opponentHasCaptureAmongTopReplies(afterResult, toSquare, fenAfterOurMove) {
    if (!afterResult || !afterResult.pvLines) return false;
    const bestEval = afterResult.evals ? afterResult.evals[0] : null;
    const beforeState = PGNParser.fenToBoard(fenAfterOurMove);
    for (let k = 0; k < afterResult.pvLines.length; k++) {
      const pv = afterResult.pvLines[k];
      if (!pv) continue;
      const plies = pv.split(' ');
      const firstMove = plies[0];
      if (!firstMove || firstMove.length < 4 || firstMove.slice(2, 4) !== toSquare) continue;

      // Se a PRÓPRIA continuação prevista pelo motor mostra o jogador
      // recapturando algo valioso logo a seguir (2º lance da linha), essa
      // captura do adversário já está sendo refutada ali mesmo — não conta
      // como resposta real, mesmo que a avaliação numérica pareça parecida
      // (comum quando a posição já está tão decidida que perder mais
      // material quase não move o ponteiro de avaliação).
      const moverReply = plies[1];
      if (moverReply && moverReply.length >= 4 && beforeState) {
        const afterOppState = PGNParser.applyMoveUCI(beforeState, firstMove);
        if (afterOppState) {
          const replyValue = pieceValueAtSquare(PGNParser.boardToFen(afterOppState), moverReply.slice(2, 4));
          if (replyValue >= 300) continue; // refutada pela própria PV — não conta, tenta a próxima linha
        }
      }

      const thisEval = afterResult.evals ? afterResult.evals[k] : null;
      // Sem dado pra comparar (raro) — assume que é uma linha real.
      if (thisEval == null || bestEval == null) return true;
      // Dentro de ~1 peão da melhor linha: é uma opção competitiva de
      // verdade pro adversário, não uma linha claramente descartada.
      if (Math.abs(bestEval - thisEval) <= 100) return true;
    }
    return false;
  }

  // A peça que acabamos de mover está "pendurada" (a casa de destino está
  // sob ataque de uma peça adversária) E o adversário NÃO tem, entre suas
  // melhores respostas reais, uma captura ali? Usado pelo Brilhante para
  // pegar o caso clássico "sacrifício de mentirinha": a peça parece
  // capturável de graça, mas capturá-la é ruim pro adversário (por isso
  // nenhuma das linhas boas do motor captura ali). Se alguma resposta
  // competitiva do motor JÁ captura naquela casa, isso não é uma
  // armadilha — é uma troca normal, e quem decide se vale a pena é o
  // sacrificeValue (saldo líquido), não este sinal.
  function isSquareHanging(fenAfterOurMove, playedMoveUCI, afterResult, capturedByMoverValue = 0) {
    if (!playedMoveUCI) return false;
    const toSquare = playedMoveUCI.slice(2, 4);
    const value = pieceValueAtSquare(fenAfterOurMove, toSquare);
    if (value < 300) return false; // só interessa peça de valor real (cavalo pra cima)
    // A peça foi para lá capturando algo de valor parecido (ex.: Cxc6 tomando
    // um cavalo): se o adversário tomar de volta, é só uma troca, sem
    // material dado. Só é sacrifício quando o que fica pendurado vale
    // claramente mais do que o que foi capturado.
    if (value - capturedByMoverValue < 200) return false;
    if (opponentHasCaptureAmongTopReplies(afterResult, toSquare, fenAfterOurMove)) return false;
    const state = PGNParser.fenToBoard(fenAfterOurMove);
    const attackerIsWhite = state.turn === 'w'; // é a vez de quem poderia capturar agora
    if (!PGNParser.isSquareAttacked(state.board, toSquare, attackerIsWhite)) return false;
    // Só conta como "pendurada" se o PRÓPRIO jogador não tiver defensor ali.
    // Uma peça atacada mas defendida (ex.: cavalo que recuou pra uma casa
    // vigiada por um bispo próprio) é só uma troca disponível, não um
    // sacrifício — capturá-la não ganha material de graça pro adversário.
    const moverIsWhite = !attackerIsWhite;
    const defendedByMover = PGNParser.isSquareAttacked(state.board, toSquare, moverIsWhite);
    return !defendedByMover;
  }

  // A captura que o adversário faz (opponentBestMoveUCI) pode ser
  // recapturada imediatamente pelo próprio jogador, na mesma casa? Se sim,
  // isso é só uma TROCA (o material volta na hora) — não um sacrifício de
  // verdade, mesmo que o saldo momentâneo (sacrificeValue) pareça alto.
  // Devolve 0 ou o valor da peça que seria recapturada (ver isGenuineSacrifice).
  // Fixa o falso-positivo de Brilhante em sequências óbvias tipo "abro
  // espaço pro adversário capturar minha dama, mas minha torre recaptura".
  function isRecapturable(fenAfterOurMove, opponentBestMoveUCI, moverIsWhite) {
    if (!opponentBestMoveUCI || !/^[a-h][1-8][a-h][1-8]/.test(opponentBestMoveUCI)) return 0;
    const state = PGNParser.fenToBoard(fenAfterOurMove);
    const afterOppState = PGNParser.applyMoveUCI(state, opponentBestMoveUCI);
    if (!afterOppState) return 0;
    const toSquare = opponentBestMoveUCI.slice(2, 4);
    return PGNParser.isSquareAttacked(afterOppState.board, toSquare, moverIsWhite)
      ? pieceValueAtSquare(fenAfterOurMove, opponentBestMoveUCI.slice(0, 2)) : 0;
  }

  function setCallbacks(callbacks) {
    onProgress = callbacks.onProgress;
    onMoveUpdate = callbacks.onMoveUpdate;
    onComplete = callbacks.onComplete;
  }

  function abort() {
    aborted = true;
    StockfishManager.segurarTroca(false);
    // Interrompe o motor de verdade — sem isso o "go depth" em andamento
    // continuava rodando em segundo plano até terminar sozinho.
    StockfishManager.abort();
  }

  /**
   * Main analysis entry point
   */
  // Todo número do resultado final sai de um motor só: se o completo assumir
  // no meio, a análise recomeça com ele. Entrando direto na profundidade 16,
  // sem ter passado pela 8 e pela 12, ele errava mais (Ópera, 15. Bxd7+
  // virava gafe em 3 de 6 análises com troca, e em 0 de 6 só com o completo).
  // recomeco: { mudo } na chamada que refaz. mudo = os lances já tinham
  // rótulo: a tela fica com eles até a leitura rápida refazer todos os lances.
  async function analyze(parsedGame, recomeco = null) {
    aborted = false;
    StockfishManager.descartarFundo();
    StockfishManager.segurarTroca(false);
    const run = ++runSeq;
    const dead = () => aborted || run !== runSeq;

    const { moves, fensBefore, fensAfter, headers } = parsedGame;
    const total = moves.length;
    const movesData = new Array(total).fill(null).map((_, i) => ({
      index: i,
      san: moves[i],
      color: i % 2 === 0 ? 'white' : 'black',
      moveIndex: i,
      evalBefore: null,
      evalAfter: null,
      bestEval: null,
      bestMoveUCI: null,
      playedMoveUCI: null,    // FIX 3: UCI do lance jogado (para comparar com bestMoveUCI)
      multiPVEvals: null,
      mateNs: null,           // FIX 2: profundidade real do mate por PV
      classification: null,
      isBook: false,
      isCheckmate: false      // FIX 5: lance final de xeque-mate
    }));

    let mudo = !!(recomeco && recomeco.mudo);
    const progresso = d => { if (onProgress) onProgress(recomeco ? { ...d, completo: true, movesData: mudo ? undefined : d.movesData } : d); };
    const atualizou = m => { if (onMoveUpdate && !mudo) onMoveUpdate(m, [...movesData]); };
    let usouRapido = false;
    const trocou = (...res) => {
      if (res.some(r => r.motor === 'lite')) usouRapido = true;
      return usouRapido && StockfishManager.getEngineInfo().kind === 'full';
    };
    const recomecar = () => analyze(parsedGame, { mudo: mudo || movesData.every(m => m.classification) });

    // Positional cache: fen -> analysis result
    const cache = new Map();

    // O cache guarda a PROMESSA da busca: assim as posições de uma passada
    // podem ser adiantadas para a fila de uma vez (vários motores trabalham
    // em paralelo) e o laço só espera cada uma na sua vez.
    function getAnalysis(fen, depth, fundo = false, par = null) {
      const key = `${fen}@${depth}`;
      if (cache.has(key)) return cache.get(key);
      const mt = MOVETIME_POR_PROF[depth] || 0;
      const p = StockfishManager.analyzePosition(fen, depth, MULTIPV, [], null,
        mt ? { movetime: mt, travaAuto: true, fundo, par } : { fundo, par });
      cache.set(key, p);
      return p;
    }
    // Adianta para a fila todas as posições dos lances indicados.
    function adiantar(indices, depth) {
      // par: as duas posições do lance ficam no mesmo motor (a tabela de uma ajuda na outra).
      for (const i of indices) { getAnalysis(fensBefore[i], depth, true, i); getAnalysis(fensAfter[i], depth, true, i); }
    }

    // Busca da passada final da Análise Profunda: 1 linha, trava de tempo
    // e atualização ao vivo da profundidade alcançada.
    const ouvintes = new Map();   // quem quer ver a profundidade de cada busca
    function getDeepAnalysis(fen, depth, onLive, movetime = DEEP_MOVETIME, fila = {}) {
      const key = `${fen}@${depth}#deep`;
      if (onLive) ouvintes.set(key, onLive);
      if (cache.has(key)) return cache.get(key);
      const p = StockfishManager.analyzePosition(fen, depth, DEEP_MULTIPV, [],
        u => { const f = ouvintes.get(key); if (f) f(u.depth); }, { movetime, ...fila });
      cache.set(key, p);
      return p;
    }

    // Set up book tracker usando o índice de POSIÇÕES do OpeningDetector
    // (tolerante a transposições — ver comentário em opening-detector.js).
    // Uma vez fora do livro, fica fora (mesmo que uma posição futura
    // coincida por acaso com uma linha teórica — a essa altura já é jogo
    // próprio do jogador, não teoria seguida).
    OpeningDetector.build(); // garante que o índice está pronto
    let _outOfBook = false;
    const bookTracker = {
      checkPosition(fen) {
        if (_outOfBook) return false;
        if (!OpeningDetector.isBookPosition(fen)) { _outOfBook = true; return false; }
        return true;
      }
    };

    // --- PHASE 1 ---
    progresso({ phase: 1, done: 0, total, depth: PHASE1_DEPTH });

    let brilliantsUsed = 0;
    adiantar([...Array(total).keys()], PHASE1_DEPTH);

    for (let i = 0; i < total; i++) {
      if (dead()) return;

      const fenBefore = fensBefore[i];
      const fenAfter  = fensAfter[i];

      // Book detection — checa a posição RESULTANTE do lance (fenAfter),
      // não a sequência de lances, pra tolerar transposições.
      const inBook = bookTracker.checkPosition(fenAfter);
      movesData[i].isBook = inBook;

      // FIX 5: Detectar xeque-mate final — o lance contém '#' na notação SAN
      // ou é o último lance e o resultado é 1-0 / 0-1
      const sanRaw = moves[i];
      // Mate de verdade na posição depois do lance (rei em xeque e nenhum
      // lance legal). Antes, o último lance de toda partida decidida contava
      // como mate, mesmo quando ela acabou por abandono ou tempo: o lance
      // ganhava nota máxima e o tabuleiro mostrava "Xeque-mate!" sem mate.
      let mateReal = null;
      try {
        if (typeof FreePlay !== 'undefined' && FreePlay.regras && fensAfter[i]) {
          const st = FreePlay.regras.status(fensAfter[i]);
          mateReal = !!st && st.type === 'checkmate';
        }
      } catch (e) { mateReal = null; }
      const isCheckmateMove = sanRaw.includes('#') || mateReal === true ||
        (mateReal === null && sanRaw.includes('+') && i === total - 1 && (
          headers.Result === '1-0' || headers.Result === '0-1'
        ));
      movesData[i].isCheckmate = isCheckmateMove;

      // Posições antes e depois (já adiantadas para a fila acima)
      const beforeResult = await getAnalysis(fenBefore, PHASE1_DEPTH);
      const afterResult  = await getAnalysis(fenAfter,  PHASE1_DEPTH);
      movesData[i]._motor = beforeResult.motor === 'lite' || afterResult.motor === 'lite' ? 'lite' : 'full';
      if (dead()) return;
      if (trocou(beforeResult, afterResult)) return recomecar();

      // evalBefore e bestEval: perspectiva do lado a mover (positivo = bom para quem joga)
      // evalAfter: Stockfish retorna da perspectiva do OPONENTE após o lance
      //   → negamos para converter à perspectiva do jogador atual
      let evalBefore = beforeResult.evals[0] ?? 0;

      // FIX 5: Se é xeque-mate, não usar a eval "after" (seria 0 ou errada)
      // Tratar como vitória máxima: evalAfter = +29999 (melhor resultado possível)
      const rawEvalAfter = isCheckmateMove ? 29999 : -(afterResult.evals[0] ?? 0);
      let evalAfter      = rawEvalAfter;

      let bestEval     = beforeResult.evals[0] ?? 0;
      let bestMoveUCI  = beforeResult.bestMove;
      const multiPV    = beforeResult.evals;

      // FIX 3: Detectar o lance jogado em UCI para comparar com bestMoveUCI
      // Extraímos das moveSquares do parsedGame (from/to squares)
      const moveSquare = parsedGame.moveSquares ? parsedGame.moveSquares[i] : null;
      const playedMoveUCI = (moveSquare && moveSquare.from && moveSquare.to)
        ? (moveSquare.from + moveSquare.to)
        : null;
      const kJogado = isCheckmateMove ? -1 : linhaDoLance(beforeResult, playedMoveUCI);
      // Exceção: mate forçado achado na busca depois do lance é prova (a
      // busca com várias linhas às vezes não o vê: Ópera, 15...Nxd7 16.Qb8+).
      const mateContraJogado = !!(afterResult.mateNs && afterResult.mateNs[0] > 0);
      if (kJogado >= 0 && !mateContraJogado) evalAfter = beforeResult.evals[kJogado];
      const corrigido = melhorSemOLance(beforeResult, playedMoveUCI, mateContraJogado && !isCheckmateMove);
      if (corrigido) { evalBefore = bestEval = corrigido.ev; bestMoveUCI = corrigido.uci; }

      // Material real que o adversário captura na resposta do motor à
      // posição pós-lance, e se essa resposta é um mate forçado contra nós.
      const immediateCaptureValue = computeImmediateCaptureValue(fenAfter, afterResult.bestMove);
      const perdaNaLinha = materialPerdidoNaLinha(fenAfter, afterResult.pvLines && afterResult.pvLines[0]);
      const opponentMateN         = afterResult.mateNs ? afterResult.mateNs[0] : null;
      const opponentGetsMate      = opponentMateN != null && opponentMateN > 0;
      const mateForMover          = beforeResult.mateNs ? beforeResult.mateNs[0] : null;

      // Saldo líquido do lance: o que o adversário recaptura MENOS o que o
      // próprio jogador capturou neste mesmo lance. Uma troca simples
      // (Bxf3 Nxf3) dá saldo ~0 — não é sacrifício, é só uma troca.
      const capturedByMoverValue = playedMoveUCI
        ? pieceValueAtSquare(fenBefore, playedMoveUCI.slice(2, 4))
        : 0;
      const sacrificeValue = immediateCaptureValue - capturedByMoverValue;

      // Sinais extras pro Brilhante: a peça jogada ficou geometricamente
      // "pendurada" (mesmo que o motor não capture de propósito, por ser
      // armadilha)? E, se o adversário capturar mesmo assim, dá pra
      // recapturar na hora (então é só troca, não sacrifício de verdade)?
      const pieceIsHanging = isSquareHanging(fenAfter, playedMoveUCI, afterResult, capturedByMoverValue);
      const sacrificeIsRecapturable = isRecapturable(fenAfter, afterResult.bestMove, movesData[i].color === 'white');

      movesData[i].fenAfter      = fenAfter;   // usado só para separar as fases da partida
      movesData[i].evalBefore    = evalBefore;
      movesData[i].evalAfter     = evalAfter;  // já na perspectiva do jogador
      movesData[i].bestEval      = bestEval;
      movesData[i].bestMoveUCI   = bestMoveUCI;
      movesData[i].playedMoveUCI = playedMoveUCI;
      movesData[i].multiPVEvals  = multiPV;
      // Só para mostrar setas das alternativas no tabuleiro (não entra em conta nenhuma).
      movesData[i].altUCI        = primeirosLances(beforeResult);
      movesData[i].mateNs        = beforeResult.mateNs || null;
      movesData[i].immediateCaptureValue = immediateCaptureValue;
      movesData[i].perdaNaLinha = perdaNaLinha;
      // Linhas curtas do motor (o DNA usa para dizer o tipo de cada erro)
      movesData[i].pvMelhor = linhaCurta(beforeResult, corrigido ? 1 : 0);
      movesData[i].pvDepois = linhaCurta(afterResult);

      console.log(
        `[Phase1 lance ${i} ${movesData[i].color} "${moves[i]}"]`,
        `evalBefore=${evalBefore}  evalAfter(jogador)=${evalAfter}  loss=${Math.max(0, evalBefore - evalAfter).toFixed(0)}cp`,
        `playedUCI=${playedMoveUCI}  bestUCI=${beforeResult.bestMove}`,
        isCheckmateMove ? '★ CHECKMATE' : ''
      );

      // Classify
      if (!inBook) {
        // Detecção de empate: heurística por eval (posição decidida — pra
        // QUALQUER lado, ganhando ou perdendo — que despenca perto de 0),
        // OU o sinal definitivo — este é o último lance e o resultado
        // oficial da partida foi empate ("1/2-1/2").
        const isGameEndingDraw = (i === total - 1 && headers.Result === '1/2-1/2');
        const likelyStalemateOrDraw = isGameEndingDraw || (
          Math.abs(evalBefore) > 150 &&
          Math.abs(evalAfter) < 30 &&
          !moves[i].includes('+') && !moves[i].includes('#')
        );
        const cls = MoveClassifier.classify({
          san: moves[i],
          evalBefore,
          evalAfter,
          bestEval,
          bestMoveUCI:   bestMoveUCI,
          playedMoveUCI: playedMoveUCI,
          multiPVEvals:  multiPV,
          isBook:        false,
          isWhite:       movesData[i].color === 'white',
          brilliantsUsed,
          moveIndex:     i,
          isStalemate:   likelyStalemateOrDraw,
          isCheckmate:   isCheckmateMove,
          immediateCaptureValue,
          perdaNaLinha,
          sacrificeValue,
          pieceIsHanging,
          sacrificeIsRecapturable,
          mateForMover,
          opponentGetsMate,
          depth: PHASE1_DEPTH
        });
        movesData[i].classification = cls;
        if (cls === 'brilliant') brilliantsUsed++;
      } else {
        movesData[i].classification = 'book';
      }

      progresso({
        phase: 1,
        done: i + 1,
        total,
        depth: PHASE1_DEPTH,
        movesData: [...movesData]
      });

      atualizou(movesData[i]);
    }

    // --- PHASE 2: Refinement ---
    if (mudo) { mudo = false; movesData.forEach(atualizou); }   // daqui em diante os números andam ao vivo de novo
    // Prioritize moves with high loss or interesting evaluations
    const candidates = movesData
      .filter(m => !m.isBook && m.evalBefore !== null)
      .map(m => ({
        index: m.index,
        priority: Math.abs(m.bestEval - m.evalAfter)  // raw loss (evalAfter já na perspectiva do jogador)
      }))
      .sort((a, b) => b.priority - a.priority);

    brilliantsUsed = 0; // reset for phase 2

    const isProMode = document.getElementById('pro-deep-toggle')?.checked ?? false;
    const PHASE2_DEPTHS = isProMode ? PHASE2_DEPTHS_PRO : PHASE2_DEPTHS_FREE;
    // No Pro, a passada profunda já faz o papel da conferência.
    const passadas = isProMode ? PHASE2_DEPTHS : [...PHASE2_DEPTHS, CONFERIR_DEPTH];
    const ehConferir = p => p === PHASE2_DEPTHS.length;
    const ehProfunda = p => ehConferir(p) || (isProMode && p === PHASE2_DEPTHS.length - 1);
    // Só entram na conta os lances que serão de fato recalculados nesta
    // profundidade (os estáveis são pulados) — assim a barra e o tempo
    // restante refletem o trabalho real.
    const entra = (mm, p) => {
      if (ehConferir(p)) return mm._saltou;
      // Erro grave sempre passa pela confirmação, mesmo estável: a 8 e a 12
      // às vezes deixam de ver o mesmo lance. A profunda do Pro (até 40 s
      // por busca) continua só para os instáveis.
      return !mm.isBook && (!mm._stable || (mm._grave && !ehProfunda(p)));
    };
    // O lance jogado está entre as linhas da busca de antes: a nota dele sai de lá. Sem erro, sacrifício nem
    // mate em jogo, a busca depois do lance não muda nada, e vale a da passada anterior.
    const bastaAntes = (m, antes) => {
      const k = linhaDoLance(antes, m.playedMoveUCI);
      return m._calmo && k >= 0 && antes.evals[k] > -29000 &&
        MoveClassifier.epFromCp(antes.evals[0]) - MoveClassifier.epFromCp(antes.evals[k]) < 0.1;
    };
    const adiantarPassada = (i, p) => {
      if (p > 0 && !ehProfunda(p)) {
        getAnalysis(fensBefore[i], passadas[p], true, i).then(r => { if (!dead() && !bastaAntes(movesData[i], r)) getAnalysis(fensAfter[i], passadas[p], true, i); });
        return;
      }
      if (!ehProfunda(p)) { adiantar([i], passadas[p]); return; }
      // Conferir são duas buscas de 2 s: na frente e uma por motor, senão no fim só um motor estaria trabalhando.
      for (const fen of [fensBefore[i], fensAfter[i]]) getDeepAnalysis(fen, passadas[p], null, ehConferir(p) ? CONFERIR_MOVETIME : undefined, ehConferir(p) ? { fundo: true, frente: true } : { fundo: true, par: i });
    };
    for (let pass = 0; pass < passadas.length; pass++) {
      const depth = passadas[pass];
      const conferir = ehConferir(pass);
      if (dead()) return;
      const deep = ehProfunda(pass);
      const prevDepth = pass > 0 ? PHASE2_DEPTHS[pass - 1] : PHASE1_DEPTH;
      const toRefine = candidates.filter(c => entra(movesData[c.index], pass));
      const passInfo = { pass, passCount: passadas.length, etapas: PHASE2_DEPTHS.length + 1, passStart: Date.now(), deep, conferir };

      progresso({ phase: 2, done: 0, total: toRefine.length, depth, ...passInfo });
      for (const c of toRefine) adiantarPassada(c.index, pass);
      const vao = new Set(toRefine.map(c => c.index));

      for (let ci = 0; ci < toRefine.length; ci++) {
        if (dead()) return;

        const i = toRefine[ci].index;
        const m = movesData[i];
        let lastLive = 0, half = 0;
        const onLive = deep && onProgress ? (d) => {
          if (dead()) return;
          if (d > lastLive) { lastLive = d; progresso({ phase: 2, done: ci, total: toRefine.length, depth, ...passInfo, liveDepth: d, liveHalf: half }); }
        } : null;

        const fenBefore = fensBefore[i];
        const fenAfter  = fensAfter[i];

        // Only refine if not stable
        const prevBestEval = m.bestEval;

        let bRes, aRes, soAntes = false;
        if (deep) {
          bRes = await getDeepAnalysis(fenBefore, depth, onLive, conferir ? CONFERIR_MOVETIME : undefined);
          lastLive = 0; half = 1;
          aRes = await getDeepAnalysis(fenAfter, depth, onLive, conferir ? CONFERIR_MOVETIME : undefined);
        } else {
          bRes = await getAnalysis(fenBefore, depth);
          soAntes = pass > 0 && !vao.has(i + 1) && bastaAntes(m, bRes);
          aRes = await getAnalysis(fenAfter, soAntes ? prevDepth : depth);
        }
        m._motor = bRes.motor === 'lite' || aRes.motor === 'lite' ? 'lite' : 'full';
        if (dead()) return;
        if (trocou(bRes, aRes)) return recomecar();
        // Na passada profunda, as 3 linhas (lance único, peça pendurada)
        // vêm da passada mais funda que usou MultiPV 3 nesta posição.
        const aResLines = deep ? ((await (cache.get(`${fenAfter}@${prevDepth}`) || cache.get(`${fenAfter}@${PHASE2_DEPTHS[0]}`))) || aRes) : aRes;
        m.depthReached = Math.min(bRes.reachedDepth ?? depth, soAntes ? depth : aRes.reachedDepth ?? depth);
        if (deep && !conferir) m._deepRefined = true;

        const newBestEval  = bRes.evals[0] ?? m.bestEval;
        const newEvalAfter = aRes.evals[0] ?? m.evalAfter;

        // Check stability — se a avaliação mudou menos que o threshold, não refinar mais
        const change = Math.abs(MoveClassifier.epFromCp(newBestEval) - MoveClassifier.epFromCp(prevBestEval));
        const isStable = change < MoveClassifier.epFromCp(FIRME) - 0.5 && depth > PHASE1_DEPTH;

        // ── IMPORTANTE: evalBefore NÃO é sobrescrito aqui ──────────────────
        // evalBefore representa a eval da posição ANTES do lance (context de decisão),
        // usada para detectar posições decididas e classificar a dificuldade.
        // Só bestEval e evalAfter são refinados com profundidade maior.
        // FIX 5: Se é xeque-mate, não usar a eval "after" — manter como vitória máxima
        m.bestEval     = newBestEval;
        m.evalAfter    = m.isCheckmate ? 29999 : -(newEvalAfter);  // ← perspectiva do jogador
        const kJog2 = m.isCheckmate ? -1 : linhaDoLance(bRes, m.playedMoveUCI);
        if (kJog2 >= 0 && !(aRes.mateNs && aRes.mateNs[0] > 0)) m.evalAfter = bRes.evals[kJog2];
        m.bestMoveUCI  = bRes.bestMove ?? m.bestMoveUCI;
        const corr2 = melhorSemOLance(bRes, m.playedMoveUCI, !m.isCheckmate && !!(aRes.mateNs && aRes.mateNs[0] > 0));
        if (corr2) { m.bestEval = corr2.ev; m.bestMoveUCI = corr2.uci; }
        if (!deep) {
          const alt = primeirosLances(bRes);
          if (alt.length > 1) m.altUCI = alt;
          m.multiPVEvals = bRes.evals;
          m.mateNs       = bRes.mateNs || m.mateNs;
        } else if (bRes.mateNs) {
          m.mateNs = [bRes.mateNs[0], ...((m.mateNs || []).slice(1))];
        }
        // m.evalBefore mantém o valor original da Phase 1 — NÃO atualizar aqui

        // Material real capturável e mate, recalculados nesta profundidade
        m.immediateCaptureValue = computeImmediateCaptureValue(fenAfter, aRes.bestMove);
        { const pm = linhaCurta(bRes, corr2 ? 1 : 0), pd = linhaCurta(aRes) || linhaCurta(aResLines);
          if (pm) m.pvMelhor = pm; if (pd) m.pvDepois = pd; }
        m.perdaNaLinha = materialPerdidoNaLinha(fenAfter, (aRes.pvLines && aRes.pvLines[0]) || (aResLines.pvLines && aResLines.pvLines[0]));
        const opponentMateN2    = aRes.mateNs ? aRes.mateNs[0] : null;
        const opponentGetsMate2 = opponentMateN2 != null && opponentMateN2 > 0;
        const mateForMover2     = bRes.mateNs ? bRes.mateNs[0] : null;
        const capturedByMoverValue2 = m.playedMoveUCI
          ? pieceValueAtSquare(fenBefore, m.playedMoveUCI.slice(2, 4))
          : 0;
        const sacrificeValue2   = m.immediateCaptureValue - capturedByMoverValue2;
        const pieceIsHanging2   = isSquareHanging(fenAfter, m.playedMoveUCI, aResLines, capturedByMoverValue2);
        const sacrificeIsRecapturable2 = isRecapturable(fenAfter, aRes.bestMove, m.color === 'white');

        // Reclassify
        const isGameEndingDraw2 = (i === total - 1 && headers.Result === '1/2-1/2');
        const likelyStalemateOrDraw2 = isGameEndingDraw2 || (
          Math.abs(m.evalBefore) > 150 &&
          Math.abs(m.evalAfter) < 30 &&
          !moves[i].includes('+') && !moves[i].includes('#')
        );
        const newCls = MoveClassifier.classify({
          san:           moves[i],
          evalBefore:    m.evalBefore,
          evalAfter:     m.evalAfter,
          bestEval:      m.bestEval,
          bestMoveUCI:   m.bestMoveUCI,
          playedMoveUCI: m.playedMoveUCI,
          multiPVEvals:  m.multiPVEvals,
          isBook:        false,
          isWhite:       m.color === 'white',
          brilliantsUsed,
          moveIndex:     i,
          isStalemate:   likelyStalemateOrDraw2,
          isCheckmate:   m.isCheckmate,
          immediateCaptureValue: m.immediateCaptureValue,
          perdaNaLinha: m.perdaNaLinha,
          sacrificeValue: sacrificeValue2,
          pieceIsHanging: pieceIsHanging2,
          sacrificeIsRecapturable: sacrificeIsRecapturable2,
          mateForMover:  mateForMover2,
          opponentGetsMate: opponentGetsMate2,
          depth
        });

        // Só deixa de recalcular se a avaliação ficou parecida E o rótulo não
        // deu um salto grande desde a passada anterior. Na profundidade rasa
        // o motor às vezes ainda não enxerga o melhor lance (Partida da
        // Ópera, 15. Bxd7+ saía "chance perdida" na profundidade 8): um salto
        // assim (ex.: melhor lance ↔ erro) é sempre confirmado na profundidade
        // seguinte, para o resultado final não depender disso. Oscilações
        // pequenas (Excelente ↔ Boa) não contam — custariam muito tempo.
        const NIVEL_ROTULO = { book: 0, brilliant: 0, great: 0, 'best-move': 0, excellent: 1, good: 2, inaccuracy: 3, mistake: 4, miss: 4, blunder: 5 };
        const salto = Math.abs((NIVEL_ROTULO[newCls] ?? 0) - (NIVEL_ROTULO[m.classification] ?? 0));
        m._stable = isStable && salto <= 1;
        m._saltou = pass > 0 && salto > 1;
        m._grave = NIVEL_ROTULO[newCls] >= 4;
        m._calmo = !m._grave && !opponentGetsMate2 && sacrificeValue2 < 300 && !pieceIsHanging2;
        // Já se sabe se o lance vai para a próxima passada: entra na fila agora,
        // para nenhum motor ficar parado esperando esta acabar.
        if (pass + 1 < passadas.length && entra(m, pass + 1)) adiantarPassada(i, pass + 1);

        if (newCls !== m.classification) {
          m.classification = newCls;
          if (newCls === 'brilliant') brilliantsUsed++;
          atualizou(m);
        }

        progresso({
          phase: 2,
          done: ci + 1,
          total: toRefine.length,
          depth,
          ...passInfo,
          movesData: [...movesData]
        });
      }

      // ── Dispara evento explícito ao concluir cada depth ──────────
      // Isso garante que o trigger de insights progressivos funcione
      // mesmo quando muitos lances foram pulados por estabilidade.
      progresso({
        phase: 2,
        done: toRefine.length,
        total: toRefine.length,
        depth,
        ...passInfo,
        depthComplete: true,          // ← sinaliza fim de depth
        movesData: [...movesData]
      });
    }

    StockfishManager.segurarTroca(false);
    if (dead()) return;
    if (trocou()) return recomecar();
    if (onComplete) onComplete([...movesData]);
  }

  return {
    analyze, setCallbacks, abort, pieceValueAtSquare, computeImmediateCaptureValue, materialPerdidoNaLinha, linhaDoLance, melhorSemOLance,
    isSquareHanging, isRecapturable
  };
})();
