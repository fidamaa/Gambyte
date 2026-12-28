/* Jogar contra o bot: escolha de nível e cor, a partida no tabuleiro e o
   envio do PGN para a análise completa no fim.
   Depende de: pgn-parser.js, board-ui.js, arrow-system.js,
               stockfish-manager.js, free-play.js (regras), bot-engine.js */
(function () {
  const $ = id => document.getElementById(id);
  const R = FreePlay.regras;
  const INICIAL = PGNParser.INITIAL_FEN;
  // Partida a partir de uma posição (jogo.inicio); por padrão, a inicial.
  let inicioPedido = null;
  const inicioDe = j => (j && j.inicio) || INICIAL;
  const botComeca = () => inicioDe(jogo).split(' ')[1] !== jogo.cor;
  // Faixas da barra de nível (o número escolhido vai de 200 a 3200, de 200 em 200).
  const FAIXAS = [
    { ate: 400,  nome: 'Iniciante',      desc: 'Joga como quem está começando: deixa peças soltas, não vê a peça que você largou e quase nunca acha o melhor lance.' },
    { ate: 800,  nome: 'Iniciante+',     desc: 'Já desenvolve as peças, mas às vezes ainda entrega uma e erra aos poucos, deixando a posição piorar.' },
    { ate: 1200, nome: 'Intermediário',  desc: 'Joga lances razoáveis e comete erros simples com frequência. Quase não entrega peça.' },
    { ate: 1500, nome: 'Intermediário+', desc: 'Sólido na maior parte da partida; os erros ficam mais raros e mais sutis.' },
    { ate: 1800, nome: 'Avançado',       desc: 'Bom cálculo e só imprecisões: não espere uma peça de graça. Exige plano para ganhar.' },
    { ate: 2200, nome: 'Mestre',         desc: 'Nível de mestre: quase não comete gafes e pune quase toda imprecisão.' },
    { ate: 2450, nome: 'Grande mestre',  desc: 'Joga como um grande mestre: quase não erra e transforma qualquer vantagem em vitória.' },
    { ate: 3000, nome: 'Grande mestre',  desc: 'Joga como a elite: erro é raro. Ganhar é muito difícil.' },
    { ate: 3200, nome: 'Máximo',         desc: 'O motor sem limite de força. Ganhar é para muito poucos.' }
  ];
  const faixaDe = n => FAIXAS.find(f => n <= f.ate) || FAIXAS[FAIXAS.length - 1];
  const nomeNivel = n => String(n);
  // Botões de nível (no lugar da barra), além dos personagens.
  const NIVEIS_BOTOES = [200, 400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600, 2800, 3000, 3200];
  const P = BotPersonagens;
  const botDe = j => (j && j.bot ? P.porId(j.bot) : null);
  const nomeBot = j => (botDe(j) ? botDe(j).nome : 'Bot do Gambyte');
  const guardar = (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } };
  const ler = (k, onde) => { try { return JSON.parse((onde || sessionStorage).getItem(k) || 'null'); } catch (e) { return null; } };
  const CHAVE_PARTIDA = 'gambyte_bot_partida', CHAVE_PREF = 'gambyte_bot_pref';
  // Histórico das partidas contra o bot (automático, neste aparelho).
  const CHAVE_HIST = 'gambyte_bot_historico', MAX_HIST = 40;

  // ── Estado ────────────────────────────────────────────────────
  let pref = ler(CHAVE_PREF, localStorage) || {};
  let nivel = NIVEIS_BOTOES.includes(pref.nivel) ? pref.nivel : pref.nivel < 200 ? 200 : 1200;   // o 100 guardado vira 200
  let corPedida = ['w', 'b', 'x'].includes(pref.cor) ? pref.cor : 'w';
  // Estilo: '' (normal), 'agressivo', 'solido' ou 'abertura' (com a abertura escolhida).
  let estilo = ['agressivo', 'solido', 'gambitista', 'trocador', 'tatico', 'abertura'].includes(pref.estilo) ? pref.estilo : '';
  let aberturaId = typeof pref.abertura === 'string' ? pref.abertura : '';
  const escolha = () => ({ nivel, bot: null });

  let jogo = null;      // { nivel, cor, lances: [uci], sans: [san], fens: [fen], fim, voltas }
  let vez = 0;          // invalida respostas do bot de um momento anterior
  let pensando = false;
  let selecionada = null, alvos = [];
  let pre = null;       // pré-lance marcado na vez do bot: { de, para }
  let ver = null;       // posição revista (índice em jogo.fens); null = a atual
  let empateEspera = 0; // meios-lances até poder oferecer empate de novo
  let motorPronto = false;
  const motor = StockfishManager.init({ soRapido: true }).then(() => { motorPronto = true; mostrarMotor(); })
    .catch(() => { $('jg-motor').textContent = 'Não foi possível carregar o motor. Recarregue a página.'; });

  function mostrarMotor() {
    const el = $('jg-motor');
    if (el) el.innerHTML = motorPronto ? 'Motor pronto: Stockfish 18 no seu aparelho.' : CARREGADOR + 'Carregando o motor (7 MB)…';
  }

  // ── Tabuleiro ─────────────────────────────────────────────────
  function tamanho() {
    const caixa = document.querySelector('.jg-tab');
    const largura = caixa && caixa.clientWidth ? caixa.clientWidth : Math.min(innerWidth - 32, 560);
    const app = document.documentElement.classList.contains('ta-on');   // celular em jogo: tabuleiro de ponta a ponta
    const disp = Math.max(200, largura - (app ? 0 : innerWidth > 760 ? 20 : 14));
    // PC numa tela só: o lado é o da caixa (--tab-pc), igual ao de Analisar e Puzzles.
    if (matchMedia('(min-width: 901px) and (min-height: 560px)').matches && caixa) return caixa.clientWidth;
    // No computador, o tabuleiro inteiro (com a faixa de baixo) cabe na tela
    // durante a partida; antes dela, o texto de cima pode empurrar um pouco.
    let altura = 9999;
    if (innerWidth > 760) {
      const topo = jogo && caixa ? caixa.getBoundingClientRect().top + scrollY : 150;
      altura = Math.max(360, innerHeight - Math.min(topo, 120) - 68);
    }
    // No computador, até 1000 px, limitado pela altura da tela
    return app ? Math.floor(disp) : Math.floor(Math.min(1000, disp, altura) / 8) * 8;
  }
  function montarTabuleiro() {
    const cv = $('board-canvas');
    BoardUI.init(cv, tamanho());
    ArrowSystem.init($('arrow-canvas'), cv, BoardUI.sqSize);
    ArrowSystem.setShowEngine(false);
    desenhar();
    revelar();
  }
  // A página entra já com o tabuleiro e as peças (site-info.css segura até jg-pronto, no máximo 3 s)
  function revelar() {
    if (document.body.classList.contains('jg-pronto')) return;
    const pecas = 'KQRBNPkqrbnp'.split('').map(p => { const i = new Image(); i.src = BoardUI.pieceSrc(p); return i.decode ? i.decode().catch(() => {}) : null; });
    Promise.race([Promise.all(pecas), new Promise(ok => setTimeout(ok, 1200))]).then(() => {
      desenhar();
      requestAnimationFrame(() => document.body.classList.add('jg-pronto'));
    });
  }
  const fenAtual = () => (jogo ? jogo.fens[jogo.fens.length - 1] : INICIAL);
  const fenVista = () => (jogo && ver != null ? jogo.fens[ver] : fenAtual());
  function tabuleiro8(fen) {
    return fen.split(' ')[0].split('/').map(l => {
      const out = [];
      for (const ch of l) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) out.push(''); else out.push(ch); }
      return out;
    });
  }
  function ultimo() {
    const u = jogo && jogo.lances[(ver != null ? ver : jogo.lances.length) - 1];
    return u ? [u.slice(0, 2), u.slice(2, 4)] : [null, null];
  }
  function desenhar(anim, reverso) {
    const [de, para] = ultimo();
    const b = tabuleiro8(fenVista());
    BoardUI.setPremove(pre ? [pre.de, pre.para] : []);
    if (anim) BoardUI.renderWithAnim(b, anim[0], anim[1], selecionada, alvos, { hlFrom: de, hlTo: para, semMover: !!anim[2], reverso: !!reverso });
    else BoardUI.render(b, de, para, selecionada, alvos);
    ArrowSystem.redraw();
  }

  // ── Partida ───────────────────────────────────────────────────
  const corDaVez = () => fenAtual().split(' ')[1];
  const vezDoJogador = () => jogo && !jogo.fim && !pensando && corDaVez() === jogo.cor;
  // O que um toque no tabuleiro faz agora: um lance, um pré-lance (na vez do
  // bot, como nos grandes sites) ou nada (partida encerrada, revendo lances).
  function modo() {
    if (!jogo || jogo.fim || ver != null) return null;
    if (vezDoJogador()) return 'lance';
    return corDaVez() !== jogo.cor ? 'pre' : null;
  }

  function novaPartida(restaurar, corForcada) {
    vez++;
    pensando = false;
    selecionada = null; alvos = [];
    pre = null; ver = null;
    empateEspera = 0;
    fecharResultado(true);
    if (restaurar) jogo = restaurar;
    else {
      const e = escolha();
      const cor = corForcada || (inicioPedido ? inicioPedido.split(' ')[1] : corPedida === 'x' ? (Math.random() < 0.5 ? 'w' : 'b') : corPedida);
      jogo = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), quando: Date.now(),
        nivel: e.nivel, bot: e.bot, cor, lances: [], sans: [], fens: [inicioPedido || INICIAL], fim: null, voltas: 0 };
      if (estilo) jogo.estilo = estilo;
      if (estilo === 'abertura' && aberturaId) jogo.abertura = aberturaId;
      if (inicioPedido) jogo.inicio = inicioPedido;
    }
    BoardUI.setFlipped(jogo.cor === 'b');
    $('jg-config').hidden = true;
    $('jg-hist').hidden = true;
    $('jg-partida').hidden = false;
    mostrarAdversario(jogo);
    $('jg-cor-voce').textContent = jogo.cor === 'w' ? 'Brancas' : 'Pretas';
    document.body.classList.add('jg-jogando');
    TelaApp.atualizar();
    montarTabuleiro();
    atualizar();
    if (jogo.fim) mostrarFim();
    else {
      if (!restaurar) setTimeout(() => falar('inicio', true), 350);
      if (jogo.nivel <= 3000) BotEngine.preparar();   // baixa o modelo de gente; a partida não espera por ele
      if (corDaVez() !== jogo.cor) lanceDoBot();
    }
  }

  // Faixa de cima: avatar, nome e nível do adversário.
  function mostrarAdversario(j) {
    const bot = j ? botDe(j) : null;
    $('jg-av-bot').innerHTML = P.avatar(bot);
    $('jg-nome-bot').textContent = j ? nomeBot(j) : 'Bot do Gambyte';
    $('jg-nivel-bot').textContent = j ? nomeNivel(j.nivel) : '';
    $('jg-nivel-bot').hidden = !j;
    $('jg-fala').hidden = true;
  }

  // ── Falas do bot ──────────────────────────────────────────────
  let falaTimer = null;
  const falasDitas = new WeakMap();   // jogo -> frases já ditas (não repete)
  function textoFala(j, evento) {
    if (!falasDitas.has(j)) falasDitas.set(j, new Set());
    const t = P.fala(botDe(j), evento, j.estilo, falasDitas.get(j));
    return t && t.replace('{ab}', nomeAbertura(j));
  }
  function nomeAbertura(j) {
    const a = (abLista || []).find(x => x.id === j.abertura);
    return a ? a.nome : 'esta abertura';
  }
  function falar(evento, sempre) {
    if (!jogo) return;
    // Não fala toda hora: no máximo uma vez a cada 5 lances de cada lado (o fim e o começo sempre).
    if (!sempre && jogo.ultimaFala != null && jogo.lances.length - jogo.ultimaFala < 10) return;
    const t = textoFala(jogo, evento);
    if (!t) return;
    jogo.ultimaFala = jogo.lances.length;
    const el = $('jg-fala');
    el.textContent = t;
    el.hidden = false;
    el.classList.remove('entra'); void el.offsetWidth; el.classList.add('entra');
    clearTimeout(falaTimer);
    falaTimer = setTimeout(() => { el.hidden = true; }, 4500);
  }
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  // Peça tomada pelo lance `i` (índice em jogo.lances), ou ''.
  function tomada(i) {
    const st = PGNParser.fenToBoard(jogo.fens[i]), u = jogo.lances[i];
    const alvo = st.board[8 - +u[3]][u.charCodeAt(2) - 97];
    return alvo ? alvo.toLowerCase() : '';
  }
  // Depois de cada lance: o bot comenta captura, xeque e quando a partida vira.
  // `jogador`: como foi o lance anterior do jogador, visto pelo bot
  // ('gafe', 'bom' ou null). Só sai depois da resposta do bot.
  function comentar(doBot, aval, jogador) {
    const i = jogo.lances.length - 1;
    if (i < 0 || jogo.fim) return;
    const pc = tomada(i);
    const xeque = PGNParser.isInCheck(PGNParser.fenToBoard(fenAtual()).board, corDaVez() === 'w');
    if (doBot) {
      jogo.falou = jogo.falou || {};
      if (aval != null && aval >= 300 && !jogo.falou.ganhando) { jogo.falou.ganhando = 1; falar('ganhando', true); return; }
      if (aval != null && aval <= -300 && !jogo.falou.perdendo) { jogo.falou.perdendo = 1; falar('perdendo', true); return; }
      if (jogador === 'gafe' && Math.random() < .6) falar('gafeJogador');
      else if (VAL[pc] >= 3 && Math.random() < .7) falar('captura');
      else if (xeque && Math.random() < .5) falar('xeque');
      else if (jogador === 'bom' && Math.random() < .25) falar('bomLance');
    } else if (VAL[pc] >= 3 && Math.random() < .7) falar('perdePeca');
    else if (xeque && Math.random() < .4) falar('levaXeque');
  }

  function aplicar(uci) {
    const fen = fenAtual();
    const st = PGNParser.fenToBoard(fen);
    const novo = PGNParser.applyMoveUCI(st, uci);
    if (!novo) return false;
    jogo.sans.push(PGNParser.uciToSan(st, uci) || uci);
    jogo.lances.push(uci);
    jogo.fens.push(PGNParser.boardToFen(novo));
    if (empateEspera > 0) empateEspera--;
    const fim = R.status(fenAtual(), jogo.fens);
    if (fim) {
      if (fim.type === 'checkmate') terminar(fim.winner === 'white' ? 'w' : 'b', 'Xeque-mate');
      else terminar(null, R.rotulo(fim).replace(/^Empate — /, '').replace(/^./, c => c.toUpperCase()));
    }
    salvar();
    return true;
  }

  // Fim da partida: salva no histórico, mostra a caixa com o resultado por
  // cima de tudo e, por baixo, já volta para a escolha do próximo bot.
  function terminar(vencedor, motivo) {
    jogo.fim = { vencedor, motivo };
    pensando = false;
    vez++;
    salvar();
    const j = jogo;
    atualizar();
    voltarParaConfig(true);
    abrirResultado(j);
  }

  const resultadoDe = j => (!j.fim ? 'andamento' : j.fim.vencedor == null ? 'empate' : j.fim.vencedor === j.cor ? 'vitoria' : 'derrota');
  const TITULO = { vitoria: 'Você venceu', derrota: 'O bot venceu', empate: 'Empate', andamento: 'Em andamento' };
  function tituloDe(j) {
    const r = resultadoDe(j);
    return r === 'derrota' && botDe(j) ? botDe(j).nome + ' venceu' : TITULO[r];
  }
  function motivoDe(j) {
    return j.fim.motivo + (j.voltas ? ` · ${j.voltas} lance${j.voltas > 1 ? 's' : ''} desfeito${j.voltas > 1 ? 's' : ''}` : '');
  }

  // Revendo uma partida encerrada: o bloco de fim fica no painel.
  function mostrarFim() {
    $('jg-fim-titulo').textContent = tituloDe(jogo);
    $('jg-fim-motivo').textContent = motivoDe(jogo);
    $('jg-fim').hidden = false;
    $('jg-fim').dataset.resultado = resultadoDe(jogo);
    atualizar();
  }

  // ── Caixa do resultado ────────────────────────────────────────
  let resJogo = null, focoAntes = null;
  function abrirResultado(j) {
    resJogo = j;
    const r = resultadoDe(j), bot = botDe(j);
    const box = $('jg-res');
    box.dataset.resultado = r;
    $('jg-res-titulo').textContent = tituloDe(j);
    $('jg-res-motivo').textContent = motivoDe(j) + ' · contra ' + nomeBot(j) + ' (' + j.nivel + ')';
    $('jg-res-av').innerHTML = P.avatar(bot, 'jg-av-grande');
    const ev = j.fim.motivo === 'O bot desistiu' ? 'desiste' : r === 'vitoria' ? 'derrota' : r === 'derrota' ? 'vitoria' : 'empate';
    const fala = textoFala(j, ev);
    $('jg-res-fala').textContent = fala ? '“' + fala + '”' : '';
    $('jg-res-fala').hidden = !fala;
    $('jg-res-voltar').hidden = !j.lances.length;
    $('jg-res-aula').hidden = !convidaAulas(j);
    focoAntes = document.activeElement;
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('aberta'));
    $('jg-res-analisar').focus({ preventScroll: true });
  }
  // Convite às aulas rápidas: só na 1ª e na 3ª partida encerrada de quem está
  // começando (nível até 800, ou derrota até 1200) e nunca abriu uma aula.
  function convidaAulas(j) {
    const n = lerHist().filter(h => h.fim).length;
    if (n !== 1 && n !== 3) return false;
    if (!(j.nivel <= 800 || (j.nivel <= 1200 && resultadoDe(j) === 'derrota'))) return false;
    try { return !Object.keys(localStorage).some(k => k.startsWith('gambyte_aula_v1:aula-')); } catch (e) { return false; }
  }
  function fecharResultado(rapido) {
    const box = $('jg-res');
    if (!box || box.hidden) return;
    box.classList.remove('aberta');
    if (rapido) box.hidden = true;
    else setTimeout(() => { if (!box.classList.contains('aberta')) box.hidden = true; }, 180);
    if (focoAntes && focoAntes.focus && !rapido) try { focoAntes.focus({ preventScroll: true }); } catch (e) { /* ok */ }
  }

  // ── Salvar: partida atual (sessão) e histórico (aparelho) ─────
  const registro = j => ({ id: j.id, quando: j.quando, nivel: j.nivel, bot: j.bot || null, cor: j.cor, lances: j.lances, fim: j.fim, voltas: j.voltas, inicio: j.inicio || null, estilo: j.estilo || null, abertura: j.abertura || null });
  function lerHist() { const h = ler(CHAVE_HIST, localStorage); return Array.isArray(h) ? h : []; }
  function gravarHist(h) {
    try { localStorage.setItem(CHAVE_HIST, JSON.stringify(h.slice(0, MAX_HIST))); }
    catch (e) { /* cheio: tenta com menos */ try { localStorage.setItem(CHAVE_HIST, JSON.stringify(h.slice(0, 15))); } catch (e2) { /* sem armazenamento */ } }
  }
  function salvar() {
    if (!jogo) return;
    if (!jogo.id) { jogo.id = Date.now().toString(36); jogo.quando = Date.now(); }
    if (jogo.fim) { try { sessionStorage.removeItem(CHAVE_PARTIDA); } catch (e) { /* ok */ } }
    else guardar(CHAVE_PARTIDA, registro(jogo));
    if (!jogo.lances.length) return;
    const h = lerHist().filter(x => x.id !== jogo.id);
    h.unshift(registro(jogo));
    gravarHist(h);
  }

  // Monta a partida (posições e lances em SAN) a partir do que foi salvo.
  function montarJogo(s) {
    if (!s || !Array.isArray(s.lances) || !BotEngine.valido(s.nivel)) return null;
    const j = { id: s.id || Date.now().toString(36), quando: s.quando || Date.now(), nivel: s.nivel, bot: P.porId(s.bot) ? s.bot : null,
      cor: s.cor === 'b' ? 'b' : 'w', lances: [], sans: [], fens: [s.inicio || INICIAL], fim: s.fim || null, voltas: s.voltas || 0 };
    if (s.inicio) j.inicio = s.inicio;
    if (s.estilo) j.estilo = s.estilo;
    if (s.abertura) j.abertura = s.abertura;
    for (const u of s.lances) {
      const st = PGNParser.fenToBoard(j.fens[j.fens.length - 1]);
      const novo = st && PGNParser.applyMoveUCI(st, u);
      if (!novo) return null;
      j.sans.push(PGNParser.uciToSan(st, u) || u); j.lances.push(u); j.fens.push(PGNParser.boardToFen(novo));
    }
    return j;
  }
  function restaurarSalva() {
    const s = ler(CHAVE_PARTIDA);
    if (!s || s.fim || !s.lances || !s.lances.length) return false;
    const j = montarJogo(s);
    if (!j) return false;
    if (j.inicio) inicioPedido = j.inicio;
    novaPartida(j);
    return true;
  }

  // ── Bot ───────────────────────────────────────────────────────
  async function lanceDoBot() {
    const minha = ++vez;
    pensando = true;
    atualizar();
    const t0 = performance.now();
    if (!motorPronto) { $('jg-status').textContent = 'Carregando o motor…'; await motor; }
    if (minha !== vez) return;
    atualizar();
    let r = null;
    const bot = botDe(jogo);
    const livro = await lanceDeLivro(jogo);
    if (livro) r = { uci: livro, melhor: null, tipo: 'livro' };
    else if (jogo.noLivro) { jogo.noLivro = false; jogo.saiuDoLivro = true; }
    if (livro) jogo.noLivro = true;
    if (!livro) try { r = await BotEngine.escolher({ inicio: inicioDe(jogo), lances: jogo.lances.slice(), nivel: jogo.nivel, estilo: BotEngine.ESTILOS[jogo.estilo] || (bot ? bot.estilo : null) }); } catch (e) { console.error('[Bot]', e); }
    if (minha !== vez || !jogo || jogo.fim) return;
    // "Pensar": de 0,5 a 2 s no total (lance único, mais rápido).
    const alvo = r && r.tipo === 'unico' ? 450 : 500 + Math.random() * 1500;
    const falta = alvo - (performance.now() - t0);
    if (falta > 0) await new Promise(ok => setTimeout(ok, falta));
    if (minha !== vez || !jogo || jogo.fim) return;
    pensando = false;
    // O bot não desiste (pedido do dono, 2026-12-05): joga até o fim.
    const legais = R.lancesLegais(fenAtual());
    const uci = r && legais.includes(r.uci) ? r.uci : legais[Math.floor(Math.random() * legais.length)];
    if (!uci) { atualizar(); return; }
    const revendo = ver != null;
    ver = null;
    aplicar(uci);
    if (!jogo || jogo.fim) return;
    desenhar(revendo ? null : [uci.slice(0, 2), uci.slice(2, 4)]);
    atualizar();
    // O lance do jogador, pela conta do bot: quanto a avaliação dele subiu
    // desde a resposta anterior (cp do lado do bot).
    const antes = jogo.cpBot, agora = r ? r.melhor : null;
    const jogador = antes == null || agora == null ? null : agora - antes >= 250 && antes < 600 ? 'gafe' : agora - antes <= 10 ? 'bom' : null;
    jogo.cpBot = r && r.cp != null ? r.cp : null;
    if (jogo.saiuDoLivro) { jogo.saiuDoLivro = false; falar('foraDoLivro', true); }
    else if (livro) falar('livro');
    else comentar(true, r ? r.melhor : null, jogador);
    executarPre();
  }

  // ── Treino de abertura ────────────────────────────────────────
  // As linhas são as do Treino de aberturas (/aberturas, geradas por
  // tools/build.mjs de tools/aberturas.mjs). shortcut: lidas do próprio
  // HTML da página (~25 kB comprimido, só quando o treino é escolhido); se
  // o /jogar passar a usar mais dados delas, gerar um arquivo no build.
  let aberturas = null, abLista = null;   // abLista: a lista já carregada (para as falas)
  function carregarAberturas() {
    if (!aberturas) aberturas = fetch('/aberturas').then(r => r.text()).then(t => {
      const m = t.match(/<script type="application\/json" id="ab-dados">([\s\S]*?)<\/script>/);
      return (abLista = m ? JSON.parse(m[1]) : []);
    }).catch(() => { aberturas = null; return []; });
    return aberturas;
  }
  // Próximo lance do bot pela abertura escolhida, enquanto a partida segue
  // uma das linhas dela; depois o bot joga no nível normal.
  async function lanceDeLivro(j) {
    if (!j.abertura || j.inicio) return null;
    const a = (await carregarAberturas()).find(x => x.id === j.abertura);
    if (!a) return null;
    const n = j.lances.length, feitos = j.lances.join(' ');
    const opcoes = [...new Set(a.linhas.filter(l => l.m.length > n && l.m.slice(0, n).join(' ') === feitos).map(l => l.m[n]))];
    return opcoes.length ? opcoes[Math.floor(Math.random() * opcoes.length)] : null;
  }
  async function montarAberturas() {
    const caixa = $('jg-abertura');
    caixa.dataset.montada = '1';
    const lista = await carregarAberturas();
    if (!lista.length) { caixa.innerHTML = '<p class="jg-ab-vazio">Não foi possível carregar as aberturas.</p>'; delete caixa.dataset.montada; return; }
    const grupo = (lado, rot) => `<p class="jg-ab-grupo" data-lado="${lado}">${rot}</p>` + lista.filter(a => a.lado === lado)
      .map(a => `<button type="button" role="radio" data-ab="${a.id}" data-lado="${a.lado}">${a.nome.replace(/[&<>"]/g, '')}</button>`).join('');
    caixa.innerHTML = grupo('w', 'De brancas') + grupo('b', 'De pretas');
    if (!lista.some(a => a.id === aberturaId)) aberturaId = lista[0].id;
    marcarAbertura(true);
  }
  // Abertura marcada na lista; com `rolar`, a lista desce até ela.
  function marcarAbertura(rolar) {
    const bs = [...$('jg-abertura').querySelectorAll('[data-ab]')], vis = bs.filter(b => !b.hidden);
    const foco = vis.find(b => b.dataset.ab === aberturaId) || vis[0];
    for (const b of bs) { b.setAttribute('aria-checked', String(b.dataset.ab === aberturaId)); b.tabIndex = b === foco ? 0 : -1; }
    const m = bs.find(b => b.dataset.ab === aberturaId);
    rotuloEstilo();
    if (rolar && m) m.parentNode.scrollTop = m.offsetTop - m.parentNode.offsetTop - 40;
  }
  // celular: o botão que abre a caixa dos estilos mostra o escolhido (js/tela-app.js)
  function rotuloEstilo() {
    const ab = estilo === 'abertura' && $('jg-abertura').querySelector('[aria-checked="true"]');
    $('jg-estilo-botao').querySelector('b').textContent = (ab || document.querySelector(`[data-estilo="${estilo}"]`)).textContent;
  }
  // Busca da lista de aberturas: sem acento e sem maiúscula.
  const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function filtrarAberturas() {
    const q = semAcento($('jg-abertura-busca').value.trim());
    const caixa = $('jg-abertura');
    for (const b of caixa.querySelectorAll('[data-ab]')) b.hidden = !!q && !semAcento(b.textContent).includes(q);
    for (const g of caixa.querySelectorAll('.jg-ab-grupo')) g.hidden = !caixa.querySelector(`[data-ab][data-lado="${g.dataset.lado}"]:not([hidden])`);
    marcarAbertura(false);
  }

  // ── Pré-lance ─────────────────────────────────────────────────
  // Na vez do bot, o jogador pode deixar o próximo lance marcado; ele sai
  // assim que o bot jogar, se ainda for legal (senão, é descartado).
  function fenPre() {
    const f = fenAtual().split(' ');
    f[1] = jogo.cor; f[3] = '-';
    return f.join(' ');
  }
  // Casas do pré-lance: pelo movimento da peça, como nos grandes sites, sem
  // olhar quem está no caminho nem na casa (a posição ainda vai mudar com o
  // lance do bot). Assim dá para marcar a retomada numa casa onde hoje está
  // a sua própria peça, ou tomar uma peça que o bot ainda vai trazer. Se não
  // for legal quando o bot jogar, o pré-lance é descartado (executarPre).
  function alvosPre(sq) {
    const fen = fenPre();
    const lista = new Set(R.alvos(fen, sq));   // inclui o roque
    const st = PGNParser.fenToBoard(fen);
    const peca = st.board[8 - +sq[1]][sq.charCodeAt(0) - 97];
    if (!peca || (peca === peca.toUpperCase()) !== (jogo.cor === 'w')) return [...lista];
    const c = sq.charCodeAt(0) - 97, r = +sq[1], t = peca.toLowerCase();
    const casa = (cc, rr) => (cc >= 0 && cc < 8 && rr >= 1 && rr <= 8 ? String.fromCharCode(97 + cc) + rr : null);
    const por = (dirs, longe) => {
      for (const [dc, dr] of dirs) {
        for (let k = 1; k <= (longe ? 7 : 1); k++) {
          const a = casa(c + dc * k, r + dr * k);
          if (!a) break;
          lista.add(a);
        }
      }
    };
    const RETAS = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (t === 'n') por([[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], false);
    else if (t === 'k') por(RETAS.concat(DIAG), false);
    else if (t === 'r') por(RETAS, true);
    else if (t === 'b') por(DIAG, true);
    else if (t === 'q') por(RETAS.concat(DIAG), true);
    else if (t === 'p') {
      const d = peca === 'P' ? 1 : -1, ini = peca === 'P' ? 2 : 7;
      for (const a of [casa(c, r + d), r === ini ? casa(c, r + 2 * d) : null, casa(c - 1, r + d), casa(c + 1, r + d)]) if (a) lista.add(a);
    }
    lista.delete(sq);
    return [...lista];
  }
  function cancelarPre() {
    if (!pre) return false;
    pre = null;
    desenhar();
    atualizar();
    return true;
  }
  function executarPre() {
    if (!pre) return;
    const p = pre;
    if (!vezDoJogador() || !destinoReal(p.de, p.para, 'lance')) { cancelarPre(); return; }
    // Um instante depois da animação do lance do bot.
    setTimeout(() => {
      if (pre !== p) return;
      pre = null;
      if (!vezDoJogador() || !tentar(p.de, p.para, true)) { desenhar(); atualizar(); }
    }, 140);
  }

  // ── Lance do jogador ──────────────────────────────────────────
  function alvosDe(sq, m) {
    return (m || modo()) === 'pre' ? alvosPre(sq) : R.alvos(fenAtual(), sq);
  }
  function destinoReal(de, para, m) {
    m = m || (modo() === 'pre' ? 'pre' : 'lance');
    const lista = alvosDe(de, m);
    if (lista.includes(para)) return para;
    // Roque levando o rei até a própria torre, como nos grandes sites.
    const st = PGNParser.fenToBoard(m === 'pre' ? fenPre() : fenAtual());
    const p = c => st.board[8 - +c[1]][c.charCodeAt(0) - 97];
    const fila = st.turn === 'w' ? '1' : '8', rei = p(de), torre = p(para);
    if ((rei === 'K' || rei === 'k') && de === 'e' + fila && torre === (rei === 'K' ? 'R' : 'r') && para[1] === fila) {
      const r = para[0] === 'h' ? 'g' + fila : para[0] === 'a' ? 'c' + fila : null;
      if (r && lista.includes(r)) return r;
    }
    return null;
  }
  function movivel(sq) {
    if (!sq || !modo()) return false;
    return alvosDe(sq).length > 0;
  }
  function selecionar(sq) {
    selecionada = sq; alvos = alvosDe(sq);
    desenhar();
  }
  function soltarSelecao() { if (!selecionada) return; selecionada = null; alvos = []; desenhar(); }
  function tentar(de, para, animar) {
    const m = modo();
    if (!m) return false;
    const destino = destinoReal(de, para, m);
    if (!destino) return false;
    if (m === 'pre') {
      pre = { de, para: destino };
      selecionada = null; alvos = [];
      desenhar();
      atualizar();
      return true;
    }
    const st = PGNParser.fenToBoard(fenAtual());
    const peca = st.board[8 - +de[1]][de.charCodeAt(0) - 97];
    const promo = (peca === 'P' && destino[1] === '8') || (peca === 'p' && destino[1] === '1');
    selecionada = null; alvos = [];
    if (promo && window.Promocao) {
      // Escolha da peça (js/modules/promocao.js); cancelar desfaz a seleção.
      const fen = fenAtual();
      desenhar();
      Promocao.escolher({ casa: BoardUI.casaRect(destino), tabuleiro: $('board-canvas').getBoundingClientRect(), branca: peca === 'P', src: BoardUI.pieceSrc })
        .then(p => { if (p && fenAtual() === fen && modo() === 'lance') jogarUci(de + destino + p, de, destino, animar); else desenhar(); });
      return true;
    }
    return jogarUci(de + destino + (promo ? 'q' : ''), de, destino, animar);
  }
  function jogarUci(uci, de, destino, animar) {
    if (!aplicar(uci)) { desenhar(); return false; }
    desenhar([de, destino, !animar]);
    atualizar();
    if (!jogo.fim) { comentar(false); lanceDoBot(); }
    return true;
  }

  function jogarDigitado(e) {
    e.preventDefault();
    const campo = $('jg-lance');
    if (modo() !== 'lance') { aviso(jogo && !jogo.fim ? 'Espere a sua vez.' : 'Comece uma partida para jogar.'); return; }
    const uci = PGNParser.lanceDoTexto(campo.value, fenAtual(), R.lancesLegais(fenAtual()));
    if (!uci) { aviso(`"${campo.value.trim()}" não é um lance possível nesta posição.`); campo.select(); return; }
    campo.value = '';
    selecionada = null; alvos = [];
    if (!aplicar(uci)) { desenhar(); return; }
    desenhar([uci.slice(0, 2), uci.slice(2, 4), false]);
    atualizar();
    if (!jogo.fim) { comentar(false); lanceDoBot(); }
  }

  function ligarPonteiro() {
    const cv = $('board-canvas'), wrap = $('board-wrapper');
    const ghost = document.createElement('img');
    ghost.className = 'drag-ghost'; ghost.alt = ''; ghost.hidden = true;
    wrap.appendChild(ghost);
    let press = null;
    const sqAt = e => { const r = cv.getBoundingClientRect(); return BoardUI.xyToSq(e.clientX - r.left, e.clientY - r.top); };
    const pecaEm = sq => { const st = PGNParser.fenToBoard(fenAtual()); return st.board[8 - +sq[1]][sq.charCodeAt(0) - 97]; };
    const moverFantasma = e => {
      const r = wrap.getBoundingClientRect();
      const sz = BoardUI.sqSize() * (press && press.touch ? 1.35 : 1);
      const sobe = press && press.touch ? sz * 0.45 : 0;
      ghost.style.width = ghost.style.height = sz + 'px';
      ghost.style.transform = 'translate(' + (e.clientX - r.left - sz / 2) + 'px,' + (e.clientY - r.top - sz / 2 - sobe) + 'px)';
    };
    cv.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0], r = cv.getBoundingClientRect();
      const sq = BoardUI.xyToSq(t.clientX - r.left, t.clientY - r.top);
      if (sq && (movivel(sq) || (selecionada && destinoReal(selecionada, sq))) && e.cancelable) e.preventDefault();
    }, { passive: false });
    cv.addEventListener('pointerdown', e => {
      // Botão direito: desfaz o pré-lance marcado.
      if (e.pointerType === 'mouse' && e.button === 2) { cancelarPre(); soltarSelecao(); return; }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      ArrowSystem.clearManual();
      const sq = sqAt(e);
      if (!sq || !jogo) return;
      // Revendo lances antigos: um toque no tabuleiro volta para a partida.
      if (ver != null && !jogo.fim) { e.preventDefault(); irPara(null); return; }
      if (!modo()) return;
      e.preventDefault();
      if (selecionada && destinoReal(selecionada, sq)) { tentar(selecionada, sq, true); press = null; return; }
      if (movivel(sq)) {
        const ja = selecionada === sq;
        if (!ja) selecionar(sq);
        press = { sq, x: e.clientX, y: e.clientY, id: e.pointerId, ja, arrastando: false, touch: e.pointerType !== 'mouse' };
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
      } else { soltarSelecao(); cancelarPre(); press = null; }
    });
    cv.addEventListener('contextmenu', e => { if (jogo && !jogo.fim) e.preventDefault(); });
    cv.addEventListener('pointermove', e => {
      if (!press || e.pointerId !== press.id) {
        if (e.pointerType !== 'mouse') return;
        const sq = sqAt(e);
        cv.style.cursor = sq && movivel(sq) ? 'grab' : sq && alvos.includes(sq) ? 'pointer' : 'default';
        return;
      }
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
      if (p.arrastando) {
        ghost.hidden = true;
        BoardUI.setHover(null); BoardUI.setDrag(null);
        cv.style.cursor = 'grab';
        const para = cancelar ? null : sqAt(e);
        if (para && para !== p.sq && tentar(p.sq, para, false)) return;
        desenhar();
      } else if (p.ja) soltarSelecao();
    };
    cv.addEventListener('pointerup', e => soltar(e, false));
    cv.addEventListener('pointercancel', e => soltar(e, true));
  }

  // ── Botões da partida ─────────────────────────────────────────
  function voltar() {
    if (!jogo || jogo.fim) return false;
    // Desfaz até a última vez em que era a vez do jogador (o lance do bot e o seu).
    // Vez do jogador: desfaz a resposta do bot e o lance dele. Vez do bot
    // (ainda pensando): só o lance do jogador.
    let n = corDaVez() === jogo.cor ? 2 : 1;
    n = Math.min(n, jogo.lances.length);
    // Jogando de pretas, o primeiro lance do bot não se desfaz.
    if (botComeca() && jogo.lances.length - n < 1) n = jogo.lances.length - 1;
    if (n <= 0) return false;
    vez++; pensando = false;
    pre = null; ver = null; jogo.cpBot = null;
    const desfeito = jogo.lances[jogo.lances.length - 1];
    jogo.lances.length -= n; jogo.sans.length -= n; jogo.fens.length -= n;
    jogo.voltas++;
    selecionada = null; alvos = [];
    salvar();
    if (n === 1 && desfeito) desenhar([desfeito.slice(0, 2), desfeito.slice(2, 4)], true);
    else desenhar();
    atualizar();
    if (corDaVez() !== jogo.cor) lanceDoBot();
    return true;
  }

  // Depois do fim (levou mate, desistiu...): desfaz e a partida continua.
  function voltarDoFim() {
    if (!jogo || !jogo.fim) return;
    jogo.fim = null;
    pre = null; ver = null;
    if (!voltar()) {
      jogo.voltas++;
      salvar(); desenhar(); atualizar();
      if (corDaVez() !== jogo.cor) lanceDoBot();
    }
    $('jg-voltar').focus({ preventScroll: true });
  }

  // ── Rever os lances (setas, lista e teclado) ─────────────────
  function irPara(i) {
    if (!jogo) return;
    const ultimoI = jogo.fens.length - 1;
    if (i != null) i = Math.max(0, Math.min(ultimoI, i));
    if (i === ultimoI) i = null;
    const antes = ver == null ? ultimoI : ver, agora = i == null ? ultimoI : i;
    if (antes === agora) return;
    ver = i;
    selecionada = null; alvos = [];
    const u = n => jogo.lances[n - 1];
    if (agora === antes + 1) desenhar([u(agora).slice(0, 2), u(agora).slice(2, 4)]);
    else if (agora === antes - 1) desenhar([u(antes).slice(0, 2), u(antes).slice(2, 4)], true);
    else desenhar();
    atualizar();
  }
  const vistaI = () => (ver == null ? jogo.fens.length - 1 : ver);

  async function oferecerEmpate() {
    if (!vezDoJogador() || empateEspera > 0) return;
    const minha = ++vez;
    pensando = true;
    atualizar('Você ofereceu empate. O bot está pensando…');
    const botCor = jogo.cor === 'w' ? 'b' : 'w';
    const cp = await BotEngine.avaliar({ inicio: inicioDe(jogo), lances: jogo.lances.slice(), cor: botCor });
    await new Promise(ok => setTimeout(ok, 600));
    if (minha !== vez) return;
    pensando = false;
    // Aceita com a posição igual ou pior para ele.
    if (cp != null && cp <= 50) { terminar(null, 'Empate aceito pelo bot'); return; }
    empateEspera = 6;
    atualizar();
    aviso('O bot recusou o empate. Tente de novo daqui a alguns lances.');
  }

  let desistirTimer = null;
  function desistir() {
    if (!jogo || jogo.fim) return;
    const b = $('jg-desistir');
    if (!b.classList.contains('confirmar')) {
      b.classList.add('confirmar');
      b.querySelector('span').textContent = 'Confirmar';
      clearTimeout(desistirTimer);
      desistirTimer = setTimeout(() => { b.classList.remove('confirmar'); b.querySelector('span').textContent = 'Desistir'; }, 3500);
      return;
    }
    clearTimeout(desistirTimer);
    b.classList.remove('confirmar'); b.querySelector('span').textContent = 'Desistir';
    vez++;
    terminar(jogo.cor === 'w' ? 'b' : 'w', 'Você desistiu');
  }

  // ── PGN, análise e compartilhar ───────────────────────────────
  function pgn(j = jogo) {
    const d = new Date(j.quando || Date.now());
    const data = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
    const bot = `${nomeBot(j)} (${nomeNivel(j.nivel)})`;
    const f = j.fim;
    const res = !f ? '*' : f.vencedor == null ? '1/2-1/2' : f.vencedor === 'w' ? '1-0' : '0-1';
    const h = [
      ['Event', 'Partida contra o bot do Gambyte'], ['Site', 'gambyte.com.br'], ['Date', data],
      ['White', j.cor === 'w' ? 'Você' : bot], ['Black', j.cor === 'b' ? 'Você' : bot], ['Result', res],
      [j.cor === 'w' ? 'BlackElo' : 'WhiteElo', String(j.nivel)]
    ];
    if (f) h.push(['Termination', f.motivo]);
    if (j.inicio) h.push(['SetUp', '1'], ['FEN', j.inicio]);
    let txt = h.map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + '\n\n';
    // numeração a partir da posição inicial (a partida pode começar com as pretas)
    const pretasPrimeiro = inicioDe(j).split(' ')[1] === 'b';
    let num = +inicioDe(j).split(' ')[5] || 1;
    j.sans.forEach((s, i) => {
      const brancas = (i % 2 === 0) !== pretasPrimeiro;
      if (brancas) txt += `${num}. `;
      else if (i === 0) txt += `${num}... `;
      txt += s + ' ';
      if (!brancas) num++;
    });
    return txt + res;
  }
  function analisar(j = jogo) {
    if (!j || !j.lances.length) { aviso('A partida ainda não tem lances para analisar.'); return; }
    if (j.inicio) { (window.GambyteIr || (u => location.assign(u)))('/?fen=' + encodeURIComponent(j.fens[j.fens.length - 1])); return; }
    try { sessionStorage.setItem('gambyte_pgn_analisar', pgn(j)); } catch (e) { /* sem armazenamento */ }
    (window.GambyteIr || (u => location.assign(u)))('/?analisar=bot');
  }
  function copiar(txt, ok) {
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => aviso(ok), () => aviso('Não foi possível copiar.'));
    else aviso('Seu navegador não deixou copiar.');
  }
  const copiarPGN = j => { if (j && j.lances.length) copiar(pgn(j), 'PGN copiado.'); };
  async function compartilhar(j) {
    if (!j || !j.lances.length) return;
    const r = resultadoDe(j);
    const frase = r === 'vitoria' ? `Venci ${nomeBot(j)} (${j.nivel}) no Gambyte!`
      : r === 'derrota' ? `Perdi para ${nomeBot(j)} (${j.nivel}) no Gambyte. Revanche em breve.`
      : r === 'empate' ? `Empatei com ${nomeBot(j)} (${j.nivel}) no Gambyte.`
      : `Partida contra ${nomeBot(j)} (${j.nivel}) no Gambyte.`;
    const texto = frase + '\n\n' + pgn(j);
    if (navigator.share) {
      try { await navigator.share({ title: 'Minha partida no Gambyte', text: texto, url: 'https://gambyte.com.br/jogar' }); return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
    }
    copiar(texto + '\n\nhttps://gambyte.com.br/jogar', 'Partida copiada. Cole onde quiser compartilhar.');
  }

  // ── Tela ──────────────────────────────────────────────────────
  function aviso(msg) {
    const box = $('toast-container');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast info';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3800);
  }

  // Peças tomadas por cada lado e a diferença de material, na posição vista.
  const NOME_PECA = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
  function contar(fen) {
    const c = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    for (const ch of fen.split(' ')[0]) {
      const t = ch.toLowerCase();
      if (c.w[t] != null) c[ch === t ? 'b' : 'w'][t]++;
    }
    return c;
  }
  function capturadas() {
    const vazio = () => { $('jg-capt-bot').innerHTML = ''; $('jg-capt-voce').innerHTML = ''; };
    if (!jogo) return vazio();
    const ini = contar(inicioDe(jogo)), agora = contar(fenVista());
    const mat = cor => Object.keys(VAL).reduce((s, t) => s + (agora[cor][t] || 0) * VAL[t], 0);
    const dif = mat('w') - mat('b');
    // o que `quem` tomou: as peças que faltam do outro lado
    const html = quem => {
      const dele = quem === 'w' ? 'b' : 'w';
      let h = '';
      for (const t of ['p', 'n', 'b', 'r', 'q']) {
        const n = Math.max(0, ini[dele][t] - agora[dele][t]);
        if (n) h += `<span class="jg-capt-g">${`<img src="${typeof BoardUI !== 'undefined' && BoardUI.pieceSrc ? BoardUI.pieceSrc(dele === 'w' ? t.toUpperCase() : t.toLowerCase()) : `pieces/${NOME_PECA[t]}-${dele}.svg`}" alt="">`.repeat(n)}</span>`;
      }
      const vant = quem === 'w' ? dif : -dif;
      return h + (vant > 0 ? `<b>+${vant}</b>` : '');
    };
    const botCor = jogo.cor === 'w' ? 'b' : 'w';
    $('jg-capt-bot').innerHTML = html(botCor);
    $('jg-capt-voce').innerHTML = html(jogo.cor);
  }

  function atualizar(msg) {
    capturadas();
    if (!jogo) return;
    const status = $('jg-status');
    const xeque = !jogo.fim && PGNParser.isInCheck(PGNParser.fenToBoard(fenAtual()).board, corDaVez() === 'w');
    const revendo = ver != null;
    status.textContent = msg || (jogo.fim ? 'Partida encerrada'
      : revendo ? 'Revendo a partida. Toque no tabuleiro para voltar.'
      : pre && pensando ? 'Pré-lance marcado. O bot está pensando…'
      : pensando ? (motorPronto ? 'O bot está pensando…' : 'Carregando o motor…')
      : xeque ? 'Sua vez: você está em xeque!' : 'Sua vez');
    status.dataset.estado = jogo.fim ? 'fim' : pensando ? 'bot' : 'voce';
    $('jg-pensa').hidden = !pensando || !!jogo.fim;
    const lista = $('jg-lances');
    let html = '';
    const atual = vistaI();
    const lance = k => (k < jogo.sans.length
      ? `<button type="button" class="jg-l${k + 1 === atual ? ' atual' : ''}" data-i="${k + 1}">${jogo.sans[k]}</button>` : '<span></span>');
    // numa posição em que as pretas começam, a primeira linha tem só o lance delas
    const pp = inicioDe(jogo).split(' ')[1] === 'b', n0 = +inicioDe(jogo).split(' ')[5] || 1;
    for (let i = pp ? -1 : 0; i < jogo.sans.length; i += 2) {
      html += `<li><span class="jg-n">${n0 + (i + (pp ? 1 : 0)) / 2}.</span>${i < 0 ? '<span></span>' : lance(i)}${lance(i + 1)}</li>`;
    }
    lista.innerHTML = html || '<li class="jg-vazio">' + (botComeca() ? 'O bot começa.' : 'Faça o primeiro lance.') + '</li>';
    const marcado = lista.querySelector('.atual');
    if (lista.closest('dialog:not([open])')) { /* caixa fechada: nada a rolar */ }
    else if (!revendo || !marcado) lista.scrollTop = lista.scrollHeight;
    else if (marcado.offsetTop < lista.scrollTop || marcado.offsetTop + marcado.offsetHeight > lista.scrollTop + lista.clientHeight) lista.scrollTop = marcado.offsetTop - lista.clientHeight / 2;
    AberturaNome.mostrar($('jg-ab'), inicioDe(jogo) === INICIAL ? jogo.sans.slice(0, atual) : []);
    $('jg-ini').disabled = $('jg-ant').disabled = atual === 0;
    $('jg-prox').disabled = $('jg-ult').disabled = !revendo;
    const fim = !!jogo.fim;
    $('jg-acoes').hidden = fim;
    $('jg-digitar').hidden = fim;
    $('jg-fim').hidden = !fim;
    const minimo = botComeca() ? 1 : 0;
    $('jg-voltar').disabled = fim || jogo.lances.length <= minimo;
    $('jg-empate').disabled = fim || !vezDoJogador() || empateEspera > 0 || jogo.lances.length < 2;
    $('jg-desistir').disabled = fim;
  }

  // Painel de escolha (antes da partida e logo depois do fim). Com
  // `manter`, o tabuleiro continua com a posição final da partida.
  function voltarParaConfig(manter) {
    vez++; pensando = false;
    inicioPedido = null;
    pre = null; ver = null; selecionada = null; alvos = [];
    try { sessionStorage.removeItem(CHAVE_PARTIDA); } catch (e) { /* ok */ }
    document.body.classList.remove('jg-jogando');
    TelaApp.atualizar();
    $('jg-config').hidden = false;
    $('jg-partida').hidden = true;
    $('jg-pensa').hidden = true;
    if (!manter || !jogo) {
      jogo = null;
      mostrarAdversario(null);
      $('jg-cor-voce').textContent = '';
      BoardUI.setFlipped(corPedida === 'b');
      montarTabuleiro();
    } else montarTabuleiro();   // a largura muda quando a tela de app do celular sai
    marcarEscolhas();
    mostrarHist();
  }
  // Mexeu na escolha com a partida encerrada no tabuleiro: começa do zero.
  function limparFinal() {
    if (jogo && jogo.fim) { jogo = null; montarTabuleiro(); }
    if (!jogo) previa();
  }
  // Faixa de cima mostra quem foi escolhido, antes de começar.
  function previa() {
    const e = escolha();
    mostrarAdversario({ nivel: e.nivel, bot: e.bot });
    capturadas();
  }

  function marcarEscolhas() {
    for (const b of document.querySelectorAll('[data-nivel]')) { const s = +b.dataset.nivel === nivel; b.setAttribute('aria-checked', String(s)); b.tabIndex = s ? 0 : -1; }
    for (const b of document.querySelectorAll('[data-cor]')) b.setAttribute('aria-checked', String(b.dataset.cor === corPedida));
    for (const b of document.querySelectorAll('[data-estilo]')) { const s = b.dataset.estilo === estilo; b.setAttribute('aria-checked', String(s)); b.tabIndex = s ? 0 : -1; }
    $('jg-estilo-desc').textContent = ESTILO_DESC[estilo] || ESTILO_DESC[''];
    rotuloEstilo();
    $('jg-abertura-campo').hidden = estilo !== 'abertura';
    if (estilo === 'abertura' && !$('jg-abertura').dataset.montada) montarAberturas();
    const box = $('jg-escolhido');
    const f = faixaDe(nivel);
    // barra do celular: cada parada é um dos níveis dos botões
    const i = NIVEIS_BOTOES.indexOf(nivel), fim = NIVEIS_BOTOES.length - 1;
    $('jg-faixa').value = i;
    $('jg-faixa').style.setProperty('--p', i / fim * 100 + '%');
    $('jg-faixa').setAttribute('aria-valuetext', `${nivel}, ${f.nome}`);
    $('jg-menos').disabled = i === 0; $('jg-mais').disabled = i === fim;
    box.innerHTML = `${P.avatar(null, 'jg-av-grande')}<div><strong>Bot do Gambyte <span class="jg-chip">${nivel}</span></strong><p><b>${f.nome}.</b> ${f.desc}</p></div>`;
    if (!jogo) previa();
  }
  const ESTILO_DESC = {
    '': 'Joga no nível escolhido, sem preferência de lance.',
    agressivo: 'Prefere capturas, xeques e ataque ao rei.',
    solido: 'Prefere lances quietos e seguros.',
    gambitista: 'Joga com os peões na frente e evita trocas; mantém a tensão.',
    trocador: 'Troca peças sempre que pode e leva a partida para o final.',
    tatico: 'Prefere xeques, capturas e jogadas diretas contra o rei.',
    abertura: 'Começa pela abertura escolhida e depois joga no nível normal.'
  };
  function guardarPref() { try { localStorage.setItem(CHAVE_PREF, JSON.stringify({ nivel, cor: corPedida, estilo, abertura: aberturaId })); } catch (e) { /* ok */ } }

  function montarEscolhas() {
    $('jg-faixa').max = NIVEIS_BOTOES.length - 1;
    $('jg-niveis').innerHTML = NIVEIS_BOTOES.map(n =>
      `<button type="button" role="radio" data-nivel="${n}" aria-label="${n}, ${faixaDe(n).nome}"><b>${n}</b></button>`).join('');
  }

  // ── Histórico ─────────────────────────────────────────────────
  let histTodas = false;
  function quandoTxt(t) {
    const d = new Date(t), hoje = new Date();
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const dias = Math.round((new Date(hoje.toDateString()) - new Date(d.toDateString())) / 864e5);
    return dias === 0 ? 'hoje, ' + hora : dias === 1 ? 'ontem, ' + hora : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
  }
  const RES_TXT = { vitoria: 'Vitória', derrota: 'Derrota', empate: 'Empate', andamento: 'Não terminou' };
  function mostrarHist() {
    const h = lerHist().filter(x => x && x.lances && x.lances.length);
    $('jg-hist').hidden = !h.length;
    if (!h.length) return;
    const lista = histTodas ? h : h.slice(0, 6);
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    $('jg-hist-lista').innerHTML = lista.map(x => {
      const r = !x.fim ? 'andamento' : x.fim.vencedor == null ? 'empate' : x.fim.vencedor === x.cor ? 'vitoria' : 'derrota';
      const bot = P.porId(x.bot);
      const n = Math.ceil(x.lances.length / 2);
      return `<li data-id="${esc(x.id)}">${P.avatar(bot)}<div class="jg-h-info"><strong>${esc(bot ? bot.nome : 'Bot do Gambyte')} <span class="jg-chip">${x.nivel}</span></strong>` +
        `<small><span class="jg-h-res" data-r="${r}">${RES_TXT[r]}</span> · ${n} lance${n > 1 ? 's' : ''} · ${quandoTxt(x.quando || Date.now())}</small></div>` +
        `<div class="jg-h-acoes"><button type="button" data-acao="abrir">${x.fim ? 'Rever' : 'Continuar'}</button>` +
        `<button type="button" data-acao="pgn" title="Copiar PGN">PGN</button>` +
        `<button type="button" data-acao="apagar" class="jg-h-x" aria-label="Apagar esta partida" title="Apagar">×</button></div></li>`;
    }).join('') + (h.length > 6 ? `<li class="jg-h-mais"><button type="button" data-acao="todas">${histTodas ? 'Mostrar menos' : `Ver todas (${h.length})`}</button></li>` : '');
  }
  function acaoHist(e) {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    if (b.dataset.acao === 'todas') { histTodas = !histTodas; mostrarHist(); return; }
    const id = b.closest('[data-id]').dataset.id;
    const h = lerHist(), rec = h.find(x => x.id === id);
    if (!rec) return;
    if (b.dataset.acao === 'apagar') { gravarHist(h.filter(x => x.id !== id)); mostrarHist(); return; }
    const j = montarJogo(rec);
    if (!j) { aviso('Não foi possível abrir esta partida.'); return; }
    if (b.dataset.acao === 'pgn') { copiarPGN(j); return; }
    inicioPedido = j.inicio || null;
    novaPartida(j);
    if (innerWidth <= 760) document.querySelector('.jg-mesa').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Foto e nome da conta na faixa de baixo ("Você").
  function mostrarVoce() {
    let perfil = null;
    try { perfil = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null'); } catch (e) { /* ok */ }
    if (!perfil) return;
    if (perfil.nome) $('jg-nome-voce').textContent = perfil.nome.split(' ')[0];
    if (perfil.foto && /^(https:\/\/|data:image\/)/.test(perfil.foto)) {
      const av = $('jg-av-voce'), img = new Image();
      img.alt = ''; img.referrerPolicy = 'no-referrer';
      img.onload = () => { av.textContent = ''; av.appendChild(img); av.classList.add('com-foto'); };
      img.src = perfil.foto;
    }
  }

  // Setas do teclado nos grupos de escolha (radiogroup).
  function teclasGrupo(grupo, attr, aoEscolher) {
    grupo.addEventListener('keydown', e => {
      const bs = [...grupo.querySelectorAll(`[${attr}]`)].filter(b => !b.hidden);
      const i = bs.indexOf(document.activeElement);
      if (i < 0) return;
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const b = bs[(i + d + bs.length) % bs.length];
      b.focus(); aoEscolher(b);
    });
  }

  function iniciar() {
    montarEscolhas();
    mostrarVoce();
    const mudou = () => { guardarPref(); limparFinal(); marcarEscolhas(); };
    const porNivel = b => { nivel = +b.dataset.nivel; mudou(); };
    $('jg-niveis').addEventListener('click', e => { const b = e.target.closest('[data-nivel]'); if (b) porNivel(b); });
    teclasGrupo($('jg-niveis'), 'data-nivel', porNivel);
    const porFaixa = i => { nivel = NIVEIS_BOTOES[i]; mudou(); };
    $('jg-faixa').addEventListener('input', e => porFaixa(+e.target.value));
    $('jg-menos').addEventListener('click', () => porFaixa(NIVEIS_BOTOES.indexOf(nivel) - 1));
    $('jg-mais').addEventListener('click', () => porFaixa(NIVEIS_BOTOES.indexOf(nivel) + 1));
    const cores = document.querySelector('.jg-cores');
    const porCor = b => { corPedida = b.dataset.cor; guardarPref(); limparFinal(); marcarEscolhas(); if (!jogo) { BoardUI.setFlipped(corPedida === 'b'); desenhar(); } };
    cores.addEventListener('click', e => { const b = e.target.closest('[data-cor]'); if (b) porCor(b); });
    teclasGrupo(cores, 'data-cor', porCor);
    const porEstilo = b => { estilo = b.dataset.estilo; mudou(); };
    $('jg-estilos').addEventListener('click', e => { const b = e.target.closest('[data-estilo]'); if (b) porEstilo(b); });
    for (const b of $('jg-estilos').children) b.dataset.desc = ESTILO_DESC[b.dataset.estilo];   // celular: a descrição embaixo do nome
    teclasGrupo($('jg-estilos'), 'data-estilo', porEstilo);
    const porAbertura = b => { aberturaId = b.dataset.ab; marcarAbertura(false); guardarPref(); limparFinal(); };
    $('jg-abertura').addEventListener('click', e => { const b = e.target.closest('[data-ab]'); if (b) porAbertura(b); });
    teclasGrupo($('jg-abertura'), 'data-ab', porAbertura);
    $('jg-abertura-busca').addEventListener('input', filtrarAberturas);
    $('jg-abertura-busca').addEventListener('keydown', e => {
      const b = $('jg-abertura').querySelector('[data-ab]:not([hidden])');
      if (!b) return;
      if (e.key === 'Enter') { e.preventDefault(); porAbertura(b); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); b.focus(); }
    });
    $('jg-comecar').addEventListener('click', () => {
      if (window.Sons) setTimeout(Sons.preparar, 0);
      inicioPedido = null;
      novaPartida();
      if (innerWidth <= 760) document.querySelector('.jg-mesa').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    $('jg-hist-lista').addEventListener('click', acaoHist);
    $('jg-digitar').addEventListener('submit', jogarDigitado);
    $('jg-voltar').addEventListener('click', voltar);
    $('jg-fim-voltar').addEventListener('click', voltarDoFim);
    $('jg-ini').addEventListener('click', () => irPara(0));
    $('jg-ant').addEventListener('click', () => irPara(vistaI() - 1));
    $('jg-prox').addEventListener('click', () => irPara(vistaI() + 1));
    $('jg-ult').addEventListener('click', () => irPara(null));
    $('jg-lances').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) irPara(+b.dataset.i); });
    // Setas do teclado: rever a partida (fora dos grupos de escolha e campos).
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !$('jg-res').hidden) { $('jg-res-fechar').click(); return; }
      if (!jogo || e.altKey || e.ctrlKey || e.metaKey || !$('jg-res').hidden) return;
      if (e.target && e.target.closest && e.target.closest('[role="radiogroup"], [role="tablist"], input, textarea, select, [contenteditable]')) return;
      const ir = { ArrowLeft: () => irPara(vistaI() - 1), ArrowRight: () => irPara(vistaI() + 1), Home: () => irPara(0), End: () => irPara(null) }[e.key];
      if (!ir) return;
      e.preventDefault();
      ir();
    });
    $('jg-empate').addEventListener('click', oferecerEmpate);
    $('jg-desistir').addEventListener('click', desistir);
    $('jg-analisar').addEventListener('click', () => analisar());
    $('jg-copiar-pgn').addEventListener('click', () => copiarPGN(jogo));
    $('jg-compartilhar').addEventListener('click', () => compartilhar(jogo));
    $('jg-mudar').addEventListener('click', () => voltarParaConfig(false));
    // Caixa do resultado
    $('jg-res-analisar').addEventListener('click', () => analisar(resJogo));
    $('jg-res-pgn').addEventListener('click', () => copiarPGN(resJogo));
    $('jg-res-compartilhar').addEventListener('click', () => compartilhar(resJogo));
    // Fechou depois de desistir: volta para a escolha. Nos outros fins, a posição final fica na tela.
    const fecharCaixa = () => {
      dispatchEvent(new Event('gambyte:partida-fechada'));   // menu.js: convite do app
      const desistiu = jogo && resJogo === jogo && jogo.fim && jogo.fim.motivo === 'Você desistiu';
      fecharResultado();
      if (desistiu) voltarParaConfig(false);
    };
    $('jg-res-fechar').addEventListener('click', fecharCaixa);
    $('jg-res').addEventListener('click', e => { if (e.target === e.currentTarget) fecharCaixa(); });
    $('jg-res-revanche').addEventListener('click', () => {
      const j = resJogo;
      if (NIVEIS_BOTOES.includes(Math.max(200, j.nivel))) nivel = Math.max(200, j.nivel);   // revanche do antigo 100 sai no 200
      estilo = j.estilo || '';
      if (j.abertura) aberturaId = j.abertura;
      guardarPref(); marcarEscolhas();
      inicioPedido = j.inicio || null;
      novaPartida(null, j.inicio ? j.inicio.split(' ')[1] : null);
    });
    $('jg-res-rever').addEventListener('click', () => { inicioPedido = resJogo.inicio || null; novaPartida(resJogo); });
    $('jg-res-voltar').addEventListener('click', () => { inicioPedido = resJogo.inicio || null; novaPartida(resJogo); voltarDoFim(); });
    // Prende o foco dentro da caixa (Tab).
    $('jg-res').addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const fs = [...$('jg-res').querySelectorAll('button:not([hidden])')];
      const i = fs.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); fs[fs.length - 1].focus(); }
      else if (!e.shiftKey && i === fs.length - 1) { e.preventDefault(); fs[0].focus(); }
    });
    ligarPonteiro();
    ligarSobre();
    // Largura da coluna mudou (janela, fontes carregando): refaz o tabuleiro.
    let t, largura = 0;
    const refazer = () => { clearTimeout(t); t = setTimeout(montarTabuleiro, 120); };
    addEventListener('resize', refazer);
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(es => { const w = Math.round(es[0].contentRect.width); if (w !== largura) { largura = w; refazer(); } })
        .observe(document.querySelector('.jg-tab'));
    }
    mostrarMotor();
    if (!restaurarSalva()) voltarParaConfig(false);
  }

  // PC numa tela só: o texto da página e o rodapé vão para uma janela e voltam ao fechar
  // (no celular a tela de app usa os mesmos blocos).
  function ligarSobre() {
    const cx = $('jg-sobre-cx');
    let volta = [];
    $('jg-sobre-abrir').addEventListener('click', () => {
      volta = ['.jg-sobre', '.info-footer'].map(s => document.querySelector(s)).filter(Boolean).map(el => {
        const marca = document.createComment('sobre');
        el.before(marca); cx.append(el);
        return () => marca.replaceWith(el);
      });
      cx.showModal();
      cx.scrollTop = 0;
    });
    $('jg-feedback').addEventListener('click', e => { e.stopPropagation(); document.querySelector('.fb-botao')?.click(); });
    cx.addEventListener('close', () => { volta.forEach(f => f()); volta = []; });
    cx.addEventListener('click', e => { if (e.target === cx) cx.close(); });
    addEventListener('resize', () => cx.open && !$('jg-sobre-abrir').offsetParent && cx.close());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
