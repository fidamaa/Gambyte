// Link compartilhado da análise: /a?p=<partida>&l=<lance>&i=<posição>_<precisões>.
// Devolve uma página mínima com a prévia (jogadores, precisão dos dois lados e a
// imagem do tabuleiro) que o WhatsApp e as redes leem, e que leva na hora à
// análise em /?p=...&l=... . Roda no Worker (worker/index.js), fora do "/".
import { casas } from './og.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// Cabeçalho do PGN do link (só o começo do texto; o resto não importa aqui)
export async function cabecalho(p) {
  try {
    const tipo = p.charAt(0), b = Uint8Array.from(atob(p.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    let txt = '';
    if (tipo === 't') txt = new TextDecoder().decode(b.subarray(0, 4096));
    else if (tipo === 'z') {
      const r = new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), dec = new TextDecoder();
      while (txt.length < 4096) { const { done, value } = await r.read(); if (done) break; txt += dec.decode(value, { stream: true }); }
      r.cancel().catch(() => {});
    }
    const h = {};
    for (const m of txt.slice(0, 4096).matchAll(/\[(\w+) "([^"\]]{0,80})"\]/g)) h[m[1]] = m[2].trim();
    return h;
  } catch (e) { return {}; }
}

const acc = s => /^\d{1,3}(\.\d)?$/.test(s || '') && +s <= 100 ? s.replace('.', ',') + '%' : null;

export async function onRequestGet({ request }) {
  const url = new URL(request.url), q = url.searchParams, p = q.get('p');
  const destino = new URL('/', url.origin);
  if (!p) return Response.redirect(destino.toString(), 302);
  destino.searchParams.set('p', p);
  if (/^\d+$/.test(q.get('l') || '')) destino.searchParams.set('l', q.get('l'));
  // Navegador (link colado, F5): direto para a análise. Robôs de prévia não mandam Sec-Fetch-Mode.
  const robo = /bot|crawl|spider|facebookexternalhit|whatsapp|telegram|slack|discord|twitter|linkedin|pinterest|skype|embedly|preview/i.test(request.headers.get('user-agent') || '');
  if (!robo && request.headers.get('sec-fetch-mode') === 'navigate') return Response.redirect(destino.toString(), 302);

  const h = await cabecalho(p);
  const nome = (n, e) => n && n !== '?' ? n + (/^\d{3,4}$/.test(e || '') ? ` (${e})` : '') : null;
  const w = nome(h.White, h.WhiteElo), b = nome(h.Black, h.BlackElo);
  const res = { '1-0': 'brancas venceram', '0-1': 'pretas venceram', '1/2-1/2': 'empate' }[h.Result];
  const titulo = w && b ? `${w} x ${b}${res ? ' · ' + res : ''}` : 'Análise de partida no Gambyte';

  const i = (q.get('i') || '').split('_'), pos = i.slice(0, 8).join('_');
  const aw = acc(i[8]), ab = acc(i[9]);
  const desc = (aw && ab ? `Precisão: brancas ${aw} · pretas ${ab}. ` : '') + 'Veja a análise lance a lance no Gambyte, de graça.';
  const img = casas(pos) ? `${url.origin}/og?b=${encodeURIComponent(pos)}` : `${url.origin}/og-image.png?v=3`;
  const quadrado = img.includes('/og?');

  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="noindex">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Gambyte">
<meta property="og:locale" content="pt_BR">
<meta property="og:url" content="${esc(url.toString())}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(img)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="${quadrado ? 400 : 1200}">
<meta property="og:image:height" content="${quadrado ? 400 : 630}">
<meta property="og:image:alt" content="${quadrado ? 'Posição da partida no tabuleiro' : 'Gambyte'}">
<meta name="twitter:card" content="${quadrado ? 'summary' : 'summary_large_image'}">
<meta http-equiv="refresh" content="0;url=${esc(destino.toString())}">
</head><body style="font-family:system-ui,sans-serif;background:#07090b;color:#eef4f1;padding:24px">
<p><a style="color:#8ff0c4" href="${esc(destino.toString())}">Abrir a análise no Gambyte</a></p>
</body></html>`;
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=3600',
      'x-robots-tag': 'noindex',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    },
  });
}
