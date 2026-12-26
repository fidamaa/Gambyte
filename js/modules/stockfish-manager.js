/* ==============================================================
   MODULE: stockfish-manager.js
   Comunicação com o Stockfish (Web Workers).
   Requer: stockfish-18-lite-single.js/.wasm e stockfish-18-single.js
   na mesma pasta do index.html (o .wasm completo vem do bucket R2).

   ── Motores ────────────────────────────────────────────────────
   • Lite (rede neural menor, .wasm de ~7 MB servido pelo próprio site):
     pronto em segundos, então o site já analisa logo ao abrir.
   • Completo (~108 MB, do bucket R2): baixa em segundo plano, fica
     guardado no navegador (Cache Storage) para as próximas visitas e,
     quando pronto, assume no lugar do Lite ENTRE uma busca e outra
     (nunca no meio de uma). Se não carregar, o Lite segue sozinho. Se a
     passada final de uma análise já começou com o Lite, a troca espera
     a análise acabar (segurarTroca).

   ── Motores em paralelo ────────────────────────────────────────
   O completo, assim que estiver pronto, faz as buscas (a análise refaz
   com ele o que tinha saído do Lite); o Lite é o reserva quando o completo
   não carrega, a internet está lenta ou o download para. Havendo fila e
   aparelho que aguente, sobem motores completos extras (reforço): uma
   posição para cada um. Parados por um tempo, eles são desligados.
   ============================================================== */
const StockfishManager = (() => {
  const usingMulti = false;
  const threadCount = 1;

  // Fila de buscas. Itens "fundo" (posições adiantadas pela análise) vão
  // para o fim; os demais entram antes deles; os "live" (Modo Livre) na
  // frente de tudo.
  let analysisQueue = [];

  // O .wasm completo tem ~108 MB — passa do limite de 25 MB por arquivo do
  // Cloudflare Pages, então fica no bucket R2 (STOCKFISH_WASM_CDN_BASE_URL,
  // definida na página). Sem ela, tudo é servido localmente (dev).
  const WASM_CDN_BASE_URL = (typeof STOCKFISH_WASM_CDN_BASE_URL !== 'undefined' && STOCKFISH_WASM_CDN_BASE_URL) || '';
  const LITE_FILE = 'stockfish-18-lite-single.js';
  const FULL_FILE = 'stockfish-18-single.js';
  const FULL_WASM = 'stockfish-18-single.wasm';
  const CACHE_MOTOR = 'gambyte-motor-sf18-v1';

  const param = (nome) => (location.search.match(new RegExp('[?&]' + nome + '=([\\w.-]+)')) || [])[1];

  // Um motor só por vez (o completo manda; o rápido é o reserva).
  // Diagnóstico: ?motores=2 testa dois em paralelo.
  function _quantos() { return parseInt(param('motores'), 10) === 2 ? 2 : 1; }
  let ALVO = _quantos();   // init({ motores }) pode mudar (DNA: vários Lite em paralelo)

  // ── Motores (slots) ─────────────────────────────────────────
  // slot = { w, kind, busy, item, lines, onUpdate, finish }
  const slots = [];
  let pendingFull = [];        // workers completos prontos, esperando a vez
  let fullLoading = false;
  let fullFailed = false;
  let poupado = null;   // 'dados' ou 'memoria': o aparelho fica só com o Lite
  let lenta = false;           // internet lenta demais para o completo
  // Se o resto do download do completo for levar mais que isto, desiste e
  // fica só com o Lite. Diagnóstico: ?limiteCompleto=segundos.
  const LIMITE_DOWNLOAD_S = (m => m ? +m[1] : 40)(location.search.match(/[?&]limiteCompleto=(\d+)/));
  let progresso = null;        // 0–100 do download do completo
  let doAparelho = false;      // completo veio do cache do navegador
  const nps = { lite: 0, full: 0 };   // velocidade média de cada tipo (por motor)

  const engineKind = () => (slots[0] ? slots[0].kind : null);

  // Avisa a página do estado dos motores (aviso embaixo do botão Analisar).
  function _avisar() {
    try {
      window.dispatchEvent(new CustomEvent('stockfish-motor', { detail: getEngineInfo() }));
    } catch (e) {}
  }

  // Cria um worker e faz o aperto de mão UCI; resolve com o worker pronto.
  function _startWorker(url, timeoutMs, hash) {
    return new Promise((resolve, reject) => {
      let w, settled = false;
      try { w = new Worker(url); } catch (err) { reject(err); return; }
      const fail = (err) => { if (settled) return; settled = true; clearTimeout(t); try { w.terminate(); } catch (e) {} reject(err); };
      const t = setTimeout(() => fail(new Error('Timeout aguardando Stockfish inicializar')), timeoutMs);
      w.onmessage = (e) => {
        const msg = typeof e.data === 'string' ? e.data : String(e.data);
        if (msg === 'uciok') {
          w.postMessage(`setoption name Threads value ${threadCount}`);
          // Com dois motores, cada um fica com metade da tabela de hash.
          w.postMessage(`setoption name Hash value ${hash || (ALVO > 1 ? 64 : 128)}`);
          w.postMessage('isready');
        } else if (msg === 'readyok' && !settled) {
          settled = true; clearTimeout(t); resolve(w);
        }
      };
      w.onerror = (e) => fail(new Error('Stockfish worker error: ' + (e && e.message)));
      w.postMessage('uci');
    });
  }

  function _ligar(slot) {
    const w = slot.w;
    w.onmessage = (ev) => {
      if (slot.w !== w) return;          // worker antigo (já trocado)
      slot.ultimo = performance.now();
      try { handleMessage(slot, typeof ev.data === 'string' ? ev.data : String(ev.data)); }
      catch (err) { console.warn('[Stockfish] erro ao ler resposta do motor:', err && err.message); }
    };
    // O motor (WASM) quebrou: falta de memória, posição inválida, arquivo
    // corrompido... Em vez de deixar a busca presa, recarrega o motor.
    w.onerror = (e) => { if (slot.w === w) _caiu(slot, 'erro no worker: ' + ((e && e.message) || '?')); };
    w.onmessageerror = () => { if (slot.w === w) _caiu(slot, 'mensagem ilegível do worker'); };
  }

  function _novoSlot(w, kind, extra = false) {
    const slot = { w, kind, extra, busy: false, item: null, lines: [], onUpdate: null, finish: null,
                   ultimo: performance.now(), inicio: 0, limite: 0, parouEm: 0, morto: false };
    slots.push(slot);
    _ligar(slot);
    console.log(`[Stockfish] motor ${slots.length} pronto: ${kind}`);
    if (!extra) _avisar();   // o reforço não mexe no aviso da tela
    _runNext();
    return slot;
  }

  // ── Reforço: motores completos extras enquanto houver fila ──
  // Cada um custa ~400 MB e um núcleo, por isso o limite pelo aparelho
  // (sobrando bastante para o resto do computador) e o desligamento depois
  // de parado. Diagnóstico: ?reforco=N.
  const OCIOSO_MS = 30000;
  let reforcando = false, semReforco = false, reforcoDepois = 0;
  function _maxMotores() {
    const forcado = parseInt(param('reforco'), 10);
    if (forcado) return Math.max(1, Math.min(8, forcado));
    const n = navigator.hardwareConcurrency || 2, mem = navigator.deviceMemory || 4;
    const ua = navigator.userAgent;
    // iPhone e iPad fecham a aba com pouca memória: um motor só.
    if (mem < 4 || /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 1;
    if (/Android|Mobi/.test(ua)) return n >= 6 && mem >= 8 ? 2 : 1;
    // Um por núcleo de verdade (metade dos fios), menos um para a página e o resto do computador.
    return Math.max(1, Math.min(mem >= 8 ? 6 : 2, (n >> 1) - 1));
  }

  // Só o completo já guardado no aparelho (nunca baixa de novo).
  async function _wasmGuardado() {
    const origem = WASM_CDN_BASE_URL ? WASM_CDN_BASE_URL.replace(/\/$/, '') + '/' + FULL_WASM : FULL_WASM;
    if (!WASM_CDN_BASE_URL) return origem;
    const guardado = await (await caches.open(CACHE_MOTOR)).match(origem);
    return guardado ? URL.createObjectURL(await guardado.blob()) : null;
  }

  // Aba escondida: a pessoa está em outra coisa, não sobem mais motores.
  const _podeReforcar = () => !semReforco && !soLite && ALVO === 1 && !document.hidden && performance.now() >= reforcoDepois &&
    slots.length > 0 && slots.length < _maxMotores() && slots.every(s => s.kind === 'full' && !s.morto);

  // Sobe só os que a fila pede (`minimo`: deixa um de prontidão).
  async function _reforcar(minimo = 0) {
    const pede = Math.max(minimo, analysisQueue.length);
    if (reforcando || !pede || !_podeReforcar()) return;
    const faltam = Math.min(pede, _maxMotores() - slots.length);
    reforcando = true;
    let wasm = null;
    try {
      wasm = await _wasmGuardado();
      if (!wasm) { reforcoDepois = performance.now() + 30000; return; }
      const url = FULL_FILE + '#' + encodeURIComponent(wasm);
      await Promise.all(Array.from({ length: faltam }, () =>
        _startWorker(url, 60000, 64).then(w => {
          if (slots.length && slots[0].kind === 'full') _novoSlot(w, 'full', true);
          else w.terminate();
        })));
    } catch (err) {
      semReforco = true;   // faltou memória ou o arquivo: segue com os que há
      console.warn('[Stockfish] sem motor extra:', err && err.message);
    } finally {
      if (wasm && wasm.startsWith('blob:')) URL.revokeObjectURL(wasm);
      reforcando = false;
    }
    _runNext();   // a fila pode ter crescido enquanto subiam
  }

  // A pessoa está para abrir uma partida: os extras sobem antes do clique (e saem sozinhos se ela desistir).
  const preparar = () => _reforcar(_maxMotores());

  // Desliga um motor extra (a busca dele, se houver, volta para a fila).
  function _dispensar(slot) {
    const i = slots.indexOf(slot);
    if (i < 0) return;
    slots.splice(i, 1);
    const item = slot.item;
    slot.item = null; slot.finish = null;
    try { slot.w.onmessage = null; slot.w.onerror = null; slot.w.terminate(); } catch (e) {}
    if (item) _devolver(item);
  }

  // Na reta final de uma análise feita com o Lite, a troca espera a análise
  // acabar: trocar ali faria a pessoa esperar mais (o completo é ~2x mais
  // lento por posição) para quase nenhuma diferença no resultado.
  let segurar = false;
  function segurarTroca(v) { segurar = !!v; if (!segurar) _trySwap(); _avisar(); }

  // Troca motores Lite parados pelos completos já prontos. Só começa
  // quando todos os completos estão prontos, para não misturar os dois
  // por muito tempo.
  function _trySwap() {
    if (segurar || !pendingFull.length) return;
    const lites = slots.filter(s => s.kind === 'lite');
    if (pendingFull.length < Math.min(ALVO, Math.max(1, lites.length))) return;
    for (const s of lites) {
      if (s.busy || !pendingFull.length) continue;
      const antigo = s.w;
      s.w = pendingFull.shift();
      s.kind = 'full';
      s.elo = 0;               // motor novo começa com a força total
      _ligar(s);
      try { antigo.terminate(); } catch (e) {}
      console.log('[Stockfish] motor trocado para o completo');
    }
    // Sobrou completo pronto (ex.: só havia 1 Lite): vira motor novo.
    while (pendingFull.length && slots.length < ALVO) _novoSlot(pendingFull.shift(), 'full');
    _avisar();
  }

  // Baixa o .wasm completo uma vez e guarda no navegador; devolve a URL
  // a entregar ao worker (blob: do que está guardado, ou a do R2).
  async function _urlWasmCompleto() {
    const origem = WASM_CDN_BASE_URL ? WASM_CDN_BASE_URL.replace(/\/$/, '') + '/' + FULL_WASM : FULL_WASM;
    if (!('caches' in window) || !window.Blob || !URL.createObjectURL) return origem;
    try {
      const cache = await caches.open(CACHE_MOTOR);
      // Versões antigas do cache do motor saem.
      caches.keys().then(ks => ks.filter(k => k.startsWith('gambyte-motor-') && k !== CACHE_MOTOR).forEach(k => caches.delete(k))).catch(() => {});
      let blob = null;
      const guardado = await cache.match(origem);
      if (guardado) { blob = await guardado.blob(); doAparelho = true; progresso = 100; _avisar(); }
      else {
        const r = await fetch(origem, { mode: 'cors', credentials: 'omit' });
        if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);
        const total = parseInt(r.headers.get('Content-Length'), 10) || 113000000;
        const leitor = r.body.getReader();
        // Junta de 4 em 4 MB: copiar os 113 MB de uma vez no fim travava a página.
        let partes = [], soltos = 0; const blocos = [];
        let recebido = 0, ultimo = -1;
        const t0 = performance.now();
        for (;;) {
          // Download parado por 10 s (internet caiu): desiste e fica com o rápido.
          let parado;
          const { done, value } = await Promise.race([
            leitor.read(),
            new Promise((_, rej) => { parado = setTimeout(() => rej(new Error('download parado')), 10000); })
          ]).catch(err => { lenta = true; try { leitor.cancel(); } catch (e) {} throw err; })
            .finally(() => clearTimeout(parado));
          if (done) break;
          partes.push(value); recebido += value.length; soltos += value.length;
          if (soltos > 4e6) { blocos.push(new Blob(partes)); partes = []; soltos = 0; }
          // Diagnóstico: ?velocidadeTeste=bytes/s simula uma internet lenta.
          const vt = +(param('velocidadeTeste') || 0);
          if (vt) await new Promise(r => setTimeout(r, value.length / vt * 1000));
          // Depois de 3 s, mede a velocidade real: se o que falta for levar
          // mais que o limite, a internet não comporta o completo agora.
          const passou = (performance.now() - t0) / 1000;
          if (passou > 3) {
            const falta = (total - recebido) / (recebido / passou);
            if (falta > LIMITE_DOWNLOAD_S && slots.length) {
              try { leitor.cancel(); } catch (e) {}
              lenta = true;
              throw new Error(`internet lenta (faltariam ~${Math.round(falta)} s)`);
            }
          }
          const pct = Math.min(99, Math.floor(recebido / total * 100));
          if (pct !== ultimo) { ultimo = pct; progresso = pct; _avisar(); }
        }
        blob = new Blob(blocos.concat(partes), { type: 'application/wasm' });
        progresso = 100; _avisar();
        cache.put(origem, new Response(blob, { headers: { 'Content-Type': 'application/wasm' } })).catch(() => {});
      }
      if (blob.size < 50000000) throw new Error('arquivo incompleto');
      return URL.createObjectURL(blob);
    } catch (err) {
      progresso = null;
      if (lenta) throw err;
      console.warn('[Stockfish] cache do motor indisponível, baixando direto:', err.message);
      return origem;
    }
  }

  // ── Lite: baixa antes, sobe sem desistir ─────────────────────
  // O prazo do worker contava o download dos 7 MB: na 4G lenta ele estourava
  // no meio, caía para o completo (108 MB) e a análise ficava em "Preparando"
  // até um F5. Agora o .wasm é baixado aqui (só para se a conexão ficar 15 s
  // sem mandar nada) e entregue pronto ao worker, como o completo.
  let liteUrl = null, liteBaixando = null;
  function _baixarLite() {
    if (liteUrl) return Promise.resolve(liteUrl);
    if (!window.Blob || !URL.createObjectURL || !window.AbortController || !window.ReadableStream) return Promise.resolve(null);
    return liteBaixando || (liteBaixando = (async () => {
      const ctl = new AbortController();
      let parado = setTimeout(() => ctl.abort(), 15000);
      try {
        const r = await fetch(LITE_FILE.replace(/\.js$/, '.wasm'), { signal: ctl.signal });
        if (!r.ok || !r.body) throw new Error('HTTP ' + r.status);
        const leitor = r.body.getReader(), partes = [];
        for (;;) {
          const { done, value } = await leitor.read();
          clearTimeout(parado);
          if (done) break;
          partes.push(value);
          parado = setTimeout(() => ctl.abort(), 15000);
        }
        const blob = new Blob(partes, { type: 'application/wasm' });
        if (blob.size < 5000000) throw new Error('arquivo incompleto');
        return (liteUrl = URL.createObjectURL(blob));
      } catch (err) {
        console.warn('[Stockfish] download do Lite falhou:', err.message);
        return null;   // o worker tenta baixar do jeito dele
      } finally { clearTimeout(parado); liteBaixando = null; }
    })());
  }
  async function _urlLite() { const u = await _baixarLite(); return u ? LITE_FILE + '#' + encodeURIComponent(u) : LITE_FILE; }
  // Nunca desiste: tenta de novo com espera crescente (até 15 s entre uma e outra).
  async function _liteSempre() {
    for (let tent = 0; ; tent++) {
      if (tent) await _espera(Math.min(15000, 1500 * 2 ** (tent - 1)));
      try { return await _startWorker(await _urlLite(), 30000); }
      catch (err) { console.warn(`[Stockfish] Lite falhou (tentativa ${tent + 1}), tentando de novo:`, err.message); }
    }
  }

  async function _carregarCompleto() {
    if (fullLoading || slots.every(s => s.kind === 'full') && slots.length >= ALVO) return;
    // Quem pediu para economizar dados fica só com o Lite.
    if (navigator.connection && navigator.connection.saveData) { fullFailed = true; poupado = 'dados'; _avisar(); return; }
    // Aparelho com 2 GB de memória ou menos: os 108 MB do completo, mais a
    // memória dele, podem fechar a aba. Diagnóstico: ?motor=completo força.
    if (navigator.deviceMemory && navigator.deviceMemory <= 2 && param('motor') !== 'completo') { fullFailed = true; poupado = 'memoria'; _avisar(); return; }
    fullLoading = true; _avisar();
    try {
      const wasm = await _urlWasmCompleto();
      const url = FULL_FILE + '#' + encodeURIComponent(wasm);
      // Diagnóstico: ?atrasoCompleto=ms simula uma internet lenta.
      const atraso = +(param('atrasoCompleto') || 0);
      if (atraso) await new Promise(r => setTimeout(r, atraso));
      for (let i = 0; i < ALVO; i++) {
        const w = await _startWorker(url, 300000);
        // Morreu enquanto esperava a vez: sai da lista (não entra no lugar do Lite).
        w.onerror = () => { pendingFull = pendingFull.filter(x => x !== w); try { w.terminate(); } catch (e) {} };
        pendingFull.push(w);
      }
      if (wasm.startsWith('blob:')) URL.revokeObjectURL(wasm);
    } catch (err) {
      fullFailed = true;
      console.warn('[Stockfish] completo não carregou, seguindo com o Lite:', err.message);
    }
    fullLoading = false;
    _trySwap();
    _avisar();
  }

  // opts.soRapido: só o Lite, sem baixar o completo (Jogar contra o bot: o
  // Lite já passa do nível mais alto do bot, e jogar não gasta 108 MB).
  // opts.motores: quantos motores em paralelo (o DNA analisa várias
  // partidas em fila e usa os núcleos livres do aparelho). ?motores=2 vence.
  async function init(opts = {}) {
    iniciando = true;
    try { return await _init(opts); } finally { iniciando = false; }
  }
  async function _init(opts) {
    if (opts.motores && !param('motores') && !slots.length) ALVO = Math.max(1, Math.min(4, opts.motores | 0));
    // Diagnóstico: ?motor=lite ou ?motor=full força um dos dois.
    const forcado = param('motor') || (opts.soRapido ? 'lite' : null);
    if (forcado === 'lite') soLite = true;
    iniciado = true;
    if (forcado === 'lite') {
      _novoSlot(await _liteSempre(), 'lite');
      // Um motor extra que não subiu (memória curta no celular) não pode
      // derrubar o que já está pronto: segue com quantos houver.
      for (let i = 1; i < ALVO; i++) {
        try { _novoSlot(await _startWorker(await _urlLite(), 60000), 'lite'); }
        catch (err) { console.warn(`[Stockfish] seguindo com ${slots.length} motor(es):`, err.message); break; }
      }
      return;
    }
    if (forcado === 'full') {
      const url = FULL_FILE + '#' + encodeURIComponent(await _urlWasmCompleto());
      try {
        for (let i = 0; i < ALVO; i++) _novoSlot(await _startWorker(url, 60000), forcado);
      } catch (err) {
        // Um motor extra que não subiu (memória curta no celular) não pode
        // derrubar os que já estão prontos: segue com quantos houver.
        if (slots.length) { console.warn(`[Stockfish] seguindo com ${slots.length} motor(es):`, err.message); return; }
        if (!opts.soRapido) throw err;
        console.warn('[Stockfish] Lite falhou, carregando o completo:', err.message);
        _novoSlot(await _startWorker(FULL_FILE + '#' + encodeURIComponent(await _urlWasmCompleto()), 120000), 'full');
      }
      return;
    }
    // Diagnóstico: ?atrasoLite=ms simula o motor rápido demorando.
    const atrasoLite = +(param('atrasoLite') || 0);
    if (atrasoLite) await new Promise(r => setTimeout(r, atrasoLite));
    _novoSlot(await _liteSempre(), 'lite');
    // Segundo Lite (computador) logo em seguida; depois o completo.
    (async () => {
      for (let i = 1; i < ALVO; i++) {
        try { _novoSlot(await _startWorker(await _urlLite(), 30000), 'lite'); } catch (e) { break; }
      }
      _carregarCompleto();
    })();
  }

  // ── Vigia: motor que travou ou morreu volta sozinho ─────────
  // Um worker pode parar sem avisar (falta de memória no celular, erro do
  // WASM, aba congelada pelo sistema). Sem o vigia, a busca dele nunca
  // terminava e tudo que estava na fila ficava esperando para sempre.
  const VIGIA_MS = 2000;
  const SEM_INICIO_MS = 5000;       // 'go' sem nenhuma resposta (o motor responde em ms)
  const SILENCIO_MS = 30000;        // busca em andamento sem dizer nada
  const PARADA_MS = 5000;           // 'stop' sem 'bestmove'
  const FOLGA_MS = 5000;            // além do movetime pedido
  const TETO_SEM_TEMPO_MS = 90000;  // busca só por profundidade: pede o resultado depois disto
  let quedas = 0;                   // quantas vezes o motor caiu nesta visita
  let quedasCompleto = 0;
  let soLite = false;               // Jogar / ?motor=lite: nunca baixa o completo
  let iniciado = false;             // init() já foi chamado
  let desistiu = false;             // a recuperação falhou: sem motor
  let garantindo = null;
  let iniciando = false;            // init() em andamento
  const _espera = ms => new Promise(r => setTimeout(r, ms));

  function _parar(slot) {
    if (!slot.parouEm) slot.parouEm = performance.now();
    try { slot.w.postMessage('stop'); } catch (e) { _caiu(slot, 'não aceitou stop'); }
  }

  let ultimoTique = performance.now();
  function _vigiar() {
    const agora = performance.now();
    // O relógio pulou (aba em segundo plano, aparelho dormindo): o motor
    // também ficou parado. Empurra os prazos em vez de achar que travou.
    const pulo = agora - ultimoTique - VIGIA_MS;
    ultimoTique = agora;
    if (!analysisQueue.length) {
      for (const s of slots.filter(x => x.extra && !x.busy && agora - x.ultimo > OCIOSO_MS)) _dispensar(s);
    }
    for (const s of slots) {
      if (!s.busy || s.morto || !s.item) continue;
      if (pulo > VIGIA_MS * 2 || document.hidden) {
        const d = Math.max(0, pulo);
        s.ultimo += d; s.inicio += d; if (s.parouEm) s.parouEm += d;
        if (document.hidden) continue;
      }
      if (s.parouEm && agora - s.parouEm > PARADA_MS) _caiu(s, "'stop' sem 'bestmove'");
      else if (s.ultimo === s.inicio && agora - s.inicio > SEM_INICIO_MS) _caiu(s, 'não respondeu à busca');
      else if (agora - s.ultimo > SILENCIO_MS) _caiu(s, 'parou de responder');
      else if (!s.parouEm && agora - s.inicio > s.limite) _parar(s);   // passou do prazo: fica com o que tem
    }
  }
  setInterval(_vigiar, VIGIA_MS);
  // Voltou para a aba: confere já, sem esperar o próximo tique.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { ultimoTique = performance.now() - VIGIA_MS; _vigiar(); } });

  // Resultado neutro (o mesmo de abort) para quem não pode mais esperar.
  function _neutro(item, extra) {
    return item.live ? { evals: [null], mateNs: [null], pvLines: [null], bestMove: null, ...extra }
                     : { evals: [0], mateNs: [null], pvLines: [null], bestMove: null, ...extra };
  }

  function _esvaziarFila() {
    const fila = analysisQueue; analysisQueue = [];
    for (const it of fila) it.resolve(_neutro(it, { falhou: true }));
  }

  // A busca que estava no motor que caiu: refaz uma vez; se a mesma busca
  // derrubar o motor de novo (posição que quebra o Stockfish), desiste dela.
  function _devolver(item) {
    if (item.cancelled) { item.resolve(_neutro(item, { cancelled: true })); return; }
    item.preempted = false;
    item.quedas = (item.quedas || 0) + 1;
    if (item.quedas > 1) {
      console.warn('[Stockfish] a mesma posição derrubou o motor duas vezes; pulando:', item.fen);
      item.resolve(_neutro(item, { falhou: true }));
      return;
    }
    let pos = 0;
    while (pos < analysisQueue.length && (analysisQueue[pos].urgente || (!item.urgente && !item.live && analysisQueue[pos].live))) pos++;
    analysisQueue.splice(pos, 0, item);
  }

  function _caiu(slot, motivo) {
    if (slot.morto || !slots.includes(slot)) return;
    quedas++;
    console.warn(`[Stockfish] motor ${slot.kind} parou (${motivo}); recarregando`);
    // Caiu um motor: os extras saem (provável falta de memória).
    if (slot.extra) { semReforco = true; _dispensar(slot); _runNext(); return; }
    for (const s of slots.filter(x => x.extra)) _dispensar(s);
    const item = slot.item, antigo = slot.w, kind = slot.kind;
    slot.morto = true; slot.busy = true;
    slot.item = null; slot.finish = null; slot.onUpdate = null; slot.lines = []; slot.parouEm = 0;
    try { antigo.onmessage = null; antigo.onerror = null; antigo.terminate(); } catch (e) {}
    if (kind === 'full') quedasCompleto++;
    _avisar();
    if (item) _devolver(item);
    _reviver(slot, kind);
  }

  // Recria o motor do slot. Volta com o Lite (7 MB, sobe em ~1 s); se o que
  // caiu era o completo, ele é baixado de novo em segundo plano e assume
  // entre uma busca e outra, como na abertura da página. Caiu duas vezes:
  // fica no Lite (provável falta de memória no aparelho).
  async function _reviver(slot, kind) {
    await _espera(1000);
    if (!slots.includes(slot)) return;           // terminate() no meio
    const w = await _liteSempre();               // não desiste: a fila espera o motor voltar
    if (!slots.includes(slot)) { w.terminate(); return; }
    slot.w = w; slot.kind = 'lite'; slot.elo = 0;
    slot.morto = false; slot.busy = false; slot.item = null; slot.parouEm = 0;
    _ligar(slot);
    console.log('[Stockfish] motor recarregado');
    _esconderFalha();
    _avisar();
    _runNext();
    if (kind === 'full' && !soLite && quedasCompleto < 2) { fullFailed = false; _carregarCompleto(); }
  }

  // Sem motor nenhum (init falhou de vez, ou a recuperação desistiu) e
  // alguém pediu uma busca: tenta subir um Lite de novo.
  function _garantirMotor() {
    if (garantindo || slots.length || iniciando) return;
    garantindo = _liteSempre()
      .then(w => { desistiu = false; _esconderFalha(); _novoSlot(w, 'lite'); })
      .catch(err => { console.warn('[Stockfish] sem motor:', err.message); desistiu = true; _esvaziarFila(); _mostrarFalha(); })
      .finally(() => { garantindo = null; });
  }

  // Aviso discreto, só quando a recuperação automática não deu certo.
  function _mostrarFalha() {
    try {
      if (document.getElementById('sf-falha')) return;
      const el = document.createElement('div');
      el.id = 'sf-falha';
      el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;max-width:calc(100% - 24px);' +
        'display:flex;gap:10px;align-items:center;padding:9px 12px;border-radius:10px;font:14px/1.35 system-ui,sans-serif;' +
        'background:#2a2123;color:#e8efe9;border:1px solid #57474b;box-shadow:0 6px 24px rgba(0,0,0,.35)';
      el.innerHTML = '<span>O motor de análise parou e não conseguiu voltar sozinho.</span>' +
        '<button type="button" style="flex:none;cursor:pointer;border:0;border-radius:7px;padding:6px 10px;font:inherit;font-weight:600;background:#a52a4c;color:#fff1ea">Recarregar</button>';
      el.querySelector('button').onclick = () => location.reload();
      (document.body || document.documentElement).appendChild(el);
    } catch (e) {}
  }
  function _esconderFalha() { const el = document.getElementById('sf-falha'); if (el) el.remove(); }

  // ── Mensagens de cada motor ─────────────────────────────────
  function handleMessage(slot, data) {
    if (data.startsWith('info') && data.includes('score')) {
      slot.lines.push(data);
      if (slot.onUpdate) {
        const pvMatch      = data.match(/multipv (\d+)/);
        const pvNum        = pvMatch ? parseInt(pvMatch[1]) : 1;
        const scoreMatch   = data.match(/score (cp|mate) (-?\d+)/);
        const depthMatch   = data.match(/\bdepth (\d+)\b/);
        const pvLineMatch  = data.match(/\spv\s(.+)$/);
        // Busca ao vivo com várias linhas: as linhas 2+ também avisam, para
        // as setas alternativas aparecerem logo depois da melhor, sem
        // esperar a busca terminar (vão se ajustando a cada profundidade).
        if (scoreMatch && pvLineMatch && (pvNum === 1 || (slot.item && (slot.item.live || slot.item.linhasVivas)))) {
          const type  = scoreMatch[1];
          const val   = parseInt(scoreMatch[2]);
          const depth = depthMatch ? parseInt(depthMatch[1]) : 0;
          const firstMove = pvLineMatch[1].trim().split(/\s+/)[0];
          let cpVal, mateN = null;
          if (type === 'mate') { mateN = val; cpVal = val > 0 ? (30000 - val) : -(30000 - Math.abs(val)); }
          else cpVal = val;
          const pv = pvLineMatch[1].trim().split(/\s+/);
          if (firstMove) {
            (slot.vivas || (slot.vivas = []))[pvNum - 1] = { uci: firstMove, ev: cpVal };
            if (pvNum === 1) slot.u1 = { bestMove: firstMove, eval: cpVal, mateN, depth, pv };
            if (slot.u1) {
              try { slot.onUpdate({ ...slot.u1, linhas: slot.vivas.filter(Boolean) }); }
              catch (err) { console.warn('[Stockfish] erro em onUpdate:', err && err.message); }
            }
          }
        }
      }
    }

    if (data.startsWith('bestmove')) {
      const finish = slot.finish;
      const lines = slot.lines;
      const item = slot.item;
      slot.finish = null; slot.lines = []; slot.onUpdate = null; slot.item = null; slot.busy = false; slot.parouEm = 0;

      // Velocidade do motor (para a trava de tempo por aparelho).
      for (let k = lines.length - 1; k >= 0; k--) {
        const m = lines[k].match(/ nps (\d+)/), t = lines[k].match(/ time (\d+)/);
        if (m && t && +t[1] >= 100) { const v = +m[1]; nps[slot.kind] = nps[slot.kind] ? nps[slot.kind] * 0.8 + v * 0.2 : v; break; }
      }

      if (item && item.preempted && !item.cancelled) {
        // Interrompida por uma análise ao vivo: volta para a fila logo
        // depois dela e roda de novo do zero (o resultado parcial é descartado).
        // (Uma ao vivo interrompida por uma urgente volta logo depois das urgentes.)
        item.preempted = false;
        let pos = 0;
        while (pos < analysisQueue.length && (analysisQueue[pos].urgente || (!item.live && analysisQueue[pos].live))) pos++;
        analysisQueue.splice(pos, 0, item);
      } else if (finish) finish({ bestmove: data, infoLines: lines });

      _runNext();
    }
  }

  // ── Trava de tempo por aparelho ─────────────────────────────
  // Em vez de um tempo fixo, um "orçamento" de posições calculadas por
  // busca, igual ao que um computador comum faz em ~450 ms (profundidade
  // 16). Aparelho mais lento ganha mais tempo (até um teto), para a
  // qualidade não cair; o computador rápido termina antes.
  const ORCAMENTO = { 16: { lite: 430000, full: 215000, min: 300, max: 1100 },
                      18: { lite: 1700000, full: 860000, min: 1000, max: 3200 } };
  function _travaPara(depth, kind, padrao) {
    const o = ORCAMENTO[depth];
    if (!o || !nps[kind]) return padrao;
    return Math.round(Math.max(o.min, Math.min(o.max, o[kind] / nps[kind] * 1000)));
  }

  // Partida inteira em vários motores: cada um segue nos lances (par) que já
  // estudou, pega um que ninguém estudou ou, por fim, um de outro motor. Assim
  // a tabela de posições rende como num motor só.
  let donos = new Map();
  function _escolher(slot) {
    if (slots.length === 1 || analysisQueue[0].par == null) return 0;
    const rodando = new Set(slots.filter(s => s.busy && s.item).map(s => s.item.par));
    const acha = f => analysisQueue.findIndex(x => x.par != null && f(x.par));
    for (const f of [p => donos.get(p) === slot, p => !donos.has(p), p => !rodando.has(p)]) { const i = acha(f); if (i >= 0) return i; }
    return 0;
  }

  // Distribui a fila entre os motores livres.
  function _runNext() {
    _trySwap();
    while (analysisQueue.length) {
      // A ao vivo vai, se der, para o motor que já adiantou esta posição ou
      // para o que vinha nela (a tabela de posições dele ajuda).
      // Com mais de um motor, a seta (ao vivo) sai primeiro.
      const vivo = slots.length > 1 ? analysisQueue.findIndex(x => x.live) : -1;
      const chave = vivo >= 0 && analysisQueue[vivo].chave;
      const slot = (chave && slots.find(s => !s.busy && s.chave === chave)) ||
                   (vivo >= 0 && slots.find(s => !s.busy && s.vivo)) || slots.find(s => !s.busy);
      if (!slot) break;
      const item = analysisQueue.splice(vivo >= 0 ? vivo : _escolher(slot), 1)[0];
      if (item.par != null) donos.set(item.par, slot);
      if (item.live) for (const s of slots) s.vivo = s === slot;
      _rodar(slot, item);
    }
    _reforcar();
  }

  function _rodar(slot, item) {
    slot.busy = true;
    slot.item = item;
    slot.chave = item.chave || null;
    slot.inicio = slot.ultimo = performance.now();
    slot.parouEm = 0;
    const { fen, depth, multiPV, movesUCI, resolve, onUpdate } = item;
    const movetime = item.travaAuto ? _travaPara(depth, slot.kind, item.movetime) : item.movetime;
    slot.onUpdate = onUpdate || null;
    slot.lines = [];
    slot.vivas = []; slot.u1 = null;
    const movesSuffix = (movesUCI && movesUCI.length) ? ` moves ${movesUCI.join(' ')}` : '';
    // Prazo da busca para o vigia: com movetime, ele mais uma folga; só por
    // profundidade, um teto. Passou do prazo: pede o resultado ('stop').
    slot.limite = movetime ? movetime + FOLGA_MS : TETO_SEM_TEMPO_MS;

    slot.finish = (result) => {
      const pvMap = {};
      for (const line of result.infoLines) {
        const pvMatch    = line.match(/multipv (\d+)/);
        const scoreMatch = line.match(/score (cp|mate) (-?\d+)/);
        const depthMatch = line.match(/\bdepth (\d+)\b/);
        // Regex exige espaço ANTES de "pv" pra não casar com "multipv".
        const pvLineMatch = line.match(/\spv\s(.+)$/);
        if (pvMatch && scoreMatch) {
          const pvNum = parseInt(pvMatch[1]);
          const type  = scoreMatch[1];
          const val   = parseInt(scoreMatch[2]);
          const d     = depthMatch ? parseInt(depthMatch[1]) : 0;
          if (!pvMap[pvNum] || d >= (pvMap[pvNum].depth || 0)) {
            const cpVal = type === 'mate' ? (val > 0 ? (30000 - val) : -(30000 - Math.abs(val))) : val;
            pvMap[pvNum] = {
              val: cpVal,
              mateN: type === 'mate' ? val : null,
              depth: d,
              // Linha principal na maior profundidade vista até agora.
              pv: pvLineMatch ? pvLineMatch[1].trim() : (pvMap[pvNum] ? pvMap[pvNum].pv : null)
            };
          }
        }
      }
      const evals = [], mateNs = [], pvLines = [];
      for (let i = 1; i <= multiPV; i++) {
        evals.push(pvMap[i] ? pvMap[i].val : null);
        mateNs.push(pvMap[i] ? pvMap[i].mateN : null);
        pvLines.push(pvMap[i] ? (pvMap[i].pv || null) : null);
      }
      const bmMatch = result.bestmove.match(/bestmove (\S+)/);
      const bestMove = bmMatch ? bmMatch[1] : null;
      // Profundidade da linha principal efetivamente concluída. Com limite
      // de tempo (movetime), pode ficar abaixo da profundidade pedida.
      const reachedDepth = pvMap[1] ? pvMap[1].depth : 0;
      resolve({ evals, mateNs, pvLines, bestMove, reachedDepth, cancelled: !!item.cancelled, motor: slot.kind });
    };

    // Força limitada (Jogar contra o bot): vale só para a busca que pediu.
    // A próxima busca sem elo (análise, Modo Livre) volta à força total.
    const elo = item.elo ? Math.max(1320, Math.min(3190, Math.round(item.elo))) : 0;
    try {
    if (elo !== (slot.elo || 0)) {
      if (elo) {
        slot.w.postMessage('setoption name UCI_LimitStrength value true');
        slot.w.postMessage(`setoption name UCI_Elo value ${elo}`);
      } else slot.w.postMessage('setoption name UCI_LimitStrength value false');
      slot.elo = elo;
    }
    slot.w.postMessage(`setoption name MultiPV value ${multiPV}`);
    slot.w.postMessage(`position fen ${fen}${movesSuffix}`);
    // movetime é só uma trava de segurança: o motor para na profundidade
    // pedida OU quando o tempo acaba, o que vier primeiro.
    // searchmoves (se houver) fica por último: o motor lê tudo depois dele como lances.
    const busca = item.searchMoves && item.searchMoves.length ? ` searchmoves ${item.searchMoves.join(' ')}` : '';
    slot.w.postMessage(`go depth ${depth}` + (movetime ? ` movetime ${movetime}` : '') + busca);
    } catch (err) { _caiu(slot, 'não aceitou a busca: ' + (err && err.message)); }
  }

  /**
   * Enfileira análise de uma posição FEN.
   *
   * @param {string} fen        FEN da posição base
   * @param {number} depth      profundidade de busca
   * @param {number} multiPV    quantas linhas retornar
   * @param {string[]} movesUCI opcional. Lances extras (UCI) a aplicar a
   *                            partir do FEN antes de analisar.
   * @param {function} onUpdate opcional. Chamado a cada nova linha "info"
   *                            (multipv 1) DURANTE a busca, com
   *                            {bestMove, eval, mateN, depth}.
   * @param {object} opts       { movetime, travaAuto (trava pelo aparelho,
   *                            com movetime como padrão), fundo (vai para o
   *                            fim da fila: posições adiantadas; com frente,
   *                            passa na frente das outras adiantadas), elo (força
   *                            limitada só nesta busca, UCI_Elo), searchMoves
   *                            (só estes lances são buscados) }
   */
  function analyzePosition(fen, depth, multiPV = 3, movesUCI = [], onUpdate = null, opts = {}) {
    return new Promise((resolve) => {
      if (!slots.length && iniciado) _garantirMotor();
      if (!slots.length && !garantindo && !iniciando) {   // motor subindo: a busca entra na fila e espera
        console.warn('[Stockfish] Worker não disponível, retornando eval 0');
        resolve({ evals: [0], mateNs: [null], pvLines: [null], bestMove: null });
        return;
      }
      const item = { fen, depth, multiPV, movesUCI, resolve, onUpdate, movetime: opts.movetime || 0, travaAuto: !!opts.travaAuto, fundo: !!opts.fundo,
                     elo: opts.elo || 0, searchMoves: opts.searchMoves || null, urgente: !!opts.urgente, grupo: opts.grupo || null, linhasVivas: !!opts.linhasVivas, par: opts.par ?? null, chave: opts.chave || null };
      if (item.urgente) {
        // Nota rápida do lance que a pessoa acabou de fazer: fura a fila,
        // inclusive a análise ao vivo, que volta logo depois (a tabela de
        // hash do motor guarda o que ela já tinha calculado).
        let pos = 0;
        while (pos < analysisQueue.length && analysisQueue[pos].urgente) pos++;
        analysisQueue.splice(pos, 0, item);
        if (!slots.some(sl => !sl.busy)) {
          const sl = slots.find(x => x.item && !x.item.urgente && !x.item.preempted && !x.item.live) ||
                     (slots.length === 1 && !_podeReforcar() ? slots.find(x => x.item && !x.item.urgente && !x.item.preempted) : null);
          if (sl) { sl.item.preempted = true; sl.onUpdate = null; _parar(sl); }
        }
      } else if (item.fundo && !opts.frente) analysisQueue.push(item);
      else {
        let pos = analysisQueue.findIndex(it => it.fundo);
        if (pos < 0) pos = analysisQueue.length;
        analysisQueue.splice(pos, 0, item);
      }
      _runNext();
    });
  }

  /**
   * Análise ao vivo do tabuleiro (o jogador acabou de mexer uma peça).
   * Tem prioridade sobre tudo: se não houver motor livre, a busca comum do
   * primeiro motor é interrompida e volta para a fila logo depois desta;
   * uma análise ao vivo anterior é simplesmente cancelada. Uma linha
   * (MultiPV 1) para responder rápido.
   */
  // opts.movesUCI: lances desde `fen` até a posição mostrada (o motor passa a
  // enxergar as repetições). opts.searchMoves: só estes lances são buscados.
  function analyzeLive(fen, depth, onUpdate, opts = {}) {
    return new Promise((resolve) => {
      if (!slots.length && iniciado) _garantirMotor();
      if (!slots.length && !garantindo && !iniciando) { resolve(null); return; }
      analysisQueue = analysisQueue.filter(it => {
        if (!it.live) return true;
        it.resolve({ evals: [null], mateNs: [null], pvLines: [null], bestMove: null, cancelled: true });
        return false;
      });
      const item = { fen, depth, multiPV: opts.multiPV || 1, movesUCI: opts.movesUCI || [], searchMoves: opts.searchMoves || null, resolve, onUpdate, movetime: 0, live: true, chave: opts.chave || null };
      // Na frente de tudo, menos das notas rápidas de lance (urgentes).
      let pos = 0;
      while (pos < analysisQueue.length && analysisQueue[pos].urgente) pos++;
      analysisQueue.splice(pos, 0, item);
      if (slots.length === 1) _reforcar(1);   // um motor de prontidão para a nota do lance
      // Ao vivo anterior ainda rodando em algum motor: cancela.
      for (const s of slots) if (s.busy && s.item && s.item.live) { s.item.cancelled = true; s.item.preempted = false; s.onUpdate = null; _parar(s); }
      // Motor livre, ou uma busca já cancelada saindo: não interrompe mais nada.
      if (slots.some(s => !s.busy || (s.item && s.item.cancelled))) { _runNext(); return; }
      const s = slots.find(x => !x.morto && x.item && !x.item.live && !x.item.urgente && !x.item.preempted);
      if (s) { s.item.preempted = true; s.onUpdate = null; _parar(s); }
      _runNext();   // nada livre agora: pede reforço
    });
  }

  /** Quebra uma PV do UCI ("e2e4 e7e5 ...") num array de lances. */
  function parsePV(pvString) {
    if (!pvString) return [];
    return pvString.trim().split(/\s+/).filter(Boolean);
  }

  /**
   * Verificação de sacrifício-armadilha: joga o lance de captura hipotético
   * do adversário e analisa o que sobra.
   * @returns {Promise<{evalAfterCapture, mateAfterCapture, pvAfterCapture}>}
   *   evalAfterCapture já na NOSSA perspectiva (depois da captura, somos
   *   nós que jogamos de novo).
   */
  async function verifySacrificeTrap(fenAfterOurMove, captureMoveUCI, depth = 16) {
    const result = await analyzePosition(fenAfterOurMove, depth, 1, [captureMoveUCI]);
    return {
      evalAfterCapture: result.evals[0] ?? null,
      mateAfterCapture: result.mateNs[0] ?? null,
      pvAfterCapture:   parsePV(result.pvLines[0])
    };
  }

  /**
   * Interrompe as buscas em andamento e descarta a fila — usado quando o
   * usuário troca de contexto (Limpar, nova análise, sair do Modo Livre).
   */
  function abort() {
    const pending = analysisQueue;
    analysisQueue = [];
    for (const item of pending) {
      // Resolve com um resultado neutro em vez de deixar o `await` pendurado;
      // quem chamou já deve checar sua própria flag de cancelamento.
      item.resolve({ evals: [0], mateNs: [null], pvLines: [null], bestMove: null });
    }
    for (const s of slots) {
      if (!s.busy) continue;
      if (!s.item) continue;             // motor sendo recarregado
      s.item.preempted = false;
      _parar(s); // motor responde com "bestmove" quase na hora
    }
  }

  /** Cancela as buscas de um grupo (opts.grupo): as da fila e as que estão
   *  rodando. Quem esperava recebe cancelled: true e deve ignorar o resultado. */
  function cancelar(grupo) {
    analysisQueue = analysisQueue.filter(it => {
      if (it.grupo !== grupo) return true;
      it.resolve(_neutro(it, { cancelled: true }));
      return false;
    });
    for (const s of slots) if (s.busy && s.item && s.item.grupo === grupo) { s.item.cancelled = true; s.item.preempted = false; _parar(s); }
  }

  /** Tira da fila as posições adiantadas (de uma análise que acabou). */
  function descartarFundo() {
    donos = new Map();
    analysisQueue = analysisQueue.filter(it => {
      if (!it.fundo) return true;
      it.resolve({ evals: [0], mateNs: [null], pvLines: [null], bestMove: null, cancelled: true });
      return false;
    });
  }

  function terminate() {
    for (const s of slots) { try { s.w.terminate(); } catch (e) {} }
    slots.length = 0;
    _esvaziarFila();
  }

  function getEngineInfo() {
    return {
      usingMulti, threadCount, kind: engineKind(), motores: slots.filter(s => !s.extra).length, alvo: ALVO,
      tipos: slots.map(s => s.kind), extras: slots.filter(s => s.extra).length, max: ALVO > 1 || soLite ? 1 : _maxMotores(),
      carregandoCompleto: fullLoading, esperando: pendingFull.length > 0, falhou: fullFailed, poupado, lenta,
      progresso, doAparelho, nps: { ...nps },
      recuperando: slots.some(s => s.morto), quedas, semMotor: desistiu
    };
  }

  function isReady() { return slots.length > 0; }

  // Diagnóstico (console): StockfishManager._teste.matar() derruba o motor
  // sem aviso; .travar() faz ele parar de responder; .quebrar() simula um
  // erro do WASM. O vigia deve recarregar sozinho em poucos segundos.
  const _teste = {
    matar(i = 0) { const s = slots[i]; if (s) s.w.terminate(); },
    travar(i = 0) { const s = slots[i]; if (s) s.w.onmessage = null; },
    quebrar(i = 0) { const s = slots[i]; if (s && s.w.onerror) s.w.onerror({ message: 'teste' }); },
    estado: () => slots.map(s => ({ kind: s.kind, busy: s.busy, morto: s.morto, fila: analysisQueue.length }))
  };

  return { init, preparar, segurarTroca, analyzePosition, analyzeLive, verifySacrificeTrap, parsePV, abort, cancelar, descartarFundo, terminate, getEngineInfo, isReady, _teste };
})();
