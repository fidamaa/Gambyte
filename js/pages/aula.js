/* Sala de aula ao vivo (/aula): quem ensina mexe no tabuleiro e quem tem o
   link vê tudo na hora (lances, voltar e avançar, posição montada, setas,
   casas marcadas e o lado do tabuleiro).
   Canal privado do Realtime do Supabase "aula:<código>", sem tabela: o
   código são os 8 primeiros caracteres do id de quem ensina, e só o dono
   envia (políticas em supabase/migrations/0009_aula_ao_vivo.sql). Quem
   ensina manda o estado inteiro a cada mudança e de novo quando alguém
   entra; quem assiste só aplica o último.
   Depende de: pgn-parser.js, board-ui.js, arrow-system.js, free-play.js
   (regras), supabase + supabase-config.js (supabaseClient). */
(function () {
  const $ = id => document.getElementById(id);
  const R = FreePlay.regras;
  const INICIAL = PGNParser.INITIAL_FEN;
  const VAZIO = '8/8/8/8/8/8/8/8 w - - 0 1';
  const CHAVE = 'gambyte_aula';
  const CASA = /^[a-h][1-8]$/, UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
  const FEN_OK = f => typeof f === 'string' && f.length < 100 && /^[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7} [wb] /.test(f);
  const codigoDe = t => { const m = String(t || '').toLowerCase().match(/(?:sala=)?([0-9a-f]{8})(?![0-9a-f])/); return m ? m[1] : ''; };

  // ── Estado da aula (é o que vai pelo canal) ───────────────────
  let est = { inicio: INICIAL, lances: [], ver: null, virado: false, setas: [], marcas: [], nome: '' };
  let fens = [INICIAL], sans = [];
  let souProf = false, canal = null, codigo = '', profOnline = false, recebeu = false;
  let historico = [];          // estados anteriores, para o Desfazer
  let selecionada = null, alvos = [];
  let editor = null;           // montar posição: { tab: 8x8, vez, peca }
  let caneta = false, corCaneta = 'padrao';

  function tabuleiro8(fen) {
    return fen.split(' ')[0].split('/').map(l => {
      const out = [];
      for (const ch of l) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) out.push(''); else out.push(ch); }
      return out;
    });
  }
  function fenDe(tab, vez) {
    const pos = tab.map(l => l.map(p => p || '1').join('').replace(/1+/g, m => m.length)).join('/');
    const p = (c, l) => tab[8 - +c[1]][c.charCodeAt(0) - 97] === l;
    let roq = (p('e1', 'K') && p('h1', 'R') ? 'K' : '') + (p('e1', 'K') && p('a1', 'R') ? 'Q' : '') +
              (p('e8', 'k') && p('h8', 'r') ? 'k' : '') + (p('e8', 'k') && p('a8', 'r') ? 'q' : '');
    return `${pos} ${vez} ${roq || '-'} - 0 1`;
  }
  function recalcular() {
    fens = [est.inicio]; sans = [];
    let st = est.lances.length ? PGNParser.fenToBoard(est.inicio) : null;
    for (const u of est.lances) {
      const novo = st && PGNParser.applyMoveUCI(st, u);
      if (!novo) break;
      sans.push(PGNParser.uciToSan(st, u) || u);
      st = novo;
      fens.push(PGNParser.boardToFen(novo));
    }
    est.lances = est.lances.slice(0, sans.length);
    if (est.ver != null && (est.ver < 0 || est.ver >= est.lances.length)) est.ver = null;
  }
  const idx = () => (est.ver == null ? est.lances.length : est.ver);
  const fenVista = () => fens[idx()];
  const casasDe = u => (u ? [u.slice(0, 2), u.slice(2, 4)] : [null, null]);

  // ── Tabuleiro ─────────────────────────────────────────────────
  function tamanho() {
    const caixa = document.querySelector('.jg-tab');
    const largura = caixa && caixa.clientWidth ? caixa.clientWidth : Math.min(innerWidth - 32, 560);
    const disp = Math.max(200, largura - (innerWidth > 760 ? 20 : 14));
    let altura = 9999;
    if (innerWidth > 760) altura = Math.max(360, innerHeight - 120 - (souProf ? 150 : 70));
    return Math.floor(Math.min(1000, disp, altura) / 8) * 8;
  }
  function montarTabuleiro() {
    const cv = $('board-canvas');
    BoardUI.init(cv, tamanho());
    ArrowSystem.init($('arrow-canvas'), cv, BoardUI.sqSize);
    ArrowSystem.setShowEngine(false);
    BoardUI.setFlipped(!!est.virado);
    desenhar();
  }
  function desenhar(anim, reverso) {
    const i = idx();
    const [de, para] = editor ? [null, null] : casasDe(est.lances[i - 1]);
    const b = editor ? editor.tab : tabuleiro8(fenVista());
    if (anim) BoardUI.renderWithAnim(b, anim[0], anim[1], selecionada, alvos, { hlFrom: de, hlTo: para, semMover: !!anim[2], reverso: !!reverso });
    else BoardUI.render(b, de, para, selecionada, alvos);
    ArrowSystem.redraw();
  }
  // A página entra já com o tabuleiro e as peças (aula.css segura até au-pronto, no máximo 3 s)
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
    const i = idx();
    if (!sans.length) {
      lista.innerHTML = `<li class="jg-vazio">${editor ? 'Montando a posição…' : souProf ? 'Mova uma peça para começar.' : 'Nenhum lance ainda.'}</li>`;
    } else {
      const pretasComecam = est.inicio.split(' ')[1] === 'b';
      const n0 = +(est.inicio.split(' ')[5] || 1);
      let html = '', k = 0;
      if (pretasComecam) { html += `<li><span class="jg-n">${n0}.</span><span>…</span>${lance(0, i)}</li>`; k = 1; }
      for (; k < sans.length; k += 2) {
        const num = n0 + Math.floor((k + (pretasComecam ? 1 : 0)) / 2);
        html += `<li><span class="jg-n">${num}.</span>${lance(k, i)}${k + 1 < sans.length ? lance(k + 1, i) : ''}</li>`;
      }
      lista.innerHTML = html;
      const atual = lista.querySelector('.atual');
      // Rola só a lista (scrollIntoView rolava a página e tirava o tabuleiro do lugar no celular).
      if (atual) { const li = atual.parentNode; if (li.offsetTop < lista.scrollTop || li.offsetTop + li.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = li.offsetTop - lista.clientHeight / 2; }
    }
    if (souProf) {
      $('au-ini').disabled = $('au-ant').disabled = !!editor || i === 0;
      $('au-prox').disabled = $('au-fim').disabled = !!editor || i === sans.length;
      $('au-desfazer').disabled = !!editor || !historico.length;
      $('au-virar').disabled = $('au-caneta').disabled = false;
      $('au-editor').hidden = !editor;
      $('au-prof').hidden = !!editor;
      $('au-lances-caixa').hidden = !!editor;
      $('au-barra').classList.toggle('editando', !!editor);
    }
    status();
  }
  function lance(k, i) {
    const san = sans[k].replace(/[&<>]/g, '');
    return souProf ? `<button type="button" class="jg-l${k + 1 === i ? ' atual' : ''}" data-i="${k + 1}">${san}</button>`
                   : `<span class="jg-l${k + 1 === i ? ' atual' : ''}">${san}</span>`;
  }
  function status() {
    const el = $('au-status');
    if (souProf) {
      el.textContent = editor ? 'Os alunos veem a posição enquanto você monta.' :
        est.ver != null ? `Mostrando o lance ${est.ver} de ${sans.length}. Um lance diferente aqui apaga os seguintes (dá para desfazer).` : '';
    } else {
      el.textContent = !recebeu ? 'Esperando quem ensina abrir a sala…' :
        !profOnline ? 'Quem ensina saiu da sala. O tabuleiro volta a mexer quando voltar.' :
        est.montando ? 'Quem ensina está montando uma posição…' :
        est.ver != null ? `Revendo o lance ${est.ver} de ${sans.length}.` : '';
    }
    el.hidden = !el.textContent;
  }
  function aviso(msg) {
    const box = $('toast-container');
    const t = document.createElement('div');
    t.className = 'toast'; t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  // ── Quem ensina: mudanças ─────────────────────────────────────
  const copia = () => ({ inicio: est.inicio, lances: est.lances.slice(), ver: est.ver });
  function guardar() { historico.push(copia()); if (historico.length > 60) historico.shift(); }
  function salvarLocal() { try { localStorage.setItem(CHAVE, JSON.stringify({ codigo, inicio: est.inicio, lances: est.lances, ver: est.ver, virado: est.virado })); } catch (e) { /* sem armazenamento */ } }
  function mudou() { salvarLocal(); atualizar(); enviar(); }

  function jogarUci(uci, animar) {
    const i = idx();
    if (est.lances[i] === uci) est.ver = i + 1 === est.lances.length ? null : i + 1;   // segue a partida
    else { guardar(); est.lances = est.lances.slice(0, i).concat(uci); est.ver = null; recalcular(); }
    selecionada = null; alvos = [];
    ArrowSystem.clearManual();
    desenhar([uci.slice(0, 2), uci.slice(2, 4), !animar]);
    mudou();
  }
  function irPara(n) {
    const de = idx();
    n = Math.max(0, Math.min(est.lances.length, n));
    if (n === de || editor) return;
    est.ver = n === est.lances.length ? null : n;
    selecionada = null; alvos = [];
    ArrowSystem.clearManual();
    if (n === de + 1) desenhar(casasDe(est.lances[de]));
    else if (n === de - 1) desenhar(casasDe(est.lances[n]), true);
    else desenhar();
    mudou();
  }
  function novaPosicao(inicio, lances, ver) {
    guardar();
    est.inicio = inicio; est.lances = lances || []; est.ver = ver == null ? null : ver;
    recalcular();
    selecionada = null; alvos = [];
    ArrowSystem.clearManual();
    desenhar();
    mudou();
  }
  function desfazer() {
    const h = historico.pop();
    if (!h) return;
    Object.assign(est, h);
    recalcular();
    selecionada = null; alvos = [];
    ArrowSystem.clearManual();
    desenhar();
    mudou();
  }
  function virar() {
    est.virado = !est.virado;
    BoardUI.setFlipped(est.virado);
    desenhar();
    mudou();
  }

  // Lance pelas regras (mesmo jeito do Jogar contra o bot), com o roque
  // levando o rei até a própria torre.
  function destino(de, para) {
    const fen = fenVista(), lista = R.alvos(fen, de);
    if (lista.includes(para)) return para;
    const st = PGNParser.fenToBoard(fen);
    const p = c => st.board[8 - +c[1]][c.charCodeAt(0) - 97];
    const fila = st.turn === 'w' ? '1' : '8', rei = p(de), torre = p(para);
    if ((rei === 'K' || rei === 'k') && de === 'e' + fila && torre === (rei === 'K' ? 'R' : 'r') && para[1] === fila) {
      const r = para[0] === 'h' ? 'g' + fila : para[0] === 'a' ? 'c' + fila : null;
      if (r && lista.includes(r)) return r;
    }
    return null;
  }
  const movivel = sq => !!sq && R.alvos(fenVista(), sq).length > 0;
  function tentar(de, para, animar) {
    const d = destino(de, para);
    if (!d) return false;
    const st = PGNParser.fenToBoard(fenVista());
    const peca = st.board[8 - +de[1]][de.charCodeAt(0) - 97];
    const promo = (peca === 'P' && d[1] === '8') || (peca === 'p' && d[1] === '1');
    selecionada = null; alvos = [];
    if (promo && window.Promocao) {
      const fen = fenVista();
      desenhar();
      Promocao.escolher({ casa: BoardUI.casaRect(d), tabuleiro: $('board-canvas').getBoundingClientRect(), branca: peca === 'P', src: BoardUI.pieceSrc })
        .then(p => { if (p && fenVista() === fen && !editor) jogarUci(de + d + p, animar); else desenhar(); });
      return true;
    }
    jogarUci(de + d + (promo ? 'q' : ''), animar);
    return true;
  }

  // ── Desenhar (setas e casas) com o dedo ou o botão esquerdo ──
  function riscar(de, para) {
    const m = ArrowSystem.getManual();
    if (!para || para === de) {
      const i = m.marcas.findIndex(x => x.sq === de);
      if (i >= 0 && m.marcas[i].cor === corCaneta) m.marcas.splice(i, 1);
      else { if (i >= 0) m.marcas.splice(i, 1); m.marcas.push({ sq: de, cor: corCaneta }); }
    } else {
      const i = m.setas.findIndex(a => a.from === de && a.to === para);
      if (i >= 0 && m.setas[i].cor === corCaneta) m.setas.splice(i, 1);
      else { if (i >= 0) m.setas.splice(i, 1); m.setas.push({ from: de, to: para, cor: corCaneta }); }
    }
    ArrowSystem.setManual(m.setas, m.marcas);
    enviar();
  }

  // ── Montar posição ────────────────────────────────────────────
  const PECAS = ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p'];
  const NOMES = { k: 'rei', q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peão' };
  function montarPaleta() {
    const box = $('au-pecas');
    box.innerHTML = PECAS.map(p => `<button type="button" role="radio" aria-checked="false" data-peca="${p}" aria-label="${NOMES[p.toLowerCase()]} ${p === p.toUpperCase() ? 'branco' : 'preto'}"><img src="${BoardUI.pieceSrc(p)}" alt=""></button>`).join('') +
      '<button type="button" role="radio" aria-checked="false" data-peca="x" aria-label="Borracha" title="Borracha"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L13 19"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg></button>';
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-peca]');
      if (!b || !editor) return;
      editor.peca = editor.peca === b.dataset.peca ? '' : b.dataset.peca;
      marcarPaleta();
    });
  }
  function marcarPaleta() {
    for (const b of $('au-pecas').children) b.setAttribute('aria-checked', String(!!editor && b.dataset.peca === editor.peca));
    for (const b of document.querySelectorAll('[data-vez]')) b.setAttribute('aria-checked', String(!!editor && b.dataset.vez === editor.vez));
  }
  function abrirEditor() {
    if (caneta) ligarCaneta(false);
    editor = { tab: tabuleiro8(fenVista()), vez: fenVista().split(' ')[1] || 'w', peca: '' };
    selecionada = null; alvos = [];
    ArrowSystem.clearManual();
    marcarPaleta();
    desenhar(); atualizar(); enviar();
  }
  function fecharEditor(aplicar) {
    if (!editor) return;
    if (aplicar) {
      const fen = fenDe(editor.tab, editor.vez);
      const erro = problema(editor.tab, editor.vez);
      if (erro) { aviso(erro); return; }
      editor = null;
      novaPosicao(fen, []);
      return;
    }
    editor = null;
    selecionada = null;
    desenhar(); atualizar(); enviar();
  }
  function problema(tab, vez) {
    const conta = p => tab.flat().filter(x => x === p).length;
    if (conta('K') !== 1 || conta('k') !== 1) return 'A posição precisa de um rei branco e um rei preto.';
    if (tab[0].concat(tab[7]).some(p => p === 'P' || p === 'p')) return 'Peão não pode ficar na primeira nem na última fileira.';
    const st = PGNParser.fenToBoard(fenDe(tab, vez));
    if (st && PGNParser.isInCheck(st.board, vez !== 'w')) return 'O rei de quem não joga está em xeque: troque quem joga.';
    return '';
  }
  function editarCasa(sq) {
    const r = 8 - +sq[1], c = sq.charCodeAt(0) - 97, t = editor.tab;
    if (editor.peca === 'x') t[r][c] = '';
    else if (editor.peca) t[r][c] = t[r][c] === editor.peca ? '' : editor.peca;
    else if (selecionada && selecionada !== sq) { moverNoEditor(selecionada, sq); return; }
    else selecionada = selecionada === sq || !t[r][c] ? null : sq;
    desenhar(); enviar();
  }
  function moverNoEditor(de, para) {
    const t = editor.tab, p = t[8 - +de[1]][de.charCodeAt(0) - 97];
    t[8 - +de[1]][de.charCodeAt(0) - 97] = '';
    if (para) t[8 - +para[1]][para.charCodeAt(0) - 97] = p;
    selecionada = null;
    desenhar(); enviar();
  }

  // ── Colar FEN ou PGN ──────────────────────────────────────────
  function colar(texto, ver) {
    texto = String(texto || '').trim();
    if (!texto) return;
    const fen = texto.split(/\s+/).length >= 2 && FEN_OK(texto.split(/\s+/).slice(0, 6).join(' ') + ' ') ? texto.split(/\s+/).slice(0, 6).join(' ') : null;
    if (fen) {
      const partes = fen.split(' ');
      while (partes.length < 6) partes.push(['w', '-', '-', '0', '1'][partes.length - 1]);
      const f = partes.join(' ');
      const erro = problema(tabuleiro8(f), partes[1]);
      if (erro) { aviso(erro); return false; }
      novaPosicao(f, []);
      return true;
    }
    // PGN: começa do [FEN "..."] se houver; cada palavra que for um lance possível entra.
    const cab = texto.match(/\[FEN\s+"([^"]+)"\]/i);
    let pos = cab && FEN_OK(cab[1] + ' ') ? cab[1] : INICIAL;
    const inicio = pos, lances = [];
    const corpo = texto.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/\([^()]*\)/g, ' ').replace(/\$\d+/g, ' ');
    for (let tk of corpo.split(/\s+/)) {
      tk = tk.replace(/^\d+\.+/, '').replace(/[?!]+$/, '');
      if (!tk || /^(1-0|0-1|1\/2-1\/2|\*)$/.test(tk)) continue;
      const u = PGNParser.lanceDoTexto(tk, pos, R.lancesLegais(pos));
      if (!u) continue;
      const novo = PGNParser.applyMoveUCI(PGNParser.fenToBoard(pos), u);
      if (!novo) continue;
      lances.push(u);
      pos = PGNParser.boardToFen(novo);
    }
    if (!lances.length) { aviso('Não deu para ler: cole um FEN ou os lances de uma partida (PGN).'); return false; }
    novaPosicao(inicio, lances, Number.isInteger(ver) && ver >= 0 && ver < lances.length ? ver : ver === lances.length ? null : 0);
    return true;
  }

  // ── Ponteiro (mouse e toque) ──────────────────────────────────
  function ligarPonteiro() {
    const cv = $('board-canvas'), wrap = $('board-wrapper');
    const ghost = document.createElement('img');
    ghost.className = 'drag-ghost'; ghost.alt = ''; ghost.hidden = true;
    wrap.appendChild(ghost);
    let press = null;
    const sqAt = e => { const r = cv.getBoundingClientRect(); return BoardUI.xyToSq(e.clientX - r.left, e.clientY - r.top); };
    const pecaEm = sq => (editor ? editor.tab : tabuleiro8(fenVista()))[8 - +sq[1]][sq.charCodeAt(0) - 97];
    const moverFantasma = e => {
      const r = wrap.getBoundingClientRect();
      const sz = BoardUI.sqSize() * (press && press.touch ? 1.35 : 1);
      const sobe = press && press.touch ? sz * 0.45 : 0;
      ghost.style.width = ghost.style.height = sz + 'px';
      ghost.style.transform = 'translate(' + (e.clientX - r.left - sz / 2) + 'px,' + (e.clientY - r.top - sz / 2 - sobe) + 'px)';
    };
    // No celular, o dedo no tabuleiro não rola a página quando vai mexer ou desenhar.
    cv.addEventListener('touchstart', e => {
      if (!souProf || e.touches.length !== 1) return;
      const t = e.touches[0], r = cv.getBoundingClientRect();
      const sq = BoardUI.xyToSq(t.clientX - r.left, t.clientY - r.top);
      if (sq && (caneta || editor || movivel(sq) || (selecionada && destino(selecionada, sq))) && e.cancelable) e.preventDefault();
    }, { passive: false });
    cv.addEventListener('pointerdown', e => {
      if (!souProf) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const sq = sqAt(e);
      if (!sq) return;
      const touch = e.pointerType !== 'mouse';
      if (caneta) { e.preventDefault(); press = { sq, id: e.pointerId, x: e.clientX, y: e.clientY, tipo: 'caneta', touch }; return; }
      ArrowSystem.clearManual();
      e.preventDefault();
      if (editor) {
        if (!editor.peca && pecaEm(sq) && (!selecionada || selecionada === sq)) press = { sq, id: e.pointerId, x: e.clientX, y: e.clientY, tipo: 'editor', touch, arrastando: false };
        else { editarCasa(sq); press = null; }
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
        return;
      }
      if (selecionada && destino(selecionada, sq)) { tentar(selecionada, sq, true); press = null; return; }
      if (movivel(sq)) {
        const ja = selecionada === sq;
        if (!ja) { selecionada = sq; alvos = R.alvos(fenVista(), sq); desenhar(); }
        press = { sq, id: e.pointerId, x: e.clientX, y: e.clientY, tipo: 'lance', ja, touch, arrastando: false };
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
      } else if (selecionada) { selecionada = null; alvos = []; desenhar(); }
    });
    cv.addEventListener('pointermove', e => {
      if (!press || e.pointerId !== press.id) {
        if (e.pointerType === 'mouse' && souProf) {
          const sq = sqAt(e);
          cv.style.cursor = caneta ? 'crosshair' : editor ? (sq && (editor.peca || pecaEm(sq)) ? 'pointer' : 'default') : sq && movivel(sq) ? 'grab' : sq && alvos.includes(sq) ? 'pointer' : 'default';
        }
        return;
      }
      if (press.tipo === 'caneta') return;
      if (!press.arrastando) {
        if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < (press.touch ? 6 : 4)) return;
        press.arrastando = true;
        ghost.src = BoardUI.pieceSrc(pecaEm(press.sq));
        ghost.hidden = false;
        cv.style.cursor = 'grabbing';
        BoardUI.setDrag(press.sq);
      }
      moverFantasma(e);
      BoardUI.setHover(sqAt(e));
    });
    const soltar = (e, cancelar) => {
      if (!press || e.pointerId !== press.id) return;
      const p = press; press = null;
      try { cv.releasePointerCapture(e.pointerId); } catch (err) { /* ok */ }
      if (p.tipo === 'caneta') { if (!cancelar) riscar(p.sq, sqAt(e)); return; }
      if (p.arrastando) {
        ghost.hidden = true;
        BoardUI.setHover(null); BoardUI.setDrag(null);
        cv.style.cursor = '';
        const para = cancelar ? p.sq : sqAt(e);
        if (p.tipo === 'editor') { if (para !== p.sq) moverNoEditor(p.sq, para); else desenhar(); return; }   // fora do tabuleiro: tira a peça
        if (para && para !== p.sq && tentar(p.sq, para, false)) return;
        desenhar();
      } else if (p.tipo === 'editor') editarCasa(p.sq);
      else if (p.ja) { selecionada = null; alvos = []; desenhar(); }
    };
    cv.addEventListener('pointerup', e => soltar(e, false));
    cv.addEventListener('pointercancel', e => soltar(e, true));
  }

  function ligarCaneta(sim) {
    caneta = sim;
    $('au-caneta').setAttribute('aria-pressed', String(sim));
    $('au-cores').hidden = !sim;
    if (sim) { selecionada = null; alvos = []; desenhar(); }
  }

  function ligarBotoes() {
    $('au-ini').onclick = () => irPara(0);
    $('au-ant').onclick = () => irPara(idx() - 1);
    $('au-prox').onclick = () => irPara(idx() + 1);
    $('au-fim').onclick = () => irPara(est.lances.length);
    $('au-virar').onclick = virar;
    $('au-desfazer').onclick = desfazer;
    $('au-caneta').onclick = () => { if (editor) fecharEditor(false); ligarCaneta(!caneta); };
    $('au-cores').addEventListener('click', e => {
      const b = e.target.closest('[data-cor]');
      if (!b) return;
      corCaneta = b.dataset.cor;
      for (const x of $('au-cores').querySelectorAll('[data-cor]')) x.setAttribute('aria-checked', String(x === b));
    });
    $('au-limpar').onclick = () => { ArrowSystem.setManual([], []); enviar(); };
    $('au-lances').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) irPara(+b.dataset.i); });
    $('au-montar').onclick = abrirEditor;
    $('au-nova').onclick = () => novaPosicao(INICIAL, []);
    $('au-ed-cancelar').onclick = () => fecharEditor(false);
    $('au-ed-pronto').onclick = () => fecharEditor(true);
    $('au-ed-vazio').onclick = () => { editor.tab = tabuleiro8(VAZIO); selecionada = null; desenhar(); enviar(); };
    $('au-ed-inicial').onclick = () => { editor.tab = tabuleiro8(INICIAL); editor.vez = 'w'; selecionada = null; marcarPaleta(); desenhar(); enviar(); };
    for (const b of document.querySelectorAll('[data-vez]')) b.onclick = () => { editor.vez = b.dataset.vez; marcarPaleta(); enviar(); };
    $('au-colar').addEventListener('submit', e => { e.preventDefault(); if (colar($('au-colar-txt').value)) $('au-colar-txt').value = ''; });
    $('au-copiar').onclick = copiarLink;
    ArrowSystem.onChange(enviar);
    document.addEventListener('keydown', e => {
      if (editor || e.target.closest('input,textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); irPara(idx() - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); irPara(idx() + 1); }
      else if (e.key === 'Home') { e.preventDefault(); irPara(0); }
      else if (e.key === 'End') { e.preventDefault(); irPara(est.lances.length); }
    });
  }
  async function copiarLink() {
    const url = $('au-link-txt').value;
    if (navigator.share && matchMedia('(pointer:coarse)').matches) {
      try { await navigator.share({ title: 'Aula de xadrez ao vivo', text: 'Assista à aula no Gambyte:', url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); aviso('Link copiado. Mande para os alunos.'); }
    catch (e) { $('au-link-txt').select(); document.execCommand('copy'); aviso('Link copiado.'); }
  }

  // ── Canal ao vivo ─────────────────────────────────────────────
  let envioTimer = 0;
  function pacote() {
    const m = ArrowSystem.getManual();
    const base = { virado: est.virado, setas: m.setas, marcas: m.marcas, nome: est.nome };
    return editor ? Object.assign(base, { inicio: fenDe(editor.tab, editor.vez), lances: [], ver: null, montando: true })
                  : Object.assign(base, { inicio: est.inicio, lances: est.lances, ver: est.ver });
  }
  function enviar() {
    if (!souProf || !canal) return;
    clearTimeout(envioTimer);
    envioTimer = setTimeout(() => { canal.send({ type: 'broadcast', event: 'estado', payload: pacote() }); }, 60);
  }
  // O que chega pelo canal é conferido (casas, lances, FEN) antes de ir ao tabuleiro.
  function limpo(p) {
    if (!p || !FEN_OK(p.inicio)) return null;
    const lances = Array.isArray(p.lances) ? p.lances.filter(u => UCI.test(u)).slice(0, 1000) : [];
    const ver = Number.isInteger(p.ver) && p.ver >= 0 && p.ver < lances.length ? p.ver : null;
    const setas = (Array.isArray(p.setas) ? p.setas : []).filter(a => a && CASA.test(a.from) && CASA.test(a.to)).slice(0, 64);
    const marcas = (Array.isArray(p.marcas) ? p.marcas : []).filter(m => m && CASA.test(m.sq)).slice(0, 64);
    return { inicio: p.inicio, lances, ver, virado: !!p.virado, setas, marcas, nome: String(p.nome || '').slice(0, 40), montando: !!p.montando };
  }
  function receber(bruto) {
    const novo = limpo(bruto);
    if (!novo || editor) return;
    const antes = { inicio: est.inicio, lances: est.lances, i: idx(), virado: est.virado, fen: fenVista() };
    est = novo;
    recalcular();
    recebeu = true;
    const i = idx();
    let mesma = antes.inicio === est.inicio;
    for (let k = 0; mesma && k < Math.min(i, antes.i); k++) mesma = antes.lances[k] === est.lances[k];
    if (antes.virado !== est.virado) BoardUI.setFlipped(est.virado);
    ArrowSystem.setManual(est.setas, est.marcas);
    if (antes.virado === est.virado && mesma && i === antes.i + 1) desenhar(casasDe(est.lances[antes.i]));
    else if (antes.virado === est.virado && mesma && i === antes.i - 1) desenhar(casasDe(antes.lances[i]), true);
    else if (antes.fen !== fenVista() || antes.virado !== est.virado) desenhar();
    if (souProf) salvarLocal();
    $('au-quem').textContent = est.nome ? 'Aula de ' + est.nome : '';
    atualizar();
  }
  function mostrarVivo(estado, texto) {
    $('au-vivo').dataset.estado = estado;
    $('au-vivo-txt').textContent = texto;
  }
  function contar() {
    const st = canal.presenceState();
    const alunos = Object.keys(st).filter(k => k !== 'prof').length;
    profOnline = !!st.prof;
    const n = alunos === 1 ? '1 pessoa assistindo' : `${alunos} pessoas assistindo`;
    if (souProf) mostrarVivo('vivo', 'Ao vivo · ' + n);
    else mostrarVivo(profOnline ? 'vivo' : 'espera', profOnline ? 'Ao vivo' : 'Aguardando quem ensina');
    status();
  }
  async function conectar() {
    const { data } = await supabaseClient.auth.getSession();
    if (data && data.session) supabaseClient.realtime.setAuth(data.session.access_token);
    let aviso1 = 0;
    canal = supabaseClient.channel('aula:' + codigo, {
      config: { private: true, broadcast: { self: false }, presence: { key: souProf ? 'prof' : 'v' + Math.random().toString(36).slice(2, 10) } }
    });
    canal.on('broadcast', { event: 'estado' }, ({ payload }) => receber(payload));
    canal.on('presence', { event: 'sync' }, contar);
    canal.on('presence', { event: 'join' }, ({ key }) => { if (souProf && key !== 'prof') enviar(); });
    canal.subscribe(async st => {
      if (st === 'SUBSCRIBED') {
        await canal.track({ papel: souProf ? 'prof' : 'aluno' });
        if (souProf) { mostrarVivo('vivo', 'Ao vivo · 0 pessoas assistindo'); enviar(); }
        else contar();
      } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        mostrarVivo('erro', 'Sem conexão. Tentando de novo…');
        if (!aviso1++) console.warn('[Aula] canal:', st);
      } else if (st === 'CLOSED') mostrarVivo('erro', 'Desconectado');
    });
  }

  // Partida trazida do analisador (Mostrar na sala de aula ao vivo), válida por 30 min.
  function levar(apagar) {
    try {
      const l = JSON.parse(localStorage.getItem('gambyte_aula_levar') || 'null');
      if (apagar) localStorage.removeItem('gambyte_aula_levar');
      return l && typeof l.pgn === 'string' && Date.now() - l.quando < 30 * 60000 ? l : null;
    } catch (e) { return null; }
  }

  // ── Entrada ───────────────────────────────────────────────────
  async function sessao() {
    try { const { data } = await supabaseClient.auth.getSession(); return data && data.session; } catch (e) { return null; }
  }
  function nomeDe(user) {
    let cache = null;
    try { cache = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null'); } catch (e) { /* sem armazenamento */ }
    const n = (cache && cache.nome) || (user.user_metadata && user.user_metadata.name) || '';
    return String(n).trim().slice(0, 40);
  }
  async function entrarNaSala(cod) {
    codigo = cod;
    $('au-entrada').hidden = true;
    $('au-sala').hidden = false;
    const s = await sessao();
    souProf = !!(s && s.user && s.user.id.slice(0, 8) === codigo);
    document.body.classList.toggle('au-prof', souProf);
    if (souProf) {
      est.nome = nomeDe(s.user);
      try {
        const g = JSON.parse(localStorage.getItem(CHAVE) || 'null');
        if (g && g.codigo === codigo && FEN_OK(g.inicio)) Object.assign(est, { inicio: g.inicio, lances: (g.lances || []).filter(u => UCI.test(u)), ver: Number.isInteger(g.ver) ? g.ver : null, virado: !!g.virado });
      } catch (e) { /* começa do zero */ }
      recalcular();
      const url = location.origin + '/aula?sala=' + codigo;
      $('au-link-txt').value = url;
      $('au-cod').textContent = codigo;
      $('au-link').hidden = false;
      $('au-barra').hidden = false;
      $('au-prof').hidden = false;
      $('au-quem').textContent = 'Você está dando aula';
      montarPaleta();
      ligarBotoes();
      const l = levar(true);
      if (l) { montarTabuleiro(); colar(l.pgn, l.ver); historico = []; }
    } else {
      $('au-quem').textContent = '';
    }
    montarTabuleiro();
    ligarPonteiro();
    atualizar();
    revelar();
    let largura = innerWidth;
    addEventListener('resize', () => { if (innerWidth === largura) return; largura = innerWidth; montarTabuleiro(); });
    conectar().catch(e => { console.warn('[Aula]', e); mostrarVivo('erro', 'Sem conexão'); });
  }
  async function telaDeEntrada() {
    // Veio do analisador com uma partida: abre direto a própria sala.
    if (levar()) {
      const s = await sessao();
      if (s) { history.replaceState(null, '', '/aula?sala=' + s.user.id.slice(0, 8)); entrarNaSala(s.user.id.slice(0, 8)); return; }
    }
    $('au-entrada').hidden = false;
    document.body.classList.add('au-pronto');
    if (levar()) { $('au-precisa-conta').hidden = false; $('au-precisa-conta').firstChild.textContent = 'Para mostrar a partida na sua sala, entre na sua conta do Gambyte (é grátis) e volte para esta página: a partida fica esperando por 30 minutos. '; }
    $('au-abrir').onclick = async () => {
      const s = await sessao();
      if (!s) { $('au-precisa-conta').hidden = false; return; }
      const cod = s.user.id.slice(0, 8);
      history.pushState(null, '', '/aula?sala=' + cod);
      entrarNaSala(cod);
    };
    $('au-ir').addEventListener('submit', e => {
      e.preventDefault();
      const cod = codigoDe($('au-codigo').value);
      if (!cod) { aviso('Código inválido: são 8 letras e números, como 3f9a1c07.'); return; }
      location.href = '/aula?sala=' + cod;
    });
  }
  addEventListener('popstate', () => location.reload());

  const cod = codigoDe(new URLSearchParams(location.search).get('sala'));
  if (cod) entrarNaSala(cod); else telaDeEntrada();
})();
