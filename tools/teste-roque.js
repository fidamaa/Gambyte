// Direito de roque: só com o rei e a torre em casa. Rodar: node tools/teste-roque.js
const assert = require('assert'), fs = require('fs'), path = require('path');
const P = new Function(fs.readFileSync(path.join(__dirname, '../js/modules/pgn-parser.js'), 'utf8') + '\nreturn PGNParser;')();
const joga = (fen, ...uci) => uci.reduce((s, u) => P.applyMoveUCI(s, u), P.fenToBoard(fen));
const roque = s => P.boardToFen(s).split(' ')[2];
const T = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';

assert.equal(roque(joga(T)), 'KQkq');
assert.equal(roque(joga(T, 'a1a8')), 'Kk');            // torre captura torre: os dois lados perdem
assert.equal(roque(joga(T, 'e1g1')), 'kq');
assert.equal(roque(joga(T, 'e1e2')), 'kq');
assert.equal(roque(joga(T, 'h1h2')), 'Qkq');
assert.equal(roque(joga(T, 'h1h2', 'e8d8', 'h2h1')), 'Q');   // a torre volta, o direito não
assert.equal(roque(joga('r3k2r/1P6/8/8/8/8/8/4K3 w kq - 0 1', 'b7a8q')), 'k');   // promoção no canto
assert.equal(roque(P.fenToBoard('4k3/6p1/K7/8/8/8/p7/7q b q - 1 39')), '-');      // FEN já errado
assert.equal(P.applyMoveUCI(joga(T, 'a1a8', 'e8e7', 'a8h8', 'e7e8'), 'e1c1'), null);
// Pela notação, como no PGN: 5. Nxh8 captura a torre com o rei preto em casa.
const g = P.parsePGN('1. e4 e6 2. Nf3 f5 3. Ne5 fxe4 4. Nf7 a6 5. Nxh8 a5 *');
assert.equal(g.fensAfter.at(-1).split(' ')[2], 'KQq');
console.log('roque: ok');
