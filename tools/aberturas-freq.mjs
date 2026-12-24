/* Conta, nas partidas do banco (/partidas, jogadores 2200+), o que o adversário
   respondeu em cada bifurcação do Treino de aberturas → tools/aberturas-freq.json.
   Uso: node tools/aberturas-freq.mjs   (depois de mudar linhas ou de entrar mês novo) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGNParser } from './regras.mjs';
import { arvores, posicao } from './aberturas-arvore.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BANCO = path.join(RAIZ, 'banco');
const conta = {};
let fundo = 0;
for (const a of arvores()) for (const n of a.nos.values()) if (n.filhos.length > 1) { conta[posicao(n.fen)] = {}; fundo = Math.max(fundo, n.k + 1); }

let jogos = 0;
for (const mes of fs.readdirSync(BANCO).filter(d => /^\d{4}-\d{2}$/.test(d))) for (const arq of fs.readdirSync(path.join(BANCO, mes))) {
  for (const linha of fs.readFileSync(path.join(BANCO, mes, arq), 'utf8').split('\n')) {
    const sans = linha.trim().split(/\s+/).slice(0, fundo);
    if (sans.length < 4) continue;
    jogos++;
    let st = PGNParser.fenToBoard(PGNParser.INITIAL_FEN);
    for (const s of sans) {
      const c = conta[posicao(PGNParser.boardToFen(st))], san = s.replace(/[+#?!]/g, '');
      if (c) c[san] = (c[san] || 0) + 1;
      st = PGNParser.applyMove(st, s);
      if (!st) break;
    }
  }
}
fs.writeFileSync(path.join(RAIZ, 'tools/aberturas-freq.json'), JSON.stringify({ jogos, pos: conta }).replace(/\},/g, '},\n') + '\n');
console.log(jogos, 'partidas,', Object.keys(conta).length, 'bifurcações');
