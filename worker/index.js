// Worker do site: só /a (prévia do link de análise) e /og (imagem do tabuleiro)
// passam por aqui (run_worker_first no wrangler.jsonc); o resto são os arquivos.
import * as a from './a.js';
import * as og from './og.js';

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (request.method === 'GET' || request.method === 'HEAD') {
      if (pathname === '/a') return a.onRequestGet({ request, env });
      if (pathname === '/og') return og.onRequestGet({ request, env });
    }
    const resp = await env.ASSETS.fetch(request);
    // Arquivo que falta (js, css, imagem) segue com 404 vazio; a 404.html é para páginas.
    if (resp.status === 404 && /\.(?!html?$)[a-z0-9]+$/i.test(pathname)) {
      const headers = new Headers(resp.headers);   // mantém os de segurança do _headers
      for (const n of ['content-type', 'content-length', 'etag']) headers.delete(n);
      return new Response(null, { status: 404, headers });
    }
    return resp;
  },
};
