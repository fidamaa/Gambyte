// Gera os estilos de peças próprios do Gambyte em pieces/<estilo>/.
// Desenhos originais (formas escritas à mão aqui), sem base em
// conjuntos de terceiros. Rodar: node tools/pecas.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', 'pieces');
const TIPOS = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];

const svg = (corpo, vb = '0 0 45 45') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="45" height="45" style="color-scheme:light only">${corpo}</svg>\n`;
const pts = a => a.map(p => p.join(',')).join(' ');

/* ── 1. Brasília: formas cheias e arredondadas, lisas, com sombreado
   suave da esquerda para a direita e contorno fino. */
function brasilia(tipo, cor) {
  const W = cor === 'w';
  const [g0, g1, g2] = W ? ['#ffffff', '#f3f3f3', '#c4c4c4'] : ['#808080', '#5f5f5f', '#363636'];
  const l = W ? '#7c7c7c' : '#262626', det = W ? '#9a9a9a' : '#2c2c2c';
  const defs = `<defs><linearGradient id="s"><stop offset="0" stop-color="${g0}"/><stop offset=".45" stop-color="${g1}"/><stop offset="1" stop-color="${g2}"/></linearGradient>` +
    `<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${W ? .5 : .18}"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
  const st = `fill="url(#s)" stroke="${l}" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"`;
  const p = (d, extra = '') => `<path d="${d}" ${st}${extra}/>`;
  const rr = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${st}/>`;
  const c = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" ${st}/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#t)"/>`;
  const linha = (d, w = 1.2) => `<path d="${d}" fill="none" stroke="${det}" stroke-width="${w}" stroke-linecap="round"/>`;
  const pe = 'M10.4 40.2H34.6Q37 40.2 37 37.8Q37 34.6 33.4 34.6H11.6Q8 34.6 8 37.8Q8 40.2 10.4 40.2z';
  const corpo = 'M16.4 25.4H28.6C28.8 29.2 30.2 32.4 32 34.8H13C14.8 32.4 16.2 29.2 16.4 25.4z';
  let d;
  switch (tipo) {
    case 'pawn': d = c(22.5, 13, 5.6) + p('M16 34.8C17 28.6 19.2 24.4 19.6 21.2H25.4C25.8 24.4 28 28.6 29 34.8z') + rr(15, 18.4, 15, 3.2, 1.6) + p(pe); break;
    case 'rook': d = p('M13 14.6V9.2Q13 7.2 15 7.2H16Q17.4 7.2 17.4 8.6V10.4H20.4V8.6Q20.4 7.2 21.8 7.2H23.2Q24.6 7.2 24.6 8.6V10.4H27.6V8.6Q27.6 7.2 29 7.2H30Q32 7.2 32 9.2V14.6z') +
      p('M16.2 16.8H28.8C28.8 23 29.4 28.6 31.2 32.6H13.8C15.6 28.6 16.2 23 16.2 16.8z') + rr(14, 14.4, 17, 3, 1.5) + p(pe); break;
    case 'bishop': d = c(22.5, 5.4, 2) +
      p('M22.5 7C27.8 9.8 30 14 29.4 18C29 20.6 27.6 22.2 25.8 22.8H19.2C17 22 15.6 19.8 15.6 16.8C15.6 12.6 18.6 9.4 22.5 7zM25.6 10.6C24.2 13 22.6 15.2 21.6 17.8C21.2 19 22 19.8 23 19.2C24.6 17.6 25.8 14.6 26.6 11.6z', ' fill-rule="evenodd"') +
      p('M18 25.4H27C27.4 29 28.8 32.4 31 34.8H14C16.2 32.4 17.6 29 18 25.4z') + rr(16, 22.4, 13, 3.2, 1.6) + p(pe); break;
    case 'knight': d = p('M15 34.8C15 28.6 23.4 29.4 22.4 19.4C22.6 21.6 18.6 24.6 16.4 25.8C14.6 26.8 14.2 28.8 12.4 28.8C11.4 28.6 12.6 26.8 11.6 26.8C10.8 26.8 11.4 27.8 10.4 28.4C9.2 28.8 7.2 28.4 7.4 25.2C7.6 23.2 10.6 17.6 12.4 15.2C13.4 13.8 14 12.4 14 11.2C13.4 10.2 13.4 9 13.8 7.8C15 8.4 16 9.6 16.6 10.4L18 10.2C18.4 9 19.2 7.8 20.2 7.2C20.8 8 21 9.2 20.8 10.2C28.6 11 33 17.4 32.8 25.4C32.7 28.6 32.8 31 32.8 34.8z') +
      linha('M22.4 12C27.8 13.4 30.6 18.4 30.4 24.6', 1.3) +
      `<ellipse cx="16.6" cy="14.4" rx="1.35" ry="1.05" transform="rotate(-20 16.6 14.4)" fill="${det}"/><circle cx="9.4" cy="24.6" r=".8" fill="${det}"/>` + p(pe); break;
    case 'queen': d = p('M14.4 22.8L10.4 12.2L14.8 17.2L16.6 9.6L19.8 16.4L22.5 7.4L25.2 16.4L28.4 9.6L30.2 17.2L34.6 12.2L30.6 22.8z') +
      c(10.4, 11, 2) + c(16.6, 8.4, 2) + c(22.5, 6, 2) + c(28.4, 8.4, 2) + c(34.6, 11, 2) +
      p(corpo) + rr(13.8, 22.4, 17.4, 3.2, 1.6) + p(pe); break;
    case 'king': d = p('M21.2 2H23.8V4.4H26.2V7H23.8V11.2H21.2V7H18.8V4.4H21.2z') +
      p('M22.5 12.4C20.6 9.8 17.8 9.2 15.2 9.8C11.2 10.8 9.8 15.2 11.8 18.8C12.8 20.8 14.2 22 15.2 23H29.8C30.8 22 32.2 20.8 33.2 18.8C35.2 15.2 33.8 10.8 29.8 9.8C27.2 9.2 24.4 9.8 22.5 12.4z') +
      linha('M22.5 13.2V21.6', 1.6) +
      p(corpo) + rr(14, 22.4, 17, 3.2, 1.6) + p(pe); break;
  }
  return defs + d;
}

/* ── Olinda: peças ilustradas à mão, creme e grafite, com textura leve,
   torre de tijolos, coroas com faixa e losango, bispo de laço. */
function olinda(tipo, cor) {
  const W = cor === 'w';
  const [g0, g1] = W ? ['#f7f0e3', '#d9ccb4'] : ['#5b5551', '#3a3532'];
  const l = '#1c1a19', grao = W ? '.55 .45 .33' : '.08 .07 .06';
  const defs = `<defs><linearGradient id="s"><stop offset="0" stop-color="${g0}"/><stop offset=".55" stop-color="${g0}"/><stop offset="1" stop-color="${g1}"/></linearGradient>` +
    `<filter id="t" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".7 .04" numOctaves="2" seed="${W ? 3 : 9}" result="n"/>` +
    `<feColorMatrix in="n" values="0 0 0 0 ${grao.split(' ')[0]}  0 0 0 0 ${grao.split(' ')[1]}  0 0 0 0 ${grao.split(' ')[2]}  0 0 0 ${W ? .7 : .8} -.36" result="g"/>` +
    `<feComposite in="g" in2="SourceAlpha" operator="in" result="g2"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g2"/></feMerge></filter></defs>`;
  const st = `fill="url(#s)" stroke="${l}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"`;
  const p = d => `<path d="${d}" ${st}/>`;
  const rr = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${st}/>`;
  const c = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" ${st}/>`;
  const linha = (d, w = .9) => `<path d="${d}" fill="none" stroke="${l}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const prato = rr(9.6, 36.4, 25.8, 3.6, 1.2) + p('M12.2 36.4H32.8L31.2 33.6H13.8z');
  const losango = (y) => p(`M22.5 ${y - 1.5}L25.2 ${y}L22.5 ${y + 1.5}L19.8 ${y}z`) + `<circle cx="17.2" cy="${y}" r=".7" fill="${l}"/><circle cx="27.8" cy="${y}" r=".7" fill="${l}"/>`;
  const saia = 'M14.6 25.6H30.4C30.2 28.6 31.4 31.4 33.6 33.6H11.4C13.6 31.4 14.8 28.6 14.6 25.6z';
  let d;
  switch (tipo) {
    case 'pawn': d = c(22.5, 13.4, 4.8) + p('M17 33.6C18.2 28.4 19.8 24 20 20.6H25C25.2 24 26.8 28.4 28 33.6z') + rr(16.4, 18.2, 12.2, 2.8, 1.4) + prato; break;
    case 'rook': d = p('M12.6 13.4V6.2H16.8V9H20.4V6.2H24.6V9H28.2V6.2H32.4V13.4z') + p('M15.2 15.8H29.8L30.6 31.6H14.4z') + rr(13.6, 13.2, 17.8, 2.6, .8) + rr(12.8, 31.4, 19.4, 2.4, .8) +
      linha('M12.8 10.4H32.2M15 19.8H30M14.8 23.8H30.2M14.6 27.8H30.4M22.5 15.8V19.8M18.6 19.8V23.8M26.4 19.8V23.8M22.5 23.8V27.8M18.4 27.8V31.4M26.6 27.8V31.4M14.8 10.4V13.2M22.5 10.4V13.2M30.2 10.4V13.2') + prato; break;
    case 'bishop': d = c(22.5, 5.2, 1.7) +
      p('M22.5 6.6C26.8 9.2 28.4 13.2 27.6 16.8C27.2 18.8 26 20.2 24.8 20.8H20.2C19 20.2 17.8 18.8 17.4 16.8C16.6 13.2 18.2 9.2 22.5 6.6z') +
      linha('M22.5 11V16.6M20.4 13.4H24.6', 1.1) +
      p('M19.8 22.8H25.2C25.2 26.4 26.2 28.8 28.6 30.4C30.6 31.8 32.8 31.6 34.4 32.6C35 33.2 34.6 34.4 33.6 34.4C31 34.6 27.8 34.2 25.6 32.6L22.5 30.6L19.4 32.6C17.2 34.2 14 34.6 11.4 34.4C10.4 34.4 10 33.2 10.6 32.6C12.2 31.6 14.4 31.8 16.4 30.4C18.8 28.8 19.8 26.4 19.8 22.8z') +
      rr(18.2, 20.6, 8.6, 2.4, 1.2); break;
    case 'knight': d = p('M15 33.6C15 27.4 23.4 28.2 22.4 19.4C22.6 21.6 18.6 24.6 16.4 25.8C14.6 26.8 14.2 28.8 12.4 28.8C11.4 28.6 12.6 26.8 11.6 26.8C10.8 26.8 11.4 27.8 10.4 28.4C9.2 28.8 7.2 28.4 7.4 25.2C7.6 23.2 10.6 17.6 12.4 15.2C13.4 13.8 14 12.4 14 11.2C13.4 10.2 13.4 9 13.8 7.8C15 8.4 16 9.6 16.6 10.4L18 10.2C18.4 9 19.2 7.8 20.2 7.2C20.8 8 21 9.2 20.8 10.2C28.6 11 33 17.4 32.8 25.4C32.7 28.6 32.8 31 32.8 33.6z') +
      `<ellipse cx="16.6" cy="15.6" rx="1.55" ry="1.05" transform="rotate(32 16.6 15.6)" fill="${l}"/><ellipse cx="9.4" cy="24.6" rx=".85" ry=".55" transform="rotate(-35 9.4 24.6)" fill="${l}"/>` + prato; break;
    case 'queen': d = p('M14.2 21.6L10.2 11.4L15.4 16L16.6 8.8L20 15.4L22.5 6.8L25 15.4L28.4 8.8L29.6 16L34.8 11.4L30.8 21.6z') +
      c(10.2, 10.4, 1.5) + c(16.6, 7.6, 1.5) + c(22.5, 5.6, 1.6) + c(28.4, 7.6, 1.5) + c(34.8, 10.4, 1.5) +
      p(saia) + p('M14.2 21.4H30.8L31.4 25.6H13.6z') + losango(23.5) + prato; break;
    case 'king': d = p('M21.6 2.2H23.4V3.8H25V5.6H23.4V7.8H21.6V5.6H20V3.8H21.6z') +
      p('M22.5 10.6C21 8.6 18.2 8 15.6 8.8C11.6 10 10.4 14.2 12.4 17.6C13.4 19.4 14.6 20.6 15.4 21.6H29.6C30.4 20.6 31.6 19.4 32.6 17.6C34.6 14.2 33.4 10 29.4 8.8C26.8 8 24 8.6 22.5 10.6z') +
      `<ellipse cx="22.5" cy="9.2" rx="1.6" ry="1.3" ${st}/>` + linha('M22.5 11V18.6') +
      p(saia) + p('M14.4 21.4H30.6L31.2 25.6H13.8z') + losango(23.5) + prato; break;
  }
  // Grão só no preenchimento; o traço vem limpo por cima.
  const tracoSo = d.replace(/fill="url\(#s\)"/g, 'fill="none"');
  const soPreench = d.replace(/stroke="#1c1a19" stroke-width="1.3"/g, 'stroke="none"').replace(/<path d="[^"]*" fill="none"[^>]*\/>/g, '');
  return defs + `<g filter="url(#t)">${soPreench}</g>` + tracoSo;
}

/* ── 2. Madeira: as formas da Merida (GPL 2+, Armando Hernández
   Marroquín) com o interior em madeira. O contorno escuro da Merida
   branca vale para as duas cores; só a madeira muda. */
const MERIDA = join(RAIZ, 'merida');
function madeira(tipo, cor) {
  const fonte = readFileSync(join(MERIDA, `${tipo}-w.svg`), 'utf8');
  const caminhos = fonte.match(/<path [^>]*\/>/g);
  const escuro = caminhos.filter(c => c.includes('fill="#1f1a17"'));
  const miolo = caminhos.filter(c => !c.includes('fill="#1f1a17"'));
  const dDe = c => c.match(/ d="([^"]+)"/)[1];
  const W = cor === 'w';
  const [c0, c1, veio, luz] = W ? ['#f3e7cf', '#d9c3a0', '#a88660', '#fffaf0'] : ['#57514d', '#3e3936', '#221e1c', '#77706a'];
  const n = W ? 0 : 1;   // a semente muda o desenho do veio entre as cores
  const defs = `<defs>` +
    `<linearGradient id="v" x1="0" x2="1"><stop offset="0" stop-color="${luz}"/><stop offset=".35" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>` +
    `<filter id="g2" x="0" y="0" width="50" height="50" filterUnits="userSpaceOnUse">` +
      `<feTurbulence type="fractalNoise" baseFrequency=".9 .045" numOctaves="3" seed="${4 + n}" result="t"/>` +
      `<feColorMatrix in="t" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${W ? 1.5 : 1.3} -.55" result="a"/>` +
      `<feComponentTransfer in="a" result="b"><feFuncA type="linear" slope="${W ? .55 : .7}"/></feComponentTransfer>` +
      `<feFlood flood-color="${veio}" result="cor"/><feComposite in="cor" in2="b" operator="in"/>` +
    `</filter>` +
    `<clipPath id="m">${miolo.map(c => `<path d="${dDe(c)}"/>`).join('')}</clipPath></defs>`;
  return defs + escuro.join('') +
    miolo.map(c => c.replace('fill="url(#a)"', 'fill="url(#v)"')).join('') +
    `<g clip-path="url(#m)"><rect width="50" height="50" fill="#000" filter="url(#g2)" transform="rotate(-8 25 25)"/></g>`;
}

/* ── 3. Facetada: polígonos lapidados, metade clara e metade escura ── */
// Corta um polígono por um semiplano (Sutherland–Hodgman).
function cortar(poli, ax, ay, bx, by, lado) {
  const s = ([x, y]) => lado * ((bx - ax) * (y - ay) - (by - ay) * (x - ax));
  const out = [];
  for (let i = 0; i < poli.length; i++) {
    const P = poli[i], Q = poli[(i + 1) % poli.length], sp = s(P), sq = s(Q);
    if (sp >= 0) out.push(P);
    if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])]); }
  }
  return out;
}
function facetada(tipo, cor) {
  const W = cor === 'w';
  const claro = W ? '#ffffff' : '#56635c', meio = W ? '#e4eae6' : '#323c37', esc = W ? '#c3cdc6' : '#1a211d', l = W ? '#212b26' : '#070a08';
  const r2 = n => Math.round(n * 100) / 100;
  const pg = (a, fill, stroke) => `<polygon points="${a.map(([x, y]) => `${r2(x)},${r2(y)}`).join(' ')}" fill="${fill}"${stroke ? ` stroke="${l}" stroke-width="1.4" stroke-linejoin="round"` : ''}/>`;
  // Uma peça = partes; cada parte recebe uma face clara (esquerda), uma escura (direita)
  // e uma faixa mais escura embaixo, cortadas por linhas inclinadas.
  const parte = (a, eixo = [22.5, 0, 22.5, 45]) => {
    const [ax, ay, bx, by] = eixo;
    const esqA = cortar(a, ax, ay, bx, by, -1), dirA = cortar(a, ax, ay, bx, by, 1);
    const ys = a.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const yb = y1 - (y1 - y0) * .32;
    const baixo = cortar(dirA, 0, yb + 3, 45, yb - 3, 1);
    return pg(a, meio) + pg(esqA, claro) + (dirA.length > 2 ? pg(dirA, meio) : '') + (baixo.length > 2 ? pg(baixo, esc) : '') + pg(a, 'none', true);
  };
  const oct = (cx, cy, r) => Array.from({ length: 8 }, (_, i) => { const t = Math.PI / 8 + i * Math.PI / 4; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
  const base = parte([[11, 39.5], [34, 39.5], [32, 35], [13, 35]]);
  switch (tipo) {
    case 'pawn': return parte([[16.6, 35], [28.4, 35], [25.6, 21], [19.4, 21]]) + parte([[17, 22.4], [28, 22.4], [26.6, 19.4], [18.4, 19.4]]) + parte(oct(22.5, 13.6, 5.8)) + base;
    case 'rook': return parte([[15.4, 35], [29.6, 35], [28.4, 18], [16.6, 18]]) +
      parte([[13, 18.4], [32, 18.4], [32, 8], [28, 8], [28, 11.6], [24.6, 11.6], [24.6, 8], [20.4, 8], [20.4, 11.6], [17, 11.6], [17, 8], [13, 8]]) + base;
    case 'bishop': return parte([[17, 35], [28, 35], [25.6, 23.4], [19.4, 23.4]]) +
      parte([[22.5, 6.6], [27.8, 12.4], [27, 19], [25.4, 23.6], [19.6, 23.6], [18, 19], [17.2, 12.4]]) +
      parte([[22.5, 2.4], [24.6, 4.8], [22.5, 7.2], [20.4, 4.8]]) + base;
    case 'knight': return parte([[15, 35], [32.8, 35], [33, 25.4], [31, 17.6], [26.6, 12.4], [20.8, 10.2], [20.2, 7.2], [18, 10.2], [16.6, 10.4], [13.8, 7.8], [14, 11.2], [12.4, 15.2], [8.6, 21], [7.4, 25.2], [8.4, 28], [10.4, 28.4], [11.6, 26.8], [12.4, 28.8], [14.6, 27.4], [16.4, 25.8], [20.6, 22.6], [22.4, 19.4], [21.4, 24.6], [19, 28.4], [16.6, 31.6]], [24, 8, 21, 35]) +
      `<polygon points="15.2,14.6 18.2,13.6 17,15.8" fill="${l}"/>` + base;
    case 'queen': return parte([[15, 35], [30, 35], [27.4, 21], [17.6, 21]]) +
      parte([[13, 21.4], [32, 21.4], [34.8, 9.4], [28.6, 15], [22.5, 6], [16.4, 15], [10.2, 9.4]]) +
      parte([[10.2, 5.6], [12.2, 7.8], [10.2, 10], [8.2, 7.8]]) + parte([[22.5, 1.8], [24.6, 4.2], [22.5, 6.6], [20.4, 4.2]]) + parte([[34.8, 5.6], [36.8, 7.8], [34.8, 10], [32.8, 7.8]]) + base;
    case 'king': return parte([[15, 35], [30, 35], [27.4, 20], [17.6, 20]]) +
      parte([[14, 12.6], [31, 12.6], [28, 20.4], [17, 20.4]]) +
      parte([[21, 2.4], [24, 2.4], [24, 5.2], [26.8, 5.2], [26.8, 8.2], [24, 8.2], [24, 12.8], [21, 12.8], [21, 8.2], [18.2, 8.2], [18.2, 5.2], [21, 5.2]]) + base;
  }
}

const LARGURA = { olinda: 1.12, brasilia: 1.06, facetada: 1.12 };
const VIEWBOX = { 'madeira-merida': '0 0 50 50' };
const ESTILOS = { olinda, 'madeira-merida': madeira, brasilia, facetada };
for (const [id, fn] of Object.entries(ESTILOS)) {
  mkdirSync(join(RAIZ, id), { recursive: true });
  // Alarga na horizontal para as peças ocuparem a casa como a Clássica.
  const larg = LARGURA[id] || 1, g = s => larg === 1 ? s : `<g transform="translate(22.5 0) scale(${larg} 1) translate(-22.5 0)">${s}</g>`;
  for (const t of TIPOS) for (const c of ['w', 'b']) {
    const corpo = fn(t, c), m = corpo.match(/^<defs>.*?<\/defs>/), resto = m ? corpo.slice(m[0].length) : corpo;
    writeFileSync(join(RAIZ, id, `${t}-${c}.svg`), svg((m ? m[0] : '') + g(resto), VIEWBOX[id]));
  }
}
console.log('ok:', Object.keys(ESTILOS).join(', '));
