/* DNA no celular: cada bloco vira uma caixa que abre ao toque, com o principal
   de cada aba já aberto. O CSS está em css/dna-hub.css (.cx). No computador só
   o aviso do DNA de exemplo recolhe. Roda antes dos outros scripts do DNA, com a página ainda oculta. */
(function () {
  const CAIXAS = [
    ['#dna-exemplo>div:first-child', 'Este é um DNA de exemplo'],
    ['.dna-evo-bloco', 'Evolução', 1], ['.dna-rating-bloco', 'Nível por ritmo'], ['.dna-radar-box', 'Suas notas, de 0 a 100'],
    ['#dna-estilo', 'Seu estilo'], ['[aria-labelledby="dna-erros-tit"]', 'Erros por partida'],
    ['.h-rating-bloco', 'Sua evolução no rating', 1], ['[aria-labelledby="h-comp-tit"]', 'Comparar períodos'],
    ['.h-lista-bloco', 'Partidas analisadas'], ['[aria-labelledby="h-pad-tit"]', 'Padrões que se repetem'],
    ['[aria-labelledby="dna-ab-tit"]', 'Suas aberturas', 1],
  ];
  const mq = matchMedia('(max-width: 760px)');
  const abrir = (cx, sim) => { cx.classList.toggle('aberta', sim); cx.firstChild.setAttribute('aria-expanded', sim); };
  function montar() {
    CAIXAS.forEach(([sel, nome, aberta], i) => {
      if ((i && !mq.matches) || document.getElementById('cx-' + i)) return;
      const el = document.querySelector(sel);
      if (!el) return;
      const cx = document.createElement('div');
      cx.className = 'cx';
      cx.innerHTML = `<button type="button" class="cx-bt" aria-controls="cx-${i}"><span>${nome}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="cx-dentro" id="cx-${i}"></div>`;
      el.replaceWith(cx);
      cx.lastChild.append(el);
      abrir(cx, !!aberta);
    });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('.cx-bt');
    if (b) abrir(b.parentElement, !b.parentElement.classList.contains('aberta'));
  });
  mq.addEventListener('change', montar);
  montar();
})();
