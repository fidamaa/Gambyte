/* Sons dos lances, baixinhos: lance, captura, xeque e xeque-mate.
   Feitos na hora com Web Audio (sem arquivos de áudio). Carregado pelo
   menu.js em todas as páginas; os tabuleiros chamam Sons.doLance(...).
   Desligar: botão de som junto do tabuleiro (botao() abaixo); guarda em
   localStorage gambyte_som_v1 = '0'. */
window.Sons = (function () {
  const KEY = 'gambyte_som_v1';
  const VOLUME = 0.35;   // geral, baixo
  let ctx = null, saida = null;

  function ligado() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function ligar(sim) { try { localStorage.setItem(KEY, sim ? '1' : '0'); } catch (e) { /* ok */ } }

  function audio() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      saida = ctx.createGain(); saida.gain.value = VOLUME; saida.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  // "Toc" de peça de madeira: ruído curtinho filtrado + um corpo grave.
  function batida(c, t, tom, vol) {
    const n = Math.floor(c.sampleRate * 0.05), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4);
    const ru = c.createBufferSource(); ru.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = tom; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = vol;
    ru.connect(f); f.connect(g); g.connect(saida); ru.start(t);
    const o = c.createOscillator(), go = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(tom / 5, t); o.frequency.exponentialRampToValueAtTime(tom / 9, t + 0.08);
    go.gain.setValueAtTime(vol * 0.6, t); go.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(go); go.connect(saida); o.start(t); o.stop(t + 0.1);
  }
  // Nota suave (xeque e mate).
  function nota(c, t, freq, vol, dur) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(saida); o.start(t); o.stop(t + dur + 0.02);
  }

  const SONS = {
    lance: (c, t) => batida(c, t, 1100, 0.5),
    captura: (c, t) => { batida(c, t, 1500, 0.6); batida(c, t + 0.04, 800, 0.45); },
    xeque: (c, t) => { batida(c, t, 1100, 0.45); nota(c, t + 0.03, 880, 0.12, 0.22); },
    mate: (c, t) => { batida(c, t, 1100, 0.45); nota(c, t + 0.03, 659, 0.12, 0.25); nota(c, t + 0.18, 784, 0.12, 0.25); nota(c, t + 0.33, 1047, 0.12, 0.45); },
  };

  let ultimo = 0;
  function tocar(tipo) {
    if (!ligado() || !SONS[tipo] || document.hidden) return;
    const agora = performance.now();
    if (agora - ultimo < 40) return;   // vários redesenhos do mesmo lance: um som só
    ultimo = agora;
    const c = audio();
    if (!c) return;
    try { SONS[tipo](c, c.currentTime + 0.005); } catch (e) { /* sem som */ }
  }

  // Tabuleiro 8x8 (como o do PGNParser: linha 0 = 8ª fileira).
  const pecaEm = (b, sq) => (b && b[8 - +sq[1]] && b[8 - +sq[1]][sq.charCodeAt(0) - 97]) || '';
  const conta = b => b ? b.reduce((n, l) => n + l.filter(Boolean).length, 0) : 0;

  /** Qual som o lance que levou `prev` a `board` (peça chegando em `para`) faz. */
  function tipoDoLance(board, prev, para) {
    const p = pecaEm(board, para);
    if (!p || typeof PGNParser === 'undefined') return 'lance';
    const brancas = p === p.toUpperCase();
    try {
      if (PGNParser.isInCheck(board, !brancas)) {
        const st = { board, turn: brancas ? 'b' : 'w', ep: '-', castling: '-' };
        return PGNParser.temLanceLegal && !PGNParser.temLanceLegal(st) ? 'mate' : 'xeque';
      }
    } catch (e) { /* segue como lance */ }
    return prev && conta(prev) > conta(board) ? 'captura' : 'lance';
  }
  function doLance(board, prev, para) { tocar(tipoDoLance(board, prev, para)); }

  // Botão de ligar/desligar junto do tabuleiro (análise, Jogar, Puzzles). Vale para o site todo.
  const icone = on => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/>'
    + (on ? '<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>' : '<path d="m22 9-6 6"/><path d="m16 9 6 6"/>') + '</svg>';
  function pintar(b) {
    const on = ligado();
    b.innerHTML = icone(on);
    b.setAttribute('aria-pressed', String(on));
    b.title = on ? 'Som ligado (clique para desligar)' : 'Som desligado (clique para ligar)';
  }
  function botao() {
    const lugares = [['#btn-flip', 'tab-cores-btn', 'after'], ['#jg-baixo', 'som-btn', 'append'], ['.pzp-modos', 'som-btn', 'after']];
    for (const [sel, cls, onde] of lugares) {
      const el = document.querySelector(sel);
      if (!el || document.querySelector('.som-toggle')) continue;
      const b = document.createElement('button');
      b.type = 'button'; b.className = cls + ' som-toggle'; b.setAttribute('aria-label', 'Som dos lances');
      pintar(b);
      b.addEventListener('click', () => { ligar(!ligado()); pintar(b); tocar('lance'); });
      el[onde](b);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', botao); else botao();

  return { tocar, doLance, tipoDoLance, ligado, ligar };
})();
