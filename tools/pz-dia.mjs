/* Puzzle do dia, já escolhido para os próximos 400 dias: js/data/pz-dia.js.
   Mesma escolha de js/pages/puzzles.js (puzzleDoDia): n = dias desde 1970 em
   UTC-3, faixa FAIXAS[n % 4], posição (n * 7919) % tamanho da lista.
   Cada dia: [id, casas depois do lance do adversário (1º campo do FEN), dificuldade, lado de quem resolve].
   Serve ao cartão da página inicial e às abas dos Puzzles, que precisam do
   puzzle na hora (sem esperar o arquivo da faixa) para não trocar texto no F5.
   Rodado pelo tools/build.mjs; sozinho: node tools/pz-dia.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { legais } from './regras.mjs';

export const FAIXAS = [18, 19, 20, 21];   // 1800 a 2199: igual em js/pages/puzzles.js
const DIAS = 400;

export function gerarPzDia(ROOT) {
  const dir = path.join(ROOT, 'js', 'data', 'puzzles');
  const fxs = FAIXAS.filter(f => fs.existsSync(path.join(dir, `f${f}.json`)));
  if (!fxs.length) return;
  const listas = Object.fromEntries(fxs.map(f => [f, JSON.parse(fs.readFileSync(path.join(dir, `f${f}.json`), 'utf8'))]));
  const ini = Math.floor((Date.now() - 3 * 36e5) / 864e5) - 1;
  const d = [];
  for (let n = ini; n < ini + DIAS; n++) {
    const l = listas[fxs[n % fxs.length]];
    const [id, fen, lances, r] = l[(n * 7919) % l.length];
    const u = lances.split(' ')[0];
    const depois = legais(fen).find(x => x.uci === u);
    if (!depois) throw new Error(`pz-dia: lance ilegal ${u} no puzzle ${id}`);
    d.push([id, depois.fen.split(' ')[0], r, depois.fen.split(' ')[1]]);
  }
  fs.writeFileSync(path.join(ROOT, 'js', 'data', 'pz-dia.js'),
    `/* Gerado por tools/pz-dia.mjs: puzzle do dia de cada dia, a partir do dia ${ini} (dias desde 1970 em UTC-3). */\nwindow.PZ_DIA={ini:${ini},d:${JSON.stringify(d)}};\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  gerarPzDia(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
}
