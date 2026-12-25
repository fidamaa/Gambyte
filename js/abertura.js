/* Abertura da página inicial (vinheta de marca, ~2,5 s).
   O bispo é a logo e "observa": a tela fica no escuro, com um meio de
   partida apagado, e uma mira de franco-atirador (lente que aumenta o
   tabuleiro, anel girando) passa pelo cavalo de c6, trava na dama de g7
   e atira. O tiro sai do bispo de b2 e corre a diagonal; a luz volta, o bispo
   toma a casa e ganha o selo "Ótimo". Aí o tabuleiro voa até o lugar do da
   página, com as peças deslizando para a posição inicial, e o de verdade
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
  var INICIO = Date.now(), LIMITE = 6400;
  if (!teste) setTimeout(fim, LIMITE);   // garantia: nunca prende o site

  // Cores do tabuleiro escolhidas em "Cor do tabuleiro"
  // (mesma lista de js/modules/tabuleiro-cores.js).
  var TEMAS = {
    vinho: ['#f1e6df', '#9a6d6c'], esmeralda: ['#e4e9e3', '#6f8c80'], classico: ['#f0d9b5', '#b58863'], azul: ['#dee3e6', '#7d96a8'],
    oliva: ['#ecebd4', '#86a06a'], lavanda: ['#ece6f3', '#9282b0'], grafite: ['#c9ced3', '#5f6b75'],
  };
  var cores = TEMAS.vinho;
  try { cores = TEMAS[localStorage.getItem('gambyte_tabuleiro_v1')] || cores; } catch (e) { /* padrão */ }
  // Tempos (ms)
  var FOGO = 1050;                       // o tiro
  var T_SAI = 1140, SAI_MIRA = 230;      // a mira sai e a luz volta
  var T_LANCE = 1110, LANCE = 220;       // o bispo corre a diagonal
  var T_SELO = T_LANCE + LANCE;          // toma a casa e ganha o selo "Ótimo"
  var T_VOO = 1900, VOO = 460, TROCA = 160;   // o voo e a troca pelo tabuleiro de verdade
  var ZOOM = 1.8;
  var GRANDE = 1.7;                      // o tabuleiro nasce maior e encolhido (css: .ab-voo): cresce no voo sem borrar
  // Meio de partida: o bispo de b2 tem a dama de g7 na diagonal.
  var MEIO = 'Kg1 Qd1 Rf1 Ra1 Bb2 Nf3 Pa2 Pb3 Pc4 Pe3 Pf2 Pg2 Ph2 kh8 qg7 rf8 ra8 bb7 nc6 pa7 pb6 pd5 pe6 pf7 pg6 ph7'.split(' ');
  var NOME = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
  // Por onde a mira passa (centro da casa, em casas a partir do centro do tabuleiro)
  function casa(s) { return [s.charCodeAt(0) - 97 - 3.5, 4.5 - +s[1]]; }
  var CAVALO = casa('c6'), DAMA = casa('g7');
  var PASSOS = [   // [ms, ponto, escala, opacidade, easing até o próximo]
    [0, CAVALO, 1.4, 0, 'cubic-bezier(.2,.8,.3,1)'], [280, CAVALO, 1, 1, 'linear'], [380, CAVALO, 1, 1, 'cubic-bezier(.75,0,.2,1)'],
    [800, [DAMA[0] + .14, DAMA[1] - .05], 1, 1, 'ease-in-out'], [890, DAMA, 1, 1, 'linear'],
    [FOGO, DAMA, 1, 1, 'ease-out'], [FOGO + 40, [DAMA[0], DAMA[1] - .25], 1, 1, 'ease-in-out'], [T_SAI, DAMA, 1, 1, 'cubic-bezier(.4,0,.8,.5)'],
    [T_SAI + SAI_MIRA, DAMA, 1.6, 0, 'linear']];
  var DUR = T_SAI + SAI_MIRA;
  // De volta à posição inicial, junto com o voo: cada peça desliza para a casa dela e as que faltam aparecem.
  var CASA = { g1: 'e1', f1: 'h1', g7: 'c1', f3: 'g1', b3: 'b2', c4: 'c2', e3: 'e2', h8: 'e8', f8: 'h8', b7: 'c8', c6: 'b8', b6: 'b7', d5: 'd7', e6: 'e7', g6: 'g7' };
  var FALTAM = 'Nb1 Bf1 Pd2 qd8 bf8 ng8 pc7'.split(' ');
  function quadros(f) { return PASSOS.map(function (p) { var q = f(p); q.offset = p[0] / DUR; q.easing = p[4]; return q; }); }

  function rodarVinheta() {
    var tab = document.getElementById('ab-tab');
    var voo = document.getElementById('ab-voo');
    var fundo = el.querySelector('.ab-fundo');
    var todas = [];
    function anima(alvo, q, op) { var a = alvo.animate(q, op); todas.push(a); return a; }
    try { history.scrollRestoration = 'manual'; } catch (e) { /* ok */ }
    window.scrollTo(0, 0);

    // Monta casas e peças do meio de partida num tabuleiro; devolve as peças por casa.
    function peca(no, m) {
      var b = document.createElement('b'), img = document.createElement('img'), s = m.slice(1);
      b.style.left = ((s.charCodeAt(0) - 97) * 12.5) + '%'; b.style.top = ((8 - +s[1]) * 12.5) + '%';
      img.alt = ''; img.src = dirPecas + NOME[m[0].toLowerCase()] + '-' + (m[0] === m[0].toUpperCase() ? 'w' : 'b') + '.svg';
      b.appendChild(img); no.appendChild(b);
      return b;
    }
    function anel(no, quando) {
      var a = document.createElement('div');
      a.className = 'ab-impacto'; a.style.left = '75%'; a.style.top = '12.5%';
      no.appendChild(a);
      anima(a, [{ opacity: .95, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(2.4)' }], { duration: 360, delay: quando, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' });
    }
    function montar(no) {
      var pecas = {};
      for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
        var q = document.createElement('i');
        q.style.left = (c * 12.5) + '%'; q.style.top = (r * 12.5) + '%';
        q.style.background = (r + c) % 2 === 0 ? cores[0] : cores[1];
        no.appendChild(q);
      }
      MEIO.forEach(function (m) { pecas[m.slice(1)] = peca(no, m); });
      // o tiro: a dama some
      anima(pecas.g7, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 130, delay: FOGO, easing: 'ease-out', fill: 'forwards' });
      return pecas;
    }
    var pecas = montar(tab);
    anima(tab, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' });
    anel(tab, T_SELO);   // o impacto é o do bispo chegando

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
    montar(lenteTab);
    anel(lenteTab, FOGO);

    anima(sombra, [{ opacity: 0, easing: 'ease-out' }, { opacity: .9, offset: 200 / DUR }, { opacity: .9, offset: T_SAI / DUR, easing: 'ease-out' }, { opacity: 0 }], { duration: DUR, fill: 'both' });
    var K = 12.5 / .52;   // uma casa, em % da mira
    anima(alvo, quadros(function (p) { return { opacity: p[3], transform: 'translate(' + p[1][0] * K + '%,' + p[1][1] * K + '%) scale(' + p[2] + ')' }; }), { duration: DUR, fill: 'both' });
    anima(lenteTab, quadros(function (p) { return { transform: 'scale(' + ZOOM + ') translate(' + -p[1][0] * 12.5 + '%,' + -p[1][1] * 12.5 + '%)' }; }), { duration: DUR, fill: 'both' });
    // o anel de fora gira como um carregador e acelera ao travar
    anima(palco.querySelector('.ab-giro'), [{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(200deg) scale(1)', offset: 800 / FOGO, easing: 'ease-in' },
      { transform: 'rotate(420deg) scale(.88)' }], { duration: FOGO, fill: 'both' });
    anima(palco.querySelector('.ab-trava'), [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 150, delay: 790, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
    anima(palco.querySelector('.ab-flash'), [{ opacity: 0 }, { opacity: .85, offset: .2 }, { opacity: 0 }], { duration: 160, delay: FOGO, fill: 'both' });

    var traco = document.createElement('div');
    traco.className = 'ab-traco'; traco.style.left = '18.75%'; traco.style.top = '81.25%'; traco.style.width = (5 * Math.SQRT2 * 12.5) + '%';
    // o tiro sai do bispo de b2 e corre a diagonal no escuro até a mira
    alvo.parentNode.insertBefore(traco, alvo);
    anima(traco, [{ opacity: 1, transform: 'rotate(-45deg) scaleX(0)' }, { opacity: 1, transform: 'rotate(-45deg) scaleX(1)' }], { duration: 110, delay: FOGO - 110, easing: 'ease-in', fill: 'both' });
    anima(traco, [{ opacity: 0 }], { duration: 260, delay: FOGO + 30, fill: 'forwards' });
    // Com a mira saindo, o bispo dispara, chega de uma vez e assenta na casa da dama.
    var bispo = pecas.b2, vai = 'translate(500%,-500%)';
    bispo.style.zIndex = 2;
    anima(bispo, [{ transform: 'none', easing: 'cubic-bezier(.7,0,.6,1)' }, { transform: vai, offset: .58, easing: 'ease-out' },
      { transform: vai + ' scale(1.16,.9)', offset: .72, easing: 'ease-in-out' }, { transform: vai }], { duration: LANCE / .58, delay: T_LANCE, fill: 'both' });

    var somem = [];   // saem de cena no começo do voo
    // Como na análise: origem e destino pintados e o selo no canto de cima, à
    // direita, da casa de destino (38% da casa, entre 20 e 34 px).
    [['12.5%', '75%', .45, T_LANCE], ['75%', '12.5%', .58, T_SELO]].forEach(function (h) {
      var q = document.createElement('i');
      q.style.left = h[0]; q.style.top = h[1];
      q.style.background = 'rgba(236,214,92,' + h[2] + ')';
      tab.insertBefore(q, tab.querySelector('b'));
      anima(q, [{ opacity: 0 }, { opacity: 1 }], { duration: 100, delay: h[3], fill: 'both' });
      somem.push(q);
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
        { duration: 170, delay: T_SELO - 20, easing: 'cubic-bezier(.2,.75,.3,1.3)', fill: 'both' });
      somem.push(selo);
    }

    // O tabuleiro voa até o lugar do tabuleiro da página e o de verdade assume.
    // A posição do tabuleiro só é medida agora: antes ele ainda não estava montado.
    var vooFeito = false, vooAnims = [], ultima;
    function saida() {
      if (vooFeito) return vooAnims;
      vooFeito = true;
      // o site já fica clicável durante o voo
      liberarSite();
      el.style.pointerEvents = 'none';
      var lista = [];
      function an(alvo, qd, op) { var a = alvo.animate(qd, op); lista.push(a); return a; }
      somem.forEach(function (n) { an(n, [{ opacity: 1 }, { opacity: 0 }], { duration: 130, fill: 'forwards' }); });
      var DESLIZA = { duration: 360, delay: 40, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' };
      Object.keys(CASA).forEach(function (de) {
        var de0 = de === 'g7' ? 'b2' : de, a = casa(de0), b = casa(CASA[de]);
        an(pecas[de0], [{ transform: de0 === de ? 'none' : vai }, { transform: 'translate(' + (b[0] - a[0]) * 100 + '%,' + (b[1] - a[1]) * 100 + '%)' }], DESLIZA);
      });
      FALTAM.forEach(function (m) { an(peca(tab, m), [{ opacity: 0 }, { opacity: 1 }], { duration: 180, delay: 120, fill: 'both' }); });
      var alvo = document.getElementById('board-canvas');
      var rA = alvo && alvo.getBoundingClientRect();
      var rT = tab.getBoundingClientRect();
      if (!rA || rA.width < 50 || rA.bottom < 0 || rA.top > innerHeight) {
        an(voo, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
        ultima = an(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 400, delay: 120, fill: 'forwards' });
        vooAnims = lista; return lista;
      }
      var esc = rA.width / rT.width;
      var dx = (rA.left + rA.width / 2) - (rT.left + rT.width / 2);
      var dy = (rA.top + rA.height / 2) - (rT.top + rT.height / 2);
      an(voo, [{ transform: 'scale(' + 1 / GRANDE + ')' }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + esc / GRANDE + ')' }],
        { duration: VOO, easing: 'cubic-bezier(.6,0,.15,1)', fill: 'forwards' });
      an(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 230, delay: VOO - 140, easing: 'ease-out', fill: 'forwards' });
      ultima = an(voo, [{ opacity: 1 }, { opacity: 0 }], { duration: TROCA, delay: VOO, easing: 'ease-out', fill: 'forwards' });
      vooAnims = lista;
      return lista;
    }

    if (teste) {
      todas.forEach(function (a) { a.pause(); a.currentTime = 0; });
      window.aberturaInfo = { voo: T_VOO, fim: T_VOO + VOO + TROCA };
      window.abertura = function (t) {
        todas.forEach(function (a) { a.currentTime = t; });
        if (t >= T_VOO) saida().forEach(function (a) { a.pause(); a.currentTime = t - T_VOO; });
        return todas.length;
      };
      return;
    }
    // O relógio é o da animação, não o setTimeout: com a página ainda montando, o
    // primeiro quadro atrasa e o voo cortaria o tempo de ler o selo.
    anima(tab, [{ visibility: 'visible' }, { visibility: 'visible' }], { duration: T_VOO }).onfinish = function () { saida(); ultima.onfinish = fim; };
  }

  document.addEventListener('DOMContentLoaded', function () {
    el = document.getElementById('abertura');
    if (!el) { fim(); return; }
    if (!teste && Date.now() - INICIO > LIMITE - 2900) { fim(); return; }   // a página demorou: a garantia cortaria a vinheta no meio
    el.addEventListener('pointerdown', fim);
    // Dois quadros depois: os scripts da página se montam antes, no escuro, e não comem o começo.
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (!acabou) try { rodarVinheta(); } catch (e) { fim(); }
    }); });
  });
})();
