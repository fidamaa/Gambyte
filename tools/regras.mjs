/* Regras de xadrez para o gerador (tools/build.mjs): lances legais e
   conferência de mates, em cima do mesmo motor do analisador
   (js/modules/pgn-parser.js). Usado para conferir os puzzles. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PGNParser = new Function(
  fs.readFileSync(path.join(ROOT, 'js/modules/pgn-parser.js'), 'utf8') + '\nreturn PGNParser;')();

const CASAS = [];
for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) CASAS.push('abcdefgh'[c] + (8 - r));
const branca = p => p !== '' && p === p.toUpperCase();

export const completarFen = fen => (fen.trim().split(/\s+/).length === 4 ? fen.trim() + ' 0 1' : fen.trim());

/** Todos os lances legais de uma posição: [{ uci, san, fen }]. Com so (um UCI), só confere esse. */
export function legais(fen, so = '') {
  const st = PGNParser.fenToBoard(fen);
  const brancas = st.turn === 'w';
  const out = [];
  for (let i = 0; i < 64; i++) {
    const de = CASAS[i], p = st.board[i >> 3][i & 7];
    if (!p || branca(p) !== brancas || (so && !so.startsWith(de))) continue;
    const t = p.toUpperCase();
    for (let j = 0; j < 64; j++) {
      if (i === j || (so && so.slice(2, 4) !== CASAS[j])) continue;
      // filtro rápido pela geometria da peça (o motor confere o resto)
      const dx = Math.abs((i & 7) - (j & 7)), dy = Math.abs((i >> 3) - (j >> 3));
      if (t === 'N' && !(dx * dy === 2)) continue;
      if (t === 'B' && dx !== dy) continue;
      if (t === 'R' && dx && dy) continue;
      if (t === 'Q' && dx && dy && dx !== dy) continue;
      if (t === 'K' && (dy > 1 || dx > 2)) continue;
      if (t === 'P' && (dx > 1 || dy > 2 || (brancas ? j > i : j < i))) continue;
      const para = CASAS[j];
      const promove = p.toUpperCase() === 'P' && (para[1] === '8' || para[1] === '1');
      for (const pr of promove ? ['q', 'r', 'b', 'n'] : ['']) {
        const uci = de + para + pr;
        // roque: o rei não pode estar em xeque nem passar por casa atacada
        if (p.toUpperCase() === 'K' && Math.abs(i - j) === 2 && (i >> 3) === (j >> 3)) {
          if (PGNParser.isInCheck(st.board, brancas)) continue;
          const meio = CASAS[(i + j) / 2];
          if (PGNParser.isSquareAttacked(st.board, meio, !brancas)) continue;
        } else if (p.toUpperCase() === 'K' && Math.abs((i & 7) - (j & 7)) > 1) continue;
        let novo;
        try { novo = PGNParser.applyMoveUCI(st, uci); } catch (e) { novo = null; }
        if (!novo || PGNParser.isInCheck(novo.board, brancas)) continue;
        out.push({ uci, san: PGNParser.uciToSan(st, uci), fen: PGNParser.boardToFen(novo) });
      }
    }
  }
  return out;
}

export const emXeque = fen => { const st = PGNParser.fenToBoard(fen); return PGNParser.isInCheck(st.board, st.turn === 'w'); };
export const ehMate = fen => emXeque(fen) && legais(fen).length === 0;

/** O lado que joga dá mate em até n lances, contra qualquer defesa? */
export function mateEm(fen, n) {
  for (const m of legais(fen)) {
    if (ehMate(m.fen)) return true;
    if (n > 1) {
      const resp = legais(m.fen);
      if (resp.length && resp.every(r => mateEm(r.fen, n - 1))) return true;
    }
  }
  return false;
}

/** Lances que dão mate em até n (contra qualquer defesa). */
export function lancesDeMate(fen, n) {
  return legais(fen).filter(m => ehMate(m.fen) || (n > 1 && (() => {
    const resp = legais(m.fen);
    return resp.length > 0 && resp.every(r => mateEm(r.fen, n - 1));
  })()));
}

/** Um lance em SAN (como escrito no artigo) → o lance legal correspondente. */
export function acharSan(fen, san) {
  const limpo = s => s.replace(/[+#!?]/g, '');
  return legais(fen).find(m => limpo(m.san) === limpo(san)) || null;
}
