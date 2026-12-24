/* ==============================================================
   MODULE: opening-detector.js
   Builds a Trie from ECO data for O(k) prefix lookup (usado só para
   NOMEAR a abertura no banner — combinação exata de sequência de lances).

   Para decidir SE um lance é "livro" (isBookPosition), usa um segundo
   índice: um Set de POSIÇÕES (FEN normalizado), pré-calculado replicando
   cada linha do ECO_RAW via PGNParser.applyMove. Isso é tolerante a
   TRANSPOSIÇÕES — ex.: 1.d4 Nf6 2.Nf3 d5 chega na mesma posição que
   1.d4 d5 2.Nf3 Nf6, e a Trie (que só compara a sequência exata de
   lances) erraria isso; o Set de posições acerta.

   Depende de: js/data/eco-data.js (variável global ECO_RAW), pgn-parser.js
   ============================================================== */
const OpeningDetector = (() => {
  // Each trie node: { children: Map<san, node>, data: {eco,name,var}|null }
  let root = null;
  let bookPositions = null; // Set<string> de posições normalizadas (board+turn+castling)

  function _normKey(fen) {
    const parts = fen.split(' ');
    return parts[0] + ' ' + parts[1] + ' ' + parts[2]; // board+turn+castling, ignora ep/halfmove/fullmove
  }

  // Um lance por passo, para dar para montar aos poucos.
  function* _passos() {
    const set = new Set();
    set.add(_normKey(PGNParser.INITIAL_FEN));
    if (!root) montarTrie();
    // Pela árvore, cada sequência é jogada uma vez só (as linhas repetem muito o começo).
    const andar = function* (no, state) {
      for (const [san, filho] of no.children) {
        const next = PGNParser.applyMove(state, san);
        if (!next) continue; // linha de dados inconsistente — para aqui, não quebra o resto
        set.add(_normKey(PGNParser.boardToFen(next)));
        yield;
        yield* andar(filho, next);
      }
    };
    yield* andar(root, PGNParser.fenToBoard(PGNParser.INITIAL_FEN));
    bookPositions = set;
  }
  let passos = null;
  function _buildBookPositions() {   // já: termina de onde o preparo parou
    passos = passos || _passos();
    while (!passos.next().done);
  }
  // Com a página parada, monta em pedaços pequenos: assim o primeiro lance não espera.
  function preparar(folga) {
    if (bookPositions) return;
    passos = passos || _passos();
    const fim = performance.now() + 4;   // cabe num quadro mesmo a 120 por segundo
    while (folga.timeRemaining() > 1 && performance.now() < fim) if (passos.next().done) return;
    requestIdleCallback(preparar);
  }
  if (window.requestIdleCallback) addEventListener('load', () => setTimeout(() => requestIdleCallback(preparar), 1500));

  // Cada índice é montado só quando alguém precisa dele: montar os dois na
  // carga travava a página ~1 s no celular, mesmo sem ninguém consultar.
  function build() {
    if (!root) montarTrie();
    if (!bookPositions) _buildBookPositions();
  }

  function montarTrie() {
    root = { children: new Map(), data: null };
    for (const [movesStr, eco, name, variation] of ECO_RAW) {
      const moves = movesStr.split(' ');
      let node = root;
      for (const m of moves) {
        if (!node.children.has(m)) {
          node.children.set(m, { children: new Map(), data: null });
        }
        node = node.children.get(m);
      }
      // Store data at leaf (longest sequence wins by sort order)
      node.data = { eco, name, variation };
    }
  }

  /**
   * Verifica se uma posição (FEN) é conhecida em qualquer linha do banco
   * de aberturas, em qualquer ordem de lances que chegue nela.
   */
  function isBookPosition(fen) {
    if (!bookPositions) _buildBookPositions();
    return bookPositions.has(_normKey(fen));
  }

  /**
   * Detect opening from a list of SAN moves.
   * Returns the best (longest) match found.
   * @param {string[]} moves
   * @returns {{ eco, name, variation } | null}
   */
  function detect(moves) {
    if (!root) montarTrie();
    let node = root;
    let lastMatch = null;

    for (const m of moves) {
      // Strip annotations for lookup
      const clean = m.replace(/[+#!?]/g, '');
      if (!node.children.has(clean)) break;
      node = node.children.get(clean);
      if (node.data) lastMatch = node.data;
    }

    return lastMatch;
  }

  function getRootNode() { if (!root) montarTrie(); return root; }
  return { detect, build, getRootNode, isBookPosition };
})();
