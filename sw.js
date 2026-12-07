/* Service worker do app do Gambyte.
   Rede primeiro: com internet, tudo vem do servidor como sempre (cada
   publicação chega na hora). Cada arquivo do próprio site que chega bem fica
   guardado; sem internet, o app abre com o que já foi visto e o motor, que
   roda no aparelho, continua analisando.
   Não mexe no cache do motor completo (gambyte-motor-*), que é do site. */
const CACHE = 'gambyte-site-v3';
const BASICO = ['/', '/menu.js', '/manifest.webmanifest', '/icone-v3-192.png', '/logo.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASICO)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(nomes => Promise.all(nomes.filter(n => n.startsWith('gambyte-site-') && n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// fetch com prazo até chegar a resposta (o corpo, como o do motor, baixa sem prazo).
function comPrazo(req, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  // Mantém o pedido original (o modo de redirecionamento da navegação): trocar
  // pela URL fazia o redirecionamento de "x.html" para "x" dar ERR_FAILED.
  let pedido;
  try { pedido = new Request(req, { signal: ctl.signal }); }
  catch (e) { clearTimeout(t); return fetch(req); }   // navegador antigo: sem prazo
  return fetch(pedido).finally(() => clearTimeout(t));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/_prints/') || url.pathname === '/a' || url.pathname === '/og') return;
  e.respondWith((async () => {
    try {
      // Uma falha passageira (F5 seguido, rede piscando) não pode virar uma
      // página velha do cache: tenta de novo antes de usar a cópia guardada.
      // Pedido que fica pendurado (muitos F5 seguidos) travava a página para
      // sempre: com limite de tempo, cai na segunda tentativa e depois no cache.
      let resp;
      try { resp = await comPrazo(req, 8000); }
      catch (e1) { await new Promise(ok => setTimeout(ok, 350)); resp = await comPrazo(req, 10000); }
      if (resp.ok && resp.type === 'basic') {
        const copia = resp.clone();
        // Páginas ficam guardadas sem o "?..." do endereço (uma cópia por página).
        const chave = req.mode === 'navigate' ? url.origin + url.pathname : req;
        caches.open(CACHE).then(c => c.put(chave, copia)).catch(() => {});
      }
      return resp;
    } catch (erro) {
      const salvo = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (salvo) return salvo;
      if (req.mode === 'navigate') {
        const inicio = await caches.match('/');
        if (inicio) return inicio;
      }
      throw erro;
    }
  })());
});
