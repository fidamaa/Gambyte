/* Página inicial no celular, em dois passos: a entrada (usuário ou PGN, ou
   direto para o tabuleiro) e o tabuleiro em tela de app (js/tela-app.js), que
   abre sozinho quando uma partida ou posição é carregada. O CSS da entrada
   está em css/tela-app.css (html.an-entrada). */
(function () {
  const raiz = document.documentElement, $ = s => document.querySelector(s);
  const mq = matchMedia('(max-width: 760px)');
  let temPartida = false, titulo = 'Tabuleiro';

  const abrir = document.createElement('button');
  abrir.type = 'button';
  abrir.className = 'an-abrir';
  $('#board-wrapper').append(abrir);

  if (mq.matches) $('#lances-vazio').textContent = 'Arraste as peças para jogar: o motor responde na hora. Para analisar uma partida sua, toque em voltar e digite seu usuário ou cole o PGN.';

  const marcarEntrada = () => raiz.classList.toggle('an-entrada', mq.matches && !raiz.classList.contains('ta-on'));
  mq.addEventListener('change', marcarEntrada);

  function mostrar(tabuleiro) {
    document.body.classList.toggle('an-tabuleiro', tabuleiro);
    abrir.innerHTML = `<span>${temPartida ? 'Voltar para a partida' : 'Ir direto para o tabuleiro'}</span>`;
    TelaApp.atualizar();
    marcarEntrada();
    const t = $('.ta-topo strong');
    if (t) t.textContent = titulo;
  }
  abrir.addEventListener('click', () => mostrar(true));
  addEventListener('gambyte:tela-voltar', () => { mostrar(false); scrollTo(0, 0); });
  // entrou ou saiu da tela de app (botão, giro do aparelho): tabuleiro e gráfico medem de novo
  addEventListener('gambyte:tela', () => {
    marcarEntrada();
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
  mostrar(false);
})();
