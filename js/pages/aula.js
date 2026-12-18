/* Sala de aula ao vivo (/aula): a tela de quem assiste. Quem ensina usa o
   tabuleiro do analisador (js/modules/aula-ao-vivo.js), que manda cada
   desenho pelo canal privado "aula:<código>" do Realtime do Supabase; aqui
   ele é conferido e repetido: lances com a animação, a peça escolhida e as
   casas para onde ela anda, setas, casas marcadas, o lado do tabuleiro e,
   se quem ensina ligar, a avaliação, a seta do melhor lance e o selo do
   lance. Quando quem ensina libera, o aluno PEDE o lance pelo canal
   "aula:<código>:mesa" e quem ensina joga (se for legal).
   Depende de: pgn-parser.js, board-ui.js, arrow-system.js, free-play.js
   (regras), selos.js, supabase + supabase-config.js (supabaseClient). */
(function () {
  const $ = id => document.getElementById(id);
  const R = FreePlay.regras;
  const INICIAL = PGNParser.INITIAL_FEN;
  const CASA = /^[a-h][1-8]$/, POS = /^[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7}$/;
  const FEN_OK = f => typeof f === 'string' && f.length < 100 && /^[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7} [wb] /.test(f);
  const codigoDe = t => { const m = String(t || '').toLowerCase().match(/(?:sala=)?([0-9a-f]{8})(?![0-9a-f])/); return m ? m[1] : ''; };
  const casaOk = c => (CASA.test(c || '') ? c : null);

  let q = null;                      // último quadro de quem ensina
  let canal = null, mesa = null, codigo = '', profOnline = false;
  let selecionada = null, alvos = [], enviado = '';
  let meuId = '';
  try { meuId = sessionStorage.getItem('gambyte_aula_id') || ''; } catch (e) { /* sem armazenamento */ }
  if (!/^v[0-9a-z]{8}$/.test(meuId)) { meuId = 'v' + Math.random().toString(36).slice(2, 10).padEnd(8, '0'); try { sessionStorage.setItem('gambyte_aula_id', meuId); } catch (e) { /* ok */ } }
  let nome = '';
  try { nome = (localStorage.getItem('gambyte_aula_nome') || '').slice(0, 30); } catch (e) { /* sem armazenamento */ }

  const tabuleiro8 = pos => pos.split('/').map(l => {
    const out = [];
    for (const ch of l) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) out.push(''); else out.push(ch); }
    return out;
  });
  const podeMexer = () => !!(q && q.fen && !q.montando && profOnline && (q.mexe === 'todos' || q.mexe === meuId));

  // O que chega pelo canal é conferido (casas, FEN, textos) antes de ir ao tabuleiro.
  function limpo(p) {
    if (!p || !POS.test(p.pos || '')) return null;
    const lista = a => (Array.isArray(a) ? a : []);
    const motor = p.motor && casaOk(p.motor.from) && casaOk(p.motor.to) ? { from: p.motor.from, to: p.motor.to } : null;
    const aval = p.aval && typeof p.aval.pct === 'number' ? { pct: Math.max(0, Math.min(100, p.aval.pct)), txt: String(p.aval.txt || '').slice(0, 8) } : null;
    const selo = p.selo && /^[a-z-]{2,24}$/.test(p.selo.cls || '') && casaOk(p.selo.sq) ? { cls: p.selo.cls, sq: p.selo.sq } : null;
    const anim = p.anim && casaOk(p.anim.de) && casaOk(p.anim.para) ? { de: p.anim.de, para: p.anim.para, rev: !!p.anim.rev } : null;
    const lances = lista(p.lances).filter(s => typeof s === 'string' && /^[\w+#=\-]{1,9}$/.test(s)).slice(0, 600);
    return {
      pos: p.pos, de: casaOk(p.de), para: casaOk(p.para), sel: casaOk(p.sel), dots: lista(p.dots).filter(c => CASA.test(c)).slice(0, 40), anim,
      fen: FEN_OK(p.fen) ? p.fen : null, virado: !!p.virado,
      setas: lista(p.setas).filter(a => a && CASA.test(a.from) && CASA.test(a.to)).slice(0, 64),
      marcas: lista(p.marcas).filter(m => m && CASA.test(m.sq)).slice(0, 64),
      ini: FEN_OK(p.ini) ? p.ini : INICIAL, lances, i: Number.isInteger(p.i) ? Math.max(0, Math.min(lances.length, p.i)) : lances.length,
      motor, aval, selo, mexe: String(p.mexe || 'prof').slice(0, 20), montando: !!p.montando, nome: String(p.nome || '').slice(0, 40)
    };
  }

  // ── Tabuleiro ─────────────────────────────────────────────────
  function tamanho() {
    const caixa = document.querySelector('.jg-tab');
    const largura = caixa && caixa.clientWidth ? caixa.clientWidth : Math.min(innerWidth - 32, 560);
    const disp = Math.max(200, largura - (innerWidth > 760 ? 20 : 14));
    const altura = innerWidth > 760 ? Math.max(360, innerHeight - 190) : 9999;
    return Math.floor(Math.min(1000, disp, altura) / 8) * 8;
  }
  function montarTabuleiro() {
    const cv = $('board-canvas');
    BoardUI.init(cv, tamanho());
    ArrowSystem.init($('arrow-canvas'), cv, BoardUI.sqSize);
    ArrowSystem.setShowEngine(true);
    if (q) BoardUI.setFlipped(q.virado);
    desenhar();
  }
  function desenhar(anim) {
    const b = tabuleiro8(q ? q.pos : INICIAL.split(' ')[0]);
    const sel = selecionada || (q && q.sel), dots = selecionada ? alvos : (q ? q.dots : []);
    const de = q && q.de, para = q && q.para;
    if (anim) BoardUI.renderWithAnim(b, anim.de, anim.para, sel, dots, { hlFrom: de, hlTo: para, reverso: anim.rev });
    else BoardUI.render(b, de, para, sel, dots);
    ArrowSystem.setEngineArrow(q && q.motor ? q.motor.from : null, q && q.motor ? q.motor.to : null);
    ArrowSystem.redraw();
    mostrarSelo();
  }
  function mostrarSelo() {
    const el = $('au-selo');
    if (!q || !q.selo || typeof Selos === 'undefined') { el.innerHTML = ''; return; }
    const { x, y } = BoardUI.sqToXY(q.selo.sq), sq = BoardUI.sqSize();
    const lado = Math.round(Math.max(20, Math.min(34, sq * 0.38)));
    el.style.left = (x + sq - lado * 0.3) + 'px';
    el.style.top = Math.max(y + lado * 0.3, lado / 2) + 'px';
    el.innerHTML = Selos.svg(q.selo.cls, lado);
  }
  function revelar() {
    const pecas = 'KQRBNPkqrbnp'.split('').map(p => { const i = new Image(); i.src = BoardUI.pieceSrc(p); return i.decode ? i.decode().catch(() => {}) : null; });
    Promise.race([Promise.all(pecas), new Promise(ok => setTimeout(ok, 1200))]).then(() => {
      desenhar();
      requestAnimationFrame(() => document.body.classList.add('au-pronto'));
    });
  }

  // ── Painel ────────────────────────────────────────────────────
  function atualizar() {
    const lista = $('au-lances');
    if (!q || !q.lances.length) lista.innerHTML = `<li class="jg-vazio">${q && q.montando ? 'Quem ensina está montando uma posição…' : 'Nenhum lance ainda.'}</li>`;
    else {
      const pretas = q.ini.split(' ')[1] === 'b', n0 = +(q.ini.split(' ')[5] || 1) || 1;
      const l = k => `<span class="jg-l${k + 1 === q.i ? ' atual' : ''}">${q.lances[k]}</span>`;
      let html = '', k = 0;
      if (pretas) { html += `<li><span class="jg-n">${n0}.</span><span>…</span>${l(0)}</li>`; k = 1; }
      for (; k < q.lances.length; k += 2) html += `<li><span class="jg-n">${n0 + Math.floor((k + (pretas ? 1 : 0)) / 2)}.</span>${l(k)}${k + 1 < q.lances.length ? l(k + 1) : ''}</li>`;
      lista.innerHTML = html;
      const atual = lista.querySelector('.atual');
      if (atual) { const li = atual.parentNode; if (li.offsetTop < lista.scrollTop || li.offsetTop + li.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = li.offsetTop - lista.clientHeight / 2; }
    }
    AberturaNome.mostrar($('au-ab'), q && q.ini === INICIAL ? q.lances.slice(0, q.i) : []);
    const av = $('au-aval');
    av.hidden = !(q && q.aval);
    if (q && q.aval) { $('au-aval-b').style.width = q.aval.pct + '%'; $('au-aval-txt').textContent = q.aval.txt || '0.0'; }
    $('au-quem').textContent = q && q.nome ? 'Aula de ' + q.nome : '';
    const el = $('au-status');
    el.textContent = !q ? 'Esperando quem ensina abrir a sala…' :
      !profOnline ? 'Quem ensina saiu da sala. O tabuleiro volta a mexer quando voltar.' :
      q.montando ? 'Quem ensina está montando uma posição…' :
      podeMexer() ? 'Você pode mexer: jogue no tabuleiro.' : '';
    el.classList.toggle('au-pode', podeMexer());
    el.hidden = !el.textContent;
    $('board-canvas').style.cursor = podeMexer() ? 'pointer' : '';
  }
  function aviso(msg) {
    const t = document.createElement('div');
    t.className = 'toast info'; t.textContent = msg;
    $('toast-container').appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  // ── Recebendo ─────────────────────────────────────────────────
  function receber(bruto) {
    const novo = limpo(bruto);
    if (!novo) return;
    const antes = q;
    q = novo;
    if (!antes || antes.virado !== q.virado) BoardUI.setFlipped(q.virado);
    if (!antes || antes.fen !== q.fen || !podeMexer()) { selecionada = null; alvos = []; }
    ArrowSystem.setManual(q.setas, q.marcas);
    desenhar(q.anim && antes && antes.pos !== q.pos && antes.virado === q.virado ? q.anim : null);
    atualizar();
  }

  // ── O aluno joga (quando liberado) ────────────────────────────
  function destino(de, para) {
    const lista = R.alvos(q.fen, de);
    if (lista.includes(para)) return para;
    const st = PGNParser.fenToBoard(q.fen);
    const p = c => st.board[8 - +c[1]][c.charCodeAt(0) - 97];
    const fila = st.turn === 'w' ? '1' : '8', rei = p(de), torre = p(para);
    if ((rei === 'K' || rei === 'k') && de === 'e' + fila && torre === (rei === 'K' ? 'R' : 'r') && para[1] === fila) {
      const r = para[0] === 'h' ? 'g' + fila : para[0] === 'a' ? 'c' + fila : null;
      if (r && lista.includes(r)) return r;
    }
    return null;
  }
  const movivel = sq => podeMexer() && !!sq && R.alvos(q.fen, sq).length > 0;
  function pedir(de, para) {
    const d = destino(de, para);
    if (!d || !mesa) return false;
    const st = PGNParser.fenToBoard(q.fen);
    const peca = st.board[8 - +de[1]][de.charCodeAt(0) - 97];
    const promo = (peca === 'P' && d[1] === '8') || (peca === 'p' && d[1] === '1');
    const mandar = p => {
      selecionada = null; alvos = [];
      enviado = q.fen;
      mesa.send({ type: 'broadcast', event: 'lance', payload: { id: meuId, uci: de + d + (p || ''), fen: q.fen } });
      desenhar();
      setTimeout(() => { if (q && q.fen === enviado && podeMexer()) aviso('Quem ensina não recebeu o lance. Tente de novo.'); }, 4000);
    };
    if (promo && window.Promocao) {
      desenhar();
      Promocao.escolher({ casa: BoardUI.casaRect(d), tabuleiro: $('board-canvas').getBoundingClientRect(), branca: peca === 'P', src: BoardUI.pieceSrc })
        .then(p => { if (p && podeMexer()) mandar(p); else desenhar(); });
    } else mandar(promo ? 'q' : '');
    return true;
  }
  function ligarPonteiro() {
    const cv = $('board-canvas'), wrap = $('board-wrapper');
    const ghost = document.createElement('img');
    ghost.className = 'drag-ghost'; ghost.alt = ''; ghost.hidden = true;
    wrap.appendChild(ghost);
    let press = null;
    const sqAt = e => { const r = cv.getBoundingClientRect(); return BoardUI.xyToSq(e.clientX - r.left, e.clientY - r.top); };
    cv.addEventListener('touchstart', e => {
      if (!podeMexer() || e.touches.length !== 1) return;
      const t = e.touches[0], r = cv.getBoundingClientRect();
      const sq = BoardUI.xyToSq(t.clientX - r.left, t.clientY - r.top);
      if (sq && (movivel(sq) || (selecionada && destino(selecionada, sq))) && e.cancelable) e.preventDefault();
    }, { passive: false });
    cv.addEventListener('pointerdown', e => {
      if (!podeMexer() || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const sq = sqAt(e);
      if (!sq) return;
      e.preventDefault();
      if (selecionada && destino(selecionada, sq)) { pedir(selecionada, sq); press = null; return; }
      if (movivel(sq)) {
        const ja = selecionada === sq;
        if (!ja) { selecionada = sq; alvos = R.alvos(q.fen, sq); desenhar(); }
        press = { sq, id: e.pointerId, x: e.clientX, y: e.clientY, ja, touch: e.pointerType !== 'mouse', arrastando: false };
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
      } else if (selecionada) { selecionada = null; alvos = []; desenhar(); }
    });
    cv.addEventListener('pointermove', e => {
      if (!press || e.pointerId !== press.id) return;
      if (!press.arrastando) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < (press.touch ? 6 : 4)) return;
        press.arrastando = true;
        ghost.src = BoardUI.pieceSrc(tabuleiro8(q.pos)[8 - +press.sq[1]][press.sq.charCodeAt(0) - 97]);
        ghost.hidden = false;
        BoardUI.setDrag(press.sq);
      }
      const r = wrap.getBoundingClientRect(), sz = BoardUI.sqSize() * (press.touch ? 1.35 : 1), sobe = press.touch ? sz * 0.45 : 0;
      ghost.style.width = ghost.style.height = sz + 'px';
      ghost.style.transform = `translate(${e.clientX - r.left - sz / 2}px,${e.clientY - r.top - sz / 2 - sobe}px)`;
      BoardUI.setHover(sqAt(e));
    });
    const soltar = (e, cancelar) => {
      if (!press || e.pointerId !== press.id) return;
      const p = press; press = null;
      try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* ok */ }
      if (p.arrastando) {
        ghost.hidden = true;
        BoardUI.setHover(null); BoardUI.setDrag(null);
        const para = cancelar ? null : sqAt(e);
        if (para && para !== p.sq && podeMexer() && pedir(p.sq, para)) return;
        desenhar();
      } else if (p.ja) { selecionada = null; alvos = []; desenhar(); }
    };
    cv.addEventListener('pointerup', e => soltar(e, false));
    cv.addEventListener('pointercancel', e => soltar(e, true));
  }

  // ── Canal ─────────────────────────────────────────────────────
  function mostrarVivo(estado, texto) { $('au-vivo').dataset.estado = estado; $('au-vivo-txt').textContent = texto; }
  function contar() {
    profOnline = !!canal.presenceState().prof;
    mostrarVivo(profOnline ? 'vivo' : 'espera', profOnline ? 'Ao vivo' : 'Aguardando quem ensina');
    atualizar();
  }
  function conectar() {
    canal = supabaseClient.channel('aula:' + codigo, { config: { private: true, presence: { key: meuId } } });
    canal.on('broadcast', { event: 'quadro' }, ({ payload }) => receber(payload));
    canal.on('presence', { event: 'sync' }, contar);
    canal.subscribe(async st => {
      if (st === 'SUBSCRIBED') { await canal.track({ papel: 'aluno', nome }); contar(); }
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') mostrarVivo('erro', 'Sem conexão. Tentando de novo…');
      else if (st === 'CLOSED') mostrarVivo('erro', 'Desconectado');
    });
    mesa = supabaseClient.channel('aula:' + codigo + ':mesa', { config: { private: true } });
    mesa.subscribe();
  }

  // ── Entrada ───────────────────────────────────────────────────
  function entrarNaSala(cod) {
    codigo = cod;
    $('au-sala').hidden = false;
    $('au-nome').value = nome;
    $('au-nome-form').addEventListener('submit', e => {
      e.preventDefault();
      nome = $('au-nome').value.trim().slice(0, 30);
      try { localStorage.setItem('gambyte_aula_nome', nome); } catch (err) { /* sem armazenamento */ }
      if (canal) canal.track({ papel: 'aluno', nome });
      aviso(nome ? 'Pronto: quem ensina vê você como ' + nome + '.' : 'Nome apagado.');
    });
    montarTabuleiro();
    ligarPonteiro();
    atualizar();
    revelar();
    let largura = innerWidth;
    addEventListener('resize', () => { if (innerWidth === largura) return; largura = innerWidth; montarTabuleiro(); });
    addEventListener('gambyte:pecas', () => desenhar());
    try { conectar(); } catch (e) { console.warn('[Aula]', e); mostrarVivo('erro', 'Sem conexão'); }
  }
  function telaDeEntrada() {
    $('au-entrada').hidden = false;
    document.body.classList.add('au-pronto');
    $('au-ir').addEventListener('submit', e => {
      e.preventDefault();
      const cod = codigoDe($('au-codigo').value);
      if (!cod) { aviso('Código inválido: são 8 letras e números, como 3f9a1c07.'); return; }
      location.href = '/aula?sala=' + cod;
    });
  }

  const cod = codigoDe(new URLSearchParams(location.search).get('sala'));
  if (cod) entrarNaSala(cod); else telaDeEntrada();
})();
