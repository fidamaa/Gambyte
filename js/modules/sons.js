/* Sons dos lances, baixinhos: lance, captura, roque, promoção, xeque e mate.
   Lance e captura são gravações de peça em tabuleiro de madeira (Freesound,
   el_boss, CC0: sons/LICENCA.txt); xeque, mate e promoção somam uma nota suave
   feita com Web Audio. Carregado pelo menu.js nas páginas com tabuleiro; os
   tabuleiros chamam Sons.doLance(...).
   Desligar: botão de som junto do tabuleiro (botao() abaixo); guarda em
   localStorage gambyte_som_v1 = '0'. */
window.Sons = (function () {
  const KEY = 'gambyte_som_v1';
  const VOLUME = 0.35;   // geral, baixo
  const GRAVE = 0.6;     // velocidade das gravações: abaixo de 1 deixa o som mais grave (o dono pediu bem grave)
  let ctx = null, saida = null;

  function ligado() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function ligar(sim) { try { localStorage.setItem(KEY, sim ? '1' : '0'); } catch (e) { /* ok */ } }

  // Os arquivos (4 e 7 KB) baixam já; decodificam quando o áudio é criado, no primeiro som.
  const bytes = {}, buffers = {};
  for (const n of ['lance', 'captura'])
    bytes[n] = fetch('/sons/' + n + '.mp3?v=1').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  const decodificar = n => buffers[n] || (buffers[n] = bytes[n].then(ab => ab && new Promise(ok => ctx.decodeAudioData(ab.slice(0), ok, () => ok(null)))));

  function audio() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      saida = ctx.createGain(); saida.gain.value = VOLUME;
      const abafa = ctx.createBiquadFilter(); abafa.type = 'lowpass'; abafa.frequency.value = 2200;   // tira o estalo agudo
      saida.connect(abafa); abafa.connect(ctx.destination);
      decodificar('lance'); decodificar('captura');
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function arquivo(c, t, nome, vol) {
    const atraso = t - c.currentTime;
    decodificar(nome).then(buf => {
      if (!buf) return;
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = buf; s.playbackRate.value = GRAVE; g.gain.value = vol;
      s.connect(g); g.connect(saida);
      s.start(Math.max(c.currentTime, c.currentTime + atraso));
    });
  }
  // Nota suave (xeque, mate e promoção).
  function nota(c, t, freq, vol, dur) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(saida); o.start(t); o.stop(t + dur + 0.02);
  }

  // Ganhos igualam os arquivos (pico do lance 0,25; da captura 0,76).
  const L = 1.4, CP = 0.55;
  const SONS = {
    lance: (c, t) => arquivo(c, t, 'lance', L),
    captura: (c, t) => arquivo(c, t, 'captura', CP),
    roque: (c, t) => { arquivo(c, t, 'lance', L); arquivo(c, t + 0.18, 'lance', L * 0.7); },
    promocao: (c, t) => { arquivo(c, t, 'lance', L); nota(c, t + 0.1, 392, 0.1, 0.35); nota(c, t + 0.1, 587, 0.05, 0.35); },
    xeque: (c, t) => { arquivo(c, t, 'lance', L); nota(c, t + 0.08, 440, 0.1, 0.3); },
    mate: (c, t) => { arquivo(c, t, 'captura', CP); nota(c, t + 0.12, 262, 0.1, 0.6); nota(c, t + 0.12, 196, 0.08, 0.7); },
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
    if (prev) {
      const fil = para[1], qtd = (b, x) => b.reduce((n, l) => n + l.filter(y => y === x).length, 0);
      if ('Pp'.indexOf(p) < 0 && qtd(board, p) > qtd(prev, p)) return 'promocao';
      if ('Kk'.indexOf(p) >= 0 && 'gc'.indexOf(para[0]) >= 0 && pecaEm(prev, 'e' + fil) === p) return 'roque';
      if (conta(prev) > conta(board)) return 'captura';
    }
    return 'lance';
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
