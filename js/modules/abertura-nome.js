/* ==============================================================
   MODULE: abertura-nome.js
   Nome da abertura numa linha pequena junto dos lances (jogar, sala de
   aula), com o detector e a base ECO da análise. A base (370 KB) só
   carrega no primeiro lance; a última linha mostrada fica na sessão, para
   o nome já vir pronto no F5 em vez de surgir depois.
   ============================================================== */
const AberturaNome = (() => {
  const SCRIPTS = ['/js/data/eco-data.js', '/js/modules/opening-detector.js', '/js/modules/abertura-pt.js?v=2'];
  const CHAVE = 'gambyte_abertura_nome';
  let carga = null;
  const pronto = () => typeof OpeningDetector !== 'undefined' && typeof AberturaPT !== 'undefined';
  // baixa os três juntos; async=false mantém a ordem de execução
  const carregar = () => carga || (carga = Promise.all(SCRIPTS.map(src => new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = src; s.async = false; s.onload = ok; s.onerror = falha;
    document.head.append(s);
  }))));

  // [eco, nome em português, variante] ou null; sai da teoria e mantém o último nome achado.
  function achar(sans) {
    const r = OpeningDetector.detect(sans);
    return r ? [r.eco, AberturaPT.nome(r.name), AberturaPT.variante(r.variation) || ''] : null;
  }
  function pintar(el, a) {
    if (!a) { el.replaceChildren(); el.removeAttribute('title'); return; }
    const eco = document.createElement('b');
    eco.textContent = a[0];
    el.replaceChildren(eco, ' ' + a[1] + (a[2] ? ' · ' + a[2] : ''));
    el.title = a[1] + (a[2] ? ': ' + a[2] : '');
  }

  // sans: lances desde a posição inicial; vazio (ou posição montada) não mostra nada.
  function mostrar(el, sans) {
    const k = sans.join(' ');
    el.dataset.lances = k;
    if (!sans.length) { pintar(el, null); return; }
    if (pronto()) {
      const a = achar(sans);
      pintar(el, a);
      try { sessionStorage.setItem(CHAVE, JSON.stringify({ k, a })); } catch (e) { /* sem armazenamento */ }
      return;
    }
    try { const c = JSON.parse(sessionStorage.getItem(CHAVE)); if (c && c.k === k) pintar(el, c.a); } catch (e) { /* sem cache */ }
    carregar().then(() => { if (el.dataset.lances === k) mostrar(el, sans); }, () => {});
  }
  return { mostrar };
})();
