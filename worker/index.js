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
    // Página que não existe mostra a 404.html; arquivo que falta segue com o 404 vazio.
    // Não usar not_found_handling no wrangler.jsonc: ele manda a 404.html também para js, css e imagem.
    if (resp.status !== 404 || /\.(?!html?$)[a-z0-9]+$/i.test(pathname)) return resp;
    const pagina = await env.ASSETS.fetch(new Request(new URL('/404', request.url)));
    return new Response(pagina.body, { status: 404, headers: pagina.headers });
  },
};
