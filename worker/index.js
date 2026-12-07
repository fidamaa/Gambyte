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
    return env.ASSETS.fetch(request);
  },
};
