/* Estatísticas próprias do site (só totais por dia). Carregado pelo menu.js quando
   ligado. Não grava nada no aparelho e não manda nome, e-mail, parâmetros do
   endereço nem o que foi digitado; o servidor (função medir) confere tudo de novo.
   Só conta quem ficou 3 s com a página visível e mexeu nela. */
(() => {
  const n = navigator, UA = n.userAgent || '';
  if (!/^(www\.)?gambyte\.com\.br$/.test(location.hostname)) return;
  if (n.doNotTrack === '1' || window.doNotTrack === '1' || n.globalPrivacyControl) return;
  const souDoDono = () => { try { return localStorage.getItem('gambyte_nao_medir') === '1'; } catch (e) { return false; } };

  const URL_API = 'https://agxispsevxwkprcfptbx.supabase.co/rest/v1/rpc/medir';
  const CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFneGlzcHNldnh3a3ByY2ZwdGJ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyNTg0NTEsImV4cCI6MjEwNDgzNDQ1MX0.Vv6X8KDEln9HbB93XaUsZVwOBz1OMUDSFiqHAp4lkpI';
  function mandar(dados) {
    if (souDoDono()) return;
    try {
      fetch(URL_API, {
        method: 'POST', keepalive: true, credentials: 'omit',
        headers: { apikey: CHAVE, Authorization: 'Bearer ' + CHAVE, 'Content-Type': 'application/json' },
        body: JSON.stringify({ dados })
      }).catch(() => {});
    } catch (e) { /* medir nunca atrapalha o site */ }
  }

  if (n.webdriver || /bot|crawl|spider|headless|lighthouse/i.test(UA)) { mandar({ r: true }); return; }

  const SINAL = 60e3, PARADO = 30 * 60e3;
  const agora = () => performance.now();
  const dados = { p: location.pathname.replace(/\.html$/, '') };
  let visivel = 0, desde = document.hidden ? 0 : agora(), gesto = 0, confirmada = false, erros = 0, usos = {}, timer = 0;

  function origem() {
    // O app do TikTok e o do Instagram costumam não dizer de onde a pessoa veio.
    if (/tiktok|musical_ly|bytedance/i.test(UA)) return 'tiktok.com';
    if (/instagram/i.test(UA)) return 'instagram.com';
    try { const h = new URL(document.referrer).hostname; return h === location.hostname ? '' : h; } catch (e) { return ''; }
  }
  const navegador = () => /Edg/.test(UA) ? 'Edge' : /OPR|Opera/.test(UA) ? 'Opera' : /SamsungBrowser/.test(UA) ? 'Samsung Internet'
    : /Firefox|FxiOS/.test(UA) ? 'Firefox' : /Chrome|CriOS/.test(UA) ? 'Chrome' : /Safari/.test(UA) ? 'Safari' : '';
  const aparelho = () => /Mobi|Android|iPhone|iPad/.test(UA) || (/Macintosh/.test(UA) && n.maxTouchPoints > 1) ? 'Celular ou tablet' : 'Computador';

  function somar() {
    if (desde) visivel += agora() - desde;
    desde = document.hidden ? 0 : agora();
  }
  function enviar() {
    somar();
    if (!confirmada && (!gesto || visivel < 3000)) return;
    const d = { ...dados, s: Math.round(visivel / 1000) };
    if (!confirmada) Object.assign(d, { n: true, o: origem(), a: aparelho(), b: navegador() });
    if (Object.keys(usos).length) d.u = usos;
    if (erros) d.e = Math.min(erros, 3);
    confirmada = true; visivel = 0; erros = 0; usos = {};
    mandar(d);
  }
  function marcarHora() {
    clearTimeout(timer);
    if (document.hidden) return;
    timer = setTimeout(() => {
      if (!confirmada || agora() - gesto < PARADO) enviar(); else { somar(); visivel = 0; }   // tela esquecida aberta não é gente
      marcarHora();
    }, confirmada ? SINAL : 1000);
  }
  for (const ev of ['pointerdown', 'pointermove', 'touchmove', 'wheel', 'keydown']) {
    addEventListener(ev, e => { if (e.isTrusted) gesto = agora(); }, { passive: true, capture: true });
  }
  document.addEventListener('visibilitychange', () => {
    somar();
    if (document.hidden && confirmada && (visivel >= 5000 || erros || Object.keys(usos).length)) enviar();
    marcarHora();
  });
  addEventListener('pageshow', e => { if (e.persisted) { confirmada = false; visivel = 0; marcarHora(); } });

  // Uso: os avisos que as páginas já dão; nada muda nelas.
  const usou = k => { usos[k] = (usos[k] || 0) + 1; };
  addEventListener('gambyte:analise-concluida', () => usou('analise'));
  addEventListener('gambyte-puzzles-contou', () => usou('puzzle'));
  const olhar = (sel, atributo, vale, k) => {
    const el = document.querySelector(sel);
    if (el) new MutationObserver(() => { if (vale(el)) usou(k); }).observe(el, { attributes: true, attributeFilter: [atributo] });
  };
  olhar('#jg-res', 'data-resultado', () => true, 'bot');                  // a caixa do resultado recebe o fim da partida
  let aulaFeita = false;
  olhar('.av .pz .av-bts a', 'hidden', el => !el.hidden && !aulaFeita && (aulaFeita = true), 'aula');   // "Jogar" só aparece no último passo

  // Erros do próprio site (os dos anúncios e de extensões não contam). Só quantos e em que página.
  addEventListener('error', e => { if (e.filename && e.filename.startsWith(location.origin)) erros++; });
  addEventListener('unhandledrejection', e => { if (String(e.reason && e.reason.stack).includes(location.origin)) erros++; });

  marcarHora();
})();
