/* Confere o acervo grande de puzzles (js/data/puzzles-mais), gerado por
   tools/selecionar-puzzles.py --mais: cada lance no motor de regras do site,
   dificuldade na faixa certa, id na parte certa e sem repetir ninguém.
   node tools/conferir-puzzles.mjs   (~1 min, em 4 processos) */
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { legais } from './regras.mjs';

const ESTE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(ESTE), '..');
const DIR = path.join(ROOT, 'js', 'data', 'puzzles-mais'), N = 4;
const ler = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const arquivos = fs.readdirSync(DIR).sort();

if (process.argv[2]) {   // um dos processos: a parte dele dos arquivos
  let erros = 0;
  for (const a of arquivos.filter((_, i) => i % N === +process.argv[2])) {
    for (const [id, fen, lances] of ler(path.join(DIR, a))) {
      const m = lances.split(' ');
      let f = fen;
      for (const u of m) { const l = legais(f, u).find(x => x.uci === u); f = l && l.fen; if (!f) break; }
      if (!f || m.length % 2) { erros++; console.error(`${a} ${id}: lance ilegal ou sequência sem resposta`); }
    }
  }
  process.exit(erros ? 1 : 0);
}

const TEMAS = ['mate', 'garfo', 'cravada', 'espeto', 'descoberto', 'pecasolta', 'desvio', 'sacrificio', 'promocao', 'final', 'abertura'];
// a mesma conta da página: se uma mudar sem a outra, a conferência falha
const parteDe = new Function(`return ${/const parteDe = (.+);/.exec(fs.readFileSync(path.join(ROOT, 'js/modules/puzzles-acervo.js'), 'utf8'))[1]}`)();
const partes = {}, vistos = new Set(), erros = [];
for (const a of arquivos) { const fx = a.split('-')[0]; partes[fx] = (partes[fx] || 0) + 1; }
const reais = ler(path.join(ROOT, 'tools', 'puzzles-reais.json'));
for (const p of [...reais.treino, ...Object.values(reais.artigos).flat()]) vistos.add(p[0]);
let total = 0;
for (const a of arquivos) {
  const [fx, k] = a.replace('.json', '').split('-').map(Number);
  for (const [id, , , r, temas] of ler(path.join(DIR, a))) {
    total++;
    if (vistos.has(id)) erros.push(`${a} ${id}: repetido`);
    vistos.add(id);
    if (Math.floor(r / 100) !== fx || k !== parteDe(id, partes[fx])) erros.push(`${a} ${id}: arquivo errado`);
    if (!temas || temas.split(' ').some(t => !TEMAS.includes(t))) erros.push(`${a} ${id}: tema estranho "${temas}"`);
  }
}
erros.slice(0, 20).forEach(e => console.error(e));
const fim = await Promise.all(Array.from({ length: N }, (_, i) => new Promise(ok => fork(ESTE, [String(i)]).on('exit', ok))));
if (erros.length || fim.some(c => c !== 0)) { console.error('FALHOU'); process.exit(1); }
console.log(`${total} puzzles em ${arquivos.length} arquivos: tudo certo`);
