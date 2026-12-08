/* Abertura da página inicial (vinheta de marca, ~4,5 s).
   Aparece só a logo, um cubo 2×2×2. Depois de ~1 s a câmera mergulha no
   cubo até a face de cima encher a tela; colada nela, a face vira as 4
   casas do centro do tabuleiro, e a câmera se afasta mostrando o tabuleiro
   inteiro já formado, nas cores que a pessoa escolheu em "Cor do
   tabuleiro". Ele gira até ficar reto, as peças assentam e ele voa até o
   lugar do tabuleiro da página, onde o tabuleiro de verdade assume.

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
  if (!teste) setTimeout(fim, 9000);   // garantia: nunca prende o site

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

  // Tempos (ms)
  var APARECE = 300;                    // o cubo (a logo) aparece sozinho
  var T_ZOOM = 1200, ZOOM = 700;        // a câmera se aproxima e vira até ver o cubo de cima
  var TROCA = 160;                      // colada na face de cima, a face vira as 4 casas do centro
  var ZOOM_SAI = 700;                   // e se afasta: o tabuleiro inteiro, já formado, em 2D
  var T_PRONTO = T_ZOOM + ZOOM + TROCA + ZOOM_SAI;
  var T_PECAS = T_PRONTO + 150;  // as peças assentam nas casas iniciais
  var T_SETA = T_PECAS + 320;  // seta do melhor lance (1.e4) e as barras do lado
  var T_VOO = T_SETA + 360, VOO = 530, SAI = 300;
  var SUAVE = 'cubic-bezier(.25,.1,.25,1)';
  // Vista de lado do começo (a da logo): escala, rotateX, rotateZ
  var ESC = .78, RX = 60 * Math.PI / 180, RZ = 45 * Math.PI / 180;

  function rodarVinheta() {
    var tab = document.getElementById('ab-tab');
    var cam = document.getElementById('ab-cam');
    var voo = document.getElementById('ab-voo');
    var fundo = el.querySelector('.ab-fundo');
    var todas = [];
    function anima(alvo, quadros, op) { var a = alvo.animate(quadros, op); todas.push(a); return a; }

    try { history.scrollRestoration = 'manual'; } catch (e) { /* ok */ }
    window.scrollTo(0, 0);

    // O tabuleiro de verdade da vinheta (reto, 2D): escondido até a câmera
    // terminar de se afastar, quando assume no lugar exato do desenho.
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
      var q = document.createElement('i');
      q.style.left = (c * 12.5) + '%';
      q.style.top = (r * 12.5) + '%';
      q.style.background = (r + c) % 2 === 0 ? cores[0] : cores[1];
      tab.appendChild(q);
    }

    /* Cubo e tabuleiro durante o mergulho: desenhados de novo a cada quadro
       num canvas do tamanho da tela, já na distância da câmera. Nada é
       ampliado depois, então fica nítido em qualquer zoom. */
    var tela = document.createElement('canvas');
    tela.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    el.appendChild(tela);
    var ctx = tela.getContext('2d');
    var lado = cam.offsetWidth || 300, dpr = Math.min(2, window.devicePixelRatio || 1);
    tela.width = Math.round(innerWidth * dpr); tela.height = Math.round(innerHeight * dpr);
    var casa0 = lado / 8 * ESC * dpr, casaFim = lado / 8 * dpr;   // tamanho da casa no começo e no fim
    var casaPico = Math.max(tela.width, tela.height) * .62;       // a face de cima (2 casas) cobre a tela
    var cosX, sinX, cosZ, sinZ, k2;
    function camera(casa, rx, rz) { k2 = casa; cosX = Math.cos(rx); sinX = Math.sin(rx); cosZ = Math.cos(rz); sinZ = Math.sin(rz); }
    function projeta(u, v, z) {   // casas do tabuleiro (0..8) e altura em casas → pixels; o centro do tabuleiro fica no centro da tela
      var x = (u - 4) * k2, y = (v - 4) * k2, zz = z * k2;
      var x1 = x * cosZ - y * sinZ, y1 = x * sinZ + y * cosZ;
      return [tela.width / 2 + x1, tela.height / 2 + y1 * cosX - zz * sinX];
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
    function quad(pts) {
      ctx.beginPath();
      pts.forEach(function (p, i) { var xy = projeta(p[0], p[1], p[2]); if (i) ctx.lineTo(xy[0], xy[1]); else ctx.moveTo(xy[0], xy[1]); });
      ctx.closePath(); ctx.fill();
    }
    // 6 faces do cubo (lado 2), cada uma com 2×2 quadradinhos: os 8 cubinhos da logo
    var FACES = [
      [[0, 0, 2], [1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, -1]],
      [[0, 2, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]],
      [[2, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0]]];
    var FOLGA = .07;
    // O cubo fica com a face de cima exatamente nas 4 casas do centro
    // (d4, e4, d5, e5): no mergulho, essa face vira essas casas do tabuleiro.
    function cubo() {
      FACES.forEach(function (fc) {
        var ns = tela3(fc[3]);
        if (ns[2] <= 1e-3) return;   // de costas (ou de lado) para quem olha
        ctx.fillStyle = cor(ns);
        for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) {
          quad([[a + FOLGA, b + FOLGA], [a + 1 - FOLGA, b + FOLGA], [a + 1 - FOLGA, b + 1 - FOLGA], [a + FOLGA, b + 1 - FOLGA]].map(function (s2) {
            var p = [0, 1, 2].map(function (i) { return fc[0][i] + fc[1][i] * s2[0] + fc[2][i] * s2[1]; });
            return [p[0] + 3, p[1] + 3, p[2] - 2];
          }));
        }
      });
    }
    function tabuleiro() {
      for (var r2 = 0; r2 < 8; r2++) for (var c2 = 0; c2 < 8; c2++) {
        ctx.fillStyle = (r2 + c2) % 2 === 0 ? cores[0] : cores[1];
        // um fio a mais em cada casa, para não aparecer risco entre elas
        quad([[c2 - .01, r2 - .01, 0], [c2 + 1.01, r2 - .01, 0], [c2 + 1.01, r2 + 1.01, 0], [c2 - .01, r2 + 1.01, 0]]);
      }
    }
    var liso = function (f) { return f * f * (3 - 2 * f); };
    var vezes = function (de, ate, e) { return de * Math.pow(ate / de, e); };   // zoom em proporção: velocidade constante ao olho
    var pronto = false;
    function desenha(t) {
      ctx.clearRect(0, 0, tela.width, tela.height);
      var ja = t >= T_PRONTO;   // o tabuleiro de verdade assume, no mesmo lugar
      if (ja !== pronto) { pronto = ja; tab.classList.toggle('ab-pronto', ja); tela.style.visibility = ja ? 'hidden' : ''; }
      if (ja) return;
      var fCubo = 1, fTab = 0;
      if (t < T_ZOOM) {
        var f0 = Math.min(1, t / APARECE);
        camera(casa0 * (.92 + .08 * f0), RX, RZ); ctx.globalAlpha = f0;
      } else if (t < T_ZOOM + ZOOM) {   // aproxima e vira até olhar de cima
        var g = liso((t - T_ZOOM) / ZOOM), g2 = Math.pow((t - T_ZOOM) / ZOOM, 1.6);
        camera(vezes(casa0, casaPico, g2), RX * (1 - g), RZ * (1 - g));
      } else if (t < T_ZOOM + ZOOM + TROCA) {   // colada na face: vira as casas do tabuleiro
        camera(casaPico, 0, 0); fTab = 1; fCubo = 1 - (t - T_ZOOM - ZOOM) / TROCA;
      } else {   // afasta, já em 2D
        var h = 1 - Math.pow(1 - (t - T_ZOOM - ZOOM - TROCA) / ZOOM_SAI, 1.6);
        camera(vezes(casaPico, casaFim, h), 0, 0); fTab = 1; fCubo = 0;
      }
      if (fTab) { ctx.globalAlpha = 1; tabuleiro(); }
      if (fCubo > 0) { ctx.globalAlpha *= fCubo; cubo(); }
      ctx.globalAlpha = 1;
    }
    // O relógio só anda com quadros mostrados (no máximo 34 ms por quadro):
    // se a página travar carregando, a vinheta espera em vez de pular o cubo.
    // O resto (peças, seta, voo) começa quando o tabuleiro assume.
    if (!teste) {
      var tv = 0, antes = null;
      requestAnimationFrame(function quadro(agora) {
        if (acabou) return;
        if (antes !== null) tv += Math.min(agora - antes, 34);
        antes = agora;
        desenha(tv);
        if (tv < T_PRONTO) requestAnimationFrame(quadro); else seguir();
      });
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
      window.aberturaInfo = { tabuleiroPronto: T_PRONTO, voo: T_VOO, fim: T_VOO + VOO + SAI };
      window.abertura = function (t) {
        desenha(t);
        if (t >= T_SETA) barras();
        todas.forEach(function (a) { a.currentTime = t; });
        barrasAnims.forEach(function (a) { a.currentTime = t - T_SETA; });
        if (t >= T_VOO) saida().forEach(function (a) { a.pause(); a.currentTime = t - T_VOO; });
        return todas.length;
      };
      return;
    }
    todas.forEach(function (a) { a.pause(); a.currentTime = 0; });
    function seguir() {
      todas.forEach(function (a) { a.currentTime = T_PRONTO; a.play(); });
      setTimeout(barras, T_SETA - T_PRONTO);
      setTimeout(saida, T_VOO - T_PRONTO);
      setTimeout(fim, T_VOO + VOO + SAI - T_PRONTO);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    el = document.getElementById('abertura');
    if (!el) { fim(); return; }
    el.addEventListener('pointerdown', fim);
    try { rodarVinheta(); } catch (e) { fim(); }
  });
})();
