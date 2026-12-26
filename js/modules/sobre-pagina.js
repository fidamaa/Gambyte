/* Computador, páginas de uma tela só (Analisar, Puzzles, Aberturas, Partidas, entrada da sala de aula): o texto da página abre por cima,
   no link "Sobre esta página", e volta para o lugar ao fechar. CSS: css/tela-app.css (.pzp-sobre); na sala, css/aula.css. */
document.addEventListener('click', e => {
  if (!e.target.closest('[data-sobre]')) return;
  const main = document.querySelector('main') || document.querySelector('.container'), d = document.createElement('dialog');
  d.className = 'pzp-sobre';
  d.setAttribute('aria-label', 'Sobre esta página');
  d.innerHTML = '<div class="pzp-sobre-topo"><strong>Sobre esta página</strong><button type="button" class="nav-gaveta-fechar" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>';
  const pecas = [...main.querySelectorAll(':scope>:is(.info-summary,.bp-nota,.ap-sobre,.ap-cta,.jg-sobre,.info-home)')].map(el => {
    const marca = document.createComment('');
    el.replaceWith(marca);
    d.append(el);
    return [marca, el];
  });
  d.addEventListener('click', ev => { if (ev.target === d || ev.target.closest('.nav-gaveta-fechar,a[href^="#"]')) d.close(); });
  d.addEventListener('close', () => { for (const [marca, el] of pecas) marca.replaceWith(el); d.remove(); });
  main.append(d);
  d.showModal();
});
