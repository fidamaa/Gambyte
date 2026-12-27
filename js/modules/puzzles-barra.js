/* Barra embaixo do tabuleiro nos Puzzles, no computador: as setas de rever e o lance digitado.
   O desenho é o mesmo do Jogar e do Analisar (.barra-setas e .barra-lance, css/tela-app.css).
   As setas só mostram o que já foi jogado (o motor guarda: js/puzzles-motor.js, ir e "pz-passo").
   PuzzlesBarra(raiz do puzzle, () => puzzle da vez) */
(function () {
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const SETAS = [
    ['ini', 'Início do puzzle', '<path d="m17 18-6-6 6-6"/><path d="M7 6v12"/>'],
    ['ant', 'Lance anterior', '<path d="m15 18-6-6 6-6"/>', ' (seta para a esquerda)'],
    ['prox', 'Próximo lance', '<path d="m9 18 6-6-6-6"/>', ' (seta para a direita)'],
    ['ult', 'Posição atual', '<path d="m7 18 6-6-6-6"/><path d="M17 6v12"/>'],
  ];
  window.PuzzlesBarra = function (raiz, jogo) {
    let form = raiz.querySelector('.pz-digitar');
    if (!form) {   // Suas posições: o painel é montado a cada posição
      form = document.createElement('form');
      form.className = 'pz-digitar barra-lance';
      form.autocomplete = 'off';
      form.innerHTML = '<input type="text" aria-label="Digite o lance" autocapitalize="off" spellcheck="false" placeholder="ex.: Nf3 ou Cf3"><button type="submit" class="pz-bt">Jogar</button>';
      raiz.querySelector('.pz-bts').after(form);
    }
    const nav = document.createElement('div');
    nav.className = 'pz-nav barra-setas';
    nav.setAttribute('role', 'group');
    nav.setAttribute('aria-label', 'Rever os lances do puzzle');
    nav.innerHTML = SETAS.map(([id, nome, d, tecla]) => `<button type="button" data-ir="${id}" aria-label="${nome}" title="${nome}${tecla || ''}" disabled>${svg(d)}</button>`).join('');
    form.before(nav);

    let passo = { i: 0, n: 0, livre: false };
    raiz.addEventListener('pz-passo', e => {
      passo = e.detail;
      nav.querySelectorAll('button').forEach((b, k) => { b.disabled = !passo.livre || (k < 2 ? passo.i <= 0 : passo.i >= passo.n); });
    });
    const ir = id => jogo().ir({ ini: 0, ant: passo.i - 1, prox: passo.i + 1, ult: passo.n }[id]);
    nav.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) ir(b.dataset.ir); });
    document.addEventListener('keydown', function tecla(e) {
      if (!nav.isConnected) { document.removeEventListener('keydown', tecla); return; }   // Suas posições: painel refeito
      const id = { ArrowLeft: 'ant', ArrowRight: 'prox' }[e.key];
      if (!id || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !nav.offsetWidth) return;
      if (e.target.closest('input,select,textarea,dialog,[role="radiogroup"]') || document.querySelector('dialog[open]')) return;
      if (nav.querySelector(`[data-ir="${id}"]`).disabled) return;
      e.preventDefault();
      ir(id);
    });

    // Lance digitado (teclado e leitor de tela)
    const campo = form.querySelector('input');
    campo.addEventListener('input', () => campo.setCustomValidity(''));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const txt = campo.value.trim();
      if (!txt || !jogo()) return;
      const r = jogo().digitar(txt);
      if (r) { campo.value = ''; return; }
      if (r === null) return;   // não é a sua vez agora: o texto fica
      campo.setCustomValidity(`"${txt}" não é um lance possível nesta posição.`);
      campo.reportValidity();
    });
  };
})();
