/* Abertura da página inicial (vinheta de marca, ~4 s).
   A logo é um cubo 2×2×2. Ele cai no canto de um chão escuro de 8×8 casas,
   visto de lado, e rola em zigue-zague, duas casas por vez: cada lugar em
   que encosta vira 4 casas do tabuleiro, nas cores que a pessoa escolheu em
   "Cor do tabuleiro". Com o tabuleiro pintado, o cubo cai pela borda, o
   tabuleiro gira até ficar reto, as peças assentam e ele voa até o lugar do
   tabuleiro da página, onde o tabuleiro de verdade assume.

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
    // Veio de outra página do site (menu, link): troca de página normal, sem vinheta.
    if (document.referrer && new URL(document.referrer).origin === location.origin) rodar = false;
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
  if (!teste) setTimeout(fim, 6000);   // garantia: nunca prende o site

  // Cores do tabuleiro escolhidas em "Cor do tabuleiro"
  // (mesma lista de js/modules/tabuleiro-cores.js).
  var TEMAS = {
    esmeralda: ['#e4e9e3', '#6f8c80'], classico: ['#f0d9b5', '#b58863'], azul: ['#dee3e6', '#7d96a8'],
    oliva: ['#ecebd4', '#86a06a'], lavanda: ['#ece6f3', '#9282b0'], grafite: ['#c9ced3', '#5f6b75'],
  };
  var cores = TEMAS.esmeralda;
  try { cores = TEMAS[localStorage.getItem('gambyte_tabuleiro_v1')] || cores; } catch (e) { /* padrão */ }
  // Cores da logo (o cubo): topo, lado esquerdo e lado direito
  var LUZ = [[0x14, 0xa3, 0x72], [0x3f, 0xd6, 0x9a], [0x8f, 0xf0, 0xc4]];
  var CHAO = '#0f1517';

  // Tempos (ms)
  var T_CAI = 120, CAI = 300;           // o cubo cai no canto
  var T_ROLA = T_CAI + CAI + 40;        // e começa a rolar
  var ROLAS = [], tRola = T_ROLA;       // 15 rolagens, cada uma um pouco mais rápida
  for (var k = 0; k < 15; k++) { ROLAS.push([tRola, 138 - 5.5 * k]); tRola += 138 - 5.5 * k; }
  // No fim o cubo tomba pela borda e cai para fora do tabuleiro, girando.
  var T_FORA = tRola, TOMBA = 160, QUEDA = 400;
  var T_GIRA = T_FORA + TOMBA + 240, GIRA = 500;   // o tabuleiro fica reto
  var T_PECAS = T_GIRA + 400;  // as peças assentam nas casas iniciais
  var T_SETA = T_PECAS + 320;  // seta do melhor lance (1.e4) e as barras do lado
  var T_VOO = T_SETA + 360, VOO = 530, SAI = 300;
  var SUAVE = 'cubic-bezier(.25,.1,.25,1)';
  // Vista de lado: a mesma do CSS em .ab-cam (escala, rotateX, rotateZ)
  var ESC = .78, RX = 60 * Math.PI / 180, RZ = 45 * Math.PI / 180;
  var INCLINADO = 'scale(' + ESC + ') rotateX(60deg) rotateZ(45deg)', RETO = 'scale(1) rotateX(0deg) rotateZ(0deg)';

  // Caminho do cubo: 4×4 lugares de 2×2 casas, em zigue-zague, de cima para baixo;
  // termina no canto da esquerda, para cair pela borda da frente
  var CAMINHO = [];
  for (var lin = 3; lin >= 0; lin--) for (var j = 0; j < 4; j++) CAMINHO.push([(3 - lin) % 2 ? 3 - j : j, lin]);
  CAMINHO.reverse();

  function rodarVinheta() {
    var tab = document.getElementById('ab-tab');
    var cam = document.getElementById('ab-cam');
    var voo = document.getElementById('ab-voo');
    var fundo = el.querySelector('.ab-fundo');
    var todas = [];
    function anima(alvo, quadros, op) { var a = alvo.animate(quadros, op); todas.push(a); return a; }

    try { history.scrollRestoration = 'manual'; } catch (e) { /* ok */ }
    window.scrollTo(0, 0);

    // O tabuleiro começa visto de lado e fica reto depois de pintado.
    anima(cam, [{ transform: INCLINADO }, { transform: INCLINADO }], { duration: T_GIRA, fill: 'both' });
    anima(cam, [{ transform: INCLINADO }, { transform: RETO }], { duration: GIRA, delay: T_GIRA, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });

    // O chão: 64 casas escuras; cada uma é pintada quando o cubo encosta nela.
    var pintaEm = {};
    CAMINHO.forEach(function (lugar, n) {
      var t = n === 0 ? T_CAI + CAI : ROLAS[n - 1][0] + ROLAS[n - 1][1];
      for (var a = 0; a < 2; a++) for (var b2 = 0; b2 < 2; b2++) pintaEm[(lugar[0] * 2 + a) + ',' + (lugar[1] * 2 + b2)] = t;
    });
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var q = document.createElement('i');
      q.style.left = (c * 12.5) + '%';
      q.style.top = (r * 12.5) + '%';
      tab.appendChild(q);
      var casa = (r + c) % 2 === 0 ? cores[0] : cores[1];
      anima(q, [{ opacity: 0, background: CHAO }, { opacity: 1, background: CHAO }], { duration: 200, delay: (r + c) * 6, fill: 'both' });
      anima(q, [{ background: CHAO, filter: 'brightness(1)' }, { background: casa, filter: 'brightness(1.25)', offset: .6 }, { background: casa, filter: 'brightness(1)' }],
        { duration: 260, delay: pintaEm[c + ',' + r], easing: 'ease-out', fill: 'forwards' });
    }

    // O cubo, desenhado num canvas por cima, na mesma vista do tabuleiro inclinado.
    var tela = document.createElement('canvas');
    tela.className = 'ab-cubo';
    voo.appendChild(tela);
    var ctx = tela.getContext('2d');
    // Nítido: um pixel do canvas para cada pixel da tela (sem limite de densidade)
    // e o canvas encaixado na grade de pixels do aparelho, sem reamostrar.
    var rv = voo.getBoundingClientRect(), lado = rv.width || 300, dpr = window.devicePixelRatio || 1;
    tela.width = tela.height = Math.ceil(lado * 2 * dpr);
    var tam = tela.width / dpr;
    var offL = Math.round((rv.left + (lado - tam) / 2) * dpr) / dpr - rv.left;
    var offT = Math.round((rv.top + (rv.height - tam) / 2) * dpr) / dpr - rv.top;
    tela.style.cssText = 'left:' + offL + 'px;top:' + offT + 'px;width:' + tam + 'px;height:' + tam + 'px';
    var cx0 = (lado / 2 - offL) * dpr, cy0 = (rv.height / 2 - offT) * dpr;   // centro do tabuleiro, em pixels do canvas
    var cosX = Math.cos(RX), sinX = Math.sin(RX), cosZ = Math.cos(RZ), sinZ = Math.sin(RZ);
    function projeta(u, v, z) {   // casas do tabuleiro (0..8) e altura em casas → pixels do canvas
      var k2 = lado / 8 * ESC * dpr, x = (u - 4) * k2, y = (v - 4) * k2, zz = z * k2;
      var x1 = x * cosZ - y * sinZ, y1 = x * sinZ + y * cosZ;
      return [cx0 + x1, cy0 + y1 * cosX - zz * sinX];
    }
    function tela3(n) {   // normal no espaço da tela: [x, y, z para quem olha]
      var x1 = n[0] * cosZ - n[1] * sinZ, y1 = n[0] * sinZ + n[1] * cosZ;
      return [x1, y1 * cosX - n[2] * sinX, y1 * sinX + n[2] * cosX];
    }
    function cor(n) {   // luz de cima à esquerda: topo claro, esquerda verde, direita escura
      var d = -.4 * n[0] - .8 * n[1] + .45 * n[2], m = d < .275 ? [0, (d + .29) / .565] : [1, (d - .275) / .643];
      var f = Math.max(0, Math.min(1, m[1])), A = LUZ[m[0]], B = LUZ[m[0] + 1];
      return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(A[i] + (B[i] - A[i]) * f); }).join(',') + ')';
    }
    // 6 faces do cubo (lado 2), cada uma com 2×2 quadradinhos: os 8 cubinhos da logo
    var FACES = [
      [[0, 0, 2], [1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, -1]],
      [[0, 2, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]],
      [[2, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0]]];
    var FOLGA = .07;
    function cubo(t) {
      ctx.clearRect(0, 0, tela.width, tela.height);
      if (t < T_CAI || t >= T_FORA + TOMBA + QUEDA) return;
      var n = 0, ang = 0, eixo = null, sobe = 0, alfa = 1, solto = null;
      if (t < T_CAI + CAI) {   // caindo
        var f = (t - T_CAI) / CAI; sobe = 7 * (1 - f * f); alfa = Math.min(1, f * 3);
      } else {
        for (var i = 0; i < ROLAS.length; i++) {
          if (t >= ROLAS[i][0] + ROLAS[i][1]) { n = i + 1; continue; }
          if (t >= ROLAS[i][0]) {
            var g = (t - ROLAS[i][0]) / ROLAS[i][1]; g = g < .5 ? 2 * g * g : 1 - 2 * (1 - g) * (1 - g);
            ang = g * Math.PI / 2; n = i;
            var de = CAMINHO[i], para = CAMINHO[i + 1];
            eixo = para[0] !== de[0] ? [0, para[0] > de[0] ? 1 : -1] : [1, para[1] > de[1] ? 1 : -1];
          }
          break;
        }
        if (t >= T_FORA) {   // tomba pela borda v = 8 e cai em queda livre
          n = CAMINHO.length - 1; eixo = [1, 1];
          var w0 = Math.PI / 2 / TOMBA;   // velocidade de giro ao soltar (rad/ms)
          if (t < T_FORA + TOMBA) { var s = (t - T_FORA) / TOMBA; ang = Math.PI / 4 * s * s; }
          else {
            var dt = t - T_FORA - TOMBA;
            ang = Math.PI / 4 + w0 * dt;
            solto = [8 + Math.SQRT2 * w0 * dt, Math.SQRT2 - 1.3e-4 * dt * dt / 2];   // centro: v e altura
            alfa = Math.max(0, Math.min(1, (QUEDA - dt) / 140));
          }
        }
      }
      var u0 = CAMINHO[n][0] * 2, v0 = CAMINHO[n][1] * 2;
      var ca = Math.cos(ang), sa = Math.sin(ang);
      function pos(p) {   // ponto do cubo (0..2) → tabuleiro, com a rolagem
        var q = [p[0] + u0, p[1] + v0, p[2] + sobe];
        if (solto) {   // gira em volta do próprio centro, que cai
          var a0 = p[1] - 1, z0 = p[2] - 1;
          q[1] = solto[0] + a0 * ca + z0 * sa; q[2] = solto[1] - a0 * sa + z0 * ca;
        } else if (eixo) {
          var ax = eixo[0], sg = eixo[1], piv = (ax ? v0 : u0) + (sg > 0 ? 2 : 0), a = q[ax] - piv, z = q[2];
          q[ax] = piv + a * ca + sg * z * sa; q[2] = -sg * a * sa + z * ca;
        }
        return q;
      }
      function gira(nv) {
        if (!eixo) return nv;
        var ax = eixo[0], sg = eixo[1], r2 = nv.slice();
        r2[ax] = nv[ax] * ca + sg * nv[2] * sa; r2[2] = -sg * nv[ax] * sa + nv[2] * ca;
        return r2;
      }
      ctx.globalAlpha = alfa;
      FACES.forEach(function (fc) {
        var ns = tela3(gira(fc[3]));
        if (ns[2] <= 1e-3) return;   // de costas para quem olha
        ctx.fillStyle = cor(ns);
        for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) {
          ctx.beginPath();
          [[a + FOLGA, b + FOLGA], [a + 1 - FOLGA, b + FOLGA], [a + 1 - FOLGA, b + 1 - FOLGA], [a + FOLGA, b + 1 - FOLGA]].forEach(function (s2, k3) {
            var p = [0, 1, 2].map(function (i) { return fc[0][i] + fc[1][i] * s2[0] + fc[2][i] * s2[1]; });
            var w = pos(p), xy = projeta(w[0], w[1], w[2]);
            if (k3) ctx.lineTo(xy[0], xy[1]); else ctx.moveTo(xy[0], xy[1]);
          });
          ctx.closePath(); ctx.fill();
        }
      });
      ctx.globalAlpha = 1;
    }
    if (!teste) {
      var t0 = performance.now();
      (function quadro() {
        if (acabou) return;
        var t = performance.now() - t0;
        cubo(t);
        if (t < T_FORA + TOMBA + QUEDA + 50) requestAnimationFrame(quadro);
      })();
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
