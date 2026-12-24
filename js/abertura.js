/* Abertura da página inicial (vinheta de marca, ~4,8 s).
   O bispo é a logo e "observa": a tela fica no escuro, com um meio de
   partida apagado, e uma mira de franco-atirador (lente que aumenta o
   tabuleiro, anel girando) procura pelas peças pretas, trava na dama de g7
   e atira. O tiro sai do bispo de b2 e corre a diagonal; a mira se afasta,
   a luz volta e o bispo toma a casa, com o selo "Ótimo". As peças vão para a posição inicial e
   o tabuleiro voa até o lugar do tabuleiro da página, onde o de verdade
   assume. Só transform e opacity; o CSS fica em css/redesign.css.

   Carregado no <head> (síncrono e pequeno) para decidir ANTES da primeira
   pintura se a vinheta roda: só na primeira visita da sessão, nunca para
   quem pede menos movimento e nunca quando a página abre para uma tarefa
   (?analisar, ?exemplo, ?fen, ?importar, ?abrir) ou para perguntar se
   continua a análise guardada (js/pages/index-home.js). Clique, toque ou tecla
   pulam. ?vinheta força; ?abertura=teste congela no início e
   window.abertura(ms) mostra um quadro. */
(function () {
  var raiz = document.documentElement;
  var teste = /[?&]abertura=teste/.test(location.search);
  var forcar = /[?&]vinheta(=|&|$)/.test(location.search);
  var rodar = true;
  try {
    if (sessionStorage.getItem('gambyte_abertura')) rodar = false;
    // Veio de outra página do site (menu, link): troca de página normal, sem vinheta.
    if (document.referrer && new URL(document.referrer).origin === location.origin) rodar = false;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) rodar = false;
    if (/[?&](analisar|exemplo|fen|importar|abrir|p)=/.test(location.search)) rodar = false;
    if (localStorage.getItem('gambyte_continuar')) rodar = false;
    if (!Element.prototype.animate) rodar = false;
  } catch (e) { rodar = false; }
  if ((teste || forcar) && Element.prototype.animate) rodar = true;
  // "abertura-rodando" mantém a vinheta na tela; "abertura-segura" só
  // segura a entrada do conteúdo até a hora certa.
  conferirMontagem();
  raiz.classList.add(rodar ? 'abertura-rodando' : 'sem-abertura');
  if (rodar) raiz.classList.add('abertura-segura');
  // Pasta das peças: definida antes de montarDeUmaVez(), que já a usa.
  var dirPecas = '/pieces/';
  try { var est = localStorage.getItem('gambyte_pecas_v1'); if (/^(merida|olinda|madeira-merida|brasilia|facetada)$/.test(est || '')) dirPecas += est + '/'; } catch (e) { /* ok */ }
  if (!rodar) { montarDeUmaVez(); return; }
  try { sessionStorage.setItem('gambyte_abertura', '1'); } catch (e) { /* ok */ }

  /* Se a página vier incompleta (menu sem montar, tabuleiro vazio ou logo
     quebrada, por uma falha passageira de rede), ela se recarrega sozinha
     uma vez, em vez de ficar pela metade. */
  function conferirMontagem() {
    if (!document.addEventListener) return;
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(function () {
        var logo = document.querySelector('.info-brand img');
        var tab = document.getElementById('board-canvas');
        var ok = document.querySelector('.info-links svg') &&
          (!logo || (logo.complete && logo.naturalWidth > 0)) &&
          (!tab || (typeof BoardUI !== 'undefined' && tab.width > 0));
        if (ok) return;
        try {
          var ultima = +sessionStorage.getItem('gambyte_recarga') || 0;
          if (Date.now() - ultima < 30000) return;   // já tentou há pouco: não fica em laço
          sessionStorage.setItem('gambyte_recarga', String(Date.now()));
        } catch (e) { return; }
        location.reload();
      }, 2500);
    });
  }

  /* Sem a vinheta (F5, segunda visita da sessão), a página fica escondida
     enquanto se monta e aparece de uma vez, já pronta: menu, barra, texto
     da busca, tabuleiro com as peças. Espera os scripts (DOMContentLoaded),
     as fontes e as imagens das peças, com limite para nunca prender o site. */
  function montarDeUmaVez() {
    if (!document.addEventListener || !window.Promise) return;
    raiz.classList.add('montando');
    var mostrou = false;
    function mostrar() {
      if (mostrou) return;
      mostrou = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        raiz.classList.remove('montando');
      }); });
    }
    setTimeout(mostrar, 3000);   // garantia
    var pecas = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].reduce(function (l, n) {
      return l.concat(['w', 'b'].map(function (c) {
        return new Promise(function (ok) { var i = new Image(); i.onload = i.onerror = ok; i.src = dirPecas + n + '-' + c + '.svg'; });
      }));
    }, []);
    var fontes = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(mostrar, 1200);   // depois dos scripts, no máximo mais 1,2 s
      Promise.all(pecas.concat([fontes])).then(mostrar, mostrar);
    });
  }

  var acabou = false, el = null;
  function liberarSite() { raiz.classList.remove('abertura-segura'); }
  function fim() {
    if (acabou) return;
    acabou = true;
    liberarSite();
    raiz.classList.remove('abertura-rodando');
    raiz.classList.add('sem-abertura');
    if (el) el.remove();
    removeEventListener('keydown', fim);
  }
  addEventListener('keydown', fim);
  if (!teste) setTimeout(fim, 6400);   // garantia: nunca prende o site

  // Cores do tabuleiro escolhidas em "Cor do tabuleiro"
  // (mesma lista de js/modules/tabuleiro-cores.js).
  var TEMAS = {
    vinho: ['#f1e6df', '#9a6d6c'], esmeralda: ['#e4e9e3', '#6f8c80'], classico: ['#f0d9b5', '#b58863'], azul: ['#dee3e6', '#7d96a8'],
    oliva: ['#ecebd4', '#86a06a'], lavanda: ['#ece6f3', '#9282b0'], grafite: ['#c9ced3', '#5f6b75'],
  };
  var cores = TEMAS.vinho;
  try { cores = TEMAS[localStorage.getItem('gambyte_tabuleiro_v1')] || cores; } catch (e) { /* padrão */ }
  // Tempos (ms)
  var FOGO = 2200;                       // o tiro
  var T_GIRA = 2400, GIRA = 350;         // a mira sai e o tabuleiro aparece inteiro
  var T_LANCE = 2340, T_SELO = 2600;     // o bispo toma a dama e ganha o selo "Ótimo"
  var T_PECAS = 3250;                    // as peças assentam nas casas iniciais
  var T_SETA = T_PECAS + 320, T_VOO = T_SETA + 360, VOO = 530, SAI = 300;
  var SUAVE = 'cubic-bezier(.25,.1,.25,1)';
  var ZOOM = 1.8;
  // Meio de partida: o bispo de b2 tem a dama de g7 na diagonal.
  var MEIO = 'Kg1 Qd1 Rf1 Ra1 Bb2 Nf3 Pa2 Pb3 Pc4 Pe3 Pf2 Pg2 Ph2 kh8 qg7 rf8 ra8 bb7 nc6 pa7 pb6 pd5 pe6 pf7 pg6 ph7'.split(' ');
  var NOME = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
  // Por onde a mira passa (centro da casa, em casas a partir do centro do tabuleiro)
  function casa(s) { return [s.charCodeAt(0) - 97 - 3.5, 4.5 - +s[1]]; }
  var CENTRO = [0, 0], REI = casa('h8'), CAVALO = casa('c6'), DAMA = casa('g7');
  var PASSOS = [   // [ms, ponto, escala, opacidade, easing até o próximo]
    [0, CENTRO, 1.5, 0, 'cubic-bezier(.2,.7,.3,1)'], [450, CENTRO, 1, 1, 'linear'], [550, CENTRO, 1, 1, 'cubic-bezier(.6,0,.3,1)'],
    [950, REI, 1, 1, 'linear'], [1050, REI, 1, 1, 'cubic-bezier(.6,0,.3,1)'],
    [1400, CAVALO, 1, 1, 'linear'], [1480, CAVALO, 1, 1, 'cubic-bezier(.6,0,.2,1)'],
    [1820, [DAMA[0] + .12, DAMA[1] - .12], 1, 1, 'ease-in-out'], [1920, DAMA, 1, 1, 'linear'],
    [FOGO, DAMA, 1, 1, 'ease-out'], [FOGO + 60, [DAMA[0], DAMA[1] - .22], 1, 1, 'ease-in-out'], [FOGO + 200, DAMA, 1, 1, 'cubic-bezier(.5,0,.8,.4)'],
    [T_GIRA + GIRA, DAMA, 1.7, 0, 'linear']];
  var DUR = T_GIRA + GIRA;
  function quadros(f) { return PASSOS.map(function (p) { var q = f(p); q.offset = p[0] / DUR; q.easing = p[4]; return q; }); }

  function rodarVinheta() {
    var tab = document.getElementById('ab-tab');
    var cam = document.getElementById('ab-cam');
    var voo = document.getElementById('ab-voo');
    var fundo = el.querySelector('.ab-fundo');
    var todas = [];
    function anima(alvo, q, op) { var a = alvo.animate(q, op); todas.push(a); return a; }
    function cubo() { /* sem canvas: tudo é animação de transform/opacity */ }
    try { history.scrollRestoration = 'manual'; } catch (e) { /* ok */ }
    window.scrollTo(0, 0);

    // Monta casas e peças do meio de partida num tabuleiro; devolve as peças por casa.
    function montar(no, lente) {
      var pecas = {};
      for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
        var q = document.createElement('i');
        q.style.left = (c * 12.5) + '%'; q.style.top = (r * 12.5) + '%';
        q.style.background = (r + c) % 2 === 0 ? cores[0] : cores[1];
        if (lente) q.style.opacity = 1;
        no.appendChild(q);
        if (!lente) anima(q, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: (r + c) * 12, fill: 'both' });
      }
      MEIO.forEach(function (m) {
        var b = document.createElement('b'), img = document.createElement('img'), s = m.slice(1);
        b.style.left = ((s.charCodeAt(0) - 97) * 12.5) + '%'; b.style.top = ((8 - +s[1]) * 12.5) + '%';
        if (lente) b.style.opacity = 1;
        img.alt = ''; img.src = dirPecas + NOME[m[0].toLowerCase()] + '-' + (m[0] === m[0].toUpperCase() ? 'w' : 'b') + '.svg';
        b.appendChild(img); no.appendChild(b); pecas[s] = b;
        if (!lente) {
          anima(b, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 80, fill: 'both' });
          anima(b, [{ opacity: 0 }], { duration: 200, delay: T_PECAS - 100, fill: 'forwards' });
        }
      });
      // o tiro: a dama some num anel de luz
      anima(pecas.g7, [{ opacity: 0, transform: 'scale(1.5)' }], { duration: 180, delay: FOGO + 30, easing: 'ease-out', fill: 'forwards' });
      var anel = document.createElement('div');
      anel.className = 'ab-impacto'; anel.style.left = '75%'; anel.style.top = '12.5%';
      no.appendChild(anel);
      anima(anel, [{ opacity: .95, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(2.4)' }], { duration: 420, delay: FOGO + 30, easing: 'ease-out', fill: 'forwards' });
      return pecas;
    }
    var pecas = montar(tab, false);

    // O resto da tela fica no escuro: só a mira mostra o tabuleiro.
    var sombra = document.createElement('div');
    sombra.className = 'ab-sombra';
    var palco = document.createElement('div');
    palco.className = 'ab-palco';
    palco.innerHTML = '<div class="ab-mira"><div class="ab-alvo"><div class="ab-lente"><div class="ab-tab"></div><div class="ab-vidro"></div><div class="ab-flash"></div></div>' +
      '<svg class="ab-giro" viewBox="-60 -60 120 120" aria-hidden="true"><circle r="55" fill="none" stroke="#f6c3bd" stroke-opacity=".5" stroke-width="1.1" stroke-dasharray="1.1 4.66"/>' +
      '<circle r="58.5" fill="none" stroke="#f6c3bd" stroke-width="2.2" stroke-dasharray="38 84.5" stroke-linecap="round"/></svg>' +
      '<svg viewBox="-60 -60 120 120" aria-hidden="true"><g fill="none" stroke="#f6c3bd" stroke-linecap="round"><circle r="50" stroke-width="1.6"/>' +
      '<path stroke-width=".9" d="M-50 0H-7M7 0H50M0-50V-7M0 7V50"/><path stroke-width="2.6" d="M-50 0H-34M34 0H50M0-50V-34M0 34V50"/></g>' +
      '<g fill="#f6c3bd"><circle r="1.1"/><circle cx="-16" r=".9"/><circle cx="16" r=".9"/><circle cy="-16" r=".9"/><circle cy="16" r=".9"/><circle cx="-25" r=".9"/><circle cx="25" r=".9"/><circle cy="25" r=".9"/></g></svg>' +
      '<svg class="ab-trava" viewBox="-60 -60 120 120" aria-hidden="true"><path fill="none" stroke="#ffe5e2" stroke-width="2.4" stroke-linecap="round" d="M-24-14V-24H-14M14-24H24V-14M24 14V24H14M-14 24H-24V14"/></svg></div></div>';
    el.appendChild(sombra); el.appendChild(palco);
    var alvo = palco.querySelector('.ab-alvo'), lenteTab = palco.querySelector('.ab-lente .ab-tab');
    montar(lenteTab, true);

    anima(sombra, [{ opacity: 0, easing: 'ease-out' }, { opacity: .9, offset: 350 / DUR }, { opacity: .9, offset: T_GIRA / DUR, easing: 'ease-in-out' }, { opacity: 0 }], { duration: DUR, fill: 'both' });
    var K = 12.5 / .52;   // uma casa, em % da mira
    anima(alvo, quadros(function (p) { return { opacity: p[3], transform: 'translate(' + p[1][0] * K + '%,' + p[1][1] * K + '%) scale(' + p[2] + ')' }; }), { duration: DUR, fill: 'both' });
    anima(lenteTab, quadros(function (p) { return { transform: 'scale(' + ZOOM + ') translate(' + -p[1][0] * 12.5 + '%,' + -p[1][1] * 12.5 + '%)' }; }), { duration: DUR, fill: 'both' });
    // o anel de fora gira como um carregador e acelera ao travar
    anima(palco.querySelector('.ab-giro'), [{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(300deg) scale(1)', offset: 1820 / FOGO, easing: 'ease-in' },
      { transform: 'rotate(840deg) scale(.88)' }], { duration: FOGO, fill: 'both' });
    anima(palco.querySelector('.ab-trava'), [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 180, delay: 1900, easing: 'ease-out', fill: 'both' });
    anima(palco.querySelector('.ab-flash'), [{ opacity: 0 }, { opacity: .85, offset: .2 }, { opacity: 0 }], { duration: 200, delay: FOGO, fill: 'both' });

    // Com a mira saindo, o rastro corre a diagonal e o bispo toma a casa da dama.
    var traco = document.createElement('div');
    traco.className = 'ab-traco'; traco.style.left = '18.75%'; traco.style.top = '81.25%'; traco.style.width = (5 * Math.SQRT2 * 12.5) + '%';
    // o tiro sai do bispo de b2 e corre a diagonal no escuro até a mira
    alvo.parentNode.insertBefore(traco, alvo);
    anima(traco, [{ opacity: 1, transform: 'rotate(-45deg) scaleX(0)' }, { opacity: 1, transform: 'rotate(-45deg) scaleX(1)' }], { duration: 130, delay: FOGO - 130, easing: 'ease-in', fill: 'both' });
    anima(traco, [{ opacity: 0 }], { duration: 320, delay: FOGO + 40, fill: 'forwards' });
    anima(pecas.b2, [{ transform: 'none' }, { transform: 'translate(500%,-500%)' }], { duration: 260, delay: T_LANCE, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' });

    // Como na análise: origem e destino pintados e o selo no canto de cima, à
    // direita, da casa de destino (38% da casa, entre 20 e 34 px).
    [['12.5%', '75%', .45, T_LANCE], ['75%', '12.5%', .58, T_SELO]].forEach(function (h) {
      var q = document.createElement('i');
      q.style.left = h[0]; q.style.top = h[1];
      q.style.background = 'rgba(236,214,92,' + h[2] + ')';
      tab.insertBefore(q, tab.querySelector('b'));
      anima(q, [{ opacity: 0 }, { opacity: 1 }], { duration: 100, delay: h[3], fill: 'both' });
      anima(q, [{ opacity: 0 }], { duration: 200, delay: T_PECAS - 100, fill: 'forwards' });
    });
    if (typeof Selos !== 'undefined') {
      var largura = tab.getBoundingClientRect().width, sq = largura / 8;
      var lado = Math.max(20, Math.min(34, sq * .38));
      var selo = document.createElement('div');
      selo.className = 'ab-selo';
      selo.style.left = (87.5 - lado * .8 / largura * 100) + '%';
      selo.style.top = (12.5 - lado * .2 / largura * 100) + '%';
      selo.style.width = selo.style.height = (lado / largura * 100) + '%';
      selo.innerHTML = Selos.svg('great', Math.round(lado));
      tab.appendChild(selo);
      anima(selo, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }],
        { duration: 220, delay: T_SELO, easing: 'cubic-bezier(.2,.75,.3,1.3)', fill: 'both' });
      anima(selo, [{ opacity: 0 }], { duration: 200, delay: T_PECAS - 100, fill: 'forwards' });
    }

    // As peças assentam nas casas iniciais, em cascata a partir do centro.
    var NOMES = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    [[7, 'w', NOMES], [6, 'w'], [1, 'b'], [0, 'b', NOMES]].forEach(function (lin) {
      for (var cc = 0; cc < 8; cc++) {
        var p = document.createElement('b');
        p.style.left = (cc * 12.5) + '%';
        p.style.top = (lin[0] * 12.5) + '%';
        var img = document.createElement('img');
        img.alt = '';
        img.src = dirPecas + (lin[2] ? lin[2][cc] : 'pawn') + '-' + lin[1] + '.svg';
        p.appendChild(img);
        tab.appendChild(p);
        var atraso = T_PECAS + Math.abs(cc - 3.5) * 20 + (lin[0] === 0 || lin[0] === 7 ? 0 : 35);
        // cai de cima, acelerando, e assenta com um leve achatamento (sem quicar)
        anima(p, [
          { opacity: 0, transform: 'translateY(-160%) scale(1.15)', easing: 'cubic-bezier(.5,0,.9,.5)' },
          { opacity: 1, offset: .3 },
          { opacity: 1, transform: 'translateY(0) scale(1)', offset: .78, easing: 'ease-out' },
          { opacity: 1, transform: 'translateY(4%) scale(1.06,.9)', offset: .88, easing: 'ease-out' },
          { opacity: 1, transform: 'none' }],
          { duration: 320, delay: atraso, fill: 'both' });
      }
    });

    // Seta do melhor lance (e2-e4), como a da análise; some durante o voo.
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('class', 'ab-seta');
    var seta = document.createElementNS(NS, 'polygon');
    seta.setAttribute('points', '54.9,79 57.6,79 57.6,57.5 60.7,57.5 56.25,51 51.8,57.5 54.9,57.5');
    svg.appendChild(seta);
    tab.appendChild(svg);
    anima(seta, [{ opacity: 0, transform: 'scaleY(.2)' }, { opacity: .9, transform: 'scaleY(1)' }],
      { duration: 220, delay: T_SETA, easing: SUAVE, fill: 'both' });
    anima(seta, [{ opacity: .9 }, { opacity: 0 }], { duration: 220, delay: T_VOO + 120, fill: 'forwards', composite: 'replace' });

    // Barra de avaliação à esquerda e a coluna de ferramentas à direita,
    // no mesmo lugar que na página (medidas no tabuleiro real, em %).
    var barra = document.createElement('div'), branco = document.createElement('div');
    barra.className = 'ab-barra'; branco.className = 'ab-barra-branco';
    barra.appendChild(branco);
    var ferr = document.createElement('div');
    ferr.className = 'ab-ferr';
    var realFerr = document.getElementById('tab-ferr');
    var icones = realFerr ? realFerr.querySelectorAll('svg') : [];
    var botoes = [];
    for (var k = 0; k < icones.length; k++) {
      var bt = document.createElement('span');
      bt.appendChild(icones[k].cloneNode(true));
      ferr.appendChild(bt);
      botoes.push([bt, icones[k].closest('button') || icones[k].parentNode]);
    }
    tab.appendChild(barra); tab.appendChild(ferr);
    function posicionar(no, real, padrao) {
      var a = document.getElementById('board-canvas'), rA = a && a.getBoundingClientRect(), rR = real && real.getBoundingClientRect();
      var f = padrao;
      if (rA && rA.width > 50 && rR && rR.height > 0) {
        f = [(rR.left - rA.left) / rA.width, (rR.top - rA.top) / rA.width, rR.width / rA.width, rR.height / rA.width];
      }
      no.style.left = f[0] * 100 + '%'; no.style.top = f[1] * 100 + '%';
      no.style.width = f[2] * 100 + '%'; no.style.height = f[3] * 100 + '%';
      return f;
    }
    var mostrouBarras = false, barrasAnims = [];
    function barras() {
      if (mostrouBarras) return;
      mostrouBarras = true;
      posicionar(barra, document.getElementById('eval-bar-track'), [-.091, .048, .043, .942]);
      var visiveis = botoes.filter(function (b) { return b[1].getBoundingClientRect().height > 0; });
      botoes.forEach(function (b) { if (visiveis.length && visiveis.indexOf(b) < 0) b[0].remove(); });
      (visiveis.length ? visiveis : botoes).forEach(function (b, i) { posicionar(b[0], b[1], [1.019, .445 + i * .0865, .072, .072]); });
      var a1 = barra.animate([{ opacity: 0, transform: 'scaleY(0)' }, { opacity: 1, transform: 'scaleY(1)' }],
        { duration: 240, easing: SUAVE, fill: 'both' });
      var a2 = branco.animate([{ height: '0%' }, { height: '50%' }], { duration: 300, delay: 120, easing: SUAVE, fill: 'both' });
      var a3 = ferr.animate([{ opacity: 0, transform: 'translateX(-30%)' }, { opacity: 1, transform: 'none' }],
        { duration: 240, delay: 60, easing: SUAVE, fill: 'both' });
      barrasAnims = [a1, a2, a3];
      if (teste) barrasAnims.forEach(function (x) { x.pause(); });
    }

    // O tabuleiro voa até o lugar do tabuleiro da página e o de verdade assume.
    // A posição do tabuleiro só é medida agora: antes ele ainda não estava montado.
    var vooFeito = false, vooAnims = [];
    function saida() {
      if (vooFeito) return vooAnims;
      vooFeito = true;
      // o site já fica clicável durante o voo
      liberarSite();
      el.style.pointerEvents = 'none';
      var lista = [];
      function an(alvo, qd, op) { var a = alvo.animate(qd, op); lista.push(a); return a; }
      var alvo = document.getElementById('board-canvas');
      var rA = alvo && alvo.getBoundingClientRect();
      var rT = tab.getBoundingClientRect();
      if (!rA || rA.width < 50 || rA.bottom < 0 || rA.top > innerHeight) {
        an(voo, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
        an(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 150, fill: 'forwards' });
        vooAnims = lista; return lista;
      }
      var esc = rA.width / rT.width;
      var dx = (rA.left + rA.width / 2) - (rT.left + rT.width / 2);
      var dy = (rA.top + rA.height / 2) - (rT.top + rT.height / 2);
      an(voo, [{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + esc + ')' }],
        { duration: VOO, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'forwards' });
      an(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: SAI, delay: VOO - 200, easing: 'ease-out', fill: 'forwards' });
      an(voo, [{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: VOO + 20, easing: 'ease-out', fill: 'forwards' });
      vooAnims = lista;
      return lista;
    }

    if (teste) {
      todas.forEach(function (a) { a.pause(); a.currentTime = 0; });
      window.aberturaInfo = { tabuleiroPronto: T_GIRA + GIRA, voo: T_VOO, fim: T_VOO + VOO + SAI };
      window.abertura = function (t) {
        cubo(t);
        if (t >= T_SETA) barras();
        todas.forEach(function (a) { a.currentTime = t; });
        barrasAnims.forEach(function (a) { a.currentTime = t - T_SETA; });
        if (t >= T_VOO) saida().forEach(function (a) { a.pause(); a.currentTime = t - T_VOO; });
        return todas.length;
      };
      return;
    }
    setTimeout(barras, T_SETA);
    setTimeout(saida, T_VOO);
    setTimeout(fim, T_VOO + VOO + SAI);
  }

  document.addEventListener('DOMContentLoaded', function () {
    el = document.getElementById('abertura');
    if (!el) { fim(); return; }
    el.addEventListener('pointerdown', fim);
    try { rodarVinheta(); } catch (e) { fim(); }
  });
})();
