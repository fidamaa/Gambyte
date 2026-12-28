/* Vitrine do Pro: a fita anda com o dedo; aqui ficam as abas, as setas e o passar sozinho,
   que para de vez no primeiro toque e não liga para quem pediu menos movimento. */
(() => {
  const $ = id => document.getElementById(id);
  const caixa = $('vitrine'), fita = $('vit-fita'), parar = $('vit-parar'), abas = [...$('vit-abas').children];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  let atual = 0, relogio = 0, meta = -1;

  function marcar(i) {
    if (i === atual) return;
    atual = i;
    abas.forEach((b, k) => b.setAttribute('aria-current', k === i));
    $('vit-conta').textContent = `${i + 1} de ${abas.length}`;
    const lista = $('vit-abas');   // no celular a aba acompanha; sem mexer na rolagem da página
    lista.scrollTo({ left: abas[i].offsetLeft - lista.offsetLeft - (lista.clientWidth - abas[i].offsetWidth) / 2, behavior: calmo.matches ? 'auto' : 'smooth' });
  }
  function ir(i) {
    i = (i + abas.length) % abas.length;
    const perto = Math.abs(i - atual) === 1;
    meta = i; marcar(i);
    fita.scrollTo({ left: i * fita.clientWidth, behavior: perto && !calmo.matches ? 'smooth' : 'instant' });
  }
  function ligar(sim) {
    clearInterval(relogio); relogio = 0;
    if (sim) relogio = setInterval(() => {
      const r = caixa.getBoundingClientRect();
      if (document.hidden || caixa.matches(':hover') || r.bottom < 200 || r.top > innerHeight - 200 || $('modal-overlay').classList.contains('visible')) return;
      ir(atual + 1);
    }, 8000);
    parar.classList.toggle('parada', !sim);
    parar.setAttribute('aria-label', sim ? 'Parar de passar sozinho' : 'Passar sozinho');
  }

  fita.addEventListener('scroll', () => {
    const i = Math.round(fita.scrollLeft / fita.clientWidth);
    if (meta >= 0 && i !== meta) return;   // no meio do caminho de um clique
    meta = -1; marcar(i);
  }, { passive: true });
  addEventListener('resize', () => fita.scrollTo({ left: atual * fita.clientWidth, behavior: 'instant' }));

  const parado = e => { if (!parar.contains(e.target)) { ligar(false); if (fita.contains(e.target)) meta = -1; } };
  ['pointerdown', 'wheel', 'keydown'].forEach(t => caixa.addEventListener(t, parado, { passive: true }));
  abas.forEach((b, i) => b.addEventListener('click', () => ir(i)));
  $('vit-antes').addEventListener('click', () => ir(atual - 1));
  $('vit-depois').addEventListener('click', () => ir(atual + 1));
  parar.addEventListener('click', () => ligar(!relogio));
  fita.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); ir(atual + d); }
  });
  ligar(!calmo.matches);
})();
