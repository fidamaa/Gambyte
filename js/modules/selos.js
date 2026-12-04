/* Selos das classificações de lance (estilo "selos com notação").
   Um círculo na cor da classificação com o símbolo do xadrez: !! brilhante,
   ! ótimo, estrela melhor lance, + excelente, check boa, ?! imprecisão,
   ? erro, x chance perdida, ?? gafe e um livro para lance de livro.
   Vetor (SVG) desenhado aqui mesmo: nítido em qualquer tamanho.
   Selos.svg(cls, tamanho) devolve o <svg> com o nome no title (leitor de
   tela e dica ao passar o mouse). */
const Selos = (() => {
  const COR = {
    book: '#9aa3b8', brilliant: '#2fd3c0', great: '#8f7cf0', 'best-move': '#3fd69a', excellent: '#8fd36a',
    good: '#b9c6c1', inaccuracy: '#f0c94a', mistake: '#f08a4b', miss: '#ea6fa6', blunder: '#e5484d'
  };
  const P = {
    book: 'M4 5.5c2.5-1 5.5-1 8 .8 2.5-1.8 5.5-1.8 8-.8V19c-2.5-1-5.5-1-8 .8-2.5-1.8-5.5-1.8-8-.8zM12 6.3v13.5',
    star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    x: 'M7 7l10 10M17 7L7 17'
  };
  const SIMBOLO = {
    book: ['traco', 'book'], brilliant: ['texto', '!!'], great: ['texto', '!'], 'best-move': ['cheio', 'star'],
    excellent: ['texto', '+'], good: ['traco', 'check'], inaccuracy: ['texto', '?!'], mistake: ['texto', '?'],
    miss: ['traco', 'x'], blunder: ['texto', '??']
  };
  const TINTA = '#0b0f0e';
  const FAISCA = new Set(['brilliant', 'great', 'best-move']);
  let seq = 0;
  // Animações do brilho (uma vez só por página).
  if (!document.getElementById('selos-css')) {
    const st = document.createElement('style');
    st.id = 'selos-css';
    st.textContent = `
.selo{overflow:visible}
.selo .selo-luz{animation:selo-luz 1.1s cubic-bezier(.3,.6,.3,1) .15s both}
@keyframes selo-luz{from{transform:rotate(25deg) translateX(0)}to{transform:rotate(25deg) translateX(34px)}}
.selo .selo-luz{transform-origin:12px 12px;transform-box:view-box}
.selo-faisca{transform-origin:20.2px 4.1px;transform-box:view-box;animation:selo-faisca 2.8s ease-in-out infinite}
@keyframes selo-faisca{0%,62%,100%{opacity:0;transform:scale(.3) rotate(0)}74%{opacity:1;transform:scale(1) rotate(45deg)}86%{opacity:.85;transform:scale(.8) rotate(90deg)}}
.selo-brilliant .selo-halo,.selo-great .selo-halo{filter:blur(3px);opacity:.55}
.selo-best-move .selo-halo{filter:blur(2.5px);opacity:.4}
.selo-halo{opacity:0}
@media (prefers-reduced-motion:reduce){.selo .selo-luz{animation:none;opacity:0}.selo-faisca{animation:none;opacity:.9;transform:none}}`;
    (document.head || document.documentElement).appendChild(st);
  }
  const nome = cls => (typeof MoveClassifier !== 'undefined' && MoveClassifier.LABELS[cls]) || cls;

  function svg(cls, tamanho = 18) {
    const s = SIMBOLO[cls];
    if (!s) return '';
    const [tipo, v] = s;
    let g;
    if (tipo === 'texto') {
      g = `<text x="12" y="12.6" text-anchor="middle" dominant-baseline="central" font-family="'JetBrains Mono',monospace" font-weight="800" font-size="${v.length === 1 ? 13 : 10.5}" letter-spacing="-0.6" fill="${TINTA}">${v}</text>`;
    } else if (tipo === 'cheio') {
      g = `<path d="${P[v]}" transform="translate(4.2 4.4) scale(.65)" fill="${TINTA}"/>`;
    } else {
      g = `<path d="${P[v]}" transform="translate(4.2 4.2) scale(.65)" fill="none" stroke="${TINTA}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    // Brilho: luz suave vinda do alto à esquerda, aro claro, um reflexo que
    // passa uma vez quando o selo aparece e, nos lances bons de verdade
    // (brilhante, ótimo, melhor), uma faísca que pisca de leve.
    const n = ++seq;
    const faisca = FAISCA.has(cls) ? `<path class="selo-faisca" d="M20.2 .6l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" fill="#fff"/>` : '';
    return `<svg class="selo selo-${cls}" width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" overflow="visible" role="img" aria-label="${nome(cls)}"><title>${nome(cls)}</title>` +
      `<defs><radialGradient id="sl${n}" cx=".34" cy=".26" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".42" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient><clipPath id="sc${n}"><circle cx="12" cy="12" r="11.5"/></clipPath></defs>` +
      `<circle class="selo-halo" cx="12" cy="12" r="11.5" fill="${COR[cls]}"/><circle cx="12" cy="12" r="11.5" fill="${COR[cls]}"/><circle cx="12" cy="12" r="11.5" fill="url(#sl${n})"/>` +
      `<g clip-path="url(#sc${n})"><rect class="selo-luz" x="-14" y="-6" width="7" height="36" fill="#fff" opacity=".38" transform="rotate(25 12 12)"/></g>` +
      `<circle cx="12" cy="12" r="11" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width=".8"/>${g}${faisca}</svg>`;
  }

  // Preenche os [data-selo="cls"] que já estão na página (legenda).
  function preencher(raiz = document) {
    raiz.querySelectorAll('[data-selo]').forEach(el => { el.innerHTML = svg(el.dataset.selo, +el.dataset.tam || 18); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => preencher());
  else preencher();

  return { svg, preencher, COR };
})();
