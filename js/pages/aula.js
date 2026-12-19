/* Sala de aula ao vivo (/aula): a tela de quem assiste. Quem ensina usa o
   tabuleiro do analisador (js/modules/aula-ao-vivo.js), que manda cada
   desenho pelo canal privado da sala no Realtime do Supabase (o nome dele vem
   de Salas.api('sala_entrar'), depois da senha se houver); aqui
   ele é conferido e repetido: lances com a animação, a peça escolhida e as
   casas para onde ela anda, setas, casas marcadas, o lado do tabuleiro e,
   se quem ensina ligar, a avaliação, a seta do melhor lance e o selo do
   lance. Quando quem ensina libera, o aluno PEDE o lance pelo canal
   "aula:<sala>:mesa" e quem ensina joga (se for legal).
   Depende de: pgn-parser.js, board-ui.js, arrow-system.js, free-play.js
   (regras), selos.js, salas.js, supabase + supabase-config.js (supabaseClient). */
(function () {
  const $ = id => document.getElementById(id);
  const R = FreePlay.regras;
  const INICIAL = PGNParser.INITIAL_FEN;
  const CASA = /^[a-h][1-8]$/, POS = /^[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7}$/;
  const FEN_OK = f => typeof f === 'string' && f.length < 100 && /^[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7} [wb] /.test(f);
  const codigoDe = Salas.codigoDe;
  const casaOk = c => (CASA.test(c || '') ? c : null);

  let q = null;                      // último quadro de quem ensina
  let canal = null, mesa = null, codigo = '', token = '', nomeSala = '', noBanco = false, profOnline = false;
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
    const puz = p.puz && typeof p.puz === 'object' ? p.puz : null;
    const sol = puz ? lista(puz.sol).slice(0, 60).filter(u => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) : [];
    const lances = lista(p.lances).filter(s => typeof s === 'string' && /^[\w+#=\-]{1,9}$/.test(s)).slice(0, 600);
    return {
      pos: p.pos, de: casaOk(p.de), para: casaOk(p.para), sel: casaOk(p.sel), dots: lista(p.dots).filter(c => CASA.test(c)).slice(0, 40), anim,
      fen: FEN_OK(p.fen) ? p.fen : null, virado: !!p.virado,
      setas: lista(p.setas).filter(a => a && CASA.test(a.from) && CASA.test(a.to)).slice(0, 64),
      marcas: lista(p.marcas).filter(m => m && CASA.test(m.sq)).slice(0, 64),
      ini: FEN_OK(p.ini) ? p.ini : INICIAL, lances, i: Number.isInteger(p.i) ? Math.max(0, Math.min(lances.length, p.i)) : lances.length,
      motor, aval, selo, mexe: String(p.mexe || 'prof').slice(0, 20), montando: !!p.montando, nome: String(p.nome || '').slice(0, 40), bot: String(p.bot || '').slice(0, 140),
      puz: puz && FEN_OK(puz.fen) && /^[\w-]{3,40}$/.test(puz.pid || '') && sol.length >= 2 && sol.length === puz.sol.length ? { pid: puz.pid, fen: puz.fen, sol } : null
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
    const el = $('au-status');
    el.textContent = !q ? 'Esperando quem ensina abrir a sala…' :
      !profOnline && q.bot ? 'Quem ensina saiu, e o bot rodava naquele aparelho: a partida parou.' :
      !profOnline ? 'Quem ensina saiu da sala. Se voltar, o tabuleiro volta a mexer sozinho.' :
      pz ? pz.txt :
      q.montando ? 'Quem ensina está montando uma posição…' :
      q.bot ? q.bot + (podeMexer() ? ' Jogue no tabuleiro.' : '') :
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
    if (novo.puz) {
      if (pz && pz.pid === novo.puz.pid) return;      // já está resolvendo
      q = novo; selecionada = null; alvos = [];
      ArrowSystem.setManual([], []);
      comecarPuzzle(novo.puz, novo.virado);
      return;
    }
    const antes = q, doPuzzle = !!pz;
    pz = null;
    q = novo;
    if (!antes || doPuzzle || antes.virado !== q.virado) BoardUI.setFlipped(q.virado);
    if (!antes || antes.fen !== q.fen || !podeMexer()) { selecionada = null; alvos = []; }
    ArrowSystem.setManual(q.setas, q.marcas);
    desenhar(q.anim && antes && antes.pos !== q.pos && antes.virado === q.virado ? q.anim : null);
    atualizar();
  }

  // ── Puzzle da sala: resolvido aqui mesmo ──────────────────────
  // O quadro (q) passa a ser o do puzzle; quem ensina só recebe se errou ou acertou.
  let pz = null;      // { pid, sol, k, erros, fim, txt }
  const contarPuzzle = ok => mesa && mesa.send({ type: 'broadcast', event: 'puzzle', payload: { id: meuId, pid: pz.pid, ok, erros: pz.erros } });
  function comecarPuzzle(p, virado) {
    pz = { pid: p.pid, sol: p.sol, k: 0, erros: 0, fim: false, txt: 'Puzzle: veja o lance do adversário.' };
    q = { ...q, pos: p.fen.split(' ')[0], fen: p.fen, ini: p.fen, lances: [], i: 0, de: null, para: null, sel: null, dots: [], motor: null, aval: null, selo: null, mexe: 'prof', montando: false };
    BoardUI.setFlipped(virado);
    desenhar(); atualizar();
    const este = pz;
    setTimeout(() => { if (pz === este) lanceDoPuzzle(pz.sol[0], true); }, 700);
  }
  // Põe um lance no tabuleiro do puzzle; false se não for legal.
  function lanceDoPuzzle(uci, anima) {
    const st = PGNParser.fenToBoard(q.fen), de = uci.slice(0, 2), para = uci.slice(2, 4);
    const novo = R.alvos(q.fen, de).includes(para) && PGNParser.applyMoveUCI(st, uci);
    if (!novo) return false;
    const fen = PGNParser.boardToFen(novo), lances = [...q.lances, PGNParser.uciToSan(st, uci) || uci];
    pz.k++;
    const meuLance = pz.k % 2 === 1;       // depois do lance do adversário
    q = { ...q, pos: fen.split(' ')[0], fen, de, para, lances, i: lances.length, mexe: meuLance && !pz.fim ? meuId : 'prof' };
    if (meuLance && !pz.fim) pz.txt = pz.k > 1 ? 'Isso. Continue.' : fen.split(' ')[1] === 'w' ? 'Puzzle: brancas jogam. Ache o melhor lance.' : 'Puzzle: pretas jogam. Ache o melhor lance.';
    desenhar(anima ? { de, para } : null); atualizar();
    return true;
  }
  function tentarNoPuzzle(uci, anima) {
    const novo = PGNParser.applyMoveUCI(PGNParser.fenToBoard(q.fen), uci);
    const st = novo && R.status(PGNParser.boardToFen(novo)), mate = st && st.type === 'checkmate';   // outro mate também vale
    if (uci !== pz.sol[pz.k] && !mate) {
      pz.erros++;
      pz.txt = 'Não é esse. Tente outro lance.';
      desenhar(); atualizar();
      if (pz.erros === 1) contarPuzzle(false);
      return;
    }
    pz.fim = mate || pz.k + 1 >= pz.sol.length;
    if (pz.fim) pz.txt = pz.erros ? 'Resolvido. Espere quem ensina.' : 'Certo, de primeira! Espere quem ensina.';
    lanceDoPuzzle(uci, anima);
    if (pz.fim) { contarPuzzle(true); return; }
    const este = pz;
    setTimeout(() => { if (pz === este) lanceDoPuzzle(pz.sol[pz.k], true); }, 600);
  }

  // ── O aluno joga (quando liberado) ────────────────────────────
  const destino = (de, para) => Salas.destino(q.fen, de, para);
  const movivel = sq => podeMexer() && !!sq && R.alvos(q.fen, sq).length > 0;
  function pedir(de, para, arrastou) {
    const d = destino(de, para);
    if (!d || !mesa) return false;
    const st = PGNParser.fenToBoard(q.fen);
    const peca = st.board[8 - +de[1]][de.charCodeAt(0) - 97];
    const promo = (peca === 'P' && d[1] === '8') || (peca === 'p' && d[1] === '1');
    const mandar = p => {
      selecionada = null; alvos = [];
      if (pz) { tentarNoPuzzle(de + d + (p || ''), !arrastou); return; }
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
        if (para && para !== p.sq && podeMexer() && pedir(p.sq, para, true)) return;
        desenhar();
      } else if (p.ja) { selecionada = null; alvos = []; desenhar(); }
    };
    cv.addEventListener('pointerup', e => soltar(e, false));
    cv.addEventListener('pointercancel', e => soltar(e, true));
  }

  // ── Canal ─────────────────────────────────────────────────────
  function mostrarVivo(texto) { Salas.faixa({ nome: nomeSala, papel: 'aluno', estado: texto, sair: () => { location.href = '/aula'; } }); }
  function contar() {
    if (!canal) return;
    const st = canal.presenceState(), n = Object.keys(st).filter(k => k !== 'prof').length;
    profOnline = !!st.prof;
    if (!nomeSala && st.prof && st.prof[0] && st.prof[0].nome) nomeSala = 'Sala de ' + String(st.prof[0].nome).slice(0, 40);
    if (profOnline) porta(null);
    vigiar();
    mostrarVivo(profOnline ? Salas.alunos(n) : 'esperando o professor');
    atualizar();
  }
  function conectar(t) {
    desconectar();
    token = t;
    const este = canal = supabaseClient.channel('aula:' + token, { config: { private: true, presence: { key: meuId } } });
    canal.on('broadcast', { event: 'quadro' }, ({ payload }) => receber(payload));
    canal.on('presence', { event: 'sync' }, contar);
    canal.subscribe(async st => {
      if (canal !== este) return;
      if (st === 'SUBSCRIBED') { await este.track({ papel: 'aluno', nome }); contar(); }
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') mostrarVivo('sem conexão, tentando de novo');
    });
    mesa = supabaseClient.channel('aula:' + token + ':mesa', { config: { private: true } });
    mesa.subscribe();
  }
  function desconectar() {
    const velhos = [canal, mesa];
    canal = mesa = null; profOnline = false;
    for (const c of velhos) if (c) supabaseClient.removeChannel(c);
  }

  // ── Porta: código, senha e a espera pelo professor ────────────
  const GUARDA = () => 'gambyte_sala_' + codigo;    // só o canal, nesta aba, para o F5; a senha nunca é guardada
  let senha = '', espera = 0;
  function porta(txt, pedeSenha) {
    $('au-porta').hidden = !txt; $('au-sala').hidden = !!txt;
    if (!txt) return;
    Salas.faixa(null);
    $('au-porta-nome').textContent = nomeSala || 'Sala de aula';
    $('au-porta-txt').textContent = txt;
    $('au-porta-form').hidden = !pedeSenha;
    if (pedeSenha) $('au-senha').focus();
  }
  async function entrar(calado) {
    const r = await Salas.api('sala_entrar', { p_codigo: codigo, p_senha: senha });
    if (r && r.falta) { if (token !== codigo) conectar(codigo); return; }   // banco sem as salas: o canal é o próprio código
    noBanco = true;
    if (r && r.nome) nomeSala = r.nome;
    if (r && r.ok) {
      try { sessionStorage.setItem(GUARDA(), JSON.stringify({ t: r.token, n: r.nome })); } catch (e) { /* sem armazenamento */ }
      porta(null); $('au-senha').value = '';
      if (r.token !== token || !canal) { conectar(r.token); if (!q) mostrarVivo('entrando'); setTimeout(montarTabuleiro); }
      return;
    }
    const e = r && r.erro;
    if (e === 'senha' || e === 'senha_errada') {
      senha = '';
      if (!profOnline) { desconectar(); token = ''; porta(e === 'senha' ? 'Esta sala pede senha.' : 'Senha errada. Confira com quem ensina.', true); }
    } else if (e === 'nao_achei') porta('Não achei esta sala. Confira o código com quem ensina.');
    else if (e === 'tentativas') porta('Muitas tentativas erradas. Espere 10 minutos e tente de novo.');
    else if (!calado || !canal) {
      mostrarVivo(e === 'fechada' ? 'esperando o professor' : 'sem conexão, tentando de novo');
      vigiar();
    }
  }
  // Sem o professor na sala, pergunta ao banco a cada 15 s se ela abriu (de novo).
  function vigiar() {
    clearInterval(espera); espera = 0;
    if (!noBanco || profOnline || !$('au-porta').hidden) return;
    espera = setInterval(() => { if (!document.hidden) entrar(true); }, 15000);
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
    $('au-porta-form').addEventListener('submit', e => {
      e.preventDefault();
      senha = $('au-senha').value;
      if (senha) entrar();
    });
    let g = null;
    try { g = JSON.parse(sessionStorage.getItem(GUARDA()) || 'null'); } catch (e) { /* sem armazenamento */ }
    nomeSala = (g && g.n) || '';
    mostrarVivo('entrando');
    if (g && /^[0-9a-f]{32}$/.test(g.t)) { noBanco = true; conectar(g.t); }   // F5: volta direto, sem pedir a senha outra vez
    else entrar();
  }
  function telaDeEntrada() {
    $('au-entrada').hidden = false;
    document.body.classList.add('au-pronto');
    // A aula usa o tabuleiro da análise: criada a sala, vai para lá.
    const ir = () => { location.href = '/?aula=1'; };
    Salas.lobby($('au-lobby'), { aoCriar: ir, aoAbrirSimples: ir });
  }

  const cod = codigoDe(new URLSearchParams(location.search).get('sala'));
  if (cod) entrarNaSala(cod); else telaDeEntrada();
})();
