/* Fundo vivo (todas as páginas do Gambyte; carregado pelo menu.js).
   1. Luz das caixas: atrás do tabuleiro e dos painéis o fundo fica um pouco
      mais claro, como se eles emitissem luz; longe deles continua escuro.
   2. Lanterna: perto do mouse a grade do fundo acende bem de leve.
   Fica numa camada fixa atrás de todo o conteúdo e não recebe cliques. No
   celular (sem mouse) e para quem pede menos movimento, só a luz das caixas. */
(function () {
  if (!document.body || document.body.dataset.site !== 'gambyte' || document.querySelector('.fundo-vivo')) return;
  var CAIXAS = '.board-wrapper,.side-panel,.hero-form,.jg-tab,.pz-tab,[data-luz]';

  var camada = document.createElement('div');
  camada.className = 'fundo-vivo';
  camada.setAttribute('aria-hidden', 'true');
  camada.innerHTML = '<div class="fv-caixas"></div><div class="fv-lanterna"></div>';
  document.body.appendChild(camada);
  var caixas = camada.firstChild, lanterna = camada.lastChild;

  // 1. Luz das caixas: uma elipse suave atrás de cada caixa visível
  var pedido = 0;
  function desenhar() {
    pedido = 0;
    var luzes = [];
    Array.prototype.forEach.call(document.querySelectorAll(CAIXAS), function (el) {
      var r = el.getBoundingClientRect();
      if (r.width < 40 || r.bottom < -200 || r.top > innerHeight + 200) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      luzes.push('radial-gradient(ellipse ' + Math.round(r.width * .9 + 160) + 'px ' + Math.round(r.height * .9 + 160) +
        'px at ' + Math.round(cx) + 'px ' + Math.round(cy) + 'px, rgba(190,255,228,.045), transparent 70%)');
    });
    caixas.style.background = luzes.join(',') || 'none';
  }
  function pedir() { if (!pedido) pedido = requestAnimationFrame(desenhar); }
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(pedir);
    ro.observe(document.body);
  }
  setTimeout(pedir, 300); setTimeout(pedir, 1500);   // depois que a página termina de montar
  pedir();

  // 2. Lanterna que segue o mouse (só com mouse de verdade e sem "menos movimento")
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
