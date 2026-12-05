/* Abertura da página inicial (vinheta de marca, ~3 s).
   A logo é um byte: 8 bits em 2 linhas de 4, com o bit do canto aceso.
   O byte surge bit a bit e pisca o bit aceso; então ele vira casas de
   tabuleiro e se abre para o lado (2 bytes), para cima (4 bytes) e para
   cima de novo (8 bytes = 64 casas). O tabuleiro pronto voa até o lugar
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
    if (/[?&](analisar|exemplo|fen|importar|abrir)=/.test(location.search)) rodar = false;
    if (!Element.prototype.animate) rodar = false;
  } catch (e) { rodar = false; }
  if ((teste || forcar) && Element.prototype.animate) rodar = true;
  // "abertura-rodando" mantém a vinheta na tela; "abertura-segura" só
  // segura a entrada do conteúdo até a hora certa.
  raiz.classList.add(rodar ? 'abertura-rodando' : 'sem-abertura');
  if (rodar) raiz.classList.add('abertura-segura');
  if (!rodar) return;
  try { sessionStorage.setItem('gambyte_abertura', '1'); } catch (e) { /* ok */ }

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
  if (!teste) setTimeout(fim, 5000);   // garantia: nunca prende o site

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
  var T0 = 100, PASSO_BIT = 55;
  var T_LADO = 950, T_CIMA1 = 1330, T_CIMA2 = 1710, ABRE = 380;
  var T_VOO = 2300, VOO = 800;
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
      var casa = (r + c) % 2 === 0 ? cores[0] : cores[1];
      tab.appendChild(q);
      var noByte = r >= 6 && c < 4;
      if (noByte) {
        // o byte: bit a bit, com o bit do canto aceso, que pisca
        var aceso = r === 6 && c === 3;
        var corBit = aceso ? ACESO : (r === 6 ? BIT : BIT2);
        var i = ordemByte.indexOf(c + ',' + r);
        anima(q, [{ opacity: 0, transform: 'scale(.5)', background: corBit, borderRadius: '20%' },
                  { opacity: 1, transform: 'scale(.83)', background: corBit, borderRadius: '20%' }],
          { duration: 260, delay: T0 + i * PASSO_BIT, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
        if (aceso) {
          anima(q, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.5) drop-shadow(0 0 6px #8ff0c4)' }, { filter: 'brightness(1)' }],
            { duration: 420, delay: T0 + 8 * PASSO_BIT + 140, easing: 'ease-in-out' });
        }
        // vira casa do tabuleiro quando o primeiro "leque" se abre
        anima(q, [{ opacity: 1, transform: 'scale(.83)', background: corBit, borderRadius: '20%' },
                  { opacity: 1, transform: 'scale(1)', background: casa, borderRadius: '0%' }],
          { duration: ABRE, delay: T_LADO, easing: SUAVE, fill: 'forwards' });
      } else {
        // as outras casas só aparecem, em leque a partir do que já existe
        var t, ordem;
        if (r >= 6) { t = T_LADO; ordem = c - 4; }          // para o lado, coluna a coluna
        else if (r >= 4) { t = T_CIMA1; ordem = 5 - r; }    // para cima, linha a linha
        else { t = T_CIMA2; ordem = 3 - r; }
        q.style.background = casa;
        anima(q, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'scale(1)' }],
          { duration: ABRE - 80, delay: t + ordem * 40, easing: SUAVE, fill: 'both' });
      }
    }

    // O tabuleiro voa até o lugar do tabuleiro da página e o de verdade assume.
    // A posição do tabuleiro só é medida agora: antes ele ainda não estava montado.
    var vooFeito = false, vooAnims = [];
    function saida() {
      if (vooFeito) return vooAnims;
      vooFeito = true;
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
      an(fundo, [{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: VOO - 260, easing: 'ease-out', fill: 'forwards' });
      an(voo, [{ opacity: 1 }, { opacity: 0 }], { duration: 320, delay: VOO + 60, easing: 'ease-out', fill: 'forwards' });
      vooAnims = lista;
      return lista;
    }

    if (teste) {
      todas.forEach(function (a) { a.pause(); a.currentTime = 0; });
      window.aberturaInfo = { tabuleiroPronto: T_CIMA2 + ABRE + 160, voo: T_VOO, fim: T_VOO + VOO + 420 };
      window.abertura = function (t) {
        todas.forEach(function (a) { a.currentTime = t; });
        if (t >= T_VOO) saida().forEach(function (a) { a.pause(); a.currentTime = t - T_VOO; });
        return todas.length;
      };
      return;
    }
    setTimeout(saida, T_VOO);
    setTimeout(liberarSite, T_VOO + 200);
    setTimeout(fim, T_VOO + VOO + 420);
  }

  document.addEventListener('DOMContentLoaded', function () {
    el = document.getElementById('abertura');
    if (!el) { fim(); return; }
    el.addEventListener('pointerdown', fim);
    try { rodarVinheta(); } catch (e) { fim(); }
  });
})();
