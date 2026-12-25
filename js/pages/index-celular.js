/* Página inicial no celular: abre direto no tabuleiro em tela de app
   (js/tela-app.js), com a barra de usuário ou PGN logo acima dele. A seta de
   voltar mostra a entrada (a apresentação, cujo texto fica sempre no HTML). O CSS da entrada
   está em css/tela-app.css (html.an-entrada). */
(function () {
  const raiz = document.documentElement, $ = s => document.querySelector(s);
  const mq = matchMedia('(max-width: 760px)');
  let temPartida = false, titulo = 'Tabuleiro';

  const abrir = document.createElement('button');
  abrir.type = 'button';
  abrir.className = 'an-abrir';
  $('#board-wrapper').append(abrir);

  if (mq.matches) $('#lances-vazio span').textContent = 'Arraste as peças para jogar: o motor responde na hora. Para analisar uma partida sua, digite seu usuário ou cole o PGN na barra acima do tabuleiro.';

  const marcarEntrada = () => raiz.classList.toggle('an-entrada', mq.matches && !raiz.classList.contains('ta-on'));
  mq.addEventListener('change', marcarEntrada);

  function mostrar(tabuleiro) {
    document.body.classList.toggle('an-tabuleiro', tabuleiro);
    abrir.innerHTML = `<span>${temPartida ? 'Voltar para a partida' : 'Ir direto para o tabuleiro'}</span>`;
    TelaApp.atualizar();
    marcarEntrada();
    // a barra do site (fora do tabuleiro) acompanha
    const nav = $('body > .info-nav'), nt = nav && nav.querySelector('.nav-app-titulo');
    if (nt) { nt.textContent = tabuleiro ? titulo : 'Analisar'; nav.classList.toggle('nav-app-inicio', tabuleiro); }
  }
  abrir.addEventListener('click', () => mostrar(true));
  addEventListener('gambyte:tela-voltar', () => { mostrar(false); scrollTo(0, 0); });
  // entrou ou saiu da tela de app (botão, giro do aparelho): tabuleiro e gráfico medem de novo
  addEventListener('gambyte:tela', () => {
    marcarEntrada();
    if ($('.ta-topo strong')) $('.ta-topo strong').textContent = titulo;
    if (typeof UIController !== 'undefined' && $('#board-canvas').width) UIController.resizeBoard();
    setTimeout(() => dispatchEvent(new Event('resize')));
  });
  addEventListener('gambyte:partida', e => {
    const p = (e.detail && e.detail.parsed) || {}, h = p.headers || {};
    temPartida = !!(p.moves && p.moves.length);
    titulo = temPartida ? `${h.White || 'Brancas'} × ${h.Black || 'Pretas'}` : 'Tabuleiro';
    if (temPartida || p.startFEN) mostrar(true);
    else if ($('.ta-topo strong')) $('.ta-topo strong').textContent = titulo;
  });
  mostrar(mq.matches);
})();
