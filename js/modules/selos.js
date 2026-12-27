/* Selos das classificações de lance (estilo "selos com notação").
   Um círculo na cor da classificação com o símbolo do xadrez: !! brilhante,
   ! ótimo, estrela melhor lance, + excelente, check boa, ?! imprecisão,
   ? erro, x chance perdida, ?? gafe e um livro para lance de livro.
   Vetor (SVG) liso, desenhado aqui mesmo (os sinais também): nítido em
   qualquer tamanho.
   Selos.svg(cls, tamanho) devolve o <svg> com o nome no title (leitor de
   tela e dica ao passar o mouse). */
const Selos = (() => {
  const COR = {
    book: '#9aa3b8', brilliant: '#2fd3c0', great: '#8f7cf0', 'best-move': '#3fd69a', excellent: '#8fd36a',
    good: '#95b08a', inaccuracy: '#f0c94a', mistake: '#f08a4b', miss: '#ea6fa6', blunder: '#e5484d', errado: '#e5484d'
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
    miss: ['traco', 'x'], blunder: ['texto', '??'], errado: ['traco', 'x']
  };
  const TINTA = '#0b0f0e';
  // ! e ? desenhados em vetor (não em texto): nítidos a 16 px, sem depender da fonte.
  // Centro do selo em (12,12); s escala o sinal para caber dois lado a lado.
  const EXC = (x, s) => `<g transform="translate(${x} 12) scale(${s})"><path d="M0 -5.4v6" fill="none" stroke="${TINTA}" stroke-width="2.8" stroke-linecap="round"/><circle cy="4.9" r="1.6" fill="${TINTA}"/></g>`;
  const INT = (x, s) => `<g transform="translate(${x} 12) scale(${s})"><path d="M-2.9 -3.1a2.95 2.95 0 1 1 4.1 2.7c-.8.4-1.2 1-1.2 1.8v.5" fill="none" stroke="${TINTA}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cy="4.9" r="1.6" fill="${TINTA}"/></g>`;
  const SINAL = {
    '!!': EXC(9.2, .9) + EXC(14.8, .9),
    '!': EXC(12, 1),
    '?': INT(12.2, 1),
    '??': INT(8.9, .8) + INT(15.5, .8),
    '?!': INT(9.7, .82) + EXC(15.6, .86),
    '+': `<path d="M12 7v10M7 12h10" fill="none" stroke="${TINTA}" stroke-width="2.8" stroke-linecap="round"/>`
  };
  const nome = cls => (typeof MoveClassifier !== 'undefined' && MoveClassifier.LABELS[cls]) || cls;

  // Selo liso: círculo na cor da classificação e o sinal em tinta escura.
  function svg(cls, tamanho = 18) {
    const s = SIMBOLO[cls];
    if (!s) return '';
    const [tipo, v] = s;
    let g;
    if (tipo === 'texto') g = SINAL[v];
    else if (tipo === 'cheio') g = `<path d="${P[v]}" transform="translate(4.2 4.4) scale(.65)" fill="${TINTA}"/>`;
    else g = `<path d="${P[v]}" transform="translate(4.2 4.2) scale(.65)" fill="none" stroke="${TINTA}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<svg class="selo selo-${cls}" width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" role="img" aria-label="${nome(cls)}"><title>${nome(cls)}</title>` +
      `<circle cx="12" cy="12" r="11.5" fill="${COR[cls]}"/>${g}</svg>`;
  }

  // Preenche os [data-selo="cls"] que já estão na página (legenda).
  function preencher(raiz = document) {
    raiz.querySelectorAll('[data-selo]').forEach(el => { el.innerHTML = svg(el.dataset.selo, +el.dataset.tam || 18); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => preencher());
  else preencher();

  return { svg, preencher, COR };
})();
