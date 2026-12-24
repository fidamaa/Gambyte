/* Junta tools/aberturas.mjs e tools/aberturas-ramos.mjs numa árvore por
   abertura: as linhas que começam igual dividem o tronco. Usado pelo build e
   pela contagem de frequência (tools/aberturas-freq.mjs). */
import { ABERTURAS } from './aberturas.mjs';
import { RAMOS, GALHOS } from './aberturas-ramos.mjs';
import { PGNParser, legais } from './regras.mjs';

export const posicao = fen => fen.split(' ').slice(0, 3).join(' ');

function lerRamos(txt) {
  return (txt || '').split(/^# /m).slice(1).map(bloco => {
    const i = bloco.indexOf('\n'), [id, nome, tipo] = bloco.slice(0, i).split('|').map(x => x.trim());
    const passos = [];
    let fora = false;
    for (const t of bloco.slice(i).match(/\{[^}]*\}|[^\s{}]+/g) || []) {
      if (t === '/') fora = true;
      else if (t[0] === '{') passos[passos.length - 1].txt = t.slice(1, -1).trim();
      else passos.push({ san: t, fora });
    }
    return { id, nome, erro: tipo === 'erro', passos };
  });
}

const memo = new Map();
const lancesDe = fen => { if (!memo.has(fen)) memo.set(fen, legais(fen)); return memo.get(fen); };
/** Casas que a peça que chegou em `casa` ataca de verdade (com as outras peças no caminho). */
function atacadas(fen, casa) {
  const b = PGNParser.fenToBoard(fen).board, c = 'abcdefgh'.indexOf(casa[0]), r = 8 - casa[1], p = b[r][c], t = p.toLowerCase(), out = [];
  const ir = (dirs, longe) => { for (const [dc, dr] of dirs) for (let k = 1; k <= (longe ? 7 : 1); k++) { const x = c + dc * k, y = r + dr * k; if (x < 0 || x > 7 || y < 0 || y > 7) break; out.push('abcdefgh'[x] + (8 - y)); if (b[y][x]) break; } };
  const R = [[1, 0], [-1, 0], [0, 1], [0, -1]], D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  if (t === 'p') ir(p === 'P' ? [[1, -1], [-1, -1]] : [[1, 1], [-1, 1]], false);
  else if (t === 'n') ir([[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], false);
  else ir(t === 'r' ? R : t === 'b' ? D : R.concat(D), t !== 'k');
  return out;
}

/** [{ ...abertura, linhas: [{ id, nome, erro, nos }], nos: Map(caminho → nó) }]
    nó = { san, uci, fen, k (meios-lances já jogados), txt, meu, fora, setas, filhos } */
export function arvores(falha = m => { throw new Error(m); }) {
  return ABERTURAS.map(a => {
    const brancas = a.lado === 'w', blocos = lerRamos(RAMOS[a.id]), ramos = blocos.filter(r => r.id !== '~'), porCaminho = new Map(Object.entries(a.por)), porPosicao = new Map();
    const base = a.linhas.map(l => ({ id: l.id, nome: l.nome, erro: false, passos: l.lances.split(' ').map(san => ({ san })) }));
    const linhas = base.map(l => ramos.find(r => r.id === l.id) || l).concat(ramos.filter(r => !base.some(l => l.id === r.id)));
    // bloco "~": só frases para lances que já existem nas linhas
    for (const b of blocos.filter(r => r.id === '~')) {
      let cam = '';
      for (const p of b.passos) { cam += (cam ? ' ' : '') + p.san; if (p.txt && !a.por[cam]) porCaminho.set(cam, p.txt); }
    }
    const raiz = { k: 0, fen: PGNParser.INITIAL_FEN, filhos: [] }, nos = new Map([['', raiz]]);
    const ids = new Set();
    for (const l of linhas) {
      if (ids.has(l.id)) falha(`${a.id}: variante repetida ${l.id}`);
      ids.add(l.id);
      let no = raiz, cam = '';
      l.nos = [];
      for (const p of l.passos) {
        cam += (cam ? ' ' : '') + p.san;
        if (!nos.has(cam)) {
          const m = lancesDe(no.fen).find(x => x.san === p.san);
          if (!m) { falha(`${a.id}/${l.id}: lance ilegal ou mal anotado em "${cam}"`); return null; }
          const novo = { san: m.san, uci: m.uci, fen: m.fen, k: no.k + 1, meu: (no.k % 2 === 0) === brancas, fora: !!p.fora, erro: true, filhos: [] };
          no.filhos.push(novo); nos.set(cam, novo);
        }
        no = nos.get(cam);
        if (!p.fora) no.fora = false;
        if (!l.erro) no.erro = false;          // só é erro o lance que nenhuma linha boa usa
        l.nos.push(no);
        if (p.txt) { if (porCaminho.has(cam) && porCaminho.get(cam) !== p.txt && !a.por[cam]) falha(`${a.id}/${l.id}: duas frases para "${cam}"`); porCaminho.set(cam, p.txt); }
      }
      if (!no.meu) falha(`${a.id}/${l.id}: a linha tem que terminar num lance de quem treina`);
      if (no.filhos.length) falha(`${a.id}/${l.id}: outra linha continua esta; aumente-a`);
    }
    for (const l of linhas) { const n = l.nos[l.nos.length - 1]; if (n.filhos.length) falha(`${a.id}/${l.id}: outra linha continua esta; aumente-a`); }
    for (const [cam, txt] of porCaminho) { const n = nos.get(cam); if (!n) falha(`${a.id}: frase sem linha: "${cam}"`); else if (!porPosicao.has(posicao(n.fen))) porPosicao.set(posicao(n.fen), txt); }
    for (const [cam, n] of nos) {
      if (n === raiz) continue;
      n.txt = porCaminho.get(cam) || porPosicao.get(posicao(n.fen)) || '';
      if (n.meu && !n.txt) falha(`${a.id}: falta o porquê de "${cam}"`);
      // setas: da peça que andou para as casas que a frase cita e que ela ataca
      const para = n.uci.slice(2, 4), citadas = new Set(n.txt.match(/(?<![A-Za-z.])[a-h][1-8](?![\w+])/g) || []);
      n.setas = /^O-O/.test(n.san) ? '' : atacadas(n.fen, para).filter(c => citadas.has(c) && c !== n.uci.slice(0, 2)).slice(0, 2).map(c => para + c).join(' ');
    }
    if (RAMOS[a.id]) for (const [cam, n] of nos) if (n.filhos.length > 1 && !n.filhos[0].meu) for (const f of n.filhos) if (!f.txt) falha(`${a.id}: falta dizer o que ele quer com "${cam} ${f.san}"`);
    // o nome do caminho, quando a escolha é de quem treina
    const galhos = { ...GALHOS[a.id] };
    for (const [cam, n] of nos) if (n.filhos.length > 1 && n.filhos[0].meu) for (const f of n.filhos) {
      const c = (cam + ' ' + f.san).trim();
      f.galho = galhos[c]; delete galhos[c];
      let g = f; while (g.filhos.length === 1) g = g.filhos[0];
      if (g.filhos.length && !f.galho) falha(`${a.id}: falta o nome do caminho "${c}" em GALHOS`);
    }
    for (const c in galhos) falha(`${a.id}: nome de caminho sem uso: "${c}"`);
    return { ...a, linhas, nos, raiz };
  }).filter(Boolean);
}
