/* ==============================================================
   MODULE: compartilhar.js
   Link curto da partida: ?p=<código> (os lances e os nomes, comprimidos)
   e, opcional, &l=<lance> para abrir já naquele lance. Quem abre o link vê
   a partida carregada no tabuleiro e a análise começa sozinha.
   O código é o PGN mínimo (cabeçalho curto + lances em SAN) comprimido
   com deflate e escrito em base64 de URL. Prefixo "z" = comprimido,
   "t" = texto puro (navegador sem CompressionStream).
   ============================================================== */
const Compartilhar = (() => {
  const b64url = bytes => {
    let s = '';
    bytes.forEach(b => { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const deB64url = txt => {
    const s = atob(txt.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(s, c => c.charCodeAt(0));
  };
  async function passar(bytes, stream) {
    const r = new Response(new Blob([bytes]).stream().pipeThrough(stream));
    return new Uint8Array(await r.arrayBuffer());
  }

  // PGN mínimo: só o que importa para reabrir a partida
  function pgnMinimo(partida) {
    const h = partida.headers || {};
    const cab = ['White', 'Black', 'Result', 'WhiteElo', 'BlackElo', 'Date', 'SetUp', 'FEN']
      .filter(k => h[k] && h[k] !== '?' && h[k] !== '????.??.??')
      .map(k => `[${k} "${String(h[k]).replace(/"/g, "'")}"]`).join('\n');
    let lances = '';
    partida.moves.forEach((m, i) => { lances += (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + m + ' '; });
    return (cab ? cab + '\n\n' : '') + lances + (h.Result || '*');
  }

  async function codificar(pgn) {
    const bytes = new TextEncoder().encode(pgn);
    if (window.CompressionStream) {
      try { return 'z' + b64url(await passar(bytes, new CompressionStream('deflate-raw'))); } catch (e) { /* cai no texto puro */ }
    }
    return 't' + b64url(bytes);
  }
  async function decodificar(codigo) {
    const tipo = codigo.charAt(0), bytes = deB64url(codigo.slice(1));
    if (tipo === 'z') return new TextDecoder().decode(await passar(bytes, new DecompressionStream('deflate-raw')));
    if (tipo === 't') return new TextDecoder().decode(bytes);
    throw new Error('link inválido');
  }

  // prev = { fen, acc:[brancas, pretas] }: o link vai por /a, que mostra no
  // WhatsApp e nas redes a imagem dessa posição e a precisão dos dois lados.
  async function link(partida, lance, prev) {
    const url = new URL(prev ? '/a' : '/', location.origin);
    url.searchParams.set('p', await codificar(pgnMinimo(partida)));
    if (lance != null && lance >= 0) url.searchParams.set('l', String(lance + 1));
    if (prev && prev.fen) {
      const acc = prev.acc && prev.acc.every(Boolean) ? prev.acc : [];
      url.searchParams.set('i', [prev.fen.split(' ')[0].replace(/\//g, '_'), ...acc].join('_'));
    }
    return url.toString();
  }

  // Celular: a folha de compartilhar do sistema. Computador: copia o link.
  async function enviar(url, titulo) {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: titulo, url }); return 'compartilhado'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
    }
    try { await navigator.clipboard.writeText(url); return 'copiado'; }
    catch (e) { window.prompt('Copie o link:', url); return 'mostrado'; }
  }

  // Ao abrir um link ?p=...: carrega a partida, analisa e vai ao lance pedido.
  async function abrirDoLink() {
    const q = new URLSearchParams(location.search);
    const codigo = q.get('p');
    if (!codigo) return false;
    const lance = parseInt(q.get('l'), 10);
    let pgn;
    try { pgn = await decodificar(codigo); }
    catch (e) { if (typeof AuthUI !== 'undefined') AuthUI.showToast('Este link de partida está incompleto ou foi cortado.', 'error'); return false; }
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* ok */ }
    const campo = document.getElementById('pgn-input');
    if (!campo) return false;
    campo.value = pgn;
    if (typeof GameImport !== 'undefined' && GameImport.mostrarAba) GameImport.mostrarAba('pgn');
    if (typeof App !== 'undefined' && App.run) App.run(); else document.getElementById('btn-analyze')?.click();
    // A análise pode esperar o motor carregar e recomeça do zero: só depois
    // que a partida aparece no tabuleiro é que vamos ao lance pedido.
    if (lance > 0 && typeof UIController !== 'undefined' && UIController.irPara) {
      const inicio = Date.now();
      const t = setInterval(() => {
        const p = UIController.partida && UIController.partida();
        if (p && p.moves && p.moves.length) { clearInterval(t); setTimeout(() => UIController.irPara(lance - 1), 60); }
        else if (Date.now() - inicio > 60000) clearInterval(t);
      }, 150);
    }
    document.getElementById('board-wrapper')?.scrollIntoView({ block: 'center' });
    return true;
  }

  // Aviso curto no meio do tabuleiro ("Link copiado!"), bem à vista.
  let avisoEl = null, avisoT = 0;
  function aviso(msg, erro) {
    if (!avisoEl) {
      avisoEl = document.createElement('div');
      avisoEl.className = 'aviso-tab';
      avisoEl.setAttribute('role', 'status');
      avisoEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(avisoEl);
    }
    const alvo = document.getElementById('board-canvas');
    const r = alvo && alvo.getBoundingClientRect();
    const visivel = r && r.width > 0 && r.bottom > 0 && r.top < innerHeight;
    avisoEl.style.left = (visivel ? r.left + r.width / 2 : innerWidth / 2) + 'px';
    avisoEl.style.top = (visivel ? r.top + r.height / 2 : innerHeight / 2) + 'px';
    avisoEl.textContent = msg;
    avisoEl.classList.toggle('erro', !!erro);
    avisoEl.classList.remove('mostra');
    void avisoEl.offsetWidth;
    avisoEl.classList.add('mostra');
    clearTimeout(avisoT);
    avisoT = setTimeout(() => avisoEl.classList.remove('mostra'), 1800);
  }

  return { link, enviar, abrirDoLink, pgnMinimo, aviso };
})();
