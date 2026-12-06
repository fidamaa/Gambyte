/* Página de teste (teste-transicao.html): transição em fita de filme. */
(function () {
  const PAGS = ['/', '/puzzles', '/jogar', '/dna', '/aprender/'];
  const VAO = 28;                       // espaço escuro entre uma página e outra
  const janela = document.querySelector('.fita-janela');
  const zoom = janela.firstElementChild, fita = zoom.firstElementChild;
  let atual = 0, animando = null;

  fita.style.setProperty('--vao', VAO + 'px');
  // Cada quadro é uma foto da página (o site não deixa abrir as páginas dentro de outra).
  const NOMES = ['analisar', 'puzzles', 'jogar', 'dna', 'biblioteca'];
  const tipo = () => (innerWidth <= 900 ? 'cel' : 'pc');
  fita.innerHTML = NOMES.map(n => `<div class="quadro" role="img" aria-label="${n}"></div>`).join('');
  const fotos = () => [...fita.children].forEach((q, i) => { q.style.backgroundImage = `url(/img/fita/${NOMES[i]}-${tipo()}.jpg)`; });

  const passo = () => janela.clientWidth + VAO;
  function medir() {
    const nav = document.querySelector('body>.info-nav');
    document.documentElement.style.setProperty('--topo', (nav ? nav.getBoundingClientRect().bottom : 0) + 'px');
    fita.style.setProperty('--larg', janela.clientWidth + 'px');
    fotos();
    if (!animando) fita.style.transform = `translateX(${-atual * passo()}px)`;
  }
  addEventListener('resize', medir);

  const indice = a => { try { return PAGS.indexOf(new URL(a.href, location.href).pathname); } catch (e) { return -1; } };

  // Pílula do menu e aba de baixo acompanham a página escolhida.
  function marcar(i) {
    const links = document.querySelector('.info-links');
    let velha = null;
    for (const a of document.querySelectorAll('.info-links > a, .nav-abas a')) {
      const sim = indice(a) === i;
      if (sim) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    if (!links) return;
    const pil = links.querySelector('.nav-pilula');
    const alvo = [...links.querySelectorAll(':scope > a')].find(a => indice(a) === i);
    if (!pil || !alvo) return;
    velha = pil.getBoundingClientRect();
    alvo.prepend(pil);
    const nova = pil.getBoundingClientRect();
    pil.animate([{ left: (velha.left - nova.left) + 'px', right: (nova.right - velha.right) + 'px' }, { left: '0px', right: '0px' }],
      { duration: 420, easing: 'cubic-bezier(.65,0,.35,1)' });
  }

  function ir(i) {
    if (i === atual || i < 0) return;
    const de = -atual * passo(), para = -i * passo(), saltos = Math.abs(i - atual);
    const dur = 520 + 170 * saltos;     // mais páginas no caminho, um pouco mais de tempo
    const ease = 'cubic-bezier(.65,0,.35,1)';
    if (animando) animando.forEach(a => a.cancel());
    const z = zoom.animate([
      { transform: 'scale(1)' }, { transform: 'scale(.8)', offset: .28 }, { transform: 'scale(.8)', offset: .72 }, { transform: 'scale(1)' }
    ], { duration: dur, easing: 'ease-in-out' });
    const r = fita.animate([{ '--raio': '0px' }, { '--raio': '18px', offset: .28 }, { '--raio': '18px', offset: .72 }, { '--raio': '0px' }], { duration: dur });
    const t = fita.animate([{ transform: `translateX(${de}px)` }, { transform: `translateX(${para}px)` }], { duration: dur, easing: ease, fill: 'forwards' });
    animando = [z, r, t];
    atual = i;
    fita.style.transform = `translateX(${para}px)`;
    t.finished.then(() => { t.cancel(); animando = null; }).catch(() => {});
    marcar(i);
  }

  // Antes do menu.js: os 5 itens principais andam na fita em vez de trocar de página.
  addEventListener('click', e => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || !a.closest('.info-links, .nav-abas')) return;
    const i = indice(a);
    if (i < 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    ir(i);
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', medir); else medir();
  addEventListener('load', medir);
})();
