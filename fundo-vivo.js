/* Fundo vivo (todas as páginas do Gambyte; carregado pelo menu.js).
   Lanterna: perto do mouse a grade do fundo acende bem de leve. Sem luz
   atrás das caixas: o fundo é o mesmo em todas as páginas (igual ao do DNA).
   Fica numa camada fixa atrás de todo o conteúdo e não recebe cliques. No
   celular (sem mouse) e para quem pede menos movimento, nada. */
(function () {
  if (!document.body || document.body.dataset.site !== 'gambyte' || document.querySelector('.fundo-vivo')) return;

  var camada = document.createElement('div');
  camada.className = 'fundo-vivo';
  camada.setAttribute('aria-hidden', 'true');
  camada.innerHTML = '<div class="fv-lanterna"></div>';
  document.body.appendChild(camada);
  var lanterna = camada.firstChild;

  // Lanterna que segue o mouse (só com mouse de verdade e sem "menos movimento")
  var mouse = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var calmo = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!mouse || calmo) return;
  var mx = -999, my = -999, quadro = 0;
  function mover() {
    quadro = 0;
    lanterna.style.setProperty('--mx', mx + 'px');
    lanterna.style.setProperty('--my', my + 'px');
  }
  addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    mx = e.clientX; my = e.clientY;
    lanterna.classList.add('acesa');
    if (!quadro) quadro = requestAnimationFrame(mover);
  }, { passive: true });
  document.addEventListener('pointerleave', function () { lanterna.classList.remove('acesa'); });
  addEventListener('blur', function () { lanterna.classList.remove('acesa'); });
})();
