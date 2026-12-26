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
   - Puzzle: um puzzle do banco (js/data/puzzles) vai para o tabuleiro de cada
     aluno, que resolve sozinho lá; aqui aparece quem acertou. Não mexe no
     rating de puzzles nem na sequência de ninguém.
   - Bot: quem ensina, ou um aluno escolhido, joga contra o bot (bot-engine.js)
     e os outros assistem. O cálculo é só neste aparelho. A partida tem o
     próprio estado, por cima do analisador (como a montagem): o motor, a seta
     e as peças fantasmas somem daqui e não vão para ninguém.
   Canais privados do Realtime: supabase/migrations/0009 e 0010. A sala com
   nome, senha e lista está na 0016 (salas.js); sem ela no banco, o canal é
   "aula:<código>" e a trava do Pro fica só aqui.
   Depende de: board-ui.js, arrow-system.js, free-play.js, pgn-parser.js,
   ui-controller.js, app.js (App.loadPosition), supabase-config.js, salas.js.
   ============================================================== */
(function () {
  const $ = id => document.getElementById(id);
  if (!$('side-aula') || typeof supabaseClient === 'undefined') return;
  const R = FreePlay.regras;
  const INICIAL = PGNParser.INITIAL_FEN;
  const ABERTA = 'gambyte_aula_aberta', NOME_SALA = 'gambyte_aula_sala';
  const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

  let canal = null, mesa = null, sala = null, nome = '', noBanco = false, abrindo = false;   // sala: { codigo, token, nome }
  let montagem = null;            // { tab: 8x8, vez, peca, sel }
  let quadro = { pos: '', de: null, para: null, sel: null, dots: [], anim: null };
  let ultimo = null;              // último desenho do analisador (para voltar da montagem)
  let cofre = null, nomes = {}, abertos = {};   // nomes que os alunos mandaram cifrados: só este aparelho abre
  let mexe = 'prof', alunos = {}, selo = null, meu = false;
  let modo = 'partida';           // 'partida', 'puzzle' ou 'bot' (a montagem tem o próprio estado)
  let bot = null;                 // a partida contra o bot (ver comecarBot)
  let puz = null;                 // { pid, fen, sol, fase: 'tentar' | 'solucao', res: { aluno: { nome, ok, erros } } }
  // Seta e avaliação: quem ensina esconde pelo botão do olho (fica lembrado) ou no puzzle.
  let ajuda = true;
  try { ajuda = localStorage.getItem('gambyte_aula_ajuda') !== '0'; } catch (e) { /* sem armazenamento */ }
  let escondida = false;
  const querida = { setEngineArrow: [null, null], setAltArrows: [[]] };  // o que o motor quer desenhar
  const pintar = {};                                                     // as funções que desenham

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
    if ((montagem || bot) && !meu) return; // na montagem e no bot, o analisador não desenha por cima
    orig.render.apply(BoardUI, arguments);
    registrar(board, de, para, sel, dots, null);
  };
  BoardUI.renderWithAnim = function (board, de, para, sel, dots, opts) {
    opts = opts || {};
    const hlDe = 'hlFrom' in opts ? opts.hlFrom : de, hlPara = 'hlTo' in opts ? opts.hlTo : para;
    if (!meu) ultimo = [board, hlDe, hlPara, sel, dots];
    if ((montagem || bot) && !meu) return;
    orig.anim.apply(BoardUI, arguments);
    registrar(board, hlDe, hlPara, sel, dots, board && de && para ? { de, para, rev: !!opts.reverso, sem: !!opts.semMover } : null);
  };
  BoardUI.setFlipped = function (v) { orig.flip.call(BoardUI, v); if (montagem) desenharMontagem(); else if (bot) desenharBot(); agendar(); };
  for (const f of ['setEngineArrow', 'setAltArrows', 'setShowEngine']) {
    const o = pintar[f] = ArrowSystem[f];
    ArrowSystem[f] = function () {
      if (f !== 'setShowEngine') {
        if (bot && !meu) { bot[f] = arguments; return; }   // as setas da análise voltam ao sair do bot
        querida[f] = arguments;
        if (escondida) return;
      }
      const r = o.apply(ArrowSystem, arguments); agendar(500); return r;
    };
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
  // Os alunos recebem a seta mesmo quando quem ensina a esconde na própria tela.
  function setaDoMotor() {
    if (!escondida) return ArrowSystem.getEngine();
    const [from, to] = querida.setEngineArrow;
    return from && to ? { from, to } : null;
  }
  function pacote() {
    // Puzzle no ar: o tabuleiro daqui não vai, só o puzzle (quem ensina pode testar sem entregar nada).
    if (puz && puz.fase === 'tentar') return {
      pos: puz.fen.split(' ')[0], fen: puz.fen, setas: [], marcas: [], virado: !puz.brancas, ini: puz.fen, lances: [], i: 0,
      mexe: 'prof', nome, puz: { pid: puz.pid, fen: puz.fen, sol: puz.sol }
    };
    if (bot) return {
      pos: quadro.pos, de: quadro.de, para: quadro.para, sel: quadro.sel, dots: quadro.dots, anim: quadro.anim, fen: bot.fen,
      setas: ArrowSystem.getManual().setas, marcas: ArrowSystem.getManual().marcas, virado: BoardUI.isFlipped(),
      ini: INICIAL, lances: bot.sans, i: bot.sans.length, motor: verMotor() ? setaDoMotor() : null, aval: verMotor() ? avaliacao() : null,
      mexe: vezDaPessoa() ? bot.quem : 'prof', nome, botDe: bot.quem, bot: textoBot(bot.quem === 'prof' || !alunos[bot.quem] ? undefined : 'Um aluno')
    };
    const L = montagem ? { ini: INICIAL, sans: [], i: 0 } : UIController.lancesAtuais();
    const m = ArrowSystem.getManual();
    const motor = verMotor();
    return {
      pos: quadro.pos, de: quadro.de, para: quadro.para, sel: quadro.sel, dots: quadro.dots, anim: quadro.anim,
      fen: montagem ? fenDe(montagem.tab, montagem.vez) : UIController.fenAtual(),
      setas: m.setas, marcas: m.marcas, virado: BoardUI.isFlipped(),
      ini: L.ini, lances: L.sans.slice(0, 600), i: L.i,
      motor: motor ? setaDoMotor() : null, aval: motor ? avaliacao() : null, selo: motor ? selo : null,
      mexe: montagem ? 'prof' : mexe, montando: !!montagem, nome, titulo: montagem ? '' : tituloDaPartida()
    };
  }
  // Cada envio conta uma mensagem por pessoa na sala: sem ninguém, não manda;
  // igual ao último, também não (a não ser para quem acabou de entrar).
  function tituloDaPartida() {
    const h = (UIController.partida() || {}).headers || {}, n = t => (/^\W*$|^(Brancas|Pretas)$/.test(t || '') ? '' : String(t).slice(0, 30));
    return n(h.White) && n(h.Black) ? n(h.White) + ' × ' + n(h.Black) : '';
  }
  let mandado = '', paraNovo = false, quando = 0;
  function enviarJa() {
    clearTimeout(timer); timer = 0;
    if (!canal || !quadro.pos || (!paraNovo && !Object.keys(alunos).length)) return;
    const p = { ...pacote(), cifra: cofre.chave }, igual = JSON.stringify({ ...p, anim: null });
    quadro.anim = null;                    // a animação vai uma vez só
    if (igual === mandado && !paraNovo) return;
    mandado = igual; paraNovo = false;
    canal.send({ type: 'broadcast', event: 'quadro', payload: p });
  }
  // espera: 70 ms junta os desenhos de um lance; o motor, que muda sem parar, espera mais.
  function agendar(espera) {
    if (!canal) return;
    const fim = Date.now() + (typeof espera === 'number' ? espera : 70);
    if (timer && quando <= fim) return;
    clearTimeout(timer);
    quando = fim;
    timer = setTimeout(enviarJa, fim - Date.now());
  }

  // ── Abrir e fechar a sala ────────────────────────────────────
  let vivo = { estado: 'conectando', texto: 'Conectando…' };
  function mostrarVivo(estado, texto) { vivo = { estado, texto }; mostrarTopo(); }
  // O topo da aula: a sala e, em uma frase, de quem é a vez de mexer.
  function mostrarTopo() {
    if (!canal && !abrindo && !sala) return;
    const n = Object.keys(alunos).length;
    const meuDeNovo = f => () => { f(); enviarJa(); contar(); };
    let vez;
    if (vivo.estado === 'erro') vez = { txt: 'Sem conexão: os alunos não veem o que você faz. Voltando sozinho…', tom: 'erro' };
    else if (vivo.estado !== 'vivo') vez = { txt: vivo.texto };
    else if (montagem) vez = { txt: n ? 'Montando: os alunos veem você montar' : 'Montando uma posição' };
    else if (modo === 'puzzle') {
      const certos = puz ? Object.keys(puz.res).filter(k => alunos[k] && puz.res[k].ok).length : 0;
      vez = !puz ? { txt: 'Escolha um puzzle para a turma' } : puz.fase === 'solucao' ? { txt: 'Mostrando a solução' }
        : { txt: n ? `Puzzle no ar: ${certos} de ${n} ${certos === 1 ? 'acertou' : 'acertaram'}` : 'Puzzle no ar', tom: n && certos === n ? 'certo' : 'aluno' };
    } else if (modo === 'bot') vez = bot ? { txt: textoBot(), tom: vezDaPessoa() ? (bot.quem === 'prof' ? 'eu' : 'aluno') : '' } : { txt: 'Escolha quem joga contra o bot' };
    else if (mexe === 'todos') vez = { txt: 'Todos podem mexer', tom: 'aluno', bt: ['Só eu', meuDeNovo(() => { mexe = 'prof'; })] };
    else if (mexe !== 'prof') vez = { txt: 'Vez de ' + (alunos[mexe] || 'um aluno'), tom: 'aluno', bt: ['Tirar a vez', meuDeNovo(() => { mexe = 'prof'; })] };
    else vez = { txt: 'Só você mexe' };
    Salas.topo({ nome: sala && sala.nome, estado: vivo.estado === 'vivo' ? Salas.alunos(n) : '', vez, sair, convidar: canal ? convidar : null });
  }
  function convidar() { if (celular.matches) abrirFolha('alunos'); abrirConvite(true); }
  function abrirConvite(sim) { $('av-convite').hidden = !sim; $('av-convidar').setAttribute('aria-expanded', String(sim)); $('av-convidar').textContent = sim ? 'Fechar convite' : 'Convidar'; }
  // No celular, Partida, Puzzle, Bot e Alunos abrem por cima do tabuleiro (css/aula-vivo.css).
  // Olhar um painel não muda a sala: o que está no tabuleiro só muda quando se
  // escolhe algo nele. O Voltar do Android fecha pelo "Fechar" (menu.js).
  const celular = matchMedia('(max-width:760px)');
  const TITULOS = { partida: 'Partida', puzzle: 'Puzzle', bot: 'Jogar contra o bot', alunos: 'Alunos', abrir: 'Abrir uma partida' };
  let folha = '';     // '', 'partida', 'puzzle', 'bot', 'alunos' ou 'abrir' (a busca de partida)
  const vendo = () => (folha === 'partida' || folha === 'puzzle' || folha === 'bot' ? folha : modo);
  function abrirFolha(q) {
    if (q === folha) return;
    folha = q;
    const c = $('av-corpo');
    c.classList.toggle('aberta', !!q);
    c.classList.toggle('ver-gente', q === 'alunos');
    c.classList.toggle('av-abrindo', q === 'abrir');
    $('av-ver-gente').setAttribute('aria-pressed', String(q === 'alunos'));
    $('av-folha-t').textContent = TITULOS[q] || '';
    document.querySelector('.av-cols').scrollTop = 0;
    trazer(q === 'abrir');
    marcarPaineis();
  }
  function irParaSala() { $('side-tab-aula').click(); }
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
  // nova: a sala que o lobby acabou de criar. Sem ela, volta para a que já
  // estava aberta no banco ou, se não há nenhuma, mostra a tela das salas.
  async function abrir(rolar, nova) {
    if (canal) { irParaSala(rolar); return; }
    if (abrindo) return;
    abrindo = true;
    try { await abrirMesmo(rolar, nova); } finally { abrindo = false; if (!canal && !esperando) { sala = null; mostrarCorpo(false); } }
  }
  let esperando = 0;
  async function abrirMesmo(rolar, nova) {
    let s = null;
    try { s = (await supabaseClient.auth.getSession()).data.session; } catch (e) { /* sem sessão */ }
    if (!s) { esquecer(); if (rolar) irParaSala(true); lobby.erro(lobby.ERROS.conta); return; }
    const r = nova || await Salas.api('sala_minha');
    noBanco = !(r && r.falta);
    if (r && r.ok) sala = r;
    else if (r && r.erro && !rolar) { mostrarVivo('erro', ''); esperando = setTimeout(() => { esperando = 0; abrir(false); }, 5000); return; }   // F5 sem rede: a tela fica e tenta de novo
    else if (r && r.erro) { if (rolar) irParaSala(true); lobby.erro(lobby.ERROS.rede); return; }
    else if (noBanco) { esquecer(); if (rolar) { irParaSala(true); lobby.pedirForm(); } return; }
    else {
      // Banco ainda sem a lista de salas: dar aula é do Pro, conferido aqui.
      if (!(await ehPro())) { esquecer(); if (rolar) irParaSala(true); lobby.erro(lobby.ERROS.pro); return; }
      sala = { codigo: s.user.id.slice(0, 8), token: s.user.id.slice(0, 8), nome: '' };
    }
    let cache = null;
    try { cache = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null'); } catch (e) { /* sem armazenamento */ }
    nome = sala.professor || String((cache && cache.nome) || (s.user.user_metadata && s.user.user_metadata.name) || '').trim().slice(0, 40);
    if (!noBanco) sala.nome = nome ? 'Sala de ' + nome : 'Sua sala';
    mandado = ''; nomes = {}; abertos = {};
    cofre = await Salas.cofre();
    supabaseClient.realtime.setAuth(s.access_token);
    canal = supabaseClient.channel('aula:' + sala.token, { config: { private: true, broadcast: { self: false }, presence: { key: 'prof' } } });
    canal.on('presence', { event: 'sync' }, contar);
    canal.on('presence', { event: 'join' }, ({ key }) => { if (key !== 'prof') { paraNovo = true; agendar(300); } });
    canal.subscribe(async st => {
      if (st === 'SUBSCRIBED') { await canal.track({ papel: 'prof', nome }); contar(); paraNovo = true; enviarJa(); bater(); }
      else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') mostrarVivo('erro', 'Sem conexão. Tentando de novo…');
    });
    mesa = supabaseClient.channel('aula:' + sala.token + ':mesa', { config: { private: true } });
    mesa.on('broadcast', { event: 'lance' }, ({ payload }) => assinado(payload, p => `${sala.token}|${p.uci}|${p.fen}`, pedido));
    mesa.on('broadcast', { event: 'puzzle' }, ({ payload }) => assinado(payload, p => `${sala.token}|${p.pid}|${p.ok}|${p.erros}`, resposta));
    mesa.subscribe();
    try { localStorage.setItem(ABERTA, '1'); localStorage.setItem(NOME_SALA, sala.nome); } catch (e) { /* sem armazenamento */ }
    $('av-link').value = location.origin + '/aula?sala=' + sala.codigo;
    $('av-cod').textContent = sala.codigo;
    $('av-quem-ve').textContent = !noBanco ? '' : (sala.publica ? 'A aula aparece na lista para todos' : 'Só entra quem tem o código ou o link') + (sala.senha ? ', e precisa da senha.' : '.');
    irParaSala();
    mostrarCorpo(true);
    abrirConvite(true); convidou = false;
    mostrarVivo('conectando', 'Conectando…');
    // A posição que está no tabuleiro agora vai para quem entrar.
    if (ultimo) registrar(ultimo[0], ultimo[1], ultimo[2], ultimo[3], ultimo[4], null);
  }
  // Entra e sai da tela de aula. A lista de lances vai para o painel da aula e volta.
  let convidou = false;      // o convite fecha sozinho quando chega o primeiro aluno
  const lances = document.querySelector('.moves-section'), marca = document.createComment('lances');
  function mostrarCorpo(sim) {
    $('av-corpo').hidden = !sim; $('av-lobby').hidden = sim;
    $('side-tab-aula').classList.toggle('na-sala', sim);
    if (!sim) Salas.topo(null);
    if (sim && !marca.isConnected) { lances.replaceWith(marca); $('av-lances-aqui').append(lances); }
    if (!sim && marca.isConnected) marca.replaceWith(lances);
    const raiz = document.documentElement;
    if (raiz.classList.contains('em-aula') !== sim || sim) {
      raiz.classList.toggle('em-aula', sim);
      trazer(false); abrirFolha(''); desenhar(false);
      if ($('board-canvas').width) UIController.resizeBoard();
      dispatchEvent(new Event('resize'));
      if (sim) { scrollTo(0, 0); const r = document.querySelector('.ta-rolo'); if (r) r.scrollTop = 0; }
    }
    aplicarAjuda();
  }
  function trazer(sim) { document.body.classList.toggle('av-trazendo', sim); $('av-trazer').setAttribute('aria-expanded', String(sim)); if (sim) $('hero-input').focus({ preventScroll: true }); }

  // Desenhar: com o botão ligado, arrastar faz seta e tocar marca a casa (no celular não há botão direito).
  let desenhando = false, traco = null;
  function desenhar(sim) { desenhando = sim; traco = null; $('av-desenhar').setAttribute('aria-pressed', String(sim)); document.body.classList.toggle('av-desenhando', sim); }
  function tracar(ate, fim) {
    const { setas, marcas } = traco.antes, de = traco.de;
    const troca = (l, igual, x) => (l.some(igual) ? l.filter(y => !igual(y)) : [...l, x]);
    if (ate && ate !== de) ArrowSystem.setManual(fim ? troca(setas, a => a.from === de && a.to === ate, { from: de, to: ate }) : [...setas, { from: de, to: ate }], marcas);
    else ArrowSystem.setManual(setas, fim && ate ? troca(marcas, m => m.sq === de, { sq: de }) : marcas);
    if (fim) agendar();
  }
  function esquecer() { try { localStorage.removeItem(ABERTA); localStorage.removeItem(NOME_SALA); } catch (e) { /* sem armazenamento */ } }
  function sair() {
    if (!canal) { clearTimeout(esperando); esperando = 0; sala = null; esquecer(); mostrarCorpo(false); return; }
    const n = Object.keys(alunos).length;
    if (n && !confirm(`Encerrar a aula para ${Salas.alunos(n)}?`)) return;
    fechar();
  }
  function fechar() {
    if (montagem) sairMontagem(false);
    sairModo();
    for (const c of [canal, mesa]) if (c) supabaseClient.removeChannel(c);
    canal = mesa = sala = null;
    mexe = 'prof'; alunos = {};
    esquecer();
    if (noBanco) Salas.api('sala_fechar').then(lobby.carregar);
    mostrarCorpo(false);
    preencherAlunos();
  }
  // Sinal de vida para a lista: a cada minuto e ao voltar para a aba. Sem ele
  // por 3 minutos, a sala some da lista sozinha.
  function bater() {
    if (canal && noBanco) Salas.api('sala_bater', { p_pessoas: Object.keys(alunos).length, p_fazendo: bot ? 'bot' : puz ? 'puzzle' : 'partida' });
  }
  setInterval(bater, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) bater(); });

  function contar() {
    if (!canal) return;
    abrirNomes(canal.presenceState());
    alunos = Salas.presentes(canal.presenceState(), nomes);
    const n = Object.keys(alunos).length;
    if (mexe !== 'prof' && mexe !== 'todos' && !alunos[mexe]) { aviso('Quem estava com a vez saiu. O tabuleiro voltou para você.'); mexe = 'prof'; agendar(); }
    if (n && !convidou) { convidou = true; abrirConvite(false); }
    desenharPuzzle();
    preencherBot();
    mostrarVivo('vivo', '');
    preencherAlunos();
  }
  // Abre os nomes novos. Só vale o que o dono daquele id assinou.
  async function abrirNomes(st) {
    const este = canal;
    for (const id of Object.keys(st)) for (const p of id === 'prof' ? [] : st[id].slice(0, 5)) {
      if (!p || typeof p.nome !== 'string' || p.nome.length > 400 || !p.ass || abertos[id] === p.nome) continue;
      if (!await Salas.assinou([p], id, `${sala && sala.token}|nome|${p.nome}`, p.ass) || canal !== este) continue;
      abertos[id] = p.nome;
      try { nomes[id] = await cofre.abrir(p.nome); } catch (e) { continue; }
      if (canal === este) contar();
    }
  }
  // Cada aluno numa linha, com o que dá para fazer com ele agora.
  function preencherAlunos() {
    const ids = Object.keys(alunos), livre = modo === 'partida' && !montagem;
    $('av-gente-t').textContent = ids.length ? `Na sala (${ids.length})` : 'Na sala';
    $('av-ver-gente').lastChild.textContent = ids.length ? `Alunos ${ids.length}` : 'Alunos';
    $('av-todos').checked = mexe === 'todos';
    $('av-bl-mexe').hidden = !livre || !ids.length;
    const passar = k => () => { mexe = mexe === k ? 'prof' : k; enviarJa(); mostrarTopo(); preencherAlunos(); abrirFolha(''); };
    Salas.gente($('av-alunos'), ids.map(k => {
      const x = { id: k, nome: alunos[k] }, r = puz && puz.res[k];
      if (puz) {
        const e = r ? r.erros : 0;
        x.sub = r && r.ok ? (e ? `acertou depois de ${e} ${e === 1 ? 'erro' : 'erros'}` : 'acertou de primeira') : e ? 'errou, ainda tentando' : 'pensando';
        x.tom = r && r.ok ? 'certo' : '';
      } else if (bot) { if (bot.quem === k) { x.sub = 'jogando contra o bot'; x.tom = 'vez'; } }
      else if (livre && mexe !== 'todos') { x.tom = mexe === k ? 'vez' : ''; x.bt = [mexe === k ? 'Tirar a vez' : 'Dar a vez', passar(k)]; }
      return x;
    }));
  }

  // Só segue o que foi assinado por quem diz que mandou (Salas.identidade).
  async function assinado(p, texto, f) {
    if (!canal || !p || typeof p.id !== 'string' || !alunos[p.id]) return;
    if (await Salas.assinou(canal.presenceState()[p.id], p.id, texto(p), p.ass) && canal) f(p);
  }
  // Lance pedido por um aluno: só se ele estiver liberado, na mesma posição e legal.
  function pedido(p) {
    if (!p || typeof p.id !== 'string' || !UCI.test(p.uci || '') || montagem || puz) return;
    if (bot) { if (p.id === bot.quem && alunos[p.id] && p.fen === bot.fen && vezDaPessoa()) jogarBot(p.uci, true); return; }
    if (!(mexe === 'todos' || mexe === p.id) || !alunos[p.id]) return;
    const fen = UIController.fenAtual();
    if (p.fen !== fen) return;
    const de = p.uci.slice(0, 2), para = p.uci.slice(2, 4);
    if (!R.alvos(fen, de).includes(para)) return;
    UIController.jogarLance(de, para, p.uci[4]);
  }

  // ── Puzzle na sala ────────────────────────────────────────────
  const vistos = new Set();
  let sorteando = false, nPuz = 0, tocando = 0;
  async function sortear() {
    const tema = $('av-pz-tema').value, alvo = +$('av-pz-nivel').value;
    // o rating pedido (um arquivo por centena); se o tema não tiver ali, o mais perto
    const faixas = Array.from({ length: 26 }, (_, i) => i + 4).sort((a, b) => Math.abs(a - alvo) - Math.abs(b - alvo));
    let repetido = null;
    for (const fx of faixas) {
      const r = await fetch(`/js/data/puzzles/f${fx}.json`);
      if (!r.ok) throw new Error('f' + fx);
      const l = (await r.json()).filter(p => !tema || p[4].split(' ').includes(tema));
      const novos = l.filter(p => !vistos.has(p[0]));
      if (novos.length) return novos[Math.floor(Math.random() * novos.length)];
      repetido = repetido || l[0];
    }
    return repetido;
  }
  async function porPuzzle() {
    if (sorteando) return;
    sorteando = true;
    let p = null;
    try { p = await sortear(); } catch (e) { /* sem rede */ }
    sorteando = false;
    if (!canal || vendo() !== 'puzzle') return;     // fechou o painel enquanto sorteava
    if (!p) { aviso('Não deu para abrir o puzzle. Tente de novo.'); return; }
    vistos.add(p[0]);
    usarModo('puzzle');
    puz = { pid: p[0] + '-' + Date.now().toString(36) + (++nPuz), fen: p[1], sol: p[2].split(' '), nota: p[3], brancas: p[1].split(' ')[1] === 'b', fase: 'tentar', res: {} };
    App.loadPosition(puz.fen, puz.brancas);
    tocar(1, 700);
    desenharPuzzle(); enviarJa(); bater();
    abrirFolha('');
  }
  // Joga os n primeiros lances do puzzle no tabuleiro daqui.
  function tocar(n, ms) {
    clearTimeout(tocando);
    const este = puz;
    let k = 0;
    const um = () => {
      if (puz !== este || k >= n) return;
      const u = puz.sol[k++];
      UIController.jogarLance(u.slice(0, 2), u.slice(2, 4), u[4] || 'q');
      tocando = setTimeout(um, 1100);
    };
    tocando = setTimeout(um, ms);
  }
  function mostrarSolucao() {
    if (!puz) return;
    puz.fase = 'solucao';
    App.loadPosition(puz.fen, puz.brancas);      // os alunos voltam a ver este tabuleiro
    tocar(puz.sol.length, 700);
    desenharPuzzle(); enviarJa();
    abrirFolha('');
  }
  // Larga o puzzle ou a partida contra o bot e volta ao tabuleiro da análise.
  function sairModo() {
    clearTimeout(tocando);
    if (modo === 'partida') return;
    modo = 'partida'; puz = null;
    largarBot();
    marcarModo(); desenharPuzzle(); agendar(); bater();
  }
  // Um aluno avisou que errou ou acertou.
  function resposta(p) {
    if (!puz || !p || typeof p.id !== 'string' || p.pid !== puz.pid || !alunos[p.id]) return;
    const r = puz.res[p.id] || { ok: false };
    puz.res[p.id] = { nome: alunos[p.id], ok: r.ok || p.ok === true, erros: r.ok ? r.erros : Math.max(0, Math.min(99, p.erros | 0)) };
    desenharPuzzle();
  }
  // Quem olha esta tela não vê seta nem avaliação: no puzzle (enquanto a turma pensa) ou pelo botão.
  function aplicarAjuda() {
    const naSala = !$('av-corpo').hidden;
    const pensando = !!puz && puz.fase === 'tentar' && $('av-pz-esconde').checked;
    document.body.classList.toggle('av-pensar', pensando);
    document.body.classList.toggle('av-sem-ajuda', naSala && !ajuda);
    $('av-ajuda').setAttribute('aria-pressed', String(ajuda));
    const sim = pensando || (naSala && !ajuda);
    if (sim === escondida) return;
    escondida = sim;
    pintar.setEngineArrow.apply(ArrowSystem, sim ? [null, null] : querida.setEngineArrow);
    pintar.setAltArrows.apply(ArrowSystem, sim ? [[]] : querida.setAltArrows);
    if (!sim && !bot && FreePlay.isActive()) FreePlay.reavaliar();
    agendar();
  }
  function desenharPuzzle() {
    mostrarTopo(); preencherAlunos(); aplicarAjuda();
    $('av-pz-no').hidden = !puz;
    $('av-pz-por').textContent = puz ? 'Outro puzzle' : 'Pôr no tabuleiro de todos';
    $('av-pz-por').className = puz ? 'btn-secondary' : 'btn-primary';
    if (!puz) return;
    $('av-pz-sol').disabled = puz.fase !== 'tentar';
    $('av-pz-placar').textContent = (puz.brancas ? 'Brancas jogam' : 'Pretas jogam') + ` · rating ${puz.nota}`;
  }

  // ── Bot na sala ───────────────────────────────────────────────
  const outra = c => (c === 'w' ? 'b' : 'w');
  const vezDaPessoa = () => !!bot && !bot.fim && bot.fen.split(' ')[1] === bot.cor;
  const nomeDe = id => (id === 'prof' ? nome || 'Quem ensina' : alunos[id] || '');
  function comecarBot() {
    if (!canal || bot) return;
    usarModo('bot');
    const fant = $('btn-fantasmas');
    if (fant && fant.getAttribute('aria-pressed') === 'true') fant.click();
    ArrowSystem.clearManual();
    LiveEngine.parar();                       // a busca do tabuleiro da análise não pinta por cima
    const antes = querida.setEngineArrow;
    ArrowSystem.setEngineArrow(null, null); ArrowSystem.setAltArrows([]);
    EvalBar.update(0, false, 0);
    bot = { fen: INICIAL, fens: [INICIAL], lances: [], sans: [], nivel: +$('av-bot-nivel').value, cor: $('av-bot-cor').value, quem: $('av-bot-quem').value,
      de: null, para: null, sel: null, dots: [], fim: '', resultado: '*', virado: BoardUI.isFlipped(), setEngineArrow: antes, setAltArrows: [[]] };
    telaDoBot(true);
    BoardUI.setFlipped(bot.cor === 'b');
    preencherBot(); enviarJa(); bater();
    abrirFolha('');
    ajudarNoBot();
    if (!vezDaPessoa()) lanceDoBot();
  }
  // O que é da análise (avaliação, linha do motor, passar lances) some durante a partida.
  function telaDoBot(sim) {
    document.body.classList.toggle('av-bot', sim);
    for (const el of [$('nav-start').parentNode, $('lance-digitado')]) el.inert = sim;
  }
  // Ajuda durante a partida: uma busca curta na vez de quem joga, cancelada no lance, para o bot não esperar.
  const GRUPO_AJUDA = 'sala-ajuda';
  function escreverLinha(nota, lances, prof) {
    for (const [id, t] of [['free-play-eval', nota], ['live-line', lances], ['live-depth', prof]]) if ($(id)) $(id).textContent = t;
    if ($('free-play-eval')) $('free-play-eval').classList.toggle('neg', nota.startsWith('−'));
  }
  function ajudarNoBot() {
    StockfishManager.cancelar(GRUPO_AJUDA);
    if (!bot) return;
    meu = true;
    try { ArrowSystem.setEngineArrow(null, null); } finally { meu = false; }
    escreverLinha('', '', '');
    if (bot.fim || !vezDaPessoa() || !(ajuda || $('av-motor').checked)) return;
    const este = bot, fen = bot.fen, sinal = fen.split(' ')[1] === 'w' ? 1 : -1;
    StockfishManager.analyzePosition(INICIAL, 18, 1, bot.lances.slice(), r => {
      if (bot !== este || bot.fen !== fen || !r.bestMove) return;
      meu = true;
      try { EngineSuggestion.updateArrow(r.bestMove); } finally { meu = false; }
      const cp = sinal * r.eval, mate = r.mateN ? sinal * r.mateN : 0;
      EvalBar.update(cp, !!mate, mate);
      escreverLinha((cp > 0 ? '+' : cp < 0 ? '−' : '') + (mate ? 'M' + Math.abs(mate) : (Math.abs(cp) / 100).toFixed(2).replace('.', ',')),
        LiveEngine.linhaSAN(fen, r.pv), 'prof. ' + r.depth);
      agendar(500);
    }, { movetime: 2500, grupo: GRUPO_AJUDA });
  }
  function largarBot() {
    if (!bot) return;
    StockfishManager.cancelar(GRUPO_AJUDA);
    const b = bot;
    bot = null;
    telaDoBot(false);
    ArrowSystem.clearManual();
    BoardUI.setFlipped(b.virado);
    for (const f of ['setEngineArrow', 'setAltArrows']) ArrowSystem[f].apply(ArrowSystem, b[f]);
    if (ultimo) BoardUI.render.apply(BoardUI, ultimo.slice(0, 5));
    if (FreePlay.isActive()) FreePlay.reavaliar();      // as setas do motor voltam
    else UIController.irPara(UIController.lancesAtuais().i - 1, true);   // barra e linha voltam ao lance mostrado
    preencherBot();
  }
  function desenharBot(anim) {
    const b = tabuleiro8(bot.fen);
    meu = true;
    try {
      if (anim) BoardUI.renderWithAnim(b, bot.de, bot.para, null, [], {});
      else BoardUI.render(b, bot.de, bot.para, bot.sel, bot.dots);
    } finally { meu = false; }
  }
  function jogarBot(uci, anima) {
    const legais = R.lancesLegais(bot.fen);
    if (!legais.includes(uci)) uci += 'q';                 // promoção sem peça dita: dama
    if (!legais.includes(uci)) return false;
    const st = PGNParser.fenToBoard(bot.fen);
    bot.sans.push(PGNParser.uciToSan(st, uci) || uci);
    bot.lances.push(uci);
    bot.fen = PGNParser.boardToFen(PGNParser.applyMoveUCI(st, uci));
    bot.fens.push(bot.fen);
    bot.de = uci.slice(0, 2); bot.para = uci.slice(2, 4); bot.sel = null; bot.dots = [];
    const f = R.status(bot.fen, bot.fens);
    if (f) {
      const venceu = f.type === 'checkmate' ? (f.winner === 'white' ? 'w' : 'b') : null;
      bot.resultado = !venceu ? '1/2-1/2' : venceu === 'w' ? '1-0' : '0-1';
      bot.fim = venceu ? `Xeque-mate: ${venceu === bot.cor ? (bot.quem === 'prof' ? nomeDe('prof') : 'o aluno') : 'o bot'} venceu.` : R.rotulo(f) + '.';
    }
    ArrowSystem.clearManual();
    desenharBot(anima);
    preencherBot(); enviarJa();
    ajudarNoBot();                 // antes do bot pensar: larga a busca da ajuda
    if (!bot.fim && !vezDaPessoa()) lanceDoBot();
    return true;
  }
  async function lanceDoBot() {
    const este = bot, t0 = Date.now();
    let r = null;
    // Se o motor não responder, um lance legal qualquer: a partida não trava.
    try { r = await Promise.race([BotEngine.escolher({ inicio: INICIAL, lances: este.lances.slice(), nivel: este.nivel }), new Promise(ok => setTimeout(ok, 20000))]); } catch (e) { console.warn('[Aula] bot', e); }
    await new Promise(ok => setTimeout(ok, Math.max(0, 600 + Math.random() * 900 - (Date.now() - t0))));
    if (bot !== este) return;
    const legais = R.lancesLegais(este.fen);
    jogarBot(r && legais.includes(r.uci) ? r.uci : legais[Math.floor(Math.random() * legais.length)], true);
  }
  // A frase que todos veem: quem joga e de quem é a vez.
  // n: para os alunos vai "Um aluno" no lugar do nome.
  function textoBot(n = nomeDe(bot.quem)) {
    if (bot.fim) return bot.fim;
    const quem = `${n || 'O aluno'} contra o bot ${bot.nivel}`;
    return !n ? 'Quem jogava contra o bot saiu da sala. A partida espera.' : vezDaPessoa() ? `${quem}. Vez ${n === 'Um aluno' ? 'do aluno' : 'de ' + n}.` : `${quem}. O bot está pensando.`;
  }
  function preencherBot() {
    const sel = $('av-bot-quem'), era = bot ? bot.quem : sel.value || 'prof';
    sel.textContent = '';
    const op = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); };
    op('prof', 'Eu');
    for (const [k, n] of Object.entries(alunos)) op(k, n);
    if (era !== 'prof' && !alunos[era] && bot) op(era, 'Saiu da sala');
    sel.value = era;
    if (!sel.value) sel.value = 'prof';
    mostrarTopo(); preencherAlunos();
    $('av-bot-antes').hidden = !!bot;
    $('av-bot-ja').hidden = !bot;
    if (!bot) return;
    const t = textoBot() + (!nomeDe(bot.quem) && !bot.fim ? ' Escolha acima quem continua.' : '');
    if ($('av-bot-txt').textContent !== t) $('av-bot-txt').textContent = t;
    $('av-bot-sair').textContent = bot.fim ? 'Nova partida' : 'Encerrar a partida';
    $('av-bot-analisar').hidden = !bot.fim;
    agendar();
  }
  function analisarBot() {
    const b = bot, h = (k, v) => `[${k} "${v}"]`, eu = (b.quem === 'prof' ? nomeDe('prof') : 'Aluno').replace(/["\\\[\]]/g, ''), nb = 'Bot ' + b.nivel;
    const txt = b.sans.map((s, i) => (i % 2 ? '' : i / 2 + 1 + '. ') + s).join(' ');
    const pgn = [h('Event', 'Sala de aula'), h('White', b.cor === 'w' ? eu : nb), h('Black', b.cor === 'w' ? nb : eu), h('Result', b.resultado), '', txt + ' ' + b.resultado].join('\n');
    sairModo(); abrirFolha('');
    $('pgn-input').value = pgn;
    App.run();
  }
  // O toque no tabuleiro quando é quem ensina que joga.
  function tocarBot(e, sq) {
    if (bot.quem !== 'prof' || !vezDaPessoa() || !sq) return;
    if (bot.sel && lanceMeu(bot.sel, sq, true)) return;
    const alvos = R.alvos(bot.fen, sq), ja = bot.sel === sq;
    bot.sel = alvos.length ? sq : null; bot.dots = alvos;
    desenharBot();
    if (bot.sel) { comecar(e, tabuleiro8(bot.fen)[8 - +sq[1]][sq.charCodeAt(0) - 97], sq); arr.ja = ja; }
  }
  function lanceMeu(de, para, anima) {
    const d = Salas.destino(bot.fen, de, para);
    if (!d) return false;
    const peca = tabuleiro8(bot.fen)[8 - +de[1]][de.charCodeAt(0) - 97], este = bot, fen = bot.fen;
    if (/p/i.test(peca) && /[18]/.test(d[1]) && window.Promocao) {
      Promocao.escolher({ casa: BoardUI.casaRect(d), tabuleiro: $('board-canvas').getBoundingClientRect(), branca: peca === 'P', src: BoardUI.pieceSrc })
        .then(p => { if (bot !== este || bot.fen !== fen) return; if (p) jogarBot(de + d + p, anima); else { bot.sel = null; bot.dots = []; desenharBot(); } });
    } else jogarBot(de + d, anima);
    return true;
  }

  // ── Modo montagem ─────────────────────────────────────────────
  const PECAS = ['K', 'Q', 'R', 'B', 'N', 'P', 'k', 'q', 'r', 'b', 'n', 'p'];
  const NOMES = { k: 'rei', q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peão' };
  function desenharMontagem() {
    meu = true;
    try { BoardUI.render(montagem.tab.map(l => l.slice()), null, null, montagem.sel, []); } finally { meu = false; }
  }
  function marcarPaineis() {
    const v = vendo();
    for (const b of document.querySelectorAll('#side-aula [data-modo]')) b.setAttribute('aria-checked', String(b.dataset.modo === (montagem ? 'montagem' : v)));
    $('av-puzzle').hidden = v !== 'puzzle' || !!montagem;
    $('av-bot').hidden = v !== 'bot' || !!montagem;
    $('av-partida').hidden = v !== 'partida' || !!montagem;
    $('av-voltar-partida').hidden = folha !== 'partida' || modo === 'partida';
    $('av-voltar-partida').textContent = bot ? 'Encerrar o jogo contra o bot' : 'Encerrar o puzzle';
  }
  // Troca o que está no tabuleiro de todos.
  function usarModo(m) {
    if (m === modo) return;
    sairModo();
    if (m !== 'partida') { modo = m; marcarModo(); }
  }
  function marcarModo() {
    marcarPaineis();
    trazer(false);
    if (montagem) desenhar(false);
    $('av-montagem').hidden = !montagem;
    document.body.classList.toggle('av-montando', !!montagem);
    for (const b of $('av-pecas').children) b.setAttribute('aria-checked', String(!!montagem && b.dataset.peca === montagem.peca));
    for (const b of document.querySelectorAll('#av-montagem [data-vez]')) b.setAttribute('aria-checked', String(!!montagem && b.dataset.vez === montagem.vez));
    mostrarTopo(); preencherAlunos();
  }
  function entrarMontagem() {
    if (montagem) return;
    sairModo();
    const fen = UIController.fenAtual() || INICIAL;
    montagem = { tab: tabuleiro8(fen), vez: fen.split(' ')[1] || 'w', peca: '', sel: null };
    ArrowSystem.clearManual();
    marcarModo();
    desenharMontagem();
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
    if (traco && e.pointerId === traco.id) { const sq = sqDoPonto(e.clientX, e.clientY); if (sq !== traco.ate) { traco.ate = sq; tracar(sq, false); } return; }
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
    if (traco && e.pointerId === traco.id) { tracar(cancelar ? null : sqDoPonto(e.clientX, e.clientY), true); traco = null; return; }
    if (!arr || e.pointerId !== arr.id) return;
    const a = arr; arr = null;
    fantasma.hidden = true;
    BoardUI.setHover(null);
    if (a.de) BoardUI.setDrag(null);
    if (bot) {
      const sq = cancelar || !a.solto ? null : sqDoPonto(e.clientX, e.clientY);
      if (sq && sq !== a.de && vezDaPessoa() && lanceMeu(a.de, sq, false)) return;
      if (a.ja && !a.solto) { bot.sel = null; bot.dots = []; }
      desenharBot();
      return;
    }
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
      if (desenhando && canal && (e.pointerType !== 'mouse' || e.button === 0)) {
        e.stopPropagation(); e.preventDefault();
        const de = sqDoPonto(e.clientX, e.clientY);
        if (de) traco = { de, id: e.pointerId, ate: de, antes: ArrowSystem.getManual() };
        return;
      }
      if (!(montagem || bot) || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const sq = sqDoPonto(e.clientX, e.clientY);
      e.stopPropagation(); e.preventDefault();
      if (bot) { ArrowSystem.clearManual(); tocarBot(e, sq); return; }
      if (!sq) return;
      if (!montagem.peca && casa(sq) && (!montagem.sel || montagem.sel === sq)) comecar(e, casa(sq), sq);
      else tocarCasa(sq);
    }, true);
    wrap.addEventListener('touchstart', e => { if ((montagem || desenhando || (bot && bot.quem === 'prof' && !bot.fim)) && e.cancelable) e.preventDefault(); }, { capture: true, passive: false });
    addEventListener('keydown', e => { if ((montagem || bot) && /^(Arrow|Home|End)/.test(e.key) && !e.target.closest('input,textarea,select')) e.stopPropagation(); }, true);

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

    for (const b of document.querySelectorAll('#side-aula [data-modo]')) b.addEventListener('click', () => {
      const m = b.dataset.modo;
      if (m === 'montagem') {
        if (bot && !bot.fim && bot.sans.length && !confirm('Encerrar a partida contra o bot?')) return;
        abrirFolha(''); entrarMontagem(); return;
      }
      const montava = !!montagem;
      if (!sairMontagem(m === 'partida')) return;      // ao voltar para a partida, usa a posição montada
      // No celular, e no computador com partida contra o bot, a aba só mostra o painel.
      if (celular.matches || (bot && !bot.fim)) { if (!(montava && m === 'partida')) abrirFolha(m); desenharPuzzle(); preencherBot(); return; }
      abrirFolha('');
      if (m === modo) return;
      sairModo();
      modo = m; marcarModo(); desenharPuzzle(); preencherBot();
    });
    for (const b of document.querySelectorAll('#av-montagem [data-vez]')) b.addEventListener('click', () => { if (!montagem) return; montagem.vez = b.dataset.vez; marcarModo(); agendar(); });
    $('av-vazio').onclick = () => { montagem.tab = tabuleiro8('8/8/8/8/8/8/8/8 w - - 0 1'); montagem.sel = null; desenharMontagem(); };
    $('av-inicial').onclick = () => { montagem.tab = tabuleiro8(INICIAL); montagem.vez = 'w'; montagem.sel = null; marcarModo(); desenharMontagem(); };
    $('av-cancelar').onclick = () => sairMontagem(false);
    $('av-usar').onclick = () => sairMontagem(true);
  }

  // ── Botões ────────────────────────────────────────────────────
  const lobby = Salas.lobby($('av-lobby'), { aoCriar: s => abrir(true, s), aoAbrirSimples: () => abrir(true) });
  $('av-todos').onchange = e => { mexe = e.target.checked ? 'todos' : 'prof'; enviarJa(); mostrarTopo(); preencherAlunos(); abrirFolha(''); };
  $('av-ver-gente').onclick = () => abrirFolha(folha === 'alunos' ? '' : 'alunos');
  $('av-fechar').onclick = () => abrirFolha('');
  celular.addEventListener('change', () => abrirFolha(''));
  $('av-voltar-partida').onclick = () => { usarModo('partida'); abrirFolha(''); };
  $('av-lances-aqui').addEventListener('click', e => { if (e.target.closest('.move-item')) abrirFolha(''); });
  $('av-convidar').onclick = () => abrirConvite($('av-convite').hidden);
  $('av-desenhar').onclick = () => { if (!montagem) desenhar(!desenhando); };
  $('av-limpar').onclick = () => { ArrowSystem.clearManual(); agendar(); };
  $('av-trazer').onclick = () => {
    if (celular.matches) { usarModo('partida'); abrirFolha('abrir'); }
    else trazer(!document.body.classList.contains('av-trazendo'));
  };
  addEventListener('gambyte:partida', () => { trazer(false); abrirFolha(''); agendar(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { trazer(false); abrirFolha(''); } });
  $('av-motor').onchange = () => { lerSelo(); if (bot) ajudarNoBot(); enviarJa(); };
  $('av-ajuda').onclick = () => {
    ajuda = !ajuda;
    try { localStorage.setItem('gambyte_aula_ajuda', ajuda ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
    aplicarAjuda();
    if (bot) ajudarNoBot();
  };
  $('av-copiar').onclick = async () => {
    const url = $('av-link').value;
    if (navigator.share && matchMedia('(pointer:coarse)').matches) {
      try { await navigator.share({ title: 'Aula de xadrez ao vivo', text: 'Assista à aula no Gambyte:', url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); aviso('Link copiado. Mande para os alunos.'); }
    catch (e) { $('av-link').select(); document.execCommand('copy'); aviso('Link copiado.'); }
  };
  for (let n = 100; n <= 2600; n += n < 200 ? 100 : 200) {
    const o = document.createElement('option');
    o.value = n; o.textContent = n; o.selected = n === 800;
    $('av-bot-nivel').append(o);
  }
  $('av-bot-ir').onclick = comecarBot;
  $('av-bot-quem').onchange = e => { if (bot) { bot.quem = e.target.value; bot.sel = null; bot.dots = []; desenharBot(); preencherBot(); enviarJa(); abrirFolha(''); } };
  $('av-bot-sair').onclick = () => {
    if (!bot || !(bot.fim || !bot.sans.length || confirm('Encerrar a partida contra o bot?'))) return;
    if (celular.matches && !bot.fim) { sairModo(); abrirFolha(''); } else { largarBot(); bater(); }   // "Nova partida" fica no painel
  };
  $('av-bot-analisar').onclick = analisarBot;
  for (let f = 4; f <= 29; f++) $('av-pz-nivel').append(new Option(`${f}00 a ${f}99`, f, f === 8, f === 8));
  $('av-pz-esconde').onchange = aplicarAjuda;
  $('av-pz-por').onclick = porPuzzle;
  $('av-pz-sol').onclick = mostrarSolucao;
  ligarMontagem();
  new MutationObserver(() => { if (canal && $('av-motor').checked) agendar(500); })
    .observe($('eval-bar-white'), { attributes: true, attributeFilter: ['style'] });
  new MutationObserver(lerSelo).observe($('move-class-overlay'), { childList: true, attributes: true, attributeFilter: ['style'] });

  // Volta a abrir a sala depois do F5, ou ao chegar de /aula (?aula=1).
  let pedirAbrir = false;
  try { pedirAbrir = localStorage.getItem(ABERTA) === '1'; } catch (e) { /* sem armazenamento */ }
  if (new URLSearchParams(location.search).has('aula')) {
    setTimeout(() => abrir(true), 600);
  } else if (pedirAbrir) {
    // F5: a tela da aula já aparece com a página, sem esperar a conexão.
    try { sala = { nome: localStorage.getItem(NOME_SALA) || '' }; } catch (e) { /* sem armazenamento */ }
    irParaSala(); mostrarCorpo(true);
    mostrarVivo('conectando', 'Conectando…');
    abrir(false);
  }
})();
