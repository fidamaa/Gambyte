#!/usr/bin/env node
/* ==============================================================
   Gerador da seção "Aprender" do Gambyte.

   Uso (na raiz do projeto):   node tools/build.mjs

   Lê os artigos em tools/artigos/*.html (um fragmento por artigo, com
   uma linha <!--meta {...}--> no topo) e gera:
     - aprender/<slug>.html      página completa de cada artigo
     - aprender/index.html       índice com todos os artigos
     - js/data/sample-games.js   partidas de exemplo usadas na página inicial
     - sitemap.xml               todas as páginas públicas

   Todo diagrama e toda sequência de lances são conferidos com o mesmo
   motor de regras do analisador (js/modules/pgn-parser.js): lance
   ilegal, xeque ou mate anotado errado interrompem o build com erro.
   Não edite os arquivos de aprender/ à mão — edite o fragmento e rode
   o build de novo.
   ============================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { legais, ehMate, lancesDeMate, acharSan, completarFen } from './regras.mjs';
import { ABERTURAS } from './aberturas.mjs';
import { arvores, posicao } from './aberturas-arvore.mjs';
import { AULAS } from './aula-basica.mjs';
import { RAPIDAS } from './aulas-rapidas.mjs';
import { gerarPzDia } from './pz-dia.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC  = path.join(ROOT, 'tools', 'artigos');
const OUT  = path.join(ROOT, 'aprender');
const SITE = 'https://gambyte.com.br';
const HOJE = new Date().toISOString().slice(0, 10);

/* Datas reais pelo histórico do Git: publicação = primeiro commit do artigo
   (no fragmento ou na página gerada), atualização = último commit que mudou o
   texto do fragmento. Um fragmento com mudança ainda não commitada conta como
   atualizado hoje; um artigo fora do Git conta como publicado hoje. */
const git = args => { try { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
// mudança de verdade no texto: só fim de linha (CRLF/LF) não conta; arquivo fora do Git conta
const mudou = arq => git(['status', '--porcelain', '--', arq]) !== '' && (git(['diff', '--name-only', '--', arq]) !== '' || git(['ls-files', '--', arq]) === '');
function datasGit(arq) {
  const fonte = `tools/artigos/${arq}`;
  const criadas = git(['log', '--diff-filter=A', '--format=%ad', '--date=short', '--', fonte, `aprender/${arq}`]).split('\n').filter(Boolean).sort();
  const publicado = criadas[0] || HOJE;
  const pendente = mudou(fonte);
  const atualizado = pendente ? HOJE : (git(['log', '-1', '--format=%ad', '--date=short', '--', fonte]) || publicado);
  return { publicado, atualizado: atualizado < publicado ? publicado : atualizado };
}
const ultimaData = arq => mudou(arq) ? HOJE
  : git(['log', '-1', '--format=%ad', '--date=short', '--', arq]) || HOJE;
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const dataExtenso = iso => { const [a, m, d] = iso.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };

const PGNParser = new Function(
  fs.readFileSync(path.join(ROOT, 'js/modules/pgn-parser.js'), 'utf8') + '\nreturn PGNParser;')();

const CATEGORIAS = [
  ['fundamentos', 'Fundamentos',         'Notação, valor das peças e os princípios que sustentam todo o resto.'],
  ['tatica',      'Tática',              'Os temas que decidem a maioria das partidas entre amadores.'],
  ['atencao',     'Atenção e cálculo',   'Peças soltas, ameaças do adversário, lances candidatos e a verificação antes de soltar a peça.'],
  ['finais',      'Finais',              'Posições com poucas peças em que a técnica vale mais que o cálculo.'],
  ['estrategia',  'Estratégia e estudo', 'Planos no meio-jogo, estrutura de peões, converter a vantagem, relógio e como treinar com as próprias partidas.'],
  ['defesa',      'Defesa e segurança do rei', 'Abrigo do rei, como ver o ataque chegando e como resistir quando a posição piora.'],
  ['aberturas',   'Aberturas',           'Ideias e planos das aberturas mais jogadas, sem decoreba de variantes.'],
  ['partidas',    'Partidas comentadas', 'Partidas clássicas explicadas lance a lance para abrir no analisador.'],
  ['gambyte',     'Por dentro do Gambyte', 'Como a ferramenta calcula o que mostra na tela.'],
];

/* Trilha por nível: a ordem dos guias dentro de cada nível é a ordem de
   estudo sugerida (Anterior/Próximo seguem esta ordem). "consulta" são os
   guias de referência, fora da trilha. */
const NIVEIS = [
  ['iniciante', 'Iniciante', 'As regras do jogo em notação, o valor das peças, os primeiros lances e as táticas que mais decidem partidas.',
    ['notacao-algebrica', 'valor-das-pecas', 'principios-de-abertura', 'pecas-indefesas', 'lances-candidatos', 'garfo', 'padroes-de-mate', 'mates-basicos', 'abertura-italiana', 'abertura-escocesa', 'defesa-escandinava', 'defesa-philidor', 'defesa-petrov', 'abertura-vienense', 'partida-da-opera']],
  ['intermediario', 'Intermediário', 'Táticas mais finas, os primeiros finais teóricos, aberturas com plano e o uso do relógio.',
    ['cravada-e-espeto', 'ataque-descoberto', 'desvio-e-sobrecarga', 'seguranca-do-rei', 'finais-de-rei-e-peao', 'converter-vantagem', 'abertura-espanhola', 'gambito-da-dama', 'sistema-londres', 'defesa-siciliana', 'defesa-francesa', 'defesa-caro-kann', 'contra-a-siciliana', 'defesa-india-do-rei', 'defesa-pirc', 'gambito-do-rei', 'gestao-do-tempo']],
  ['avancado', 'Avançado', 'Finais de torre, estrutura de peões, uma partida de ataque clássica e um método para estudar os próprios jogos.',
    ['finais-de-torre', 'estrutura-de-peoes', 'plano-no-meio-jogo', 'defender-posicoes-piores', 'partida-imortal', 'como-estudar-suas-partidas']],
  ['consulta', 'Consulta', 'Guias de referência para consultar quando precisar.',
    ['glossario', 'exportar-pgn', 'como-o-gambyte-classifica']],
];
const nivelDe = slug => NIVEIS.find(n => n[3].includes(slug));

const erros = [];
const falha = (arq, msg) => erros.push(`${arq}: ${msg}`);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ── Regras: geração de lances para conferir xeque e mate ───────── */
const ehBranca = p => p !== '' && p === p.toUpperCase();
function temLanceLegal(state) {
  const brancas = state.turn === 'w', b = state.board;
  const tenta = (r, c, r2, c2) => {
    if (r2 < 0 || r2 > 7 || c2 < 0 || c2 > 7) return false;
    const alvo = b[r2][c2];
    if (alvo !== '' && ehBranca(alvo) === brancas) return false;
    const nb = b.map(l => l.slice());
    nb[r2][c2] = nb[r][c]; nb[r][c] = '';
    return !PGNParser.isInCheck(nb, brancas);
  };
  const raio = (r, c, dirs) => {
    for (const [dr, dc] of dirs) {
      let r2 = r + dr, c2 = c + dc;
      while (r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8) {
        if (tenta(r, c, r2, c2)) return true;
        if (b[r2][c2] !== '') break;
        r2 += dr; c2 += dc;
      }
    }
    return false;
  };
  const DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]], RETA = [[1,0],[-1,0],[0,1],[0,-1]];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c];
    if (p === '' || ehBranca(p) !== brancas) continue;
    const t = p.toUpperCase();
    if (t === 'N' && [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].some(([dr, dc]) => tenta(r, c, r + dr, c + dc))) return true;
    if (t === 'K' && [...DIAG, ...RETA].some(([dr, dc]) => tenta(r, c, r + dr, c + dc))) return true;
    if ((t === 'B' || t === 'Q') && raio(r, c, DIAG)) return true;
    if ((t === 'R' || t === 'Q') && raio(r, c, RETA)) return true;
    if (t === 'P') {
      const d = brancas ? -1 : 1, ini = brancas ? 6 : 1;
      if (b[r + d]?.[c] === '') {
        if (tenta(r, c, r + d, c)) return true;
        if (r === ini && b[r + 2 * d][c] === '' && tenta(r, c, r + 2 * d, c)) return true;
      }
      for (const dc of [-1, 1]) {
        const alvo = b[r + d]?.[c + dc];
        if (alvo && ehBranca(alvo) !== brancas && tenta(r, c, r + d, c + dc)) return true;
      }
    }
  }
  return false;
}

/** Joga uma sequência em SAN a partir de um FEN, conferindo legalidade, xeque e mate. */
function jogar(arq, fen, lances) {
  let state = PGNParser.fenToBoard(fen);
  const tokens = lances.replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(Boolean)
    .filter(t => !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  let ultimo = null;
  // passo a passo para o diagrama interativo: FEN depois de cada lance e o lance com número
  const passos = [{ fen: PGNParser.boardToFen(state), lance: '' }];
  let num = +(fen.split(' ')[5] || 1) || 1;
  for (const san of tokens) {
    const antes = state;
    const prox = PGNParser.applyMove(state, san);
    if (!prox) { falha(arq, `lance ilegal "${san}" em "${lances}" (FEN ${PGNParser.boardToFen(antes)})`); return null; }
    // o próprio lance não pode deixar o rei de quem jogou em xeque
    if (PGNParser.isInCheck(prox.board, antes.turn === 'w')) { falha(arq, `"${san}" deixa o próprio rei em xeque em "${lances}"`); return null; }
    const xeque = PGNParser.isInCheck(prox.board, prox.turn === 'w');
    const mate  = xeque && !temLanceLegal(prox);
    const marca = san.endsWith('#') ? '#' : san.includes('+') ? '+' : '';
    const real  = mate ? '#' : xeque ? '+' : '';
    if (marca !== real) falha(arq, `"${san}" anotado como "${marca || 'sem xeque'}" mas é "${real || 'sem xeque'}" em "${lances}"`);
    ultimo = PGNParser.boardToFen(antes);
    state = prox;
    passos.push({ fen: PGNParser.boardToFen(state), lance: antes.turn === 'w' ? `${num}. ${san}` : `${num}... ${san}` });
    if (antes.turn === 'b') num++;
  }
  return { fen: PGNParser.boardToFen(state), fenAntesDoUltimo: ultimo, passos };
}

/* ── Diagrama estático (HTML puro, sem JavaScript na página) ────── */
const NOMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const NOMES_PT = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
function diagrama(arq, a) {
  let fen = a.fen || PGNParser.INITIAL_FEN;
  if (!/^[pnbrqkPNBRQK1-8/]+ [wb] [KQkq-]+ [a-h1-8-]+( \d+ \d+)?$/.test(fen)) falha(arq, `FEN malformado: ${fen}`);
  if (fen.split(' ').length === 4) fen += ' 0 1';
  const linhas = fen.split(' ')[0].split('/');
  if (linhas.length !== 8 || linhas.some(l => [...l].reduce((n, ch) => n + (/\d/.test(ch) ? +ch : 1), 0) !== 8)) falha(arq, `FEN com fileira errada: ${fen}`);
  // livre="1": peça sozinha para mostrar como anda (só no Xadrez em 5 minutos)
  if (!a.livre && ((fen.split(' ')[0].match(/K/g) || []).length !== 1 || (fen.split(' ')[0].match(/k/g) || []).length !== 1)) falha(arq, `FEN sem exatamente um rei de cada cor: ${fen}`);
  let passos = null;
  if (a.lances) {
    const r = jogar(arq, fen, a.lances);
    if (!r) return '';
    if (a.mostra !== 'antes') fen = r.fen;
    // fixo="1": confere os lances mas o diagrama não vira passo a passo
    if (!a.fixo) passos = { i: a.mostra === 'antes' ? 0 : r.passos.length - 1, f: r.passos.map(p => p.fen), l: r.passos.map(p => p.lance) };
  }
  if (!miniaturaAtual || a.capa) miniaturaAtual = fen;
  diagramasAtual++;
  const st = PGNParser.fenToBoard(fen);
  // quem NÃO tem a vez não pode estar em xeque (posição impossível)
  if (!a.livre && PGNParser.isInCheck(st.board, st.turn !== 'w')) falha(arq, `posição impossível (lado sem a vez está em xeque): ${fen}`);
  const marcas = new Set((a.marca || '').split(/[\s,]+/).filter(Boolean));
  const xs = new Set((a.x || '').split(/[\s,]+/).filter(Boolean));
  for (const m of [...marcas, ...xs]) if (!/^[a-h][1-8]$/.test(m)) falha(arq, `casa inválida em marca: ${m}`);
  let cel = '';
  const pecas = [];
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const casa = 'abcdefgh'[c] + (8 - r), p = st.board[r][c];
    const cls = ['c', (r + c) % 2 ? 'cd' : 'cl', marcas.has(casa) ? 'm' : '', xs.has(casa) ? 'x' : ''].filter(Boolean).join(' ');
    const coord = (c === 0 ? ` data-r="${8 - r}"` : '') + (r === 7 ? ` data-f="${'abcdefgh'[c]}"` : '');
    let img = '';
    if (p) {
      const cor = ehBranca(p) ? 'w' : 'b';
      img = `<img src="/pieces/${NOMES[p.toLowerCase()]}-${cor}.svg" alt="" width="60" height="60" loading="lazy" decoding="async">`;
      pecas.push(`${NOMES_PT[p.toLowerCase()]} ${cor === 'w' ? 'branco' : 'preto'} em ${casa}`.replace(/(dama|torre) (branc|pret)o/, '$1 $2a'));
    }
    cel += `<span class="${cls}"${coord}>${img}</span>`;
  }
  const vez = a.vez === 'nao' ? '' : `<span class="tab-vez ${st.turn === 'w' ? 'vb' : 'vp'}">${st.turn === 'w' ? 'Jogam as brancas' : 'Jogam as pretas'}</span>`;
  const desenho = cel + setas(arq, a.setas);
  if (!capaAtual || a.capa) capaAtual = `<span class="tab">${desenho.replaceAll(' loading="lazy"', '')}</span>`;
  return `<figure class="tab-fig"${passos ? ` data-passos="${esc(JSON.stringify(passos))}"` : ''}><div class="tab" role="img" aria-label="Diagrama de xadrez: ${esc(pecas.join(', '))}.">${desenho}</div>`
    + `<figcaption>${vez}${a.leg ? `<span>${a.leg}</span>` : ''}</figcaption></figure>`;
}
let miniaturaAtual = null, capaAtual = null, diagramasAtual = 0;

/* Setas sobre o diagrama: setas="e2e4 g1f3"; o salto do cavalo vira um L,
   mais casas fazem um caminho ("h1h2f2f1") e um "." no fim deixa a seta
   tracejada (lance que já aconteceu). */
function setas(arq, s) {
  if (!s) return '';
  const xy = q => ['abcdefgh'.indexOf(q[0]) + .5, 8 - +q[1] + .5];
  return '<svg class="tab-setas" viewBox="0 0 8 8" aria-hidden="true">' + s.split(/\s+/).filter(Boolean).map(t => {
    const m = t.match(/^((?:[a-h][1-8]){2,})(\.?)$/);
    if (!m) { falha(arq, `seta inválida: ${t}`); return ''; }
    const pts = m[1].match(/../g).map(xy), [x2, y2] = pts.pop(), [x1, y1] = pts[0];
    const dx = x2 - x1, dy = y2 - y1;
    if (pts.length === 1 && Math.abs(dx) * Math.abs(dy) === 2) pts.push(Math.abs(dx) === 2 ? [x2, y1] : [x1, y2]);
    const [px, py] = pts[pts.length - 1], len = Math.hypot(x2 - px, y2 - py), ux = (x2 - px) / len, uy = (y2 - py) / len;
    const bx = x2 - ux * .32, by = y2 - uy * .32; // a ponta fica perto do centro da casa
    const f = n => +n.toFixed(3);
    const corpo = [...pts, [bx, by]].map(p => p.map(f).join(',')).join(' ');
    const ponta = [[x2 - ux * .02, y2 - uy * .02], [bx - uy * .24, by + ux * .24], [bx + uy * .24, by - ux * .24]].map(p => p.map(f).join(',')).join(' ');
    return `<g${m[2] ? ' class="tr"' : ''}><polyline points="${corpo}"/><polygon points="${ponta}"/></g>`;
  }).join('') + '</svg>';
}

/* ── Ícones de traço fino (mesma família da barra de cima) ─────── */
const ICONES = {
  fundamentos: '<circle cx="12" cy="5.5" r="2.5"/><path d="M9.5 10h5"/><path d="M10.5 10c0 2.8-.8 4.8-2 7h7c-1.2-2.2-2-4.2-2-7"/><rect x="6" y="17" width="12" height="4" rx="1"/>',
  tatica: '<path d="M7 21h11"/><path d="M8.5 21c.3-3.6 2-5.6 3.5-7-2.2.4-4 0-5-1.5L10 8c.6-2 2-3.5 3-4l.5 2c2.5.6 4 3 4 6.5V21"/><path d="M12.5 9h.01"/>',
  finais: '<path d="M12 2v5M9.5 4.5h5"/><path d="M8 11a4 4 0 0 1 8 0c0 2.4-.8 4.3-1.5 6h-5C8.8 15.3 8 13.4 8 11z"/><rect x="6" y="17" width="12" height="4" rx="1"/>',
  estrategia: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  aberturas: '<circle cx="6" cy="19" r="2"/><circle cx="6" cy="5" r="2"/><circle cx="18" cy="7" r="2"/><path d="M6 7v10"/><path d="M18 9c0 5-4 6-10 8"/>',
  partidas: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 8.5h8M8 12.5h5"/>',
  atencao: '<circle cx="12" cy="12" r="3"/><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/>',
  defesa: '<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z"/>',
  gambyte: '<g fill="currentColor" stroke="none"><rect x="2" y="7.5" width="4.2" height="4.2" rx="1"/><rect x="7.4" y="7.5" width="4.2" height="4.2" rx="1"/><rect x="12.8" y="7.5" width="4.2" height="4.2" rx="1"/><rect x="18.2" y="7.5" width="4.2" height="4.2" rx="1"/><rect x="2" y="12.9" width="4.2" height="4.2" rx="1"/><rect x="7.4" y="12.9" width="4.2" height="4.2" rx="1"/><rect x="12.8" y="12.9" width="4.2" height="4.2" rx="1"/><rect x="18.2" y="12.9" width="4.2" height="4.2" rx="1"/></g>',
  relogio: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  tabuleiro: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  banco: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  livro: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  refazer: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  esq: '<path d="m15 18-6-6 6-6"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5-5.5 3.5z"/>',
  fechar: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  dir: '<path d="m9 18 6-6-6-6"/>',
  robo: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 17h6"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".6"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  trilha: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/>',
  grade: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
};
const ic = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n]}</svg>`;

/* Miniatura do cartão: casas por CSS e só as peças em HTML. */
function miniatura(fen) {
  const st = PGNParser.fenToBoard(fen);
  let pecas = '';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = st.board[r][c];
    if (p) pecas += `<img src="/pieces/${NOMES[p.toLowerCase()]}-${ehBranca(p) ? 'w' : 'b'}.svg" alt="" style="grid-area:${r + 1}/${c + 1}" loading="lazy" decoding="async">`;
  }
  return `<span class="ap-mini" aria-hidden="true">${pecas}</span>`;
}


const attrs = s => Object.fromEntries([...s.matchAll(/(\w+)="([^"]*)"/g)].map(m => [m[1], m[2]]));

/* ── Leitura dos artigos ───────────────────────────────────────── */
const partidas = {};
const artigos = fs.readdirSync(SRC).filter(f => f.endsWith('.html')).sort().map(arq => {
  const bruto = fs.readFileSync(path.join(SRC, arq), 'utf8').replace(/\r\n/g, '\n');
  const m = bruto.match(/^<!--meta\s*([\s\S]*?)-->\n?/);
  if (!m) { falha(arq, 'faltou a linha <!--meta {...}-->'); return null; }
  let meta;
  try { meta = JSON.parse(m[1]); } catch (e) { falha(arq, 'meta inválido: ' + e.message); return null; }
  meta.slug = arq.replace(/\.html$/, '');
  { const d = datasGit(arq); meta.publicado = meta.publicado || d.publicado; meta.atualizado = d.atualizado < meta.publicado ? meta.publicado : d.atualizado; }
  for (const k of ['titulo', 'descricao', 'categoria', 'ordem']) if (meta[k] == null) falha(arq, `meta sem "${k}"`);
  if (!CATEGORIAS.some(c => c[0] === meta.categoria)) falha(arq, `categoria desconhecida: ${meta.categoria}`);
  let corpo = bruto.slice(m[0].length);
  miniaturaAtual = null; capaAtual = null; diagramasAtual = 0;

  // [[partida id="x" titulo="..."]] PGN [[/partida]]
  corpo = corpo.replace(/\[\[partida ([^\]]*)\]\]([\s\S]*?)\[\[\/partida\]\]/g, (_, at, pgn) => {
    const a = attrs(at); pgn = pgn.trim();
    const lances = pgn.split('\n').filter(l => !l.trim().startsWith('[')).join(' ');
    const r = jogar(arq, PGNParser.INITIAL_FEN, lances);
    const parsed = PGNParser.parsePGN(pgn);
    const esperados = lances.replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).length;
    if (!r || parsed.moves.length !== esperados) falha(arq, `partida "${a.id}" não foi lida por inteiro pelo analisador`);
    partidas[a.id] = { titulo: a.titulo, pgn };
    return `<div class="pgn-box"><div class="pgn-box-top"><strong>${esc(a.titulo)}</strong>`
      + `<a class="btn-ap" href="/?exemplo=${a.id}">Abrir no analisador</a></div><pre>${esc(pgn)}</pre></div>`;
  });
  // [[tab fen="..." lances="..." mostra="antes" marca="e4 d5" leg="..." vez="nao"]]
  corpo = corpo.replace(/\[\[tab ([^\]]*)\]\]/g, (_, at) => diagrama(arq, attrs(at)));
  // [[l 1. e4 e5 2. Nf3]] → sequência conferida a partir da posição inicial;
  // [[l fen="..." 1. Nc7+]] → conferida a partir de um FEN.
  // A sequência é sempre escrita e conferida desde o 1º lance, mas, quando ela
  // continua um trecho que o artigo já mostrou, a página mostra só os lances
  // novos ("13. Rxd7 Rxd7 14. Rd1"), como uma pessoa escreveria.
  const mostrados = [];
  const semNumeros = s => s.replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(Boolean);
  corpo = corpo.replace(/\[\[l (?:fen="([^"]*)" )?([^\]]*)\]\]/g, (_, fen, seq) => {
    jogar(arq, fen ? (fen.split(' ').length === 4 ? fen + ' 0 1' : fen) : PGNParser.INITIAL_FEN, seq);
    let texto = seq.trim();
    if (!fen) {
      const t = semNumeros(texto);
      // só continua trechos de pelo menos um lance completo: "1. e4" sozinho é
      // exemplo de notação, e o exemplo seguinte precisa aparecer inteiro
      const k = mostrados.filter(p => p.length >= 2 && p.length < t.length && p.every((x, i) => x === t[i]))
        .reduce((n, p) => Math.max(n, p.length), 0);
      if (k) texto = t.slice(k).map((san, j) => {
        const i = k + j;
        return i % 2 === 0 ? `${i / 2 + 1}. ${san}` : j === 0 ? `${(i + 1) / 2}... ${san}` : san;
      }).join(' ');
      mostrados.push(t);
    }
    return `<span class="lances">${esc(texto)}</span>`;
  });
  if (/\[\[/.test(corpo)) falha(arq, 'sobrou marcação [[...]] não reconhecida: ' + corpo.match(/\[\[[^\]]{0,60}/)[0]);

  const texto = corpo.replace(/<[^>]+>/g, ' ');
  meta.palavras = texto.split(/\s+/).filter(Boolean).length;
  meta.minutos = Math.max(2, Math.round(meta.palavras / 190));
  const subt = [...corpo.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map(x => ({ id: x[1], t: x[2] }));
  // esquemas (relógio, etapas de estudo): <figure class="esq">; o marcado com "capa" abre o guia
  const esqCapa = corpo.match(/<figure class="esq capa">\n?([\s\S]*?)<figcaption>/);
  if (esqCapa) capaAtual = `<span class="esq">${esqCapa[1].replace(/ (role|aria-label)="[^"]*"/g, '')}</span>`;
  const desenhos = diagramasAtual + (corpo.match(/<figure class="(esq|demo)/g) || []).length;
  return { meta, corpo: corpo.replace(/<figure class="(tab-fig|esq|demo)/, '<figure id="desenhos" class="$1'), subt, miniatura: miniaturaAtual, capa: capaAtual, desenhos };
}).filter(Boolean);

artigos.sort((a, b) => a.meta.ordem - b.meta.ordem);
const porSlug = Object.fromEntries(artigos.map(a => [a.meta.slug, a]));
for (const a of artigos) for (const s of [...a.corpo.matchAll(/href="\/aprender\/([a-z0-9-]+)["#]/g)].map(x => x[1]))
  if (!porSlug[s]) falha(a.meta.slug, `link para artigo inexistente: ${s}`);
for (const a of artigos) if (!nivelDe(a.meta.slug)) falha(a.meta.slug, 'artigo sem nível na trilha (NIVEIS em tools/build.mjs)');
for (const n of NIVEIS) for (const s of n[3]) if (!porSlug[s]) falha('NIVEIS', `artigo inexistente na trilha: ${s}`);
// ordem de estudo: os níveis em sequência
const trilha = NIVEIS.flatMap(n => n[3]).map(s => porSlug[s]).filter(Boolean);

/* ── Puzzles ───────────────────────────────────────────────────────
   Treino (/puzzles) e exercícios dos guias com posições de partidas reais
   da base aberta de puzzles do Lichess (domínio público), escolhidas por
   tools/selecionar-puzzles.py em tools/puzzles-reais.json. No formato do
   Lichess o FEN é a posição antes do lance do adversário: o 1º lance é
   dele, o resto é a solução. Cada lance é conferido pelo motor de regras;
   puzzle com lance ilegal fica de fora.
   Os guias também usam as combinações clássicas de tools/puzzles.json,
   jogadas desde a posição inicial. No último lance de um mate, qualquer
   mate é aceito; "livre": a linha mostra a armadilha, mas a defesa não é
   forçada. */
const TEMAS_TREINO = { mate: 'Mate', garfo: 'Garfo', cravada: 'Cravada', espeto: 'Espeto', descoberto: 'Ataque descoberto', pecasolta: 'Peça solta', desvio: 'Desvio', sacrificio: 'Sacrifício', promocao: 'Promoção', final: 'Finais', abertura: 'Abertura' };
const reais = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'puzzles-reais.json'), 'utf8'));
function conferirReal(nome, [id, fen, lances, rating, temas]) {
  let f = completarFen(fen);
  const m = lances.split(' '), f0 = f;
  for (const u of m) {
    const l = legais(f).find(x => x.uci === u);
    if (!l) { falha(nome, `${id}: lance ilegal ${u}`); return null; }
    f = l.fen;
  }
  return { id, f: f0, m, r: rating, t: temas ? temas.split(' ') : [], mate: ehMate(f) };
}
// Treino: um arquivo por faixa de 100 pontos, carregado sob demanda pela página
const DIR_PZ = path.join(ROOT, 'js', 'data', 'puzzles');
const faixasPz = {};
{
  fs.rmSync(DIR_PZ, { recursive: true, force: true });
  fs.mkdirSync(DIR_PZ, { recursive: true });
  for (const p of reais.treino) {
    const ok = conferirReal('puzzles-reais.json', p);
    if (!ok) continue;
    const fx = Math.floor(ok.r / 100);
    (faixasPz[fx] = faixasPz[fx] || []).push([ok.id, ok.f, ok.m.join(' '), ok.r, ok.t.join(' ')]);
  }
  for (const [fx, l] of Object.entries(faixasPz)) fs.writeFileSync(path.join(DIR_PZ, `f${fx}.json`), JSON.stringify(l));
}
gerarPzDia(ROOT);   // puzzle do dia dos próximos 400 dias (js/data/pz-dia.js)
// O acervo grande já vem pronto (tools/selecionar-puzzles.py --mais, conferido por tools/conferir-puzzles.mjs): aqui só conta
const partesPz = {};
let totalTreino = Object.values(faixasPz).reduce((n, l) => n + l.length, 0);
for (const a of fs.readdirSync(path.join(ROOT, 'js', 'data', 'puzzles-mais'))) {
  const fx = a.split('-')[0];
  partesPz[fx] = (partesPz[fx] || 0) + 1;
  totalTreino += JSON.parse(fs.readFileSync(path.join(ROOT, 'js', 'data', 'puzzles-mais', a), 'utf8')).length;
}

// Exercícios dos guias: posições reais do tema + as partidas clássicas
const TITULO_GUIA = {
  'garfo': 'Ache o garfo', 'cravada-e-espeto': 'Ache a cravada ou o espeto', 'ataque-descoberto': 'Ache o ataque descoberto',
  'padroes-de-mate': 'Ache o mate', 'pecas-indefesas': 'Ache a peça solta', 'valor-das-pecas': 'Ganhe material',
  'finais-de-rei-e-peao': 'Final de rei e peão', 'finais-de-torre': 'Final de torre', 'estrutura-de-peoes': 'O peão avançado decide',
  'principios-de-abertura': 'Castigue o erro na abertura',
  'desvio-e-sobrecarga': 'Desvie o defensor', 'lances-candidatos': 'Xeques primeiro', 'seguranca-do-rei': 'Ataque o rei exposto',
  'converter-vantagem': 'Converta a vantagem',
};
const objDe = (mate, n) => mate ? `Mate em ${n}.` : n > 1 ? 'Ache a sequência que ganha.' : 'Ache o melhor lance.';
const pzGuia = {};
for (const [slug, lista] of Object.entries(reais.artigos)) {
  if (!porSlug[slug]) { falha('puzzles-reais.json', `artigo inexistente: ${slug}`); continue; }
  for (const p of lista) {
    const ok = conferirReal(`puzzles-reais.json (${slug})`, p);
    if (!ok) continue;
    const n = ok.m.length / 2;
    (pzGuia[slug] = pzGuia[slug] || []).push({
      id: 'l' + ok.id, titulo: TITULO_GUIA[slug] || 'Ache o melhor lance', fonte: `Partida real · dificuldade ${ok.r}`,
      explica: 'Posição de uma partida real jogada no Lichess. O lance do adversário, feito sozinho no começo, abriu a chance.',
      dados: { f: ok.f, m: ok.m, o: 1, obj: objDe(ok.mate, n) },
    });
  }
}
{
  const ARQ = 'puzzles.json';
  let lista = [];
  try { lista = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', ARQ), 'utf8')); } catch (e) { falha(ARQ, 'JSON inválido: ' + e.message); }
  for (const p of lista) {
    const nome = `${ARQ} (${p.id})`;
    for (const k of ['id', 'titulo', 'artigo', 'lances', 'dica', 'explica']) if (p[k] == null) falha(nome, `sem "${k}"`);
    if (!porSlug[p.artigo]) { falha(nome, `artigo inexistente: ${p.artigo}`); continue; }
    const r = jogar(nome, PGNParser.INITIAL_FEN, p.inicio || '');
    if (!r) continue;
    const fen0 = r.fen;
    const sans = p.lances.replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(Boolean);
    if (sans.length % 2 !== 1) { falha(nome, 'a sequência precisa terminar num lance do jogador'); continue; }
    const mate = sans[sans.length - 1].endsWith('#');
    const U = [];
    let fen = fen0, ok = true;
    for (let i = 0; i < sans.length; i++) {
      const m = acharSan(fen, sans[i]);
      if (!m) { falha(nome, `lance ilegal "${sans[i]}" (FEN ${fen})`); ok = false; break; }
      const marca = s => (s.endsWith('#') ? '#' : s.includes('+') ? '+' : '');
      if (marca(sans[i]) !== marca(m.san)) falha(nome, `"${sans[i]}" anotado errado: o certo é "${m.san}"`);
      if (i % 2 === 0 && i < sans.length - 1) {
        const outro = legais(fen).find(l => l.uci !== m.uci && ehMate(l.fen));
        if (outro) falha(nome, `${outro.san} já dá mate antes da solução`);
        if (mate && !p.livre && sans.length - i === 3) {
          const dm = lancesDeMate(fen, 2).map(l => l.uci);
          if (dm.length !== 1 || dm[0] !== m.uci) falha(nome, `o mate em 2 não é único: ${lancesDeMate(fen, 2).map(l => l.san).join(', ') || 'nenhum'}`);
        }
      }
      U.push(m.uci);
      fen = m.fen;
    }
    if (!ok) continue;
    if (mate && !ehMate(fen)) falha(nome, 'termina com # mas não é mate');
    const obj = p.obj || objDe(mate, (sans.length + 1) / 2);
    (pzGuia[p.artigo] = pzGuia[p.artigo] || []).push({ id: p.id, titulo: p.titulo, fonte: 'Partida clássica', dica: p.dica, explica: p.explica, dados: { f: fen0, m: U, o: 0, obj } });
  }
}
const puzzlesDe = slug => pzGuia[slug] || [];

/* ── DNA → Biblioteca → exercícios ─────────────────────────────────
   O mapa de js/data/dna-biblioteca.js liga cada diagnóstico do DNA aos
   guias e aos exercícios. Aqui: todo link do mapa tem que existir (guia e
   seção), e cada guia ganha no fim o bloco "Treine o que você leu", com os
   exercícios dos diagnósticos que levam a ele (muitos para muitos). */
const DNAB = new Function(fs.readFileSync(path.join(ROOT, 'js/data/dna-biblioteca.js'), 'utf8') + '\nreturn DNABiblioteca;')();
const DNAT = new Function(fs.readFileSync(path.join(ROOT, 'js/modules/dna-treino.js'), 'utf8') + '\nreturn DNATreino;')();
for (const [k, d] of Object.entries(DNAB.D)) {
  const causa = k.split('.')[0];
  if (!k.startsWith('ctx.') && !DNAT.CAT[causa]) falha('dna-biblioteca.js', `diagnóstico desconhecido: ${k}`);
  if (k.includes('.') && !k.startsWith('ctx.') && !DNAT.CAT[causa].sub[k.split('.')[1]]) falha('dna-biblioteca.js', `subtipo desconhecido: ${k}`);
  for (const l of d.ler || []) {
    const [sl, h] = l.split('#'), a = porSlug[sl];
    if (!a) falha('dna-biblioteca.js', `${k}: guia inexistente ${sl}`);
    else if (h && !a.corpo.includes(`id="${h}"`)) falha('dna-biblioteca.js', `${k}: seção inexistente ${l}`);
  }
  for (const t of d.treinar || []) if (t !== 'posicoes' && t !== 'aberturas' && !DNAB.TEMAS[t]) falha('dna-biblioteca.js', `${k}: exercício desconhecido ${t}`);
}
for (const k of Object.keys(DNAT.CAT)) if (!DNAB.D[k]) falha('dna-biblioteca.js', `o diagnóstico ${k} do DNA não leva a nenhum guia`);
for (const sl of Object.keys(DNAB.GUIAS)) if (!porSlug[sl]) falha('dna-biblioteca.js', `GUIAS: guia inexistente ${sl}`);
/* Dicas dos guias para o painel "Corrigir este problema" do DNA (js/data/guias-dicas.js).
   Nada é escrito à mão: cada trecho vem da seção que o mapa aponta (lista numerada,
   quadro de dica ou primeiro parágrafo), e o que tiver lance inline [[l ...]] é pulado. */
{
  const txt = h => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const corta = (s, n) => { if (s.length <= n) return s; const c = s.slice(0, n), i = Math.max(c.lastIndexOf('. '), c.lastIndexOf('; ')); return i > n * 0.5 ? c.slice(0, i + 1) : c.replace(/\s+\S*$/, '') + '…'; };
  const limpa = h => (h.includes('[[') ? '' : txt(h));
  const t = {};
  for (const ref of new Set(Object.values(DNAB.D).flatMap(d => d.ler || []))) {
    const [sl, h] = ref.split('#');
    const bruto = fs.readFileSync(path.join(SRC, sl + '.html'), 'utf8').replace(/\r\n/g, '\n').replace(/^<!--meta[\s\S]*?-->\n?/, '');
    let sec = bruto, titulo = '';
    if (h) { const i = bruto.indexOf(`id="${h}"`), ini = bruto.lastIndexOf('<h2', i), fim = bruto.indexOf('<h2', i + 5); sec = bruto.slice(ini, fim < 0 ? undefined : fim); titulo = txt(sec.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)[1]); }
    const e = { t: titulo };
    const ol = (sec.match(/<ol>([\s\S]*?)<\/ol>/) || [])[1];
    const p = ol ? ol.split('</li>').map(limpa).filter(Boolean).map(x => corta(x, 170)).slice(0, 4) : [];
    if (p.length >= 2) e.p = p;
    const dm = sec.match(/<div class="ap-dica"><strong>([\s\S]*?)<\/strong><p>([\s\S]*?)<\/p>/);
    if (dm && limpa(dm[2])) e.d = [txt(dm[1]), corta(txt(dm[2]), 230)];
    const p1 = limpa(((sec.replace(/<h2[\s\S]*?<\/h2>/, '').match(/<p>([\s\S]*?)<\/p>/) || [])[1]) || '');
    const r = corta(p1, 220), ok = x => /[.!?]$/.test(x) && x.length >= 40;
    e.r = h && ok(r) ? r : porSlug[sl].meta.descricao;   // sem parágrafo aproveitável, o que o guia cobre
    t[ref] = e;
  }
  // Aberturas: o guia de cada treino e os planos dele para cada lado (seção "planos" ou "meio-jogo" do guia)
  const ab = {}, treinos = Object.fromEntries(ABERTURAS.map(a => [a.id, a])), planos = {};
  for (const [lado, m] of Object.entries(DNAB.ABERTURAS)) for (const [nome, [id, g]] of Object.entries(m)) {
    if (id && !treinos[id]) falha('dna-biblioteca.js', `${nome}: treino de abertura inexistente ${id}`);
    const [sl, h] = (g || (id && treinos[id].guia) || '').split('#');
    if (!sl) continue;
    if (!porSlug[sl]) { falha('dna-biblioteca.js', `${nome}: guia inexistente ${sl}`); continue; }
    if (h && !porSlug[sl].corpo.includes(`id="${h}"`)) falha('dna-biblioteca.js', `${nome}: seção inexistente ${g}`);
    if (id && !g) ab[id] = sl;
    if (planos[sl]) continue;
    const bruto = fs.readFileSync(path.join(SRC, sl + '.html'), 'utf8').replace(/\r\n/g, '\n');
    const sec = bruto.split('<h2').find(x => /^ id="planos"/.test(x)) || bruto.split('<h2').find(x => /^ id="meio-jogo"/.test(x)) || '';
    const itens = (x, re) => [...x.matchAll(re)].map(y => limpa(y[1])).filter(Boolean).map(y => corta(y, 200)).slice(0, 4);
    const LI = /<li>([\s\S]*?)<\/li>/g, h3 = c => (sec.split('<h3>').find(x => x.startsWith('Com as ' + c)) || '');
    const p = { t: porSlug[sl].meta.titulo.split(':')[0] };
    [['w', 'brancas', 'Brancas', 1], ['b', 'pretas', 'Pretas', 2]].forEach(([c, min, Mai, col]) => {
      let l = itens(h3(min), LI);
      if (!l.length && sec.includes(`<th>${Mai}</th>`)) l = itens(sec, col === 1 ? /<tr><td>([\s\S]*?)<\/td>/g : /<tr><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td>/g);
      if (!l.length) l = itens(sec, LI).filter(x => x.startsWith(Mai + ':')).map(x => x.slice(Mai.length + 2)).map(x => x[0].toUpperCase() + x.slice(1));
      if (!l.length && ABERTURAS.some(a => a.guia === sl && a.lado === c) && !/Brancas:|Pretas:|<h3>/.test(sec)) l = itens(sec, LI);
      if (l.length) p[c] = l;
    });
    planos[sl] = p;
  }
  fs.writeFileSync(path.join(ROOT, 'js/data/guias-dicas.js'), `/* Gerado por tools/build.mjs: não editar. Trechos dos guias que o DNA mostra em "Corrigir este problema". */\nconst GuiasDicas = ${JSON.stringify({ aulas: RAPIDAS.map(r => r.guia), t, ab, planos })};\n`);
}
const nomeDiag = k => k.startsWith('ctx.') ? null : DNAT.CAT[k.split('.')[0]].nome;
function treinarHTML(slug) {
  const ts = DNAB.treinoDoGuia(slug);
  const diags = [...new Set(DNAB.porGuia(slug).map(nomeDiag).filter(Boolean))];
  if (!ts.length && !diags.length) return '';
  const links = ts.map(t => t === 'posicoes' ? ['/puzzles?posicoes=1', 'Suas posições', 'Os lances em que você errou nas suas partidas, com repetição espaçada', ' data-posicoes']
    : t === 'aberturas' ? ['/aberturas', 'Treino de aberturas', 'As linhas da teoria, lance a lance', '']
    : [`/puzzles?tema=${t}`, `Puzzles: ${DNAB.TEMAS[t].toLowerCase()}`, 'Posições reais, no seu nível', '']);
  return `<section class="ap-treinar" id="treinar" aria-labelledby="treinar-t"><h2 id="treinar-t">Treine o que você leu</h2>`
    + `<p class="ap-dna-volta" hidden></p>`
    + (diags.length ? `<p>No <a href="/dna">seu DNA</a>, este guia ajuda a corrigir: ${diags.map(esc).join(', ')}.</p>` : '')
    + (links.length ? `<ul class="ap-treinar-l">${links.map(([h, t, d, at]) => `<li><a href="${h}"${at}><strong>${esc(t)}</strong><small>${esc(d)}</small></a></li>`).join('')}</ul>` : '')
    + `</section>`;
}

/* ── Molde das páginas ─────────────────────────────────────────── */
const NAV = atual => `<nav class="info-nav" aria-label="Navegação do Gambyte"><a class="info-brand" href="/" aria-label="Gambyte: página inicial"><img src="/logo.png?v=7" alt="" width="32" height="32"><span>Gambyte</span></a><div class="info-links">`
  + [['/', 'Analisar partida'], ['/aprender/', 'Biblioteca'], ['/como-usar', 'Guia de análise'], ['/sobre', 'Sobre'], ['/contato', 'Contato']]
    .map(([h, t]) => `<a href="${h}"${h === atual ? ' aria-current="page"' : ''}>${t}</a>`).join('')
  + `<a class="nav-loja" href="/gambyte-premium">Gambyte Pro</a>`
  + `</div><div class="info-nav-side"></div></nav><script src="/menu.js"></script><i id="menu-pronto" hidden></i>`;
const FOOTER = `<footer class="info-footer"><div><strong>Gambyte</strong><p>Projeto independente de Rampini. Aprender com a prática.</p></div><nav aria-label="Informações institucionais"><a href="/sobre">Sobre</a><a href="/novidades">Novidades</a><a href="/aprender/">Biblioteca</a><a href="/como-usar">Guia de análise</a><a href="/gambyte-premium">Gambyte Pro</a><a href="/contato">Contato</a><a href="/privacidade">Privacidade</a><a href="/termos">Termos de Uso</a><a href="/licencas">Créditos e licença</a></nav><small>© 2026 Rampini</small></footer>`;
const head = ({ titulo, descricao, url, tipo, ld, js = ['/aprender.js?v=15'], cedo = '', extra = '', css = '', robots = 'index,follow' }) => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)} | Gambyte</title>
<meta name="description" content="${esc(descricao)}">
<meta name="author" content="Rampini">
<meta name="robots" content="${robots}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${tipo}"><meta property="og:image" content="https://gambyte.com.br/og-image.png?v=7"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Gambyte: análise de partidas de xadrez grátis, em português"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://gambyte.com.br/og-image.png?v=7">
<meta property="og:title" content="${esc(titulo)} | Gambyte">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Gambyte">
<meta name="google-adsense-account" content="ca-pub-7858747311725137"><script src="/js/anuncios.js"></script><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7858747311725137" crossorigin="anonymous"></script>
<link rel="icon" href="/favicon.ico?v=8" sizes="16x16 32x32 48x48"><link rel="icon" href="/favicon-32.png?v=8" type="image/png" sizes="32x32"><link rel="icon" href="/favicon-16.png?v=8" type="image/png" sizes="16x16"><link rel="icon" href="/icone-v4-192.png" type="image/png" sizes="192x192">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Outfit:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/site-info.css?v=69"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#0a0507"><link rel="apple-touch-icon" href="/apple-touch-icon-v4.png"><meta name="apple-mobile-web-app-title" content="Gambyte">
<link rel="stylesheet" href="/aprender.css?v=49">${css ? `<link rel="stylesheet" href="${css}">` : ''}${js.some(j => j.startsWith('/js/tela-app.js')) ? '<link rel="stylesheet" href="/css/tela-app.css?v=51">' : ''}${url.startsWith(SITE + '/aprender/') ? '<link rel="stylesheet" href="/aprender-figuras.css?v=4">' : ''}${cedo ? `<script src="${cedo}"></script>` : ''}${extra}
<script type="application/ld+json">${JSON.stringify(ld)}</script>

${js.map(j => `<script src="${j}" defer></script>`).join('')}
<link rel="expect" href="#menu-pronto" blocking="render"></head>
<!-- Página gerada por tools/build.mjs — edite o fragmento em tools/artigos/ e rode o build. -->`;

const nomeCat = id => CATEGORIAS.find(c => c[0] === id)[1];
const mini = a => a.miniatura && !a.meta.icone ? miniatura(a.miniatura) : `<span class="ap-mini ap-mini-ic" aria-hidden="true">${ic(a.meta.icone || a.meta.categoria)}</span>`;
const cartao = a => `<a class="ap-card" href="/aprender/${a.meta.slug}" data-slug="${a.meta.slug}" data-nivel="${nivelDe(a.meta.slug)[0]}">`
  + mini(a)
  + `<span class="ap-card-txt"><span class="ap-card-cat">${nomeCat(a.meta.categoria)}<span class="ap-card-nivel" data-nivel="${nivelDe(a.meta.slug)[0]}">${nivelDe(a.meta.slug)[1]}</span></span><strong>${esc(a.meta.titulo)}</strong><span class="ap-card-desc">${esc(a.meta.descricao)}</span>`
  + `<span class="ap-card-pe"><span class="ap-card-min">${ic('relogio')}${a.meta.minutos} min de leitura</span><span class="ap-card-lido">${ic('check')}Lido</span></span></span></a>`;

/* Tabuleiro do puzzle: visto do lado de quem resolve, com data-sq em cada casa. */
function tabPuzzle(fen, virado) {
  const st = PGNParser.fenToBoard(fen);
  let cel = '';
  for (let i = 0; i < 64; i++) {
    const r = virado ? 7 - (i >> 3) : i >> 3, c = virado ? 7 - (i & 7) : i & 7;
    const casa = 'abcdefgh'[c] + (8 - r), p = st.board[r][c];
    const coord = ((i & 7) === 0 ? ` data-r="${8 - r}"` : '') + ((i >> 3) === 7 ? ` data-f="${'abcdefgh'[c]}"` : '');
    const img = p ? `<img src="/pieces/${NOMES[p.toLowerCase()]}-${ehBranca(p) ? 'w' : 'b'}.svg" alt="" width="60" height="60" loading="lazy" decoding="async">` : '';
    cel += `<span class="c ${(r + c) % 2 ? 'cd' : 'cl'}" data-sq="${casa}"${coord}>${img}</span>`;
  }
  return `<div class="tab" role="group" aria-label="Tabuleiro do exercício">${cel}</div>`;
}
function caixaPuzzle(p, n) {
  const d = p.dados, vez = d.f.split(' ')[1], meu = d.o ? (vez === 'w' ? 'b' : 'w') : vez;
  const lado = meu === 'w' ? '<span class="tab-vez vb">Você joga de brancas</span>' : '<span class="tab-vez vp">Você joga de pretas</span>';
  return `<div class="pz" id="pz-${p.id}" data-pz="${p.id}"><div class="pz-tab">${tabPuzzle(d.f, meu === 'b')}</div><div class="pz-lado">`
    + `<p class="pz-kicker">Exercício ${n} · ${esc(p.fonte)}</p><h3 class="pz-tit">${esc(p.titulo)}</h3>`
    + `<p class="pz-obj">${lado}${d.o ? 'O adversário joga primeiro. ' : ''}${esc(d.obj)}</p>`
    + `<p class="pz-msg" role="status" aria-live="polite">Toque na peça e depois na casa (ou arraste).</p>`
    + (p.dica ? `<p class="pz-dica" hidden><strong>Dica:</strong> ${esc(p.dica)}</p>` : '')
    + `<div class="pz-expl" hidden><strong>Solução:</strong> <span class="lances pz-linha"></span><p>${esc(p.explica)}</p></div>`
    + `<div class="pz-bts"></div></div></div>`;
}
const guiasJSON = trilha.map(a => ({ s: a.meta.slug, t: a.meta.titulo, n: nivelDe(a.meta.slug)[0], m: a.meta.minutos }));
const dadosJS = obj => `<script type="application/json" id="ap-dados">${JSON.stringify(obj).replace(/</g, '\u003c')}</script>`;

fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.html')) fs.unlinkSync(path.join(OUT, f));

for (const art of artigos) {
  const { meta, corpo, subt } = art;
  const url = `${SITE}/aprender/${meta.slug}`;
  const mesma = artigos.filter(a => a.meta.categoria === meta.categoria && a !== art);
  const i = artigos.indexOf(art);
  const relacionados = [...new Set([...(meta.relacionados || []).map(s => porSlug[s]).filter(Boolean), ...mesma, artigos[(i + 1) % artigos.length], artigos[(i + 2) % artigos.length]])]
    .filter(a => a && a !== art).slice(0, 3);
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Article', headline: meta.titulo, description: meta.descricao,
    inLanguage: 'pt-BR', datePublished: meta.publicado, dateModified: meta.atualizado, mainEntityOfPage: url, image: `${SITE}/og-image.png`,
    author: { '@type': 'Person', name: 'Rampini', url: `${SITE}/sobre` },
    publisher: { '@type': 'Organization', name: 'Gambyte', logo: { '@type': 'ImageObject', url: `${SITE}/logo.png` } },
    articleSection: nomeCat(meta.categoria), wordCount: meta.palavras,
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Gambyte', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Biblioteca', item: SITE + '/aprender/' },
      { '@type': 'ListItem', position: 3, name: meta.titulo, item: url }],
  }];
  const sumario = subt.length >= 3 ? `<nav class="ap-toc" aria-label="Neste artigo"><strong>Neste artigo</strong><ol>${subt.map(s => `<li><a href="#${s.id}">${s.t}</a></li>`).join('')}</ol></nav>` : '';
  const nv = nivelDe(meta.slug);
  const ordem = nv[0] === 'consulta' ? nv[3].map(s => porSlug[s]) : trilha.filter(a => nivelDe(a.meta.slug)[0] !== 'consulta');
  const pos = ordem.indexOf(art), ant = ordem[pos - 1], prox = ordem[pos + 1];
  const doNivel = nv[3].indexOf(meta.slug) + 1;
  const pzs = puzzlesDe(meta.slug);
  const seq = `<nav class="ap-seq" aria-label="Outros guias">`
    + (ant ? `<a class="ap-seq-a ap-seq-ant" href="/aprender/${ant.meta.slug}"><span>${ic('esq')}Anterior</span><strong>${esc(ant.meta.titulo)}</strong></a>` : '')
    + (prox ? `<a class="ap-seq-a ap-seq-prox" href="/aprender/${prox.meta.slug}"><span>Próximo${ic('dir')}</span><strong>${esc(prox.meta.titulo)}</strong></a>`
      : `<a class="ap-seq-a ap-seq-prox" href="/aprender/"><span>Fim da trilha${ic('dir')}</span><strong>Ver todos os guias</strong></a>`)
    + `</nav>`;
  const rapida = RAPIDAS.find(r => r.guia === meta.slug);
  const chips = `<div class="ap-chips">${rapida ? `<a class="ap-chip ap-chip-link" href="/aprender/aula-${rapida.guia}">${ic('tabuleiro')}Aula rápida: ${rapida.etapas.length} passos no tabuleiro</a>` : ''}<a class="ap-chip ap-chip-link" href="/aprender/#trilha${nv[0] === 'consulta' ? '' : `-${nv[0]}`}">${ic('trilha')}${nv[0] === 'consulta' ? 'Consulta' : `${nv[1]} · guia ${doNivel} de ${nv[3].length}`}</a><span class="ap-chip">${ic(meta.categoria)}${nomeCat(meta.categoria)}</span><span class="ap-chip">${ic('relogio')}${meta.minutos} min</span>`
    + (pzs.length ? `<a class="ap-chip ap-chip-link" href="#pratique">${ic('alvo')}${pzs.length} ${pzs.length > 1 ? 'exercícios' : 'exercício'}</a>` : '')
    + `</div>`;
  const n = art.desenhos, rotulo = `${n} ${n > 1 ? 'ilustrações' : 'ilustração'} neste guia`;
  const capa = art.capa ? `<a class="ap-capa" href="#desenhos" aria-label="Ver os desenhos: ${rotulo}">${art.capa}<span class="ap-capa-n">${ic('tabuleiro')}${rotulo}</span></a>` : '';
  const html = `${head({ titulo: meta.titulo, descricao: meta.descricao, url, tipo: 'article', ld, js: pzs.length ? ['/js/modules/pgn-parser.js?v=4', '/js/puzzles-motor.js?v=25', '/aprender.js?v=15'] : undefined })}
<body class="info-page ap-page ap-art" data-site="gambyte" data-slug="${meta.slug}">
${NAV('/aprender/')}
<main class="info-content ap-content">
<article>
<header class="ap-cab${capa ? ' ap-cab-capa' : ''}">
<p class="info-kicker"><a href="/aprender/">Biblioteca</a> / ${nomeCat(meta.categoria)}</p>
<h1>${esc(meta.titulo)}</h1>
${capa}
<p class="info-summary">${esc(meta.descricao)}</p>
${chips}
</header>
<p class="ap-meta">Por Rampini · Publicado em <time datetime="${meta.publicado}">${dataExtenso(meta.publicado)}</time>${meta.atualizado !== meta.publicado ? ` · atualizado em <time datetime="${meta.atualizado}">${dataExtenso(meta.atualizado)}</time>` : ''}</p>
${['gambyte'].includes(meta.categoria) || ['notacao-algebrica', 'glossario', 'exportar-pgn', 'como-estudar-suas-partidas', 'gestao-do-tempo'].includes(meta.slug) ? '' : '<p class="ap-notacao">Os lances usam a notação do PGN: K é rei, Q dama, R torre, B bispo e N cavalo. <a href="/aprender/notacao-algebrica">Como ler a notação</a></p>'}
${sumario}
<div class="ap-corpo">
${corpo.trim()}
</div>
${pzs.length ? `<section class="ap-pratica" id="pratique" aria-labelledby="pratique-t"><h2 id="pratique-t">Pratique</h2><p>Sua vez. Faça os lances no tabuleiro. Se errar, o lance volta e você tenta de novo.</p>${pzs.map((p, k) => caixaPuzzle(p, k + 1)).join('')}<p class="ap-pratica-mais"><a class="btn-ap" href="/puzzles">${ic('alvo')}Mais puzzles, no seu nível</a></p></section>` : ''}
${treinarHTML(meta.slug)}
<div class="ap-fim"><button type="button" class="ap-lido-btn" data-lido hidden>${ic('check')}<span>Marcar como lido</span></button>${seq}</div>
<aside class="ap-cta"><div><strong>Veja isso acontecer nas suas partidas</strong><p>Cole o PGN de um jogo seu e o Gambyte mostra, lance a lance, onde a avaliação mudou. É gratuito e roda no seu navegador.</p></div><a class="btn-ap btn-ap-solid" href="/">Analisar uma partida</a></aside>
</article>
<section class="ap-rel" aria-labelledby="rel-t"><h2 id="rel-t">Continue estudando</h2><div class="ap-grid">${relacionados.map(cartao).join('')}</div></section>
</main>
${FOOTER}
${dadosJS({ guias: guiasJSON, pz: Object.fromEntries(pzs.map(p => [p.id, p.dados])) })}
</body>
</html>
`;
  fs.writeFileSync(path.join(OUT, meta.slug + '.html'), html);
}

/* ── Xadrez em 5 minutos: o básico para quem nunca jogou ───────────
   Aula ao vivo: o tabuleiro joga sozinho as etapas de tools/aula-basica.mjs
   (js/pages/aula-basica.js mostra). O resumo por escrito, em cartões com
   diagrama, vem de tools/basico.html. */
const B5 = 'xadrez-em-5-minutos', B5_CSS = '/basico.css?v=19';
const B5_DATA = [ultimaData('tools/basico.html'), ultimaData('tools/aula-basica.mjs')].sort().pop();

/* Uma etapa da aula → os quadros que a página mostra, um por lance:
   { f: peças, u: casas do lance, s: som, m/x: casas marcadas, a: setas (SVG) } */
function quadrosDaEtapa(nome, e) {
  const ini = completarFen(e.fen || PGNParser.INITIAL_FEN);
  const marcado = (fen, o) => {
    // diagrama() confere o FEN, as marcas e as setas como nos artigos
    diagrama(nome, { fen, livre: e.livre, marca: o.marca, x: o.x, setas: o.setas });
    const q = { f: fen.split(' ')[0] };
    if (o.marca) q.m = o.marca.split(' ');
    if (o.x) q.x = o.x.split(' ');
    if (o.setas) q.a = setas(nome, o.setas);
    return q;
  };
  const quadros = [marcado(ini, e)];
  let fen = ini;
  for (const san of (e.lances || '').split(' ').filter(Boolean)) {
    if (san === '|') { quadros.push(quadros[0]); fen = ini; continue; }
    const l = acharSan(fen, san);
    if (!l) { falha(nome, `lance ilegal "${san}" (FEN ${fen})`); return quadros; }
    if (l.san !== san) falha(nome, `"${san}" anotado errado: o certo é "${l.san}"`);
    fen = e.livre ? l.fen.split(' ')[0] + ' w - - 0 1' : l.fen;
    quadros.push({ f: fen.split(' ')[0], u: [l.uci.slice(0, 2), l.uci.slice(2, 4)],
      s: san.endsWith('#') ? 'mate' : san.endsWith('+') ? 'xeque' : san.includes('=') ? 'promocao' : san.startsWith('O-O') ? 'roque' : san.includes('x') ? 'captura' : 'lance' });
  }
  if (e.fim) Object.assign(quadros[quadros.length - 1], marcado(fen, e.fim));
  return quadros;
}
// Voz: sons/aula/<id da aula>-<etapa>.mp3 (ou m4a, ogg, wav). Sem o arquivo, a etapa fica só com o texto.
const DIR_VOZ = path.join(ROOT, 'sons/aula'), vozes = fs.existsSync(DIR_VOZ) ? fs.readdirSync(DIR_VOZ) : [];
const montarAula = (arq, id, a) => ({ id, n: a.nome, e: a.etapas.map((e, i) => {
  const voz = vozes.find(f => f.replace(/\.(mp3|m4a|ogg|wav)$/i, '') === `${id}-${i + 1}`);
  return { t: e.fala, q: quadrosDaEtapa(`${arq} (${id}, etapa ${i + 1})`, e), ...(voz && { v: `/sons/aula/${voz}` }) };
}) });
const rapidas = RAPIDAS.map(a => {
  if (!porSlug[a.guia]) falha('aulas-rapidas.mjs', `guia desconhecido: ${a.guia}`);
  return { ...montarAula('aulas-rapidas.mjs', `aula-${a.guia}`, a), guia: a.guia };
});

/* A tela da aula: tabuleiro, fala, passos, botões e a lista. */
function paginaAula({ cabeca, aulas, h1, sub, voltar, rotulo, fim, depois, lista, extra }) {
  const a0 = aulas[0];
  return `${head({ ...cabeca, css: B5_CSS, cedo: '/js/pz-cedo.js', js: ['/js/puzzles-motor.js?v=25', '/js/tela-app.js?v=23', '/js/pages/aula-basica.js?v=6'] })}
<body class="info-page ap-page b5-page" data-site="gambyte">
${NAV('/aprender/')}
<main class="info-content ap-content pzp av" data-voltar="${voltar}">
<section class="pzp-palco" aria-label="Aula">
<div class="pz pzp-pz"><div class="pz-tab">${tabPuzzle(a0.e[0].q[0].f + ' w - - 0 1', false)}</div><div class="pz-lado">
<div class="pzp-topo"><h1>${esc(h1)}</h1><p class="pzp-sub">${sub}</p></div>
<div class="av-fala" role="status" aria-live="polite"><p class="av-k">${rotulo}</p><p class="av-t">${a0.e[0].t}</p>${depois ? `<p class="av-depois" hidden>${depois}</p>` : ''}</div>
<div class="av-passos" aria-hidden="true">${a0.e.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>
<noscript><p>A aula precisa do JavaScript ligado. O conteúdo por escrito está logo abaixo.</p></noscript>
<div class="av-bts"><button type="button" class="pz-bt" data-av="ant" disabled>${ic('esq')}<span>Voltar</span></button><button type="button" class="pz-bt" data-av="rever" disabled>${ic('refazer')}<span>Ver de novo</span></button><button type="button" class="pz-bt pz-bt-prox" data-av="prox"><span>Próxima</span>${ic('dir')}</button><a class="pz-bt pz-bt-prox" href="${fim[0]}" hidden><span>${fim[1]}</span>${ic('dir')}</a></div>
${lista}
<div class="av-som"></div>
</div></div>
</section>
${extra}
</main>
${FOOTER}
<script type="application/json" id="av-dados">${JSON.stringify(aulas.map(({ id, n, e }) => ({ id, n, e }))).replace(/</g, '\\u003c')}</script>
</body>
</html>
`;
}
{
  const aulas = AULAS.map(a => montarAula('aula-basica.mjs', a.id, a));
  // roteiro para gravar, sempre igual ao texto da aula
  fs.writeFileSync(path.join(ROOT, 'tools/roteiro-da-aula.md'), `# Roteiro das falas das aulas

Gerado pelo tools/build.mjs; não edite aqui, o texto vem de tools/aula-basica.mjs e tools/aulas-rapidas.mjs.

Como gravar: um arquivo por fala, com o nome indicado, na pasta \`sons/aula\`. Serve mp3, m4a (gravador do celular), ogg ou wav. Dá para gravar aos poucos: o que faltar continua só com o texto. Se uma fala mudar, grave o arquivo dela de novo.
${[...aulas.map((a, i) => ({ ...a, n: `Xadrez em 5 minutos, ${i + 1}: ${a.n}` })), ...rapidas.map(a => ({ ...a, n: `Aula rápida: ${a.n}` }))].map(a => `\n## ${a.n}\n\n${a.e.map((e, j) => `- [${e.v ? 'x' : ' '}] **${a.id}-${j + 1}** — ${e.t.replace(/<[^>]+>/g, '')}`).join('\n')}\n`).join('')}`);
  const totalEtapas = aulas.reduce((n, a) => n + a.e.length, 0);
  const ARQ = 'basico.html';
  let corpo = fs.readFileSync(path.join(ROOT, 'tools', ARQ), 'utf8').replace(/\r\n/g, '\n').replace(/^<!--[\s\S]*?-->\n/, '');
  corpo = corpo.replace(/\[\[tab ([^\]]*)\]\]/g, (_, at) => diagrama(ARQ, attrs(at)));
  if (/\[\[/.test(corpo)) falha(ARQ, 'sobrou marcação [[...]] não reconhecida');
  const url = `${SITE}/aprender/${B5}`;
  const titulo = 'Xadrez em 5 minutos: o básico para quem nunca jogou';
  const descricao = 'Aprenda xadrez num tabuleiro que joga sozinho e explica cada passo: como as peças andam, capturas, xeque-mate, promoção, roque, empate, garfo e cravada.';
  const data = B5_DATA;
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Article', headline: titulo, description: descricao, inLanguage: 'pt-BR',
    datePublished: '2026-12-07', dateModified: data < '2026-12-07' ? '2026-12-07' : data, mainEntityOfPage: url, image: `${SITE}/og-image.png`,
    author: { '@type': 'Person', name: 'Rampini', url: `${SITE}/sobre` },
    publisher: { '@type': 'Organization', name: 'Gambyte', logo: { '@type': 'ImageObject', url: `${SITE}/logo.png` } },
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Gambyte', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Biblioteca', item: SITE + '/aprender/' },
      { '@type': 'ListItem', position: 3, name: 'Xadrez em 5 minutos', item: url }],
  }];
  // "Pronto. E agora?" fica à vista; o resto do resumo abre ao toque
  const corte = corpo.indexOf('<section class="b5-agora"');
  if (corte < 0) falha(ARQ, 'faltou a seção b5-agora');
  fs.writeFileSync(path.join(OUT, B5 + '.html'), paginaAula({
    cabeca: { titulo, descricao, url, tipo: 'article', ld }, aulas, voltar: '/aprender/',
    h1: 'Xadrez em 5 minutos', sub: 'O tabuleiro joga e explica. Você passa quando entender.',
    rotulo: `Aula 1 de ${aulas.length} · ${esc(aulas[0].n)}`, fim: ['/jogar', 'Jogar agora'],
    depois: `Ou faça a primeira aula rápida: <a href="/aprender/${rapidas[0].id}">${esc(rapidas[0].n)}</a>.`,
    lista: `<ol class="av-lista" aria-label="Aulas">${aulas.map((a, i) => `<li><button type="button" data-aula="${i}"${i ? '' : ' aria-current="step"'}><span>${i + 1}</span>${esc(a.n)}</button></li>`).join('')}</ol>`,
    extra: `<div class="av-extra b5">
<details class="b5-resumo"><summary><strong>Resumo por escrito</strong><small>Todas as regras em cartões, para consultar depois.</small></summary>
${corpo.slice(0, corte).trim()}
</details>
${corpo.slice(corte).trim()}
</div>`,
  }));
  console.log(`Aula ao vivo: ${aulas.length} aulas, ${totalEtapas} etapas.`);
}

/* Aulas rápidas: cada guia principal tem também uma aula curta no tabuleiro.
   noindex: o conteúdo completo, que o buscador deve mostrar, é o artigo. */
for (const a of rapidas) {
  const art = porSlug[a.guia], prox = rapidas[(rapidas.indexOf(a) + 1) % rapidas.length];
  const url = `${SITE}/aprender/${a.id}`;
  fs.writeFileSync(path.join(OUT, a.id + '.html'), paginaAula({
    cabeca: { titulo: `${a.n}: aula rápida no tabuleiro`, descricao: `Aula rápida de ${a.e.length} passos: o tabuleiro joga e explica. ${art.meta.descricao}`, url, tipo: 'article', robots: 'noindex,follow',
      ld: [{ '@context': 'https://schema.org', '@type': 'LearningResource', name: `${a.n}: aula rápida`, inLanguage: 'pt-BR', url, isPartOf: `${SITE}/aprender/${a.guia}` }] },
    aulas: [a], voltar: '/aprender/' + a.guia, h1: a.n, sub: 'O tabuleiro joga e explica. Você passa quando entender.',
    rotulo: `Passo 1 de ${a.e.length}`, fim: ['/aprender/' + prox.id, 'Outra aula'],
    lista: `<ol class="av-lista" aria-label="Aulas rápidas">${rapidas.map((r, i) => `<li><a href="/aprender/${r.id}"${r === a ? ' aria-current="page"' : ''}><span>${i + 1}</span>${esc(r.n)}</a></li>`).join('')}</ol>`,
    extra: `<div class="av-extra b5"><section class="b5-agora" aria-labelledby="g-agora"><h2 id="g-agora">Quer ir além?</h2><div class="b5-links">
<a class="b5-link" href="/aprender/${a.guia}"><strong>Leia o guia completo</strong><small>${art.meta.minutos} min, com mais exemplos e diagramas.</small></a>
<a class="b5-link" href="/puzzles"><strong>Resolva puzzles</strong><small>Posições curtas, no seu nível.</small></a>
</div></section></div>`,
  }));
}

/* ── Índice ────────────────────────────────────────────────────── */
{
  const url = `${SITE}/aprender/`;
  const descricao = 'Guias originais de xadrez em português: tática, finais, aberturas, estratégia e partidas clássicas comentadas, com diagramas e exemplos para testar no analisador.';
  // Biblioteca: portas por nível, três guias em destaque e a lista por assunto.
  // Sem ícones: o nível é desenhado em três barrinhas.
  const NIVEL_N = { iniciante: 1, intermediario: 2, avancado: 3, consulta: 0 };
  const barras = slug => `<span class="bb-nv" data-n="${NIVEL_N[nivelDe(slug)[0]]}" aria-hidden="true"><i></i><i></i><i></i></span>`;
  const metaDe = a => `<span class="bb-m">${barras(a.meta.slug)}${nivelDe(a.meta.slug)[1]} · ${a.meta.minutos} min</span>`;
  const curto = t => t.split(':')[0];
  const PORTA_TXT = { iniciante: 'Notação, valor das peças e as primeiras táticas.', intermediario: 'Cravada, finais de peão e aberturas com plano.', avancado: 'Finais de torre, estrutura de peões e como estudar.' };
  const niveisTrilha = NIVEIS.filter(n => n[0] !== 'consulta');
  const portas = `<a class="bb-porta bb-porta-um" href="/aprender/${B5}"><strong>Nunca jogou</strong><p>Uma aula ao vivo: o tabuleiro joga e explica.</p><span class="bb-porta-pe">Começar <small>5 min</small></span></a>`
    + niveisTrilha.map(([id, nome, , lista]) => `<a class="bb-porta" id="trilha-${id}" href="/aprender/${lista[0]}" data-nivel="${id}" data-guias="${lista.join(' ')}"><span class="bb-nv" data-n="${NIVEL_N[id]}" aria-hidden="true"><i></i><i></i><i></i></span><strong>${nome}</strong><p>${PORTA_TXT[id]}</p><span class="bb-porta-pe"><span class="bb-porta-ir">Começar</span> <small>${lista.length} guias</small></span></a>`).join('');
  // Celular: a página é uma tela só, e estes botões abrem as partes dela em caixas (biblioteca.js)
  const caixa = (qual, dentro) => `<button type="button" class="bb-cx" data-caixa="${qual}" aria-haspopup="dialog">${dentro}</button>`;
  const CURTO = { atencao: 'Cálculo', estrategia: 'Estratégia', defesa: 'Defesa', partidas: 'Partidas', gambyte: 'O Gambyte' };   // uma linha no botão; a caixa traz o nome inteiro
  const caixas = `<nav class="bb-caixas" aria-label="Treinar">${caixa('aulas', ic('play') + 'Aulas rápidas')}<a class="bb-cx" href="/aberturas">${ic('aberturas')}Treinar aberturas</a><a class="bb-cx" href="/partidas">${ic('tabuleiro')}Jogos de mestres</a>${caixa('mais', ic('livro') + 'Ver mais')}</nav>`
    + `<nav class="bb-caixas bb-assuntos" aria-label="Guias por assunto">${CATEGORIAS.map(([id, nome]) => [id, nome, artigos.filter(a => a.meta.categoria === id).length]).filter(c => c[2]).map(([id, nome, n]) => caixa('c-' + id, `<span>${CURTO[id] || nome}</span><small>${n} ${n > 1 ? 'guias' : 'guia'}</small>`)).join('')}</nav>`;
  const DESTAQUES = ['garfo', 'padroes-de-mate', 'partida-da-opera'].map(s => porSlug[s]).filter(Boolean);
  const destaque = a => `<a class="bb-card" href="/aprender/${a.meta.slug}" data-slug="${a.meta.slug}">${miniatura(a.miniatura)}<span><span class="bb-card-k">${nomeCat(a.meta.categoria)}</span><strong>${esc(curto(a.meta.titulo))}</strong><span class="bb-card-d">${esc(a.meta.descricao)}</span>${metaDe(a)}</span></a>`;
  const temas = CATEGORIAS.map(([id, nome]) => {
    const lista = artigos.filter(a => a.meta.categoria === id);
    return lista.length ? `<section class="bb-tema" id="c-${id}" aria-labelledby="ct-${id}"><h3 id="ct-${id}">${nome}<small>${lista.length} ${lista.length > 1 ? 'guias' : 'guia'}</small></h3><ul>${lista.map(a => `<li><a class="bb-item" href="/aprender/${a.meta.slug}" data-slug="${a.meta.slug}">${mini(a)}<span class="bb-item-t">${esc(curto(a.meta.titulo))}</span><span class="bb-item-d">${esc(a.meta.descricao)}</span>${metaDe(a)}</a></li>`).join('')}</ul></section>` : '';
  }).join('');
  const ld = [{
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Biblioteca de xadrez do Gambyte', description: descricao, inLanguage: 'pt-BR', url,
    hasPart: artigos.map(a => ({ '@type': 'Article', headline: a.meta.titulo, url: `${SITE}/aprender/${a.meta.slug}` })),
  }];
  const total = artigos.reduce((n, a) => n + a.meta.minutos, 0);
  const recente = artigos.map(a => a.meta.atualizado).sort().pop();
  // Computador: tela parada com cinco opções; cada uma abre a sua área pelo # (css/biblioteca-pc.css, js/pages/biblioteca-pc.js).
  // Tudo aqui nasce com hidden: no celular e sem JavaScript a página continua como era.
  const BIB_PC = '(min-width:901px) and (min-height:560px) and (scripting:enabled)';
  const cats = CATEGORIAS.map(([id, nome]) => [id, nome, artigos.filter(a => a.meta.categoria === id).length]).filter(c => c[2]);
  const opcoes = [
    ['#trilha', PGNParser.INITIAL_FEN, 'Por onde começar', 'Do primeiro lance ao avançado, em ordem'],
    [`#c-${cats[0][0]}`, porSlug['partida-da-opera'].miniatura, 'Artigos', `${artigos.length} guias, separados por assunto`],
    ['#aulas', rapidas[0].e[0].q.at(-1).f + ' w - - 0 1', 'Aulas rápidas', 'O tabuleiro joga e explica'],
    ['/aberturas', 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', 'Treino de aberturas', `${ABERTURAS.length} aberturas para jogar lance a lance`],
    ['/partidas', porSlug['partida-imortal'].miniatura, 'Partidas de mestres', 'Partidas de torneio entre jogadores 2200+'],
  ].map(([href, fen, nome, sub]) => `<a href="${href}">${miniatura(fen).replace(/ loading="lazy"/g, '')}<span><strong>${nome}</strong><small>${sub}</small></span></a>`).join('');
  fs.writeFileSync(path.join(OUT, 'index.html'), `${head({ titulo: 'Biblioteca de xadrez: guias, glossário e banco de partidas', descricao, url, tipo: 'website', ld, css: B5_CSS, js: ['/biblioteca.js?v=7'],
    extra: `<link rel="stylesheet" href="/css/biblioteca-pc.css?v=1" media="${BIB_PC}">` })}
<body class="info-page ap-page ap-hub-page" data-site="gambyte">
${NAV('/aprender/')}
<main class="info-content ap-content ap-hub bb">
<a class="bb-volta" href="#inicio" hidden>${ic('esq')}Voltar</a>
<div class="bb-topo"><div class="bb-intro"><h1>Biblioteca</h1>
<p class="bb-sub">${artigos.length} guias de xadrez em português, do primeiro lance aos finais, com desenhos no tabuleiro. Escolha pelo seu nível ou pelo assunto.</p>
<label class="bb-busca">${ic('lupa')}<input type="search" placeholder="O que você quer aprender? Garfo, roque, finais…" aria-label="Buscar guia" autocomplete="off"></label>
<nav class="bb-treino" aria-label="Treinar no tabuleiro">${[
  ['/aberturas', 'aberturas', 'Treino de aberturas', `${ABERTURAS.length} aberturas para jogar lance a lance`],
  ['/partidas', 'tabuleiro', 'Partidas de mestres', 'Banco de partidas de torneios 2200+']].map(([href, i, nome, sub]) =>
  `<a href="${href}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[i]}</svg><span><strong>${nome}</strong><small>${sub}</small></span></a>`).join('')}</nav></div>
<section class="bb-trilha" id="trilha" aria-labelledby="trilha-t"><h2 id="trilha-t">Por onde começar</h2>
<div class="bb-portas">${portas}</div><p class="bb-h2p">Cada nível é uma trilha curta, em ordem. O que você lê fica marcado neste aparelho.</p></section></div>
${caixas}
<nav class="bb-op" aria-label="Opções da Biblioteca" hidden>${opcoes}</nav>
<section id="aulas" aria-labelledby="aulas-t"><h2 id="aulas-t">Aulas rápidas</h2><p class="bb-h2p">O tabuleiro joga e explica, passo a passo. Um minuto ou dois cada.</p>
<div class="bb-aulas">${rapidas.map(a => `<a class="bb-aula" href="/aprender/${a.id}"><span class="bb-aula-tab">${miniatura(a.e[0].q.at(-1).f + ' w - - 0 1')}</span><strong>${esc(a.n)}</strong><small>${a.e.length} passos no tabuleiro</small></a>`).join('')}</div></section>
<div class="bb-artigos"><h2 id="artigos">Artigos</h2><p>Guias escritos para ler com calma, com diagramas e exemplos.</p></div>
<section aria-labelledby="dest-t"><h2 id="dest-t">Para ler agora</h2><p class="bb-h2p">Três bons primeiros guias para quem já sabe mexer as peças.</p>
<div class="bb-dest">${DESTAQUES.map(a => destaque(a)).join('')}</div></section>
<section id="todos" aria-labelledby="todos-t"><h2 id="todos-t">Todos os guias</h2><p class="bb-h2p">Por assunto. Toque no título para abrir.</p>
<p class="bb-vazio" hidden>Nenhum guia encontrado. Tente outra palavra.</p>
<nav class="bb-assuntos-pc" aria-label="Assuntos" hidden>${cats.map(([id, nome, n]) => `<a href="#c-${id}">${nome}<small>${n}</small></a>`).join('')}</nav>
<div class="bb-temas">${temas}</div></section>
<div class="bb-pag" hidden><button type="button">Anterior</button><span aria-live="polite"></span><button type="button">Próxima</button></div>
<section aria-labelledby="tb-t"><h2 id="tb-t">Também na Biblioteca</h2>
<div class="bb-tb"><a href="/partidas"><strong>Banco de partidas</strong><small>Milhares de partidas de torneios entre jogadores 2200+, para ver lance a lance.</small></a><a href="/aprender/glossario"><strong>Glossário</strong><small>Os termos do xadrez explicados em português.</small></a><a href="/puzzles"><strong>Puzzles</strong><small>Treine o que leu, no seu nível.</small></a><a href="/aberturas"><strong>Treino de aberturas</strong><small>Jogue as linhas da Italiana, Siciliana, Caro-Kann e outras, com correção na hora.</small></a></div></section>
<section class="ap-sobre bb-sobre" id="sobre">
<h2>Aprenda xadrez com exemplos que você pode testar</h2>
<p class="info-summary">${artigos.length} guias originais em português, com diagramas e sequências conferidas lance a lance. Leia um tema, depois procure o mesmo padrão em uma partida sua.</p>
<p class="ap-meta">${artigos.length} artigos · cerca de ${total} minutos de leitura no total · Atualizado em ${dataExtenso(recente)}</p>
</section>
<aside class="ap-cta"><div><strong>Do estudo para a prática</strong><p>Depois de ler, cole o PGN de uma partida sua e veja onde esses temas apareceram. A análise é gratuita e roda no seu navegador.</p></div><a class="btn-ap btn-ap-solid" href="/">Analisar uma partida</a></aside>
<nav class="bb-pe" aria-label="Mais" hidden><a href="/aprender/glossario">Glossário</a><a href="/puzzles">Puzzles</a><a href="#sobre">Sobre a Biblioteca</a></nav>
</main>
<dialog class="bb-pop" aria-labelledby="pop-t"><button type="button" class="bb-pop-x" data-resp="fechar" aria-label="Fechar">${ic('fechar')}</button>${miniatura(PGNParser.INITIAL_FEN)}<div class="bb-pop-txt"><p class="bb-pop-k">Bem-vindo à Biblioteca</p><h2 id="pop-t">Você já jogou xadrez antes?</h2><p class="bb-pop-p">Assim a gente mostra por onde começar.</p>
<div class="bb-pop-bts"><a class="bb-pop-bt bb-pop-sim" href="/aprender/${B5}" data-resp="leigo" autofocus><strong>Não, quero aprender</strong><small>Comece pelo Xadrez em 5 minutos: o tabuleiro joga sozinho e explica cada passo.</small></a><button type="button" class="bb-pop-bt" data-resp="sabe"><strong>Sim, já sei jogar</strong><small>Ver os guias por nível e por assunto.</small></button></div></div></dialog>
${FOOTER}
<script src="/js/pages/biblioteca-pc.js?v=1"></script>
${dadosJS({ guias: guiasJSON })}
</body>
</html>
`);
}

/* ── Puzzles (/puzzles): treino com rating, posições de partidas reais ── */
{
  const url = `${SITE}/puzzles`;
  const titulo = 'Puzzles de xadrez com rating: posições de partidas reais';
  const total = totalTreino.toLocaleString('pt-BR');
  const descricao = `${total} puzzles de xadrez de partidas reais, em português. Ache a sequência que ganha; seu rating sobe ou desce e a dificuldade acompanha o seu nível.`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: titulo, description: descricao, inLanguage: 'pt-BR', url },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Gambyte', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Puzzles', item: url }] }];
  const faixas = Object.keys(faixasPz).map(Number).sort((a, b) => a - b);
  const temas = Object.keys(TEMAS_TREINO).filter(t => Object.values(faixasPz).some(l => l.some(p => p[4].split(' ').includes(t))));
  fs.writeFileSync(path.join(ROOT, 'puzzles.html'), `${head({ titulo, descricao, url, tipo: 'website', ld, css: '/css/puzzles.css?v=18', js: ['/js/modules/pgn-parser.js?v=4', '/js/puzzles-motor.js?v=25', '/js/modules/puzzles-radar.js?v=3', '/js/modules/puzzles-teia.js?v=1', '/js/tela-app.js?v=23', '/js/modules/puzzles-acervo.js?v=1', '/js/modules/puzzles-barra.js?v=1', '/js/modules/sobre-pagina.js?v=2', '/js/pages/puzzles.js?v=36', '/js/modules/puzzles-nuvem.js?v=6', '/js/modules/player-dna.js?v=19', '/js/modules/dna-treino.js?v=7', '/js/data/pz-dia.js?v=1', '/js/pages/puzzles-posicoes.js?v=19'], cedo: '/js/pz-cedo.js' })}
<body class="info-page ap-page pzp-page" data-site="gambyte">
${NAV('')}
<main class="info-content ap-content pzp">
<nav class="pzp-modos" aria-label="O que treinar"><button type="button" data-modo="puzzles" aria-pressed="true">Puzzles</button><button type="button" data-modo="dia" aria-pressed="false">Do dia</button><button type="button" data-modo="posicoes" aria-pressed="false">Posições</button><a href="/radar" title="Radar de perigo: ache as suas peças que podem ser capturadas">Radar</a><a href="/seguro" title="Esse lance é seguro? Diga se o lance marcado perde material">Seguro?</a></nav>
<section class="pzp-palco" aria-label="Puzzle">
<div class="pz pzp-pz"><div class="pz-tab">${tabPuzzle(PGNParser.INITIAL_FEN, false)}</div><div class="pz-lado">
<div class="pzp-topo">
<div><h1>Puzzles</h1><p class="pzp-sub">Posições de partidas reais.</p></div>
<a class="pzp-rating" href="#seus-temas" title="Ver seus temas"><span>Seu rating</span><b class="pzp-r">800</b><small class="pzp-delta"></small></a>
</div>
<p class="pz-kicker">Carregando o puzzle…</p>
<p class="pz-obj"></p>
<p class="pz-msg" role="status" aria-live="polite"></p>
<noscript><p>Os puzzles precisam do JavaScript ligado.</p></noscript>
<div class="pz-expl" hidden><strong>Solução:</strong> <span class="lances pz-linha"></span></div>
<div class="pz-bts"></div>
<form class="pz-digitar barra-lance" autocomplete="off"><label for="pz-lance" class="pz-digitar-rot">Ou digite o lance</label><input id="pz-lance" type="text" autocapitalize="off" spellcheck="false" placeholder="ex.: Nf3 ou Cf3"><button type="submit" class="pz-bt">Jogar</button></form>
<p class="pzp-seguinte" hidden>Próximo puzzle em instantes…</p>
<div class="pzp-pe">
<div class="pzp-jogos"><a href="/radar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12l6.4-6.4"/></svg><span><strong>Radar de perigo</strong>Ache as peças que você pode perder.</span></a><a href="/seguro"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v5.5c0 4.6-3.2 8-8 9.5-4.8-1.5-8-4.9-8-9.5V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg><span><strong>Esse lance é seguro?</strong>Diga se o lance perde material.</span></a></div><label class="pzt-sel"><span>Tema</span><select class="pzp-tema"><option value="">Todos os temas</option>${temas.map(t => `<option value="${t}">${TEMAS_TREINO[t]}</option>`).join('')}</select></label>
<p class="pzp-placar"><span><b class="pzp-n">0</b> feitos</span><span><b class="pzp-seq">0</b> seguidos</span><span><b class="pzp-rec">0</b> recorde</span></p>
</div>
<p class="pzp-hist-tit">Últimos puzzles <small>· toque para rever</small></p><ol class="pzp-hist" aria-label="Últimos puzzles"></ol>
<section class="pzp-radar" id="seus-temas" aria-label="Seus temas"></section>
<p class="pzp-links"><button type="button" data-sobre aria-haspopup="dialog">Sobre esta página</button><button type="button" data-feedback aria-haspopup="dialog">Enviar feedback</button></p>
</div></div>
</section>
<section class="pzp-pos" id="pzp-pos" aria-label="Suas posições" hidden></section>
<section class="ap-sobre"><h2>Como funciona</h2>
<p>Cada puzzle vem de uma partida real. O adversário faz um lance que abre uma chance, e você acha a sequência que aproveita. Toque na peça e depois na casa, ou arraste a peça. Pular mostra a sequência inteira no tabuleiro, e os quadradinhos dos últimos puzzles abrem cada um de novo para você rever.</p>
<p>Você começa com 800 de rating. Acertou, o rating sobe e os próximos ficam mais difíceis. Errou um lance ou pulou, ele desce e os próximos ficam mais fáceis. Só a primeira tentativa conta: errou uma vez e depois acertou, conta como erro. A dica marca a peça que se mexe e vale meio acerto. No começo o rating anda mais rápido, até chegar ao seu nível.</p>
<p>São ${total} posições, de 400 a 3000 de dificuldade. O próximo puzzle fica sempre perto do seu rating, em geral a menos de 50 pontos. Os novos vêm primeiro, e um que você já fez só pode voltar depois de uns quatro meses. O rating e o histórico ficam guardados neste aparelho (e na sua conta, se você entrar) e aparecem em <a href="#seus-temas">Seus temas</a>, ao lado do tabuleiro (no celular, no botão Temas). Em <b>Suas posições</b>, no alto da página, os lances em que você errou nas suas próprias partidas viram exercícios como estes, saídos do plano de treino do DNA: acertou de primeira, a posição volta em 1, 3, 7 e 21 dias; errou, volta amanhã.</p>
<p>As posições vêm da base aberta de puzzles do Lichess (domínio público) e cada lance foi conferido pelo motor de regras do Gambyte.</p>
<h2>Perguntas rápidas</h2>
<div class="home-faq">
<details><summary>Preciso de conta para fazer puzzles?</summary><p>Não. Sem conta, o rating e o histórico ficam neste aparelho. Com uma conta grátis, eles vão junto para qualquer aparelho em que você entrar.</p></details>
<details><summary>Quantos puzzles por dia vale a pena fazer?</summary><p>Poucos e com atenção rendem mais que muitos no chute. Dez a vinte por dia, calculando a sequência inteira antes de mexer a primeira peça, treinam o que conta na partida: ver o lance do adversário e o seu próximo lance juntos.</p></details>
<details><summary>Errei. Como aproveitar o erro?</summary><p>Antes de pular, olhe a posição de novo e pergunte o que o lance certo ameaça. Depois toque no quadradinho do puzzle em Últimos puzzles e refaça. Se o mesmo tema aparece sempre em vermelho em Seus temas, leia o guia dele na Biblioteca.</p></details>
<details><summary>Meu rating de puzzle é o meu rating de partida?</summary><p>Não. Ele mede o quanto você acha táticas sem relógio e sabendo que existe uma. Numa partida ninguém avisa, por isso quem tem rating alto em puzzles costuma ter rating de partida mais baixo.</p></details>
</div></section>
<aside class="ap-cta"><div><strong>Quer entender o tema primeiro?</strong><p>Os guias de tática explicam garfo, cravada, ataque descoberto e os padrões de mate, com diagramas.</p></div><a class="btn-ap btn-ap-solid" href="/aprender/#trilha">Ver os guias</a></aside>
</main>
${FOOTER}
<script type="application/json" id="pz-faixas">${JSON.stringify({ f: faixas, p: faixas.map(f => partesPz[f]) })}</script>
</body>
</html>
`);
  if (fs.existsSync(path.join(OUT, 'puzzles.html'))) fs.unlinkSync(path.join(OUT, 'puzzles.html'));
}

/* ── Radar de perigo (/radar): achar as próprias peças em perigo ── */
{
  const url = `${SITE}/radar`;
  const titulo = 'Radar de perigo: ache as peças que você vai perder';
  const total = (fs.readFileSync(path.join(ROOT, 'js/data/radar-posicoes.js'), 'utf8').match(/^\{"f"/gm) || []).length;
  const descricao = `Minijogo de xadrez grátis: toque nas suas peças que o adversário pode capturar com ganho de material. ${total} posições de partidas reais, com explicação.`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: titulo, description: descricao, inLanguage: 'pt-BR', url },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Gambyte', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Puzzles', item: SITE + '/puzzles' },
      { '@type': 'ListItem', position: 3, name: 'Radar de perigo', item: url }] }];
  fs.writeFileSync(path.join(ROOT, 'radar.html'), `${head({ titulo, descricao, url, tipo: 'website', ld, css: '/css/radar.css?v=3', js: ['/js/modules/pgn-parser.js?v=4', '/js/puzzles-motor.js?v=25', '/js/tela-app.js?v=23', '/js/modules/sobre-pagina.js?v=2', '/js/modules/player-dna.js?v=19', '/js/modules/dna-treino.js?v=9', '/js/modules/radar-regra.js?v=1', '/js/data/radar-posicoes.js?v=1', '/js/pages/radar.js?v=3'], cedo: '/js/pz-cedo.js' })}
<body class="info-page ap-page rd-page" data-site="gambyte">
${NAV('')}
<main class="info-content ap-content rd" id="rd-jogo" data-t="inicio">
<header id="rd-topo"><h1>Radar de perigo</h1><p class="av-som"></p><button type="button" id="rd-sair" aria-label="Parar e voltar ao início"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></header>
<div id="rd-tab" class="tab" role="group" aria-label="Tabuleiro"></div>
<div id="rd-cx"><noscript><p>O Radar precisa do JavaScript ligado.</p></noscript>
<div id="rd-jg" hidden><div id="rd-txt"><p id="rd-vezk"></p><p id="rd-perg"></p><div id="rd-fala" role="status"></div></div>
<div id="rd-tempo"><span id="rd-seg" class="rd-nu"></span><div id="rd-barra" aria-hidden="true"><i></i></div></div>
<div id="rd-rodada"><div id="rd-placar"><h2 id="rd-rt">Sua rodada</h2><span><b id="rd-pos"></b><span class="rd-pc">tabuleiro</span></span><span><b id="rd-ac"></b> <span>certos</span></span><span class="pt" title="Rating do Radar"><span class="rd-pc">Rating do Radar</span><span class="li"><b class="pts"></b><i class="dl"></i></span><span class="rd-pc mel"></span></span></div><div id="rd-fita" class="fita" role="img"></div></div>
<div id="rd-pe"><button type="button" class="rd-bt" id="rd-bt"></button></div></div>
<div id="rd-telas"><section class="rd-tela" id="rd-inicio"><div class="rd-corpo">
<div id="rd-conv"><h2>Ache o perigo antes do adversário</h2><p>Jogue 14 posições e ganhe seu rating.</p></div>
<div id="rd-nv"><h2>Rating do Radar</h2><p><b></b><span></span></p><small></small></div>
<div id="rd-hist"><svg viewBox="0 0 300 56" preserveAspectRatio="none" role="img"></svg><p></p></div>
<p id="rd-fraco"><span>Ponto fraco</span><strong></strong><small></small></p>
<ol class="rd-passos" aria-label="Como funciona"><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/></svg><span>Toque nas suas peças em perigo, se houver.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21 14 10M8 10h6v6"/><rect x="15" y="3" width="6" height="6" rx="1"/></svg><span>Errou? As setas mostram quem ataca.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="8"/><path d="M12 9v4.5l3 2M9.5 2h5"/></svg><span>Quanto maior o rating, menos tempo.</span></li></ol>
<div class="rd-tipos"></div>
</div><div class="rd-bts"><label class="rd-rl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="8"/><path d="M12 9v4.5l3 2M9.5 2h5M3 3l18 18"/></svg><span>Sem relógio<small>Pense à vontade. O rating não muda.</small></span><input type="checkbox" role="switch" id="rd-semr"></label><button type="button" class="rd-bt f" id="rd-vai">Começar</button><div class="rd-dois"><button type="button" class="rd-bt q" id="rd-vai2"></button><button type="button" class="rd-bt q" id="rd-abre" aria-haspopup="dialog">Como funciona</button></div></div></section>
<section class="rd-tela" id="rd-fim" hidden><div class="rd-corpo"><h2 id="rd-ft"></h2><p id="rd-fp"></p><div id="rd-fita2"></div><dl id="rd-fd"></dl></div><div class="rd-bts"><button type="button" class="rd-bt f" id="rd-f1"></button><button type="button" class="rd-bt q" id="rd-f2">Voltar ao início</button></div></section></div>
<p class="rd-links"><button type="button" data-sobre aria-haspopup="dialog">Sobre esta página</button><button type="button" data-feedback aria-haspopup="dialog">Enviar feedback</button></p></div>
<section class="ap-sobre"><h2>Como funciona</h2>
<p>O tabuleiro mostra uma posição de partida real. Toque nas suas peças que o adversário pode capturar agora e sair ganhando material. Peão também conta, o rei não. Às vezes não há nenhuma peça em perigo, e aí a resposta é o botão embaixo.</p>
<p>São quatro tipos de perigo: peça sem defesa, peça atacada por outra mais barata, troca em que o adversário tem mais atacantes do que você tem defensores, e defesa que não vale porque o defensor está cravado no rei. Quando você erra, as setas mostram quem captura e uma frase explica o motivo.</p>
<p>A rodada tem 14 tabuleiros misturados. No fim, o Radar compara o que você achou com o esperado pela dificuldade de cada posição. Se um tipo escapou bem mais que os outros, ele vira um treino só dele, que termina com lances para salvar a peça. Se não dá para saber, a página diz isso.</p>
<p>São ${total} posições da base aberta do Lichess (domínio público), sem nome de jogador. O tempo sai do seu rating do Radar: quanto maior, menos segundos.</p>
<h2>Perguntas rápidas</h2>
<div class="home-faq">
<details><summary>O que é o rating do Radar?</summary><p>É o único número deste jogo. Sobe quando você acha o perigo e desce quando erra, conforme a dificuldade e o tempo. Quanto maior ele fica, menos segundos você tem por tabuleiro. Só vale na rodada misturada com relógio. Não é o seu rating de partida nem o dos Puzzles.</p></details>
<details><summary>Em que rating eu começo?</summary><p>Se o seu DNA já tem um nível medido neste aparelho, o Radar começa por ele. Se não tem, começa em 1000 e o número anda rápido nos primeiros tabuleiros.</p></details>
<details><summary>Onde fica o meu progresso?</summary><p>Só neste aparelho. Limpar os dados do site no navegador apaga o rating e as rodadas.</p></details>
</div></section>
<aside class="ap-cta"><div><strong>Quer ganhar as peças soltas do adversário?</strong><p>Nos Puzzles, você acha a sequência que ganha em posições de partidas reais.</p></div><a class="btn-ap btn-ap-solid" href="/puzzles">Ir para os Puzzles</a></aside>
</main>
${FOOTER}
</body>
</html>
`);
}

/* ── Esse lance é seguro? (/seguro): mesma tela do Radar, com duas respostas ── */
{
  const url = `${SITE}/seguro`;
  const titulo = 'Esse lance é seguro? Descubra antes de jogar';
  const total = (fs.readFileSync(path.join(ROOT, 'js/data/seguro-posicoes.js'), 'utf8').match(/^\{"f"/gm) || []).length;
  const descricao = `Minijogo de xadrez grátis: diga se o lance marcado é seguro ou perde material. ${total} posições de partidas reais, com a resposta no tabuleiro.`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: titulo, description: descricao, inLanguage: 'pt-BR', url },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Gambyte', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Puzzles', item: SITE + '/puzzles' },
      { '@type': 'ListItem', position: 3, name: 'Esse lance é seguro?', item: url }] }];
  fs.writeFileSync(path.join(ROOT, 'seguro.html'), `${head({ titulo, descricao, url, tipo: 'website', ld, css: '/css/radar.css?v=3', js: ['/js/modules/pgn-parser.js?v=4', '/js/puzzles-motor.js?v=25', '/js/tela-app.js?v=23', '/js/modules/sobre-pagina.js?v=2', '/js/modules/player-dna.js?v=19', '/js/data/seguro-posicoes.js?v=1', '/js/pages/seguro.js?v=1'], cedo: '/js/pz-cedo.js' })}
<link rel="stylesheet" href="/css/seguro.css?v=1">
<body class="info-page ap-page rd-page" data-site="gambyte">
${NAV('')}
<main class="info-content ap-content rd" id="rd-jogo" data-nome="Lance seguro?" data-t="inicio">
<header id="rd-topo"><h1>Esse lance é seguro?</h1><p class="av-som"></p><button type="button" id="rd-sair" aria-label="Parar e voltar ao início"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></header>
<div id="rd-tab" class="tab" role="img" aria-label="Tabuleiro"></div>
<div id="rd-cx"><noscript><p>O jogo precisa do JavaScript ligado.</p></noscript>
<div id="rd-jg" hidden><div id="rd-txt"><p id="rd-vezk"></p><p id="rd-perg"></p><div id="rd-fala" role="status"></div></div>
<div id="rd-tempo"><span id="rd-seg" class="rd-nu"></span><div id="rd-barra" aria-hidden="true"><i></i></div></div>
<div id="rd-rodada"><div id="rd-placar"><h2 id="rd-rt">Sua rodada</h2><span><b id="rd-pos"></b><span class="rd-pc">posição</span></span><span><b id="rd-ac"></b> <span>certos</span></span><span class="pt" title="Rating deste jogo"><span class="rd-pc">Rating</span><span class="li"><b class="pts"></b><i class="dl"></i></span><span class="rd-pc mel"></span></span></div><div id="rd-fita" class="fita" role="img"></div></div>
<div id="rd-pe"></div></div>
<div id="rd-telas"><section class="rd-tela" id="rd-inicio"><div class="rd-corpo">
<div id="rd-conv"><h2>Olhe antes de soltar a peça</h2><p>Jogue 12 posições e ganhe seu rating.</p></div>
<div id="rd-nv"><h2>Seu rating neste jogo</h2><p><b></b><span></span></p><small></small></div>
<div id="rd-hist"><svg viewBox="0 0 300 56" preserveAspectRatio="none" role="img"></svg><p></p></div>
<p id="rd-fraco"><span>O que mais escapa</span><strong></strong><small></small></p>
<ol class="rd-passos" aria-label="Como funciona"><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/></svg><span>Um lance aparece marcado.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21 14 10M8 10h6v6"/><rect x="15" y="3" width="6" height="6" rx="1"/></svg><span>Diga se é seguro ou se perde material.</span></li><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="8"/><path d="M12 9v4.5l3 2M9.5 2h5"/></svg><span>Quanto maior o rating, menos tempo.</span></li></ol>
<div class="rd-tipos"></div>
</div><div class="rd-bts"><label class="rd-rl"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="8"/><path d="M12 9v4.5l3 2M9.5 2h5M3 3l18 18"/></svg><span>Sem relógio<small>Pense à vontade. O rating não muda.</small></span><input type="checkbox" role="switch" id="rd-semr"></label><button type="button" class="rd-bt f" id="rd-vai">Começar</button><div class="rd-dois"><button type="button" class="rd-bt q" id="rd-abre" aria-haspopup="dialog">Como funciona</button></div></div></section>
<section class="rd-tela" id="rd-fim" hidden><div class="rd-corpo"><h2 id="rd-ft"></h2><p id="rd-fp"></p><div id="rd-fita2"></div><dl id="rd-fd"></dl></div><div class="rd-bts"><button type="button" class="rd-bt f" id="rd-f1">Outra rodada</button><button type="button" class="rd-bt q" id="rd-f2">Voltar ao início</button></div></section></div>
<p class="rd-links"><button type="button" data-sobre aria-haspopup="dialog">Sobre esta página</button><button type="button" data-feedback aria-haspopup="dialog">Enviar feedback</button></p></div>
<section class="ap-sobre"><h2>Como funciona</h2>
<p>O tabuleiro mostra uma posição de partida real, com um lance marcado. Alguém jogou esse lance de verdade. Diga se ele é seguro ou se perde material. Depois da resposta, a sequência passa no tabuleiro.</p>
<p>São quatro jeitos de perder material: pôr a peça onde ela cai, tirar a defesa de outra, esquecer uma ameaça que já existia e permitir um golpe em seguida, como um garfo.</p>
<p>Seguro ou não é sorteado a cada posição, metade das vezes para cada lado. Contar os que já saíram não ajuda.</p>
<p>São ${total} posições da base aberta do Lichess (domínio público), sem nome de jogador, conferidas pelo Stockfish 18.</p>
<h2>Perguntas rápidas</h2>
<div class="home-faq">
<details><summary>O que é o rating deste jogo?</summary><p>Sobe quando você acerta e desce quando erra, conforme a dificuldade e o tempo. Quanto maior, menos segundos por posição. Não é o seu rating de partida nem o do Radar.</p></details>
<details><summary>Onde fica o meu progresso?</summary><p>Só neste aparelho. Limpar os dados do site no navegador apaga o rating e as rodadas.</p></details>
</div></section>
<aside class="ap-cta"><div><strong>Quer ganhar as peças soltas do adversário?</strong><p>Nos Puzzles, você acha a sequência que ganha em posições de partidas reais.</p></div><a class="btn-ap btn-ap-solid" href="/puzzles">Ir para os Puzzles</a></aside>
</main>
${FOOTER}
</body>
</html>
`);
}

/* ── Treino de aberturas (/aberturas): as linhas de tools/aberturas.mjs,
   conferidas lance a lance e posição a posição contra a base ECO ── */
{
  const arq = 'aberturas.mjs';
  const ECO = new Function(fs.readFileSync(path.join(ROOT, 'js/data/eco-data.js'), 'utf8') + '\nreturn ECO_RAW;')();
  const pos = fen => fen.split(' ').slice(0, 3).join(' ');
  const livro = new Set([pos(PGNParser.INITIAL_FEN)]);
  for (const [seq] of ECO) {
    let st = PGNParser.fenToBoard(PGNParser.INITIAL_FEN);
    for (const san of seq.split(' ')) { st = PGNParser.applyMove(st, san); if (!st) break; livro.add(pos(PGNParser.boardToFen(st))); }
  }
  if (new Set(ABERTURAS.map(a => a.id)).size !== ABERTURAS.length) falha(arq, 'abertura repetida');
  const { jogos: jogosBanco, pos: freq } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/aberturas-freq.json'), 'utf8'));
  // nó no JSON: [pai, san, uci, frase, setas, %, erro, nome do caminho?]. %: das partidas do banco que passaram pela posição
  // (só com 50 ou mais); -1 = a mais comum de 20 a 49 partidas; null = sem número.
  const dados = arvores(m => falha(arq, m)).map(a => {
    const lista = [], indice = new Map([[a.raiz, -1]]);
    for (const [cam, n] of a.nos) {
      if (n === a.raiz) continue;
      if (!n.fora && !livro.has(pos(n.fen))) falha(arq, `${a.id}: "${cam}" sai da base ECO`);
      const pai = a.nos.get(cam.split(' ').slice(0, -1).join(' '));
      let q = null;
      if (pai.filhos.length > 1 && !n.meu && !n.erro) {
        const c = freq[posicao(pai.fen)];
        if (!c) falha(arq, `${a.id}: bifurcação sem contagem em "${cam}" (rode node tools/aberturas-freq.mjs)`);
        else {
          const tot = Object.values(c).reduce((x, y) => x + y, 0), v = c[n.san.replace(/[+#]/g, '')] || 0;
          if (tot >= 50 && v) q = Math.round(v / tot * 100);
          else if (tot >= 20 && v && v === Math.max(...Object.values(c))) q = -1;
        }
      }
      indice.set(n, lista.length);
      lista.push([indice.get(pai), n.san, n.uci, n.txt, n.setas, q, n.erro && !n.meu && !pai.erro ? 1 : 0, ...(n.galho ? [n.galho] : [])]);
    }
    const folha = l => indice.get(l.nos[l.nos.length - 1]);
    // miniatura e tabuleiro de entrada: o tronco das linhas principais; se for curto demais, a primeira linha
    const orig = ABERTURAS.find(x => x.id === a.id).linhas.map(l => l.lances.split(' '));
    let tronco = 0;
    while (orig.every(l => l[tronco] && l[tronco] === orig[0][tronco])) tronco++;
    const cara = orig[0].slice(0, a.mini || (tronco > 1 ? Math.min(tronco, 8) : 8)).join(' ');
    return { id: a.id, nome: a.nome, lado: a.lado, guia: a.guia || '', resumo: a.resumo, mini: a.nos.get(cara).fen.split(' ')[0], n: lista,
      linhas: a.linhas.filter(l => !l.erro).map(l => ({ id: l.id, nome: l.nome, m: l.nos.map(n => n.uci), f: folha(l) })),
      desvios: a.linhas.filter(l => l.erro).map(l => ({ id: l.id, nome: l.nome, f: folha(l) })) };
  });
  const quantas = a => a.linhas.length + a.desvios.length;
  const totalLinhas = dados.reduce((n, a) => n + quantas(a), 0);
  const url = `${SITE}/aberturas`;
  const titulo = 'Treino de aberturas de xadrez: jogue as linhas da teoria';
  const descricao = `Treine ${dados.length} aberturas e ${totalLinhas} variantes no tabuleiro, da Italiana e da Espanhola à Siciliana, Caro-Kann, Índia do Rei e Nimzo-Índia. Você joga, o site responde com a teoria e explica cada lance.`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: titulo, description: descricao, inLanguage: 'pt-BR', url },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Gambyte', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Treino de aberturas', item: url }] }];
  const a0 = dados[0];
  // As mesmas abas ficam no topo de partidas.html (feita à mão): copie de lá se mudar aqui.
  const estudoAbas = atual => `<nav class="est-abas" aria-label="Aberturas e partidas de mestres">${[
    ['/aberturas', 'aberturas', 'Treino de aberturas', 'Jogue a teoria lance a lance'],
    ['/partidas', 'tabuleiro', 'Partidas de mestres', 'Torneios entre jogadores 2200+']].map(([href, ic, nome, sub]) =>
    `<a href="${href}"${href === atual ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[ic]}</svg><span><strong>${nome}</strong><small>${sub}</small></span></a>`).join('')}</nav>`;
  const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  fs.writeFileSync(path.join(ROOT, 'aberturas.html'), `${head({ titulo, descricao, url, tipo: 'website', ld, css: '/aberturas.css?v=15', js: ['/js/modules/pgn-parser.js?v=4', '/js/puzzles-motor.js?v=25', '/js/tela-app.js?v=23', '/js/pages/aberturas.js?v=8', '/js/modules/sobre-pagina.js?v=2', '/js/modules/aberturas-nuvem.js?v=1'], cedo: '/js/pz-cedo.js' })}
<body class="info-page ap-page pzp-page abp-page" data-site="gambyte">
${NAV('')}
<main class="info-content ap-content pzp abp">
${estudoAbas('/aberturas')}
<section class="pzp-palco" aria-label="Treino">
<div class="pz pzp-pz"><div class="pz-tab">${tabPuzzle(PGNParser.INITIAL_FEN, false)}</div><div class="pz-lado">
<div class="pzp-topo"><div><h1>Treino de aberturas</h1><p class="pzp-sub">Aprenda cada vertente pela resposta do adversário, depois pratique.</p></div></div>
<div class="ab-barra"><button type="button" class="ab-abrir" aria-haspopup="dialog"><canvas width="96" height="96" aria-hidden="true"></canvas><span><small>Abertura</small><b>${esc(a0.nome)}</b></span>${ic('dir')}</button></div>
<p class="pz-kicker">${esc(a0.nome)}</p>
<p class="pz-obj"></p>
<p class="pz-msg" role="status" aria-live="polite"></p>
<noscript><p>O treino precisa do JavaScript ligado.</p></noscript>
<p class="ab-porque" aria-live="polite">${esc(a0.resumo)}</p>
<div class="pz-expl" hidden><strong>Linha:</strong> <span class="lances pz-linha"></span></div>
<div class="pz-bts"></div>
<form class="pz-digitar" autocomplete="off"><label for="pz-lance" class="pz-digitar-rot">Ou digite o lance</label><input id="pz-lance" type="text" autocapitalize="off" spellcheck="false" placeholder="ex.: Nf3 ou Cf3"><button type="submit" class="pz-bt">Jogar</button></form>
<div class="ab-vert"><p class="ab-vert-tit"><b>Vertentes</b> <span class="ab-vert-n"></span></p><div class="ab-mapa"><ul>${a0.linhas.map(l => `<li><span class="ab-folha">${esc(l.nome)}</span></li>`).join('')}</ul></div><p class="ab-guia"${a0.guia ? '' : ' hidden'}><a href="/aprender/${a0.guia}">Ler o guia da abertura</a></p></div>
<p class="pzp-links"><button type="button" data-sobre aria-haspopup="dialog">Sobre esta página</button><button type="button" data-feedback aria-haspopup="dialog">Enviar feedback</button></p>
<div class="ab-sel"><label class="ab-busca"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" placeholder="Buscar abertura ou variante" aria-label="Buscar abertura ou variante" autocomplete="off" spellcheck="false"></label><div class="ab-lados" role="group" aria-label="De que lado você joga"><button type="button" data-lado="w" aria-pressed="true">Com as brancas</button><button type="button" data-lado="b" aria-pressed="false">Com as pretas</button></div>${[['w', 'Com as brancas'], ['b', 'Com as pretas']].map(([lado, rot]) => `<ul class="ab-cartoes" data-lado="${lado}" aria-label="${rot}">${dados.filter(a => a.lado === lado).map(a => `<li><button type="button" data-ab="${a.id}" data-busca="${esc(semAcento([a.nome, a.resumo, ...a.linhas.concat(a.desvios).map(l => l.nome)].join(' ')))}"><canvas width="112" height="112" aria-hidden="true"></canvas><span><b>${esc(a.nome)}</b><small class="ab-resumo">${esc(a.resumo)}</small><small class="ab-prog">0 de ${quantas(a)}</small></span></button></li>`).join('')}</ul>`).join('')}<p class="ab-nada" hidden>Nenhuma abertura com esse nome.</p></div>
</div></div>
</section>
<section class="ap-sobre"><h2>Como funciona</h2>
<p>Toque na abertura para trocar. Em Aprender, a aula anda lance a lance, com a ideia de cada um, e para nos momentos em que o adversário pode escolher: toque no que ele jogou e veja a sua resposta. Em Praticar, você joga e o adversário varia: responde mais vezes com os lances comuns e com os que você errou. O mapa das vertentes mostra as que você já domina.</p>
<p>Na prática, jogue os lances do seu lado, tocando na peça e depois na casa ou arrastando. O site responde com o lance da teoria. Se o seu lance não for o da linha, ele volta, a casa de saída e a de chegada do lance certo ficam marcadas e uma frase explica o porquê. A cada lance certo aparece também a ideia por trás dele.</p>
<p>Cada variante tem a própria agenda de revisão. Fez a linha inteira sem erro e sem ajuda, ela volta em 1, 3, 7 e depois 21 dias; errou, volta amanhã. Depois de três revisões seguidas sem erro, em dias diferentes, a variante fica marcada como dominada. O progresso fica guardado neste aparelho e, se você entrar na sua conta, também nela.</p>
<p>São ${dados.length} aberturas e ${totalLinhas} variantes. Cada posição de teoria está na base aberta de aberturas do Lichess (classificação ECO), a mesma que o analisador usa para dar nome à abertura da sua partida, e cada lance foi conferido pelo motor de regras do Gambyte. Nas aberturas com mais respostas, algumas linhas seguem além da base: esses lances foram conferidos no Stockfish. As porcentagens são de ${jogosBanco.toLocaleString('pt-BR')} partidas de torneios entre jogadores 2200+, as mesmas da página <a href="/partidas">Partidas de mestres</a>.</p>
<h2>Perguntas rápidas</h2>
<div class="home-faq">
<details><summary>Qual abertura escolher?</summary><p>Uma de brancas e uma contra 1.e4 já cobrem a maior parte das suas partidas. Para começar, a Italiana ou a Londres de brancas, e a Caro-Kann ou a Francesa de pretas, que têm planos claros e poucas armadilhas. A Siciliana e o Gambito da Dama pedem mais teoria e recompensam quem já joga há um tempo.</p></details>
<details><summary>Preciso decorar todas as variantes?</summary><p>Não. Decore a linha principal e entenda por que cada lance é jogado: a frase que aparece a cada acerto é para isso. Quem sabe o porquê encontra um bom lance quando o adversário sai da teoria.</p></details>
<details><summary>E se o adversário jogar outra coisa?</summary><p>É o que o modo Aprender mostra: nos momentos que importam, as respostas mais usadas e o que fazer contra cada uma. Mesmo assim, na partida real ele vai sair da linha cedo ou tarde. Siga os princípios de abertura (centro, desenvolvimento, rei seguro) e depois analise a partida no Gambyte: o analisador mostra o nome da abertura e onde a teoria acabou.</p></details>
<details><summary>Quanto tempo por dia?</summary><p>Cinco a dez minutos bastam. As variantes que vencem a revisão aparecem sozinhas, então é só abrir a página e jogar as que estiverem marcadas para hoje.</p></details>
</div></section>
<aside class="ap-cta"><div><strong>Quer entender os planos primeiro?</strong><p>Os guias de aberturas explicam as ideias da Italiana, do Gambito da Dama e da Siciliana, com diagramas.</p></div><a class="btn-ap btn-ap-solid" href="/aprender/#todos">Ver os guias</a></aside>
</main>
${FOOTER}
<script type="application/json" id="ab-dados">${JSON.stringify(dados)}</script>
</body>
</html>
`);
}

/* ── Partidas de exemplo para a página inicial ─────────────────── */
fs.writeFileSync(path.join(ROOT, 'js/data/sample-games.js'),
  `/* Gerado por tools/build.mjs a partir das partidas dos artigos — não edite à mão. */\nconst SAMPLE_GAMES = ${JSON.stringify(partidas, null, 2)};\n`);

/* ── Sitemap ───────────────────────────────────────────────────── */
{
  // Guia de análise (/como-usar): o corpo vem de tools/guia.html, com os
  // diagramas conferidos como os dos artigos.
  {
    const corpo = fs.readFileSync(path.join(ROOT, 'tools', 'guia.html'), 'utf8')
      .replace(/\[\[tab ([^\]]*)\]\]/g, (_, at) => diagrama('guia.html', attrs(at)));
    const pag = path.join(ROOT, 'como-usar.html');
    const html = fs.readFileSync(pag, 'utf8');
    if (!/<article>[\s\S]*<\/article>/.test(html)) throw new Error('como-usar.html sem <article>');
    fs.writeFileSync(pag, html.replace(/<article>[\s\S]*<\/article>/, () => '<article>\n' + corpo + '</article>'));
  }
  const fixas = ['', 'jogar', 'aula', 'dna', 'aprender/', 'puzzles', 'radar', 'seguro', 'aberturas', 'partidas', 'como-usar', 'sobre', 'novidades', 'contato', 'gambyte-premium', 'privacidade', 'termos', 'licencas'];
  // lastmod de cada página = último commit do arquivo dela (o índice do Aprender usa o artigo mais recente)
  const recente = artigos.map(a => a.meta.atualizado).sort().pop();
  const dataDe = u => u === 'aprender/' ? recente : ultimaData(u === '' ? 'index.html' : u + '.html');
  const urls = [...fixas.map(u => [u, dataDe(u)]), [`aprender/${B5}`, B5_DATA], ...artigos.map(a => [`aprender/${a.meta.slug}`, a.meta.atualizado])];
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`
    + urls.map(([u, d]) => `  <url><loc>${SITE}/${u}</loc><lastmod>${d}</lastmod></url>`).join('\n') + `\n</urlset>\n`);
}

if (erros.length) {
  console.error(`\n${erros.length} problema(s) encontrado(s):\n- ` + erros.join('\n- '));
  process.exit(1);
}
const totalPalavras = artigos.reduce((n, a) => n + a.meta.palavras, 0);
console.log(`OK: ${artigos.length} artigos, ${totalPalavras} palavras, ${Object.keys(partidas).length} partidas de exemplo.`);
for (const a of artigos) console.log(`  ${String(a.meta.palavras).padStart(5)} palavras  ${a.meta.slug}`);
