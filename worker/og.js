// Imagem do tabuleiro para a prévia do link de análise (/og?b=<posição>).
// b = a parte das peças do FEN, com "_" no lugar de "/". Sai um PNG 400x400
// de paleta, montado com as peças já desenhadas em tools/og-sprites.py.
import { Q, PALETA, PECAS } from './_lib/sprites.js';

const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const PAL = bytes(PALETA);
const SPR = Object.fromEntries(Object.entries(PECAS).map(([k, v]) => [k, bytes(v)]));
const N = 8 * Q;

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function bloco(tipo, dados) {
  const b = new Uint8Array(12 + dados.length), v = new DataView(b.buffer);
  v.setUint32(0, dados.length);
  for (let i = 0; i < 4; i++) b[4 + i] = tipo.charCodeAt(i);
  b.set(dados, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + dados.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  v.setUint32(8 + dados.length, (c ^ 0xffffffff) >>> 0);
  return b;
}

// 64 casas (a8..h1): letra da peça ou '' ; null se a posição não for válida
export function casas(b) {
  const fileiras = String(b || '').split('_');
  if (fileiras.length !== 8) return null;
  const out = [];
  for (const f of fileiras) {
    let n = 0;
    for (const c of f) {
      if (c >= '1' && c <= '8') { for (let i = 0; i < +c; i++) out.push(''); n += +c; }
      else if ('pnbrqkPNBRQK'.includes(c)) { out.push(c); n++; }
      else return null;
    }
    if (n !== 8) return null;
  }
  return out;
}

export async function png(cs) {
  const linha = N + 1, cru = new Uint8Array(linha * N); // filtro 0 no começo de cada linha
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const escura = (r + f) % 2, pc = cs[r * 8 + f], spr = pc && SPR[pc + escura];
    for (let y = 0; y < Q; y++) {
      const o = (r * Q + y) * linha + 1 + f * Q;
      if (spr) cru.set(spr.subarray(y * Q, y * Q + Q), o); else cru.fill(escura, o, o + Q);
    }
  }
  const idat = new Uint8Array(await new Response(new Blob([cru]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer);
  v.setUint32(0, N); v.setUint32(4, N); ihdr[8] = 8; ihdr[9] = 3; // 8 bits, paleta
  const partes = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), bloco('IHDR', ihdr), bloco('PLTE', PAL), bloco('IDAT', idat), bloco('IEND', new Uint8Array(0))];
  return new Blob(partes, { type: 'image/png' });
}

export async function onRequestGet({ request }) {
  const cs = casas(new URL(request.url).searchParams.get('b'));
  if (!cs) return new Response('Posição inválida', { status: 400 });
  return new Response(await png(cs), {
    headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
  });
}
