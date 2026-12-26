/* ==============================================================
   MODULE: chart-renderer.js
   Gráfico de vantagem no estilo dos grandes sites de xadrez:
   a área clara (brancas) sobe a partir da base e a escura (pretas)
   desce a partir do topo; a fronteira entre as duas é a avaliação.

   Escala: a avaliação vira chance esperada de vitória (a mesma curva
   que o classificador usa), então +1 e +2 ficam bem separados e uma
   vantagem de +8 não "achata" o resto do gráfico.

   Interação: passar o mouse mostra lance e avaliação; clicar leva o
   tabuleiro para aquele lance.
   ============================================================== */
const ChartRenderer = (() => {

  const CLS_COLOR = {
    book: '#8890a8', brilliant: '#5bc9b8', great: '#9b7de0', excellent: '#5bc97a',
    'best-move': '#59b8e0', good: '#95b08a', inaccuracy: '#e09b5b',
    mistake: '#e05c5c', miss: '#e0785b', blunder: '#c93030',
  };
  // Só os momentos que importam ganham marcador (o resto vira ruído visual).
  const MARCAR = new Set(['brilliant', 'great', 'inaccuracy', 'mistake', 'miss', 'blunder']);

  const C = {
    escuro:  '#21181b',   // lado das pretas
    claro:   '#ebe5e7',   // lado das brancas
    meio:    'rgba(166,150,155,.45)',
    linha:   '#f6c3bd',
    rotulo:  '#8e8286',
  };

  let _lastW = 0, _lastH = 0;
  let _estado = null;   // dados do último desenho, usados pela interação
  let _hover = -1, _virada = -1;   // _virada: índice do lance em que a partida virou (relatório)
  const _ligados = new WeakSet();

  function chance(cp) {
    // cp do ponto de vista das brancas → 0..1 (mesma curva do classificador)
    if (cp >= 29000) return 1;
    if (cp <= -29000) return 0;
    return 1 / (1 + Math.exp(-0.00368208 * cp));
  }
  function fmt(v) {
    if (Math.abs(v) >= 29000) return (v > 0 ? '+' : '−') + 'M' + Math.max(1, 30000 - Math.abs(v));
    return (v > 0 ? '+' : v < 0 ? '−' : '') + (Math.abs(v) / 100).toFixed(2).replace('.', ',');
  }

  function ligar(canvas) {
    if (_ligados.has(canvas)) return;
    _ligados.add(canvas);
    ro?.observe(canvas);
    canvas.style.cursor = 'pointer';
    const indice = ev => {
      if (!_estado) return -1;
      const r = canvas.getBoundingClientRect();
      const x = (ev.clientX - r.left) * canvas.clientWidth / r.width;   // painel ampliado em monitor grande
      const { pad, pw, n } = _estado;
      if (n < 1) return -1;
      const i = Math.round(((x - pad.l) / pw) * Math.max(1, n - 1));
      return Math.max(0, Math.min(n - 1, i));
    };
    canvas.addEventListener('mousemove', ev => {
      const i = indice(ev);
      if (i === _hover || !_estado) return;
      _hover = i;
      const m = _estado.moves[i];
      // A etiqueta é desenhada no próprio gráfico; o rótulo serve aos leitores de tela.
      canvas.setAttribute('aria-label', m ? `Lance ${Math.floor(m.index / 2) + 1}${m.color === 'white' ? '' : ' das pretas'}: ${m.san || ''}, avaliação ${fmt(_estado.evals[i])}. Clique para ir ao lance.` : 'Gráfico de vantagem');
      desenhar(canvas);
    });
    canvas.addEventListener('mouseleave', () => { _hover = -1; if (_estado) desenhar(canvas); });
    canvas.addEventListener('click', ev => {
      const i = indice(ev);
      const m = _estado && _estado.moves[i];
      if (!m) return;
      const alvo = document.querySelector(`.move-item[data-index="${m.index}"]`);
      if (alvo) alvo.click();
    });
  }

  function render(canvas, movesData, activeIdx) {
    const moves = movesData.filter(m => m && m.evalAfter !== null && m.evalAfter !== undefined);
    if (!moves.length) return;
    const evals = moves.map(m => (m.color === 'white' ? m.evalAfter : -m.evalAfter));
    _estado = { moves, evals, activeIdx, pad: null, pw: 0, n: moves.length };
    ligar(canvas);
    desenhar(canvas);
  }

  // No celular o gráfico mora numa caixa: fechada, fica para quando abrir (o observador desenha antes de aparecer).
  let pendente = null;
  // Também quando ele muda de tamanho (na tela de app ele troca de lugar no relatório).
  const ro = window.ResizeObserver && new ResizeObserver(([e]) => {
    const c = e.target;
    if (_estado && c.clientWidth && (pendente || c.clientWidth !== _lastW || c.clientHeight !== _lastH) && !c.closest('dialog:not([open])')) desenhar(c);
  });
  function desenhar(canvas) {
    pendente = null;
    if (ro && canvas.closest('dialog:not([open])')) { pendente = canvas; return; }
    const { moves, evals, activeIdx } = _estado;
    const W = canvas.clientWidth || _lastW || 400;
    const H = canvas.clientHeight || _lastH || 150;
    const dpr = (window.devicePixelRatio || 1) * (canvas.currentCSSZoom || 1);
    if (W !== _lastW || H !== _lastH || canvas.width !== Math.round(W * dpr)) {
      _lastW = W; _lastH = H;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const pad = { l: 0, r: 0, t: 0, b: H < 80 ? 0 : 18 };   // baixinho (relatório no celular): sem os números dos lances
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const n = evals.length;
    _estado.pad = pad; _estado.pw = pw;
    const x = i => pad.l + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
    const y = v => pad.t + ph * (1 - chance(v));
    const midY = pad.t + ph / 2;

    // Fundo (lado das pretas) com cantos arredondados
    const raio = 8;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(pad.l, pad.t, pw, ph, raio) : ctx.rect(pad.l, pad.t, pw, ph);
    ctx.clip();
    ctx.fillStyle = C.escuro;
    ctx.fillRect(pad.l, pad.t, pw, ph);

    // Área das brancas: da base até a curva (começa da posição inicial, 0,00)
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t + ph);
    ctx.lineTo(pad.l, midY);
    for (let i = 0; i < n; i++) ctx.lineTo(x(i), y(evals[i]));
    ctx.lineTo(pad.l + pw, pad.t + ph);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ph);
    grad.addColorStop(0, '#f7f3f4'); grad.addColorStop(1, '#d8ced1');
    ctx.fillStyle = grad;
    ctx.fill();

    // Fronteira (a avaliação) em esmeralda, fina
    ctx.beginPath();
    ctx.moveTo(pad.l, midY);
    for (let i = 0; i < n; i++) ctx.lineTo(x(i), y(evals[i]));
    ctx.strokeStyle = 'rgba(217,138,141,.95)';
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Linha de igualdade
    ctx.strokeStyle = C.meio;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(pad.l, midY); ctx.lineTo(pad.l + pw, midY); ctx.stroke();
    ctx.setLineDash([]);

    // Onde começam o meio-jogo e o final (a fase das brancas); os nomes vêm depois dos pontos
    const inicios = [];
    if (typeof InsightsEngine !== 'undefined') for (const f of InsightsEngine.fasesDe(moves, 'white')) {
      if (f.fase === 'opening' || f.fase === inicios.at(-1)?.fase) continue;
      const fx = x(moves.findIndex(m => m.index === f.index));
      inicios.push({ fase: f.fase, fx });
      ctx.fillStyle = 'rgba(142,130,134,.6)'; ctx.fillRect(fx, pad.t, 1, ph);
    }

    // Lance sob o mouse: guia vertical suave
    if (_hover >= 0 && _hover < n) {
      ctx.fillStyle = 'rgba(246,195,189,.18)';
      ctx.fillRect(x(_hover) - 1, pad.t, 2, ph);
    }

    // Lance ativo: guia vertical dourada
    let ai = -1;
    if (activeIdx !== undefined && activeIdx >= 0) ai = moves.findIndex(m => (m.index ?? m.moveIndex) === activeIdx);
    if (ai >= 0) {
      ctx.fillStyle = 'rgba(246,195,189,.55)';
      ctx.fillRect(x(ai) - 1, pad.t, 2, ph);
    }

    // Marcadores dos momentos importantes
    const r = n > 80 ? 3 : n > 40 ? 3.5 : 4;
    for (let i = 0; i < n; i++) {
      const cls = moves[i].classification;
      if (!MARCAR.has(cls) && i !== ai) continue;
      const cor = CLS_COLOR[cls] || C.linha;
      ctx.beginPath();
      ctx.arc(x(i), y(evals[i]), i === ai ? r + 1.5 : r, 0, Math.PI * 2);
      ctx.fillStyle = cor;
      ctx.fill();
      ctx.lineWidth = i === ai ? 2.5 : 1.5;
      ctx.strokeStyle = i === ai ? '#ffffff' : 'rgba(29,19,21,.85)';
      ctx.stroke();
    }
    ctx.restore();

    // Onde a partida virou: etiqueta ao lado do ponto, no lado do gráfico que está livre
    const vi = _virada < 0 || _hover >= 0 ? -1 : moves.findIndex(m => m.index === _virada);
    let vr = null;
    if (vi >= 0) {
      ctx.font = '600 12px "Outfit", sans-serif';
      const w = ctx.measureText('Virada').width + 14, h = 19;
      vr = { x: x(vi) - w - 8 > 2 ? x(vi) - w - 8 : x(vi) + 8, y: Math.max(2, Math.min(pad.t + ph - h - 2, y(evals[vi]) - h / 2)), w, h };
    }

    // Nome das fases: em cima ou embaixo, onde não cobre ponto nem a etiqueta da virada
    let livre = 0;
    ctx.font = '600 10.5px "Outfit", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    for (const { fase, fx } of inicios) {
      const nome = fase === 'endgame' ? 'Final' : 'Meio-jogo', tw = ctx.measureText(nome).width + 10, th = 17;
      if (ph < 44 || fx + tw > W || fx < livre) continue;
      const cabe = ty => !(vr && fx < vr.x + vr.w && fx + tw > vr.x && ty < vr.y + vr.h && ty + th > vr.y)
        && !moves.some((m, i) => (MARCAR.has(m.classification) || i === ai) && x(i) > fx - r && x(i) < fx + tw + r && y(evals[i]) > ty - r && y(evals[i]) < ty + th + r);
      const ty = [pad.t, pad.t + ph - th].find(cabe);
      if (ty === undefined) continue;
      ctx.fillStyle = 'rgba(33,24,27,.82)'; ctx.fillRect(fx + 1, ty, tw, th);
      ctx.fillStyle = '#d9cdd1'; ctx.fillText(nome, fx + 6, ty + 3);
      livre = fx + tw;
    }

    if (vr) {
      ctx.font = '600 12px "Outfit", sans-serif';
      ctx.fillStyle = '#a52a4c';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(vr.x, vr.y, vr.w, vr.h, 6) : ctx.rect(vr.x, vr.y, vr.w, vr.h);
      ctx.fill();
      ctx.fillStyle = '#fff1ea'; ctx.textBaseline = 'middle';
      ctx.fillText('Virada', vr.x + 7, vr.y + vr.h / 2 + 1);
    }

    // Etiqueta do lance sob o mouse: número, lance e avaliação
    if (_hover >= 0 && _hover < n && moves[_hover]) {
      const m = moves[_hover];
      const txt = `${Math.floor((m.index ?? m.moveIndex) / 2) + 1}${m.color === 'white' ? '.' : '...'} ${m.san || ''}  ${fmt(evals[_hover])}`;
      ctx.font = '600 11.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(txt).width + 16, th = 22;
      let tx = x(_hover) - tw / 2; tx = Math.max(2, Math.min(W - tw - 2, tx));
      const py = y(evals[_hover]);
      const ty = py - th - 10 < 2 ? py + 10 : py - th - 10;
      ctx.fillStyle = 'rgba(17,9,12,.92)';
      ctx.strokeStyle = 'rgba(246,195,189,.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(tx, ty, tw, th, 6) : ctx.rect(tx, ty, tw, th);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f1ecee';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, tx + 8, ty + th / 2 + .5);
      ctx.textBaseline = 'alphabetic';
    }

    if (!pad.b) return;
    // Números dos lances
    ctx.fillStyle = C.rotulo;
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.textBaseline = 'alphabetic';
    const passo = n > 120 ? 20 : n > 60 ? 10 : n > 24 ? 6 : 2;
    for (let i = 0; i < n; i += passo) {
      const num = Math.floor((moves[i].index ?? moves[i].moveIndex) / 2) + 1;
      ctx.textAlign = i === 0 ? 'left' : 'center';
      ctx.fillText(String(num), x(i), H - 4);
    }
  }

  // Sem partida analisada: posição igual (metade clara, metade escura) e um aviso.
  function clear(canvas) {
    if (!canvas) return;
    _estado = null; _hover = -1;
    const W = canvas.clientWidth || _lastW || 400;
    const H = canvas.clientHeight || _lastH || 150;
    const dpr = window.devicePixelRatio || 1;
    _lastW = W; _lastH = H;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.title = '';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const ph = H - 18, mid = ph / 2;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(0, 0, W, ph, 8) : ctx.rect(0, 0, W, ph);
    ctx.clip();
    ctx.fillStyle = C.escuro; ctx.fillRect(0, 0, W, ph);
    ctx.fillStyle = 'rgba(233,231,225,.16)'; ctx.fillRect(0, mid, W, ph - mid);
    ctx.strokeStyle = C.meio; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(W, mid); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.fillStyle = C.rotulo;
    ctx.font = '12px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(W < 380 ? 'A vantagem aparece aqui na análise.' : 'A vantagem de cada lado aparece aqui durante a análise.', W / 2, mid - 10);
  }

  // i: índice do lance (-1 tira a etiqueta)
  function marcarVirada(canvas, i) { if (i === _virada) return; _virada = i; if (_estado) desenhar(canvas); }

  return { render, clear, marcarVirada };
})();
