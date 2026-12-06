/* Abertura da página inicial (vinheta de marca, ~3 s).
   A logo é um byte: 8 bits em 2 linhas de 4, com o bit do canto aceso.
   O byte surge bit a bit e pisca o bit aceso; então ele se copia para o
   lado (2 bytes), para cima (4 bytes) e para cima de novo (8 bytes = 64
   bits); só com tudo pronto os 64 bits viram as casas do tabuleiro. O tabuleiro pronto voa até o lugar
   do tabuleiro da página, nas cores que a pessoa escolheu em "Cor do
   tabuleiro", e o tabuleiro de verdade assume.

   Carregado no <head> (síncrono e pequeno) para decidir ANTES da primeira
   pintura se a vinheta roda: só na primeira visita da sessão, nunca para
   quem pede menos movimento e nunca quando a página abre para uma tarefa
   (?analisar, ?exemplo, ?fen, ?importar, ?abrir). Clique, toque ou tecla
   pulam. ?vinheta força; ?abertura=teste congela no início e
   window.abertura(ms) mostra um quadro. */
(function () {
  var raiz = document.documentElement;
  var teste = /[?&]abertura=teste/.test(location.search);
  var forcar = /[?&]vinheta(=|&|$)/.test(location.search);
  var rodar = true;
  try {
    if (sessionStorage.getItem('gambyte_abertura')) rodar = false;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) rodar = false;
    if (/[?&](analisar|exemplo|fen|importar|abrir|p)=/.test(location.search)) rodar = false;
    if (!Element.prototype.animate) rodar = false;
  } catch (e) { rodar = false; }
  if ((teste || forcar) && Element.prototype.animate) rodar = true;
  // "abertura-rodando" mantém a vinheta na tela; "abertura-segura" só
  // segura a entrada do conteúdo até a hora certa.
  conferirMontagem();
  raiz.classList.add(rodar ? 'abertura-rodando' : 'sem-abertura');
  if (rodar) raiz.classList.add('abertura-segura');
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

  var dirPecas = '/pieces/';
  try { var est = localStorage.getItem('gambyte_pecas_v1'); if (/^(merida|olinda|madeira-merida|brasilia|facetada)$/.test(est || '')) dirPecas += est + '/'; } catch (e) { /* ok */ }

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
  if (!teste) setTimeout(fim, 6000);   // garantia: nunca prende o site

  // Cores do tabuleiro escolhidas em "Cor do tabuleiro"
  // (mesma lista de js/modules/tabuleiro-cores.js).
  var TEMAS = {
    esmeralda: ['#e4e9e3', '#6f8c80'], classico: ['#f0d9b5', '#b58863'], azul: ['#dee3e6', '#7d96a8'],
    oliva: ['#ecebd4', '#86a06a'], lavanda: ['#ece6f3', '#9282b0'], grafite: ['#c9ced3', '#5f6b75'],
  };
  var cores = TEMAS.esmeralda;
  try { cores = TEMAS[localStorage.getItem('gambyte_tabuleiro_v1')] || cores; } catch (e) { /* padrão */ }
  // Cores da logo (o byte)
  var BIT = '#3fd69a', BIT2 = '#14a372', ACESO = '#8ff0c4';

  // Tempos (ms)
  var T0 = 100, PASSO_BIT = 48;
  // A logo fica parada ~1 s depois de pronta antes de se duplicar.
  var T_LADO = 1800, T_CIMA1 = 2080, T_CIMA2 = 2360, ABRE = 320;
  var T_TAB = 2750;   // os 64 bits prontos viram tabuleiro
  // Do tabuleiro até o pouso, ~30% mais curto: as peças já vêm junto com as casas.
  var T_PECAS = 2820;  // as peças assentam nas casas iniciais
  var T_SETA = 3150;   // seta do melhor lance (1.e4) e as barras do lado
  var T_VOO = 3520, VOO = 530, SAI = 300;
  var SUAVE = 'cubic-bezier(.25,.1,.25,1)';

  function rodarVinheta() {
    var tab = document.getElementById('ab-tab');
    var cam = document.getElementById('ab-cam');
    var voo = document.getElementById('ab-voo');
    var fundo = el.querySelector('.ab-fundo');
    var todas = [];
    function anima(alvo, quadros, op) { var a = alvo.animate(quadros, op); todas.push(a); return a; }

    try { history.scrollRestoration = 'manual'; } catch (e) { /* ok */ }
    window.scrollTo(0, 0);

    // Câmera: começa de perto no byte (canto de baixo à esquerda) e se
    // afasta junto com cada abertura. p → escala·p + deslocamento.
    function quadro(cx, cy, s) {   // cx, cy: centro do que aparece, em frações do tabuleiro
      return { transform: 'translate(' + (-(cx - .5) * s * 100) + '%,' + (-(cy - .5) * s * 100) + '%) scale(' + s + ')' };
    }
    var c0 = quadro(.25, .875, 2.1), c1 = quadro(.5, .875, 1.2), c2 = quadro(.5, .75, 1.05), c3 = quadro(.5, .5, 1);
    anima(cam, [c0, c0], { duration: T_LADO, fill: 'both' });
    anima(cam, [c0, c1], { duration: ABRE, delay: T_LADO, easing: SUAVE, fill: 'forwards' });
    anima(cam, [c1, c2], { duration: ABRE, delay: T_CIMA1, easing: SUAVE, fill: 'forwards' });
    anima(cam, [c2, c3], { duration: ABRE, delay: T_CIMA2, easing: SUAVE, fill: 'forwards' });

    var ordemByte = ['0,6', '1,6', '2,6', '0,7', '1,7', '2,7', '3,7', '3,6'];
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var q = document.createElement('i');
      q.style.left = (c * 12.5) + '%';
      q.style.top = (r * 12.5) + '%';
      tab.appendChild(q);
      // cada byte é igual à logo: linha de cima verde, de baixo escura, bit do canto aceso
      var aceso = r % 2 === 0 && c % 4 === 3;
      var corBit = aceso ? ACESO : (r % 2 === 0 ? BIT : BIT2);
      var bit = { opacity: 1, transform: 'scale(.83)', background: corBit, borderRadius: '20%' };
      if (r >= 6 && c < 4) {
        // o primeiro byte: bit a bit, e o bit aceso pisca
        var i = ordemByte.indexOf(c + ',' + r);
        anima(q, [{ opacity: 0, transform: 'scale(.5)', background: corBit, borderRadius: '20%' }, bit],
          { duration: 240, delay: T0 + i * PASSO_BIT, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
        if (aceso) {
          anima(q, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.5) drop-shadow(0 0 6px #8ff0c4)' }, { filter: 'brightness(1)' }],
            { duration: 380, delay: T0 + 8 * PASSO_BIT + 120, easing: 'ease-in-out' });
        }
      } else {
        // as cópias só aparecem, em leque: para o lado e duas vezes para cima
        var t, ordem;
        if (r >= 6) { t = T_LADO; ordem = c - 4; }          // coluna a coluna
        else if (r >= 4) { t = T_CIMA1; ordem = 5 - r; }    // linha a linha
        else { t = T_CIMA2; ordem = 3 - r; }
        anima(q, [{ opacity: 0, transform: 'scale(.76)', background: corBit, borderRadius: '20%' }, bit],
          { duration: ABRE - 80, delay: t + ordem * 35, easing: SUAVE, fill: 'both' });
      }
      // com os 8 bytes prontos, tudo vira tabuleiro numa onda em diagonal
      var casa = (r + c) % 2 === 0 ? cores[0] : cores[1];
      anima(q, [bit, { opacity: 1, transform: 'scale(1)', background: casa, borderRadius: '0%' }],
        { duration: 250, delay: T_TAB + (c + 7 - r) * 10, easing: SUAVE, fill: 'forwards' });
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
      window.aberturaInfo = { tabuleiroPronto: T_TAB + 14 * 10 + 250, voo: T_VOO, fim: T_VOO + VOO + SAI };
      window.abertura = function (t) {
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
