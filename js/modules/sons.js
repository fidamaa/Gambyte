/* Sons dos lances, baixinhos: lance, captura, roque, promoção, xeque e mate.
   Arquivos em sons/<conjunto>/*.wav. O Normal (sons/*.wav) é um golpe de peça
   real tirado de gravação CC0, no formato do som do chess.com (estalo curto e
   um eco baixinho); os outros conjuntos são escolhidos em "Aparência do
   tabuleiro". Fontes e montagem em sons/LICENCA.txt. O mate soma duas notas
   graves suaves. Carregado pelo menu.js nas páginas com tabuleiro; os
   tabuleiros chamam Sons.doLance(...).
   Desligar: botão de som junto do tabuleiro (botao() abaixo); guarda em
   localStorage gambyte_som_v1 = '0'. */
window.Sons = (function () {
  const KEY = 'gambyte_som_v1';
  const VOLUME = 0.35;   // geral, baixo
  let ctx = null, saida = null;

  function ligado() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function ligar(sim) { try { localStorage.setItem(KEY, sim ? '1' : '0'); } catch (e) { /* ok */ } }

  // Conjuntos de som (escolha no quadro "Aparência do tabuleiro", tabuleiro-cores.js):
  // pasta em /sons/; o Normal é o padrão. Guarda em localStorage gambyte_som_estilo_v1.
  const KEY_ESTILO = 'gambyte_som_estilo_v1';
  // Escolha do dono (2026-12-06): golpes de peça real (ver sons/LICENCA.txt) e
  // plástico, resina e vinil. 12 opções, em grade de 3.
  const CONJUNTOS = [
    { id: 'normal', nome: 'Normal', dir: '' },
    { id: 'toque', nome: 'Toque', dir: 'toque/' },
    { id: 'madeira', nome: 'Madeira', dir: 'madeira/' },
    { id: 'claro', nome: 'Claro', dir: 'claro/' },
    { id: 'firme', nome: 'Firme', dir: 'firme/' },
    { id: 'encorpado', nome: 'Encorpado', dir: 'encorpado/' },
    { id: 'estalado', nome: 'Estalado', dir: 'estalado/' },
    { id: 'abafado', nome: 'Abafado', dir: 'abafado/' },
    { id: 'macio', nome: 'Macio', dir: 'macio/' },
    { id: 'plastico', nome: 'Plástico', dir: 'plastico/' },
    { id: 'resina', nome: 'Resina', dir: 'resina/' },
    { id: 'vinil', nome: 'Vinil', dir: 'vinil/' },
  ];
  function estilo() { try { const v = localStorage.getItem(KEY_ESTILO); return CONJUNTOS.some(c => c.id === v) ? v : 'normal'; } catch (e) { return 'normal'; } }

  // Os arquivos (9 a 12 KB cada) baixam já; decodificam quando o áudio é criado, no primeiro som.
  const ARQS = ['lance', 'captura', 'xeque', 'roque', 'promocao'];
  let bytes = {}, buffers = {};
  function baixar() {
    const dir = CONJUNTOS.find(c => c.id === estilo()).dir;
    bytes = {}; buffers = {};
    for (const n of ARQS)
      bytes[n] = fetch('/sons/' + dir + n + '.wav?v=5').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  }
  baixar();
  const decodificar = n => buffers[n] || (buffers[n] = bytes[n].then(ab => ab && new Promise(ok => ctx.decodeAudioData(ab.slice(0), ok, () => ok(null)))));
  function escolher(id) {
    try { localStorage.setItem(KEY_ESTILO, id); } catch (e) { /* ok */ }
    baixar();
    tocar('lance');   // amostra do som escolhido
  }

  function criar() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
      saida = ctx.createGain(); saida.gain.value = VOLUME; saida.connect(ctx.destination);
      ARQS.forEach(decodificar);
    }
    return ctx;
  }
  function audio() {
    if (!criar()) return null;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function arquivo(c, nome) {
    decodificar(nome).then(buf => {
      if (!buf) return;
      const s = c.createBufferSource();
      s.buffer = buf; s.connect(saida); s.start();
    });
  }
  // Nota suave (mate).
  function nota(c, t, freq, vol, dur) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(saida); o.start(t); o.stop(t + dur + 0.02);
  }

  const SONS = {
    lance: c => arquivo(c, 'lance'),
    captura: c => arquivo(c, 'captura'),
    roque: c => arquivo(c, 'roque'),
    promocao: c => arquivo(c, 'promocao'),
    xeque: c => arquivo(c, 'xeque'),
    acerto: (c, t) => { nota(c, t, 660, 0.09, 0.15); nota(c, t + 0.09, 880, 0.09, 0.3); },
    erro: (c, t) => { nota(c, t, 220, 0.1, 0.12); nota(c, t + 0.1, 175, 0.1, 0.25); },
    mate: (c, t) => { arquivo(c, 'captura'); nota(c, t + 0.12, 262, 0.12, 0.6); nota(c, t + 0.12, 196, 0.1, 0.7); },
  };

  let ultimo = 0;
  function tocar(tipo) {
    if (!ligado() || !SONS[tipo] || document.hidden) return;
    // Antes do primeiro toque/clique o navegador não deixa tocar: nem cria o áudio (custava ~0,1 s na carga do celular).
    if (!ctx && navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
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
    const lugares = [['#btn-flip', 'tab-cores-btn', 'after'], ['#jg-baixo', 'som-btn', 'append'], ['.pzp-modos', 'som-btn', 'after'], ['.av-som', 'som-btn', 'append']];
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

  // Cria o áudio antes do primeiro lance (no meio da animação, ele a fazia engasgar).
  const preparar = () => { if (ligado()) audio(); };
  // Com a página parada, só cria (tocar depende de um toque da pessoa).
  if (window.requestIdleCallback) addEventListener('load', () => setTimeout(() => requestIdleCallback(() => { if (ligado()) criar(); }), 2500));
  return { preparar, tocar, doLance, tipoDoLance, ligado, ligar, CONJUNTOS, estilo, escolher };
})();
