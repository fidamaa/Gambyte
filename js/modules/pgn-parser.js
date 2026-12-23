/* ==============================================================
   MODULE: pgn-parser.js
   Minimal FEN generator using pure JS chess logic. Implements a
   lightweight chess engine to generate FENs and parse PGN.
   ============================================================== */
const PGNParser = (() => {

  // Piece codes: uppercase = white, lowercase = black
  const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  function fenToBoard(fen) {
    const parts = fen.split(' ');
    const rows = parts[0].split('/');
    const board = [];
    for (let r = 0; r < 8; r++) {
      const row = [];
      for (const ch of rows[r]) {
        if (/\d/.test(ch)) {
          for (let i = 0; i < parseInt(ch); i++) row.push('');
        } else {
          row.push(ch);
        }
      }
      board.push(row);
    }
    return {
      board,
      turn: parts[1],
      castling: parts[2],
      ep: parts[3],
      half: parseInt(parts[4]),
      full: parseInt(parts[5])
    };
  }

  function boardToFen(state) {
    let fenParts = [];
    for (let r = 0; r < 8; r++) {
      let row = '';
      let empty = 0;
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (p === '') { empty++; }
        else { if (empty) { row += empty; empty = 0; } row += p; }
      }
      if (empty) row += empty;
      fenParts.push(row);
    }
    return [
      fenParts.join('/'),
      state.turn,
      state.castling || '-',
      state.ep || '-',
      state.half,
      state.full
    ].join(' ');
  }

  // Col/row helpers
  const colOf = sq => sq.charCodeAt(0) - 97;
  const rowOf = sq => 8 - parseInt(sq[1]);
  const sqOf  = (r, c) => String.fromCharCode(97 + c) + (8 - r);

  function pieceAt(board, sq) {
    return board[rowOf(sq)][colOf(sq)];
  }

  function setPiece(board, sq, piece) {
    board[rowOf(sq)][colOf(sq)] = piece;
  }

  function cloneBoard(board) {
    return board.map(r => [...r]);
  }

  /**
   * Apply a SAN move to a state and return new state.
   * Returns null if move cannot be parsed.
   */
  function applyMove(state, san) {
    const newState = {
      board: cloneBoard(state.board),
      turn: state.turn,
      castling: state.castling,
      ep: state.ep,
      half: state.half,
      full: state.full
    };

    const isWhite = state.turn === 'w';
    const myColor = isWhite ? (p => p === p.toUpperCase() && p !== '') : (p => p === p.toLowerCase() && p !== '');

    // Strip check/mate indicators
    const cleanSan = san.replace(/[+#!?]/g, '').trim();

    // Castling
    if (cleanSan === 'O-O' || cleanSan === '0-0') {
      const row = isWhite ? 7 : 0;
      setPiece(newState.board, sqOf(row, 4), '');
      setPiece(newState.board, sqOf(row, 7), '');
      setPiece(newState.board, sqOf(row, 6), isWhite ? 'K' : 'k');
      setPiece(newState.board, sqOf(row, 5), isWhite ? 'R' : 'r');
      newState.castling = newState.castling
        .replace(isWhite ? 'K' : 'k', '').replace(isWhite ? 'Q' : 'q', '') || '-';
      newState.ep = '-';
      newState.half++;
      if (!isWhite) newState.full++;
      newState.turn = isWhite ? 'b' : 'w';
      return newState;
    }

    if (cleanSan === 'O-O-O' || cleanSan === '0-0-0') {
      const row = isWhite ? 7 : 0;
      setPiece(newState.board, sqOf(row, 4), '');
      setPiece(newState.board, sqOf(row, 0), '');
      setPiece(newState.board, sqOf(row, 2), isWhite ? 'K' : 'k');
      setPiece(newState.board, sqOf(row, 3), isWhite ? 'R' : 'r');
      newState.castling = newState.castling
        .replace(isWhite ? 'K' : 'k', '').replace(isWhite ? 'Q' : 'q', '') || '-';
      newState.ep = '-';
      newState.half++;
      if (!isWhite) newState.full++;
      newState.turn = isWhite ? 'b' : 'w';
      return newState;
    }

    // Normal moves — parse SAN
    // Formats: e4, Nf3, exd5, Nxf3, Bxe5, Qd1e2, R1e2, Nb1c3, e8=Q, exd8=Q
    const promoMatch = cleanSan.match(/=([QRBN])$/);
    const promo = promoMatch ? promoMatch[1] : null;
    const sanBase = promo ? cleanSan.slice(0, -2) : cleanSan;

    // Extract destination square (last 2 chars that look like a square)
    const destMatch = sanBase.match(/([a-h][1-8])$/);
    if (!destMatch) return null;
    const dest = destMatch[1];
    let rest = sanBase.slice(0, -2);

    // Piece type
    let pieceType;
    let pieceCh;
    if (/^[NBRQK]/.test(rest)) {
      pieceType = rest[0];
      pieceCh = isWhite ? pieceType : pieceType.toLowerCase();
      rest = rest.slice(1);
    } else {
      pieceType = 'P';
      pieceCh = isWhite ? 'P' : 'p';
    }

    // Capture indicator
    const isCapture = rest.includes('x');
    rest = rest.replace('x', '');

    // Disambiguation
    let disambigFile = null, disambigRank = null;
    for (const ch of rest) {
      if (/[a-h]/.test(ch)) disambigFile = ch;
      if (/[1-8]/.test(ch)) disambigRank = ch;
    }

    // Find source square
    const destR = rowOf(dest), destC = colOf(dest);
    let sourceSquare = null;

    const candidateSources = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (newState.board[r][c] === pieceCh) {
          candidateSources.push(sqOf(r, c));
        }
      }
    }

    const alcancam = candidateSources.filter(src =>
      (!disambigFile || src[0] === disambigFile) &&
      (!disambigRank || src[1] === disambigRank) &&
      canPieceReach(newState.board, src, dest, pieceType, isWhite, state.ep));
    // Mais de uma peça chega lá: a que está cravada (deixaria o rei em
    // xeque) não pode ir — o PGN padrão não desambigua esse caso.
    const legais = alcancam.length > 1
      ? alcancam.filter(src => _reiFicaSeguro(newState.board, src, dest, isWhite, state.ep, pieceType))
      : alcancam;
    sourceSquare = legais[0] || alcancam[0] || null;

    if (!sourceSquare) return null;

    // Handle en passant capture
    if (pieceType === 'P' && dest === state.ep && state.ep !== '-') {
      const capturedPawnRow = isWhite ? destR + 1 : destR - 1;
      setPiece(newState.board, sqOf(capturedPawnRow, destC), '');
    }

    // Move piece
    const movingPiece = pieceAt(newState.board, sourceSquare);
    setPiece(newState.board, sourceSquare, '');
    setPiece(newState.board, dest, promo ? (isWhite ? promo : promo.toLowerCase()) : movingPiece);

    // Update en passant
    newState.ep = '-';
    if (pieceType === 'P' && Math.abs(rowOf(sourceSquare) - destR) === 2) {
      const epRow = isWhite ? destR + 1 : destR - 1;
      newState.ep = sqOf(epRow, destC);
    }

    // Update castling rights
    if (pieceType === 'K') {
      newState.castling = newState.castling
        .replace(isWhite ? 'K' : 'k', '').replace(isWhite ? 'Q' : 'q', '') || '-';
    }
    if (pieceType === 'R') {
      if (sourceSquare === 'a1') newState.castling = newState.castling.replace('Q', '') || '-';
      if (sourceSquare === 'h1') newState.castling = newState.castling.replace('K', '') || '-';
      if (sourceSquare === 'a8') newState.castling = newState.castling.replace('q', '') || '-';
      if (sourceSquare === 'h8') newState.castling = newState.castling.replace('k', '') || '-';
    }

    // Half-move clock
    if (pieceType === 'P' || isCapture) newState.half = 0;
    else newState.half++;

    if (!isWhite) newState.full++;
    newState.turn = isWhite ? 'b' : 'w';

    return newState;
  }

  function canPieceReach(board, src, dest, type, isWhite, ep) {
    const sr = rowOf(src), sc = colOf(src);
    const dr = rowOf(dest), dc = colOf(dest);
    const dr_ = dr - sr, dc_ = dc - sc;

    const targetPiece = board[dr][dc];
    const isOccupiedByOwn = targetPiece !== '' &&
      (isWhite ? targetPiece === targetPiece.toUpperCase() : targetPiece === targetPiece.toLowerCase());
    if (isOccupiedByOwn) return false;

    switch (type) {
      case 'P': {
        const dir = isWhite ? -1 : 1;
        if (dc === sc) {
          // Forward
          if (dr_ === dir && targetPiece === '') return true;
          if (dr_ === 2 * dir && sc === sc && targetPiece === '' &&
              board[sr + dir][sc] === '' && (isWhite ? sr === 6 : sr === 1)) return true;
        } else if (Math.abs(dc_) === 1 && dr_ === dir) {
          // Diagonal capture
          if (targetPiece !== '' && !isOccupiedByOwn) return true;
          if (dest === ep && ep !== '-') return true;
        }
        return false;
      }
      case 'N':
        return (Math.abs(dr_) === 2 && Math.abs(dc_) === 1) || (Math.abs(dr_) === 1 && Math.abs(dc_) === 2);
      case 'B':
        if (Math.abs(dr_) !== Math.abs(dc_) || dr_ === 0) return false;
        return isPathClear(board, sr, sc, dr, dc, Math.sign(dr_), Math.sign(dc_));
      case 'R':
        if (dr_ !== 0 && dc_ !== 0) return false;
        return isPathClear(board, sr, sc, dr, dc, Math.sign(dr_), Math.sign(dc_));
      case 'Q':
        if (dr_ !== 0 && dc_ !== 0 && Math.abs(dr_) !== Math.abs(dc_)) return false;
        return isPathClear(board, sr, sc, dr, dc, Math.sign(dr_), Math.sign(dc_));
      case 'K':
        return Math.abs(dr_) <= 1 && Math.abs(dc_) <= 1 && (dr_ !== 0 || dc_ !== 0);
      default:
        return false;
    }
  }

  function isPathClear(board, sr, sc, dr, dc, rd, cd) {
    let r = sr + rd, c = sc + cd;
    while (r !== dr || c !== dc) {
      if (board[r][c] !== '') return false;
      r += rd; c += cd;
    }
    return true;
  }

  // ── Detecção de xeque (usada pelo Modo Livre para não permitir que o
  //    próprio rei fique/permaneça em xeque — ver free-play.js) ─────────
  function findKing(board, isWhite) {
    const target = isWhite ? 'K' : 'k';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === target) return sqOf(r, c);
      }
    }
    return null;
  }

  // A casa `sq` está sob ataque de alguma peça da cor `byWhite`?
  function isSquareAttacked(board, sq, byWhite) {
    const r = rowOf(sq), c = colOf(sq);

    // Peões: um peão de `byWhite` ataca na diagonal "à frente" dele —
    // então, visto de `sq`, o peão atacante está uma linha "atrás".
    const pawnRow = r + (byWhite ? 1 : -1);
    for (const dc of [-1, 1]) {
      const pc = c + dc;
      if (pawnRow >= 0 && pawnRow < 8 && pc >= 0 && pc < 8 &&
          board[pawnRow][pc] === (byWhite ? 'P' : 'p')) return true;
    }

    // Cavalo
    const knightDeltas = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of knightDeltas) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 &&
          board[nr][nc] === (byWhite ? 'N' : 'n')) return true;
    }

    // Rei (casas adjacentes)
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 &&
            board[nr][nc] === (byWhite ? 'K' : 'k')) return true;
      }
    }

    // Peças deslizantes: torre/dama (ortogonal), bispo/dama (diagonal)
    const orth = [[-1,0],[1,0],[0,-1],[0,1]];
    const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for (const [dr, dc] of orth) {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr][nc];
        if (p) {
          if (p === (byWhite ? 'R' : 'r') || p === (byWhite ? 'Q' : 'q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    for (const [dr, dc] of diag) {
      let nr = r + dr, nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr][nc];
        if (p) {
          if (p === (byWhite ? 'B' : 'b') || p === (byWhite ? 'Q' : 'q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }

    return false;
  }

  // O rei da cor `isWhiteKing` está em xeque nesta posição?
  function isInCheck(board, isWhiteKing) {
    const kingSq = findKing(board, isWhiteKing);
    if (!kingSq) return false;
    return isSquareAttacked(board, kingSq, !isWhiteKing);
  }

  /**
   * Parse PGN headers and move list
   */
  function parsePGN(pgn) {
    const headers = {};
    const headerRegex = /\[(\w+)\s+"([^"]*)"\]/g;
    let m;
    while ((m = headerRegex.exec(pgn)) !== null) {
      headers[m[1]] = m[2];
    }

    // Step 1: remove every [...] header line (line by line, safe for all JS engines)
    let movesText = pgn.split('\n')
      .filter(line => !line.trimStart().startsWith('['))
      .join('\n');

    const clocks = relogios(movesText);

    // Step 2: remove inline comments, variations, NAGs, move numbers, results
    movesText = movesText.replace(/\{[^}]*\}/g, '');      // {comments}
    movesText = movesText.replace(/\([^)]*\)/g, '');      // (variations)
    movesText = movesText.replace(/\$\d+/g, '');          // $NAG
    movesText = movesText.replace(/\d+\.\.\./g, ' ');     // 1...
    movesText = movesText.replace(/\d+\./g, ' ');         // 1.
    movesText = movesText.replace(/1-0|0-1|1\/2-1\/2|\*/g, ''); // results
    movesText = movesText.trim();

    // Step 3: keep only valid SAN tokens — rejects URLs, words, stray garbage.
    // Um "lance" com casa que não existe (Ke9) não some calado: a leitura para ali.
    const tokens = movesText.split(/\s+/);
    const ruim = tokens.findIndex(s => /^([KQRBN][a-h0-9x]{2,5}|[a-h](x[a-h])?\d(=?[QRBN])?)[+#?!]*$/.test(s) && !SAN_OK.test(s));
    const sanList = (ruim < 0 ? tokens : tokens.slice(0, ruim)).filter(s => SAN_OK.test(s));
    let parou = ruim < 0 ? null : tokens[ruim];

    // Generate FENs
    let state = fenToBoard(INITIAL_FEN);
    const positions = [];
    const fensBefore = [];

    positions.push(boardToFen(state)); // initial

    for (let i = 0; i < sanList.length; i++) {
      fensBefore.push(boardToFen(state));
      const nextState = applyMove(state, sanList[i]);
      if (!nextState) {
        console.warn(`Could not apply move: ${sanList[i]} at position ${i}`);
        parou = sanList[i];
        fensBefore.pop(); // remove a entrada "antes" órfã do lance que falhou,
                           // senão fensAfter fica mais curto que moves/fensBefore
        break;
      }
      state = nextState;
      positions.push(boardToFen(state));
    }

    // Build move squares for board highlighting
    const moveSquares = [];
    for (let idx = 0; idx < fensBefore.length; idx++) {
      moveSquares.push(_detectMoveSquares(fensBefore[idx], positions[idx + 1]));
    }

    return {
      headers,
      parou: parou && { lance: parou, texto: `A leitura do PGN parou no lance ${Math.floor(fensBefore.length / 2) + 1} (${parou}), que não é válido. Analisado só o que veio antes.` },
      moves: sanList.slice(0, fensBefore.length),
      fensBefore,
      fensAfter: positions.slice(1, fensBefore.length + 1),
      moveSquares,
      // segundos no relógio de quem jogou, depois de cada lance ({[%clk 0:02:59.9]}); null sem relógio
      clocks: clocks.length ? sanList.slice(0, fensBefore.length).map((_, i) => clocks[i] ?? null) : null
    };
  }

  // Relógio de cada lance, pelos comentários [%clk h:mm:ss] do Chess.com e do Lichess.
  const SAN_OK = /^([NBRQK][a-h]?[1-8]?x?[a-h][1-8]|[a-h][1-8]?x?[a-h][1-8]|[a-h][1-8]|O-O-O|O-O|0-0-0|0-0)[+#=a-hNBRQ1-8?!]*$/;
  function relogios(texto) {
    const out = [];
    let n = 0, prof = 0;
    for (const tk of String(texto).match(/\{[^}]*\}|[()]|[^\s{}()]+/g) || []) {
      if (tk === '(') { prof++; continue; }
      if (tk === ')') { prof = Math.max(0, prof - 1); continue; }
      if (prof) continue;
      if (tk[0] === '{') {
        const m = tk.match(/%clk\s+(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)/);
        if (m && n) out[n - 1] = +m[1] * 3600 + +m[2] * 60 + +m[3];
        continue;
      }
      if (SAN_OK.test(tk.replace(/^\d+\.+/, ''))) n++;
    }
    return out;
  }

  // Detect squares that changed between two FENs (for move highlighting)
  //
  // FIX: uma casa que teve uma peça CAPTURADA (ocupada antes, ocupada por
  // peça diferente depois) é o DESTINO do lance, nunca a origem — mas a
  // versão antiga jogava essa casa em `removed` também, e como `fromEntry`
  // pegava `removed[0]` (ordem de varredura do tabuleiro, não ordem
  // cronológica do lance), em capturas onde a casa de destino ficava numa
  // fileira varrida antes da casa de origem, `from` virava igual a `to`
  // por engano — animação com distância zero (parece "pular") e o
  // destaque azul aparecendo na casa errada.
  function _detectMoveSquares(fenBefore, fenAfter) {
    if (!fenBefore || !fenAfter) return { from: null, to: null };
    const b1 = fenBefore.split(' ')[0].split('/');
    const b2 = fenAfter.split(' ')[0].split('/');
    const removed = [], added = [];
    for (let r = 0; r < 8; r++) {
      const row1 = [], row2 = [];
      for (const ch of b1[r]) { if (/\d/.test(ch)) for (let i=0;i<parseInt(ch);i++) row1.push(''); else row1.push(ch); }
      for (const ch of b2[r]) { if (/\d/.test(ch)) for (let i=0;i<parseInt(ch);i++) row2.push(''); else row2.push(ch); }
      for (let col = 0; col < 8; col++) {
        const sq = String.fromCharCode(97+col)+(8-r);
        const p1 = row1[col], p2 = row2[col];
        if (p1 && !p2) removed.push({ sq, piece: p1 });        // casa esvaziada → candidata a ORIGEM
        else if (!p1 && p2) added.push({ sq, piece: p2 });     // casa preenchida → candidata a DESTINO
        else if (p1 && p2 && p1 !== p2) added.push({ sq, piece: p2 }); // peça capturada → SÓ destino
      }
    }
    // Roque: rei e torre se movem juntos. Prefere o Rei como "from"/"to".
    const isKingPiece = p => p === 'K' || p === 'k';
    let toEntry   = added.find(e => isKingPiece(e.piece))   || added[0];
    // En passant: DUAS casas esvaziam (a origem do peão e a casa do peão
    // capturado, que não é a casa de destino). Desempata preferindo a
    // origem cujo tipo/cor de peça bate com a peça que chegou no destino.
    let fromEntry = removed.find(e => isKingPiece(e.piece)) ||
                    (toEntry && removed.find(e => e.piece === toEntry.piece)) ||
                    removed[0];
    return { from: fromEntry?.sq || null, to: toEntry?.sq || null };
  }

  // applyMoveUCI: apply a move given as UCI string (e2e4, e7e8q) to a board state.
  // Moves the piece directly from→to without going through SAN disambiguation,
  // so it always moves exactly the piece on 'from' — never ambiguous.
  function applyMoveUCI(state, uci) {
    const from  = uci.slice(0, 2);
    const to    = uci.slice(2, 4);
    const promo = uci[4] ? uci[4].toUpperCase() : null;

    const piece = pieceAt(state.board, from);
    if (!piece) return null;

    const isWhite     = state.turn === 'w';
    const isWhitePiece = piece === piece.toUpperCase();
    // Must be the side to move
    if (isWhite !== isWhitePiece) return null;

    const pieceLetter = piece.toUpperCase();
    const destPiece   = pieceAt(state.board, to);
    const isCapture   = !!destPiece || (pieceLetter === 'P' && from[0] !== to[0]);

    const newState = {
      board:    cloneBoard(state.board),
      turn:     state.turn,
      castling: state.castling,
      ep:       state.ep,
      half:     state.half,
      full:     state.full
    };

    // ── Castling ──────────────────────────────────────────────────
    if (pieceLetter === 'K' && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
      const row    = isWhite ? 7 : 0;
      const isKS   = to[0] === 'g';   // kingside

      // Check castling rights
      const rightNeeded = isWhite ? (isKS ? 'K' : 'Q') : (isKS ? 'k' : 'q');
      if (!state.castling.includes(rightNeeded)) return null;

      // Check path is clear between king and rook
      const rookFromCol = isKS ? 7 : 0;
      const minCol = Math.min(4, rookFromCol) + 1;
      const maxCol = Math.max(4, rookFromCol);
      for (let c = minCol; c < maxCol; c++) {
        if (newState.board[row][c] !== '') return null;
      }

      const rookFrom = isKS ? sqOf(row, 7) : sqOf(row, 0);
      const rookTo   = isKS ? sqOf(row, 5) : sqOf(row, 3);
      setPiece(newState.board, from, '');
      setPiece(newState.board, to, piece);
      setPiece(newState.board, rookFrom, '');
      setPiece(newState.board, rookTo, isWhite ? 'R' : 'r');
      newState.castling = newState.castling
        .replace(isWhite ? 'K' : 'k', '').replace(isWhite ? 'Q' : 'q', '') || '-';
      newState.ep = '-';
      newState.half++;
      if (!isWhite) newState.full++;
      newState.turn = isWhite ? 'b' : 'w';
      return newState;
    }

    // ── Validate move legality using canPieceReach ─────────────────
    // This prevents pawns/pieces from moving to illegal squares
    const epForCheck = state.ep || '-';
    if (!canPieceReach(newState.board, from, to, pieceLetter, isWhite, epForCheck)) {
      // Special case: allow en-passant captures that canPieceReach handles via ep param
      // If it already returned false, the move is truly illegal
      return null;
    }

    // ── En passant ─────────────────────────────────────────────────
    if (pieceLetter === 'P' && to === state.ep && state.ep !== '-') {
      const capturedRow = isWhite ? rowOf(to) + 1 : rowOf(to) - 1;
      setPiece(newState.board, sqOf(capturedRow, colOf(to)), '');
    }

    // ── Move piece ─────────────────────────────────────────────────
    const promotedPiece = promo
      ? (isWhite ? promo : promo.toLowerCase())
      : piece;
    setPiece(newState.board, from, '');
    setPiece(newState.board, to, promotedPiece);

    // ── Update EP square ───────────────────────────────────────────
    newState.ep = '-';
    if (pieceLetter === 'P' && Math.abs(rowOf(from) - rowOf(to)) === 2) {
      const epRow = isWhite ? rowOf(to) + 1 : rowOf(to) - 1;
      newState.ep = sqOf(epRow, colOf(to));
    }

    // ── Update castling rights ─────────────────────────────────────
    if (pieceLetter === 'K') {
      newState.castling = newState.castling
        .replace(isWhite ? 'K' : 'k', '').replace(isWhite ? 'Q' : 'q', '') || '-';
    }
    if (pieceLetter === 'R') {
      if (from === 'a1') newState.castling = newState.castling.replace('Q', '') || '-';
      if (from === 'h1') newState.castling = newState.castling.replace('K', '') || '-';
      if (from === 'a8') newState.castling = newState.castling.replace('q', '') || '-';
      if (from === 'h8') newState.castling = newState.castling.replace('k', '') || '-';
    }

    // ── Clocks ─────────────────────────────────────────────────────
    if (pieceLetter === 'P' || isCapture) newState.half = 0;
    else newState.half++;
    if (!isWhite) newState.full++;
    newState.turn = isWhite ? 'b' : 'w';

    return newState;
  }

  // O lance de `src` para `dest` deixa o próprio rei fora de xeque?
  function _reiFicaSeguro(board, src, dest, isWhite, ep, type) {
    const b = cloneBoard(board);
    const p = pieceAt(b, src);
    if (type === 'P' && ep && ep !== '-' && dest === ep && src[0] !== dest[0] && !pieceAt(b, dest)) {
      setPiece(b, sqOf(rowOf(dest) + (isWhite ? 1 : -1), colOf(dest)), '');
    }
    setPiece(b, src, '');
    setPiece(b, dest, p);
    return !isInCheck(b, isWhite);
  }

  // O lado que joga em `state` tem algum lance legal? (para saber se é mate)
  function _temLanceLegal(state) {
    const isWhite = state.turn === 'w';
    const ep = state.ep || '-';
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p || (p === p.toUpperCase()) !== isWhite) continue;
      const src = sqOf(r, c), type = p.toUpperCase();
      for (let r2 = 0; r2 < 8; r2++) for (let c2 = 0; c2 < 8; c2++) {
        const dest = sqOf(r2, c2);
        if (dest === src) continue;
        if (canPieceReach(state.board, src, dest, type, isWhite, ep) &&
            _reiFicaSeguro(state.board, src, dest, isWhite, ep, type)) return true;
      }
    }
    return false;
  }

  // uciToSan: lance UCI → SAN padrão (com desambiguação, xeque e mate),
  // para o PGN exportado abrir certo em qualquer site.
  function uciToSan(state, uci) {
    const from = uci.slice(0, 2);
    const to   = uci.slice(2, 4);
    const promo = uci[4];
    const piece = pieceAt(state.board, from);
    if (!piece) return uci;
    const isWhite     = piece === piece.toUpperCase();
    const pieceLetter = piece.toUpperCase();
    const destPiece   = pieceAt(state.board, to);
    const isCapture   = !!destPiece || (pieceLetter === 'P' && from[0] !== to[0]);

    let s;
    if (pieceLetter === 'K' && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
      s = to[0] === 'g' ? 'O-O' : 'O-O-O';
    } else if (pieceLetter === 'P') {
      s = (isCapture ? from[0] + 'x' : '') + to;
      if (promo) s += '=' + promo.toUpperCase();
    } else {
      // Outra peça igual que também pode ir para a mesma casa?
      let desamb = '';
      if (pieceLetter !== 'K') {
        const ep = state.ep || '-';
        const rivais = [];
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          const sq = sqOf(r, c);
          if (sq === from || state.board[r][c] !== piece) continue;
          if (canPieceReach(state.board, sq, to, pieceLetter, isWhite, ep) &&
              _reiFicaSeguro(state.board, sq, to, isWhite, ep, pieceLetter)) rivais.push(sq);
        }
        if (rivais.length) {
          if (!rivais.some(sq => sq[0] === from[0])) desamb = from[0];
          else if (!rivais.some(sq => sq[1] === from[1])) desamb = from[1];
          else desamb = from;
        }
      }
      s = pieceLetter + desamb + (isCapture ? 'x' : '') + to;
    }

    try {
      const depois = applyMoveUCI(state, uci);
      if (depois && isInCheck(depois.board, !isWhite)) s += _temLanceLegal(depois) ? '+' : '#';
    } catch (e) { /* só a marca de xeque fica de fora */ }
    return s;
  }

  // Lance digitado ("e4", "Nf3", "Cf3" em português, "O-O", "e2e4") → o UCI
  // da lista de lances legais `legais` (UCI) da posição `fen`, ou null.
  function lanceDoTexto(txt, fen, legais) {
    const limpo = s => String(s).replace(/[\s+#!?x=:\-]/g, '').replace(/e\.?p\.?$/i, '').replace(/0/g, 'O');
    const alvo = limpo(txt);
    if (!alvo || !legais || !legais.length) return null;
    const st = fenToBoard(fen);
    const sans = legais.map(u => [u, limpo(uciToSan(st, u) || u)]);
    const cands = [alvo, /^[nrqk]/.test(alvo) ? alvo[0].toUpperCase() + alvo.slice(1) : null,
      alvo.replace(/[CTDR]/g, c => ({ C: 'N', T: 'R', D: 'Q', R: 'K' })[c])].filter(Boolean);
    for (const a of cands) {
      const achou = sans.find(([u, san]) => u === a.toLowerCase() || san === a);
      if (achou) return achou[0];
    }
    const dama = sans.find(([, san]) => san === alvo + 'Q');   // promoção sem a peça: dama
    return dama ? dama[0] : null;
  }

  return {
    lanceDoTexto,
    parsePGN, INITIAL_FEN, fenToBoard, boardToFen, applyMove, applyMoveUCI, uciToSan,
    findKing, isSquareAttacked, isInCheck, temLanceLegal: _temLanceLegal
  };
})();
