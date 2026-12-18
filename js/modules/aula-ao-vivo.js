/* ==============================================================
   MODULE: aula-ao-vivo.js
   Sala de aula ao vivo no próprio analisador: quem ensina abre a sala
   (com o Pro; quem assiste não precisa de conta) e tudo o que o tabuleiro desenha vai para quem assiste em
   /aula, na hora: lances (com a animação), a peça selecionada e as casas
   para onde ela anda, setas, casas marcadas, o lado do tabuleiro e, se
   quem ensina ligar, a avaliação, a seta do melhor lance e o selo de cada
   lance.
   - Modo montagem: peças arrastadas de fora para dentro do tabuleiro, de
     uma casa para outra e para fora (tira a peça). "Usar esta posição" (ou
     voltar ao modo partida) abre a posição no analisador.
   - Quem pode mexer: só quem ensina, todos os alunos ou um aluno. O aluno
     PEDE o lance no canal "aula:<código>:mesa"; aqui ele é conferido e
     jogado no tabuleiro, como se fosse com o mouse.
   Canais privados do Realtime (sem tabela): supabase/migrations/0009 e 0010.
   Depende de: board-ui.js, arrow-system.js, free-play.js, pgn-parser.js,
   ui-controller.js, app.js (App.loadPosition), supabase-config.js.
   ============================================================== */
(function () {
  const $ = id => document.getElementById(id);
  if (!$('sala-aula') || typeof supabaseClient === 'undefined') return;
  const R = FreePlay.regras;
  const INICIAL = PGNParser.INITIAL_FEN;
  const ABERTA = 'gambyte_aula_aberta';
  const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

  let canal = null, mesa = null, codigo = '', nome = '';
  let montagem = null;            // { tab: 8x8, vez, peca, sel }
  let quadro = { pos: '', de: null, para: null, sel: null, dots: [], anim: null };
  let ultimo = null;              // último desenho do analisador (para voltar da montagem)
  let mexe = 'prof', alunos = {}, selo = null, meu = false;

  const tabuleiro8 = fen => fen.split(' ')[0].split('/').map(l => {
    const out = [];
    for (const ch of l) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) out.push(''); else out.push(ch); }
    return out;
  });
  const posDe = tab => tab.map(l => l.map(p => p || '1').join('').replace(/1+/g, m => m.length)).join('/');
  function fenDe(tab, vez) {
    const p = (c, l) => tab[8 - +c[1]][c.charCodeAt(0) - 97] === l;
    const roq = (p('e1', 'K') && p('h1', 'R') ? 'K' : '') + (p('e1', 'K') && p('a1', 'R') ? 'Q' : '') +
                (p('e8', 'k') && p('h8', 'r') ? 'k' : '') + (p('e8', 'k') && p('a8', 'r') ? 'q' : '');
    return `${posDe(tab)} ${vez} ${roq || '-'} - 0 1`;
  }
  function aviso(msg) {
    const box = $('toast-container');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast info'; t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  // ── Tudo o que o tabuleiro desenha vai para quem assiste ─────
  const orig = { render: BoardUI.render, anim: BoardUI.renderWithAnim, flip: BoardUI.setFlipped };
  BoardUI.render = function (board, de, para, sel, dots) {
    if (!meu) ultimo = Array.from(arguments);
    if (montagem && !meu) return;          // na montagem, o analisador não desenha por cima
    orig.render.apply(BoardUI, arguments);
    registrar(board, de, para, sel, dots, null);
  };
  BoardUI.renderWithAnim = function (board, de, para, sel, dots, opts) {
    opts = opts || {};
    const hlDe = 'hlFrom' in opts ? opts.hlFrom : de, hlPara = 'hlTo' in opts ? opts.hlTo : para;
    if (!meu) ultimo = [board, hlDe, hlPara, sel, dots];
    if (montagem && !meu) return;
    orig.anim.apply(BoardUI, arguments);
    registrar(board, hlDe, hlPara, sel, dots, board && de && para ? { de, para, rev: !!opts.reverso, sem: !!opts.semMover } : null);
  };
  BoardUI.setFlipped = function (v) { orig.flip.call(BoardUI, v); agendar(); };
  for (const f of ['setEngineArrow', 'setShowEngine']) {
    const o = ArrowSystem[f];
    ArrowSystem[f] = function () { const r = o.apply(ArrowSystem, arguments); agendar(); return r; };
  }
  ArrowSystem.onChange(agendar);

  function registrar(board, de, para, sel, dots, anim) {
    if (!canal || !board) return;
    quadro = { pos: posDe(board), de: de || null, para: para || null, sel: sel || null, dots: (dots || []).slice(0, 40), anim };
    if (anim) enviarJa(); else agendar();
  }

  // Avaliação (a mesma da barra) e o selo do último lance, lidos da tela.
  function avaliacao() {
    const b = $('eval-bar-white');
    if (!b) return null;
    const txt = ($('eval-bar-top-label').textContent || $('eval-bar-bot-label').textContent || '').trim();
    return { pct: Math.max(0, Math.min(100, parseFloat(b.style.height) || 50)), txt };
  }
  function lerSelo() {
    const ov = $('move-class-overlay'), el = ov && ov.querySelector('.cls-selo');
    const cls = el && [...el.classList].find(c => c !== 'cls-selo');
    selo = cls && ov.style.opacity !== '0' && quadro.para ? { cls, sq: quadro.para } : null;
    agendar();
  }

  // ── Envio ─────────────────────────────────────────────────────
  let timer = 0;
  function verMotor() { return $('av-motor').checked && !montagem; }
  function pacote() {
    const L = montagem ? { ini: INICIAL, sans: [], i: 0 } : UIController.lancesAtuais();
    const m = ArrowSystem.getManual();
    const motor = verMotor();
    return {
      pos: quadro.pos, de: quadro.de, para: quadro.para, sel: quadro.sel, dots: quadro.dots, anim: quadro.anim,
      fen: montagem ? fenDe(montagem.tab, montagem.vez) : UIController.fenAtual(),
      setas: m.setas, marcas: m.marcas, virado: BoardUI.isFlipped(),
      ini: L.ini, lances: L.sans.slice(0, 600), i: L.i,
      motor: motor ? ArrowSystem.getEngine() : null, aval: motor ? avaliacao() : null, selo: motor ? selo : null,
      mexe: montagem ? 'prof' : mexe, montando: !!montagem, nome
    };
  }
  function enviarJa() {
    clearTimeout(timer); timer = 0;
    if (!canal || !quadro.pos) return;
    canal.send({ type: 'broadcast', event: 'quadro', payload: pacote() });
    quadro.anim = null;                    // a animação vai uma vez só
  }
  function agendar() {
    if (!canal || timer) return;
    timer = setTimeout(enviarJa, 70);
  }

  // ── Abrir e fechar a sala ────────────────────────────────────
  function mostrarVivo(estado, texto) { $('av-vivo').dataset.estado = estado; $('av-vivo-txt').textContent = texto; }
  // Leva até a aba da sala: no PC ela fica ao lado do tabuleiro; no celular, embaixo dele.
  function irParaSala(rolar) {
    $('side-tab-aula').hidden = false;
    $('side-tab-aula').click();
    if (!rolar) return;
    const alvo = $('side-panel').getBoundingClientRect().top > $('board-canvas').getBoundingClientRect().bottom ? $('side-panel') : $('board-canvas');
    const topo = 88;   // o topo flutuante volta ao rolar para cima (mesma folga do painel lateral)
    scrollBy({ top: alvo.getBoundingClientRect().top - topo, behavior: 'smooth' });
  }
  // Espera o plano da conta carregar (no F5 ele chega depois da sessão).
  function ehPro() {
    if (typeof AuthSystem === 'undefined') return Promise.resolve(false);
    return new Promise(ok => {
      let feito = false, sair = null;
      const ver = s => {
        if (feito || !AuthSystem.isReady() || (s && !s.planoConhecido)) return;
        feito = true; ok(AuthSystem.isPremium()); setTimeout(() => sair && sair());
      };
      sair = AuthSystem.onChange(ver);
      if (feito) sair();
    });
  }
  async function abrir(rolar) {
    let s = null;
    try { s = (await supabaseClient.auth.getSession()).data.session; } catch (e) { /* sem sessão */ }
    if (!s) { $('av-precisa-conta').hidden = false; return; }
    if (canal) { irParaSala(rolar); return; }
    // Dar aula é do Pro; assistir continua grátis e sem conta.
    if (!(await ehPro())) {
      $('av-precisa-pro').hidden = false;
      try { localStorage.removeItem(ABERTA); } catch (e) { /* sem armazenamento */ }
      return;
    }
    $('av-precisa-pro').hidden = true;
    codigo = s.user.id.slice(0, 8);
    let cache = null;
    try { cache = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null'); } catch (e) { /* sem armazenamento */ }
    nome = String((cache && cache.nome) || (s.user.user_metadata && s.user.user_metadata.name) || '').trim().slice(0, 40);
    supabaseClient.realtime.setAuth(s.access_token);
    canal = supabaseClient.channel('aula:' + codigo, { config: { private: true, broadcast: { self: false }, presence: { key: 'prof' } } });
    canal.on('presence', { event: 'sync' }, contar);
    canal.on('presence', { event: 'join' }, ({ key }) => { if (key !== 'prof') agendar(); });
    canal.subscribe(async st => {
      if (st === 'SUBSCRIBED') { await canal.track({ papel: 'prof', nome }); contar(); enviarJa(); }
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') mostrarVivo('erro', 'Sem conexão. Tentando de novo…');
    });
    mesa = supabaseClient.channel('aula:' + codigo + ':mesa', { config: { private: true } });
    mesa.on('broadcast', { event: 'lance' }, ({ payload }) => pedido(payload));
    mesa.subscribe();
    try { localStorage.setItem(ABERTA, '1'); } catch (e) { /* sem armazenamento */ }
    $('av-link').value = location.origin + '/aula?sala=' + codigo;
    $('av-precisa-conta').hidden = true;
    $('av-abrir').textContent = 'Ir para a sala';
    $('sala-aula').classList.add('aberta');
    irParaSala(rolar);
    mostrarVivo('conectando', 'Conectando…');
    // A posição que está no tabuleiro agora vai para quem entrar.
    if (ultimo) registrar(ultimo[0], ultimo[1], ultimo[2], ultimo[3], ultimo[4], null);
  }
  function fechar() {
    if (montagem) sairMontagem(false);
    for (const c of [canal, mesa]) if (c) supabaseClient.removeChannel(c);
    canal = mesa = null;
    mexe = 'prof'; alunos = {};
    try { localStorage.removeItem(ABERTA); } catch (e) { /* sem armazenamento */ }
    $('av-abrir').textContent = 'Abrir sala';
    $('sala-aula').classList.remove('aberta');
    if ($('side-tab-aula').getAttribute('aria-selected') === 'true') $('side-tab-lances').click();
    $('side-tab-aula').hidden = true;
    preencherAlunos();
  }
  function contar() {
    if (!canal) return;
    const st = canal.presenceState();
    alunos = {};
    for (const k of Object.keys(st)) if (k !== 'prof') alunos[k] = String((st[k][0] && st[k][0].nome) || '').slice(0, 30) || 'Aluno sem nome';
    const n = Object.keys(alunos).length;
    mostrarVivo('vivo', n ? 'Sala aberta · ' + (n === 1 ? '1 pessoa assistindo' : n + ' pessoas assistindo') : 'Sala aberta · ninguém assistindo ainda');
    if (mexe !== 'prof' && mexe !== 'todos' && !alunos[mexe]) { mexe = 'prof'; agendar(); }
    preencherAlunos();
  }
  function preencherAlunos() {
    const sel = $('av-mexe');
    const opcoes = [['prof', 'Só eu'], ['todos', 'Todos os alunos']].concat(Object.entries(alunos).map(([k, n]) => [k, 'Só ' + n]));
    sel.innerHTML = opcoes.map(([v, t]) => `<option value="${v}">${t.replace(/[&<>"]/g, '')}</option>`).join('');
    sel.value = mexe;
    const nomes = Object.values(alunos);
    $('av-alunos').textContent = nomes.length ? 'Na sala: ' + nomes.join(', ') : 'Mande o link para os alunos entrarem.';
  }

  // Lance pedido por um aluno: só se ele estiver liberado, na mesma posição e legal.
  function pedido(p) {
    if (!p || typeof p.id !== 'string' || !UCI.test(p.uci || '') || montagem) return;
    if (!(mexe === 'todos' || mexe === p.id) || !alunos[p.id]) return;
    const fen = UIController.fenAtual();
    if (p.fen !== fen) return;
    const de = p.uci.slice(0, 2), para = p.uci.slice(2, 4);
    if (!R.alvos(fen, de).includes(para)) return;
    if (UIController.jogarLance(de, para, p.uci[4])) aviso(alunos[p.id] + ' jogou.');
  }

  // ── Modo montagem ─────────────────────────────────────────────
  const PECAS = ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p'];
  const NOMES = { k: 'rei', q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peão' };
  function desenharMontagem() {
    meu = true;
    try { BoardUI.render(montagem.tab.map(l => l.slice()), null, null, montagem.sel, []); } finally { meu = false; }
  }
  function marcarModo() {
    for (const b of document.querySelectorAll('#side-aula [data-modo]')) b.setAttribute('aria-checked', String((b.dataset.modo === 'montagem') === !!montagem));
    $('av-montagem').hidden = !montagem;
    document.body.classList.toggle('av-montando', !!montagem);
    // Na montagem, as peças ficam logo embaixo do tabuleiro (dá para arrastar sem rolar).
    // No celular (painel embaixo do tabuleiro) vai o bloco inteiro, com Usar e Cancelar junto.
    const pecas = $('av-pecas'), bloco = $('av-montagem'), sob = document.querySelector('.board-panel-inner');
    if (montagem && sob && !pecas.classList.contains('sob-tabuleiro')) {
      const empilhado = $('side-panel').getBoundingClientRect().top > $('board-canvas').getBoundingClientRect().bottom;
      sob.after(empilhado ? bloco : pecas);
      pecas.classList.add('sob-tabuleiro'); bloco.classList.toggle('sob-tabuleiro', empilhado);
    } else if (!montagem && pecas.classList.contains('sob-tabuleiro')) {
      $('side-aula').querySelector('.av-modo').after(bloco); bloco.prepend(pecas);
      pecas.classList.remove('sob-tabuleiro'); bloco.classList.remove('sob-tabuleiro');
    }
    for (const b of $('av-pecas').children) b.setAttribute('aria-checked', String(!!montagem && b.dataset.peca === montagem.peca));
    for (const b of document.querySelectorAll('#av-montagem [data-vez]')) b.setAttribute('aria-checked', String(!!montagem && b.dataset.vez === montagem.vez));
  }
  function entrarMontagem() {
    if (montagem) return;
    const fen = UIController.fenAtual() || INICIAL;
    montagem = { tab: tabuleiro8(fen), vez: fen.split(' ')[1] || 'w', peca: '', sel: null };
    ArrowSystem.clearManual();
    marcarModo();
    desenharMontagem();
    const cv = $('board-canvas').getBoundingClientRect();
    const topo = 88;   // o topo flutuante volta ao rolar para cima (mesma folga do painel lateral)
    if (cv.top < topo || $('av-pecas').getBoundingClientRect().bottom > innerHeight) scrollBy({ top: cv.top - topo, behavior: 'smooth' });
  }
  function problema(tab, vez) {
    const conta = p => tab.flat().filter(x => x === p).length;
    if (conta('K') !== 1 || conta('k') !== 1) return 'A posição precisa de um rei branco e um rei preto.';
    if (tab[0].concat(tab[7]).some(p => p === 'P' || p === 'p')) return 'Peão não pode ficar na primeira nem na última fileira.';
    const st = PGNParser.fenToBoard(fenDe(tab, vez));
    if (st && PGNParser.isInCheck(st.board, vez !== 'w')) return 'O rei de quem não joga está em xeque: troque quem joga.';
    return '';
  }
  function sairMontagem(usar) {
    if (!montagem) return true;
    if (usar) {
      const erro = problema(montagem.tab, montagem.vez);
      if (erro) { aviso(erro); return false; }
      const fen = fenDe(montagem.tab, montagem.vez);
      montagem = null;
      marcarModo();
      App.loadPosition(fen, !BoardUI.isFlipped());
      return true;
    }
    montagem = null;
    marcarModo();
    if (ultimo) BoardUI.render.apply(BoardUI, ultimo.slice(0, 5));
    agendar();
    return true;
  }
  const casa = (sq, v) => { const r = 8 - +sq[1], c = sq.charCodeAt(0) - 97; if (v === undefined) return montagem.tab[r][c]; montagem.tab[r][c] = v; };
  function tocarCasa(sq) {
    if (montagem.peca === 'x') casa(sq, '');
    else if (montagem.peca) casa(sq, casa(sq) === montagem.peca ? '' : montagem.peca);
    else if (montagem.sel && montagem.sel !== sq) { casa(sq, casa(montagem.sel)); casa(montagem.sel, ''); montagem.sel = null; }
    else montagem.sel = montagem.sel === sq || !casa(sq) ? null : sq;
    desenharMontagem();
  }

  // Arrastar: do tabuleiro (mover ou tirar) e da caixa de peças (colocar).
  let arr = null;   // { peca, de (casa ou null), x, y, id, solto, touch }
  const fantasma = document.createElement('img');
  fantasma.className = 'av-fantasma'; fantasma.alt = ''; fantasma.hidden = true;
  document.body.appendChild(fantasma);
  function sqDoPonto(x, y) {
    const cv = $('board-canvas'), r = cv.getBoundingClientRect();
    return BoardUI.xyToSq(x - r.left, y - r.top);
  }
  function moverFantasma(e) {
    const sz = BoardUI.sqSize() * (arr.touch ? 1.3 : 1);
    fantasma.style.width = fantasma.style.height = sz + 'px';
    fantasma.style.transform = `translate(${e.clientX - sz / 2}px,${e.clientY - sz / 2 - (arr.touch ? sz * 0.45 : 0)}px)`;
  }
  function comecar(e, peca, de) {
    arr = { peca, de, x: e.clientX, y: e.clientY, id: e.pointerId, solto: false, touch: e.pointerType !== 'mouse' };
  }
  addEventListener('pointermove', e => {
    if (!arr || e.pointerId !== arr.id) return;
    if (!arr.solto) {
      if (Math.hypot(e.clientX - arr.x, e.clientY - arr.y) < (arr.touch ? 6 : 4)) return;
      arr.solto = true;
      fantasma.src = BoardUI.pieceSrc(arr.peca);
      fantasma.hidden = false;
      if (arr.de) BoardUI.setDrag(arr.de);
    }
    e.preventDefault();
    moverFantasma(e);
    BoardUI.setHover(sqDoPonto(e.clientX, e.clientY));
  }, { passive: false });
  function soltar(e, cancelar) {
    if (!arr || e.pointerId !== arr.id) return;
    const a = arr; arr = null;
    fantasma.hidden = true;
    BoardUI.setHover(null);
    if (a.de) BoardUI.setDrag(null);
    if (!montagem) return;
    const sq = cancelar ? a.de : sqDoPonto(e.clientX, e.clientY);
    if (!a.solto) {                       // clique sem arrastar
      if (a.de) tocarCasa(a.de);
      else { montagem.peca = montagem.peca === a.peca ? '' : a.peca; montagem.sel = null; marcarModo(); desenharMontagem(); }
      return;
    }
    if (a.de) { if (sq !== a.de) { casa(a.de, ''); if (sq) casa(sq, a.peca); } }   // fora do tabuleiro: some
    else if (sq) casa(sq, a.peca);
    montagem.sel = null;
    desenharMontagem();
  }
  addEventListener('pointerup', e => soltar(e, false));
  addEventListener('pointercancel', e => soltar(e, true));

  function ligarMontagem() {
    const wrap = $('board-wrapper');
    // Na montagem, o toque no tabuleiro é daqui (o analisador não recebe).
    wrap.addEventListener('pointerdown', e => {
      if (!montagem || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const sq = sqDoPonto(e.clientX, e.clientY);
      e.stopPropagation(); e.preventDefault();
      if (!sq) return;
      if (!montagem.peca && casa(sq) && (!montagem.sel || montagem.sel === sq)) comecar(e, casa(sq), sq);
      else tocarCasa(sq);
    }, true);
    wrap.addEventListener('touchstart', e => { if (montagem && e.cancelable) e.preventDefault(); }, { capture: true, passive: false });
    addEventListener('keydown', e => { if (montagem && /^(Arrow|Home|End)/.test(e.key) && !e.target.closest('input,textarea,select')) e.stopPropagation(); }, true);

    const box = $('av-pecas');
    box.innerHTML = PECAS.map(p => `<button type="button" role="radio" aria-checked="false" data-peca="${p}" aria-label="${NOMES[p.toLowerCase()]} ${p === p.toUpperCase() ? 'branco' : 'preto'}"><img src="${BoardUI.pieceSrc(p)}" alt="" draggable="false"></button>`).join('') +
      '<button type="button" role="radio" aria-checked="false" data-peca="x" aria-label="Borracha" title="Borracha: toque nas peças para tirar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L13 19"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg></button>';
    box.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-peca]');
      if (!b || !montagem) return;
      e.preventDefault();
      if (b.dataset.peca === 'x') { montagem.peca = montagem.peca === 'x' ? '' : 'x'; montagem.sel = null; marcarModo(); return; }
      comecar(e, b.dataset.peca, null);
    });
    // Peças trocam de estilo (tabuleiro-cores.js): a caixa acompanha.
    addEventListener('gambyte:pecas', () => { for (const im of box.querySelectorAll('img')) im.src = BoardUI.pieceSrc(im.parentNode.dataset.peca); });

    for (const b of document.querySelectorAll('#side-aula [data-modo]')) b.addEventListener('click', () => { if (b.dataset.modo === 'montagem') entrarMontagem(); else sairMontagem(true); });
    for (const b of document.querySelectorAll('#av-montagem [data-vez]')) b.addEventListener('click', () => { if (!montagem) return; montagem.vez = b.dataset.vez; marcarModo(); agendar(); });
    $('av-vazio').onclick = () => { montagem.tab = tabuleiro8('8/8/8/8/8/8/8/8 w - - 0 1'); montagem.sel = null; desenharMontagem(); };
    $('av-inicial').onclick = () => { montagem.tab = tabuleiro8(INICIAL); montagem.vez = 'w'; montagem.sel = null; marcarModo(); desenharMontagem(); };
    $('av-cancelar').onclick = () => sairMontagem(false);
    $('av-usar').onclick = () => sairMontagem(true);
  }

  // ── Botões ────────────────────────────────────────────────────
  $('av-abrir').onclick = () => abrir(true);
  $('av-tab-x').addEventListener('click', e => { e.stopPropagation(); fechar(); });
  $('av-fechar').onclick = fechar;
  $('av-mexe').onchange = e => { mexe = e.target.value; enviarJa(); };
  $('av-motor').onchange = () => { lerSelo(); enviarJa(); };
  $('av-copiar').onclick = async () => {
    const url = $('av-link').value;
    if (navigator.share && matchMedia('(pointer:coarse)').matches) {
      try { await navigator.share({ title: 'Aula de xadrez ao vivo', text: 'Assista à aula no Gambyte:', url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); aviso('Link copiado. Mande para os alunos.'); }
    catch (e) { $('av-link').select(); document.execCommand('copy'); aviso('Link copiado.'); }
  };
  ligarMontagem();
  new MutationObserver(() => { if (canal && $('av-motor').checked) agendar(); })
    .observe($('eval-bar-white'), { attributes: true, attributeFilter: ['style'] });
  new MutationObserver(lerSelo).observe($('move-class-overlay'), { childList: true, attributes: true, attributeFilter: ['style'] });

  // Volta a abrir a sala depois do F5, ou ao chegar de /aula ("Abrir minha sala").
  let pedirAbrir = false;
  try { pedirAbrir = localStorage.getItem(ABERTA) === '1'; } catch (e) { /* sem armazenamento */ }
  if (new URLSearchParams(location.search).has('aula')) {
    setTimeout(() => abrir(true), 600);
  } else if (pedirAbrir) abrir(false);
})();
