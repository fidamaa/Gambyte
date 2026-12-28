/* ==============================================================
   MODULE: bot-engine.js
   O lance do bot no "Jogar contra o bot", em cada nível.

   - Até 2400: todos os lances possíveis são avaliados, cada um cai numa
     categoria pelo quanto perde de chance de vitória (melhor, bom,
     imprecisão, erro, gafe) e o nível diz a preferência por categoria
     (ver PREFERENCIAS e _porCategoria). O que separa os níveis é a
     frequência de erros simples; gafe é incomum até no 100 e rara a
     partir do 1000; de 2000 em diante é muito rara, menos da metade da de gente (dono,
     2026-12-12). O UCI_LimitStrength do Stockfish saiu daqui: com ele,
     o 1800 entregava partida de graça.
   - Do 200 ao 2400, com o modelo humano carregado: o lance é sorteado pela chance
     que gente daquele nível tem de jogá-lo (modelo-humano.js); o Stockfish só barra
     o que quebra as regras do dono (ver _humano). Sem modelo, o jeito de cima.
   - 2450 ao 3000: o modelo humano; o 3200 (e quem não tem o modelo) é o Stockfish direto.
   - Repetição: o bot não volta a uma posição repetida (empate) quando
     não está claramente pior, igual à sugestão do Modo Livre.

   As chances de cada nível foram ajustadas jogando bot contra bot e
   medindo com a própria análise do Gambyte (precisão e nível estimado).
   (bancada local, fora do site: _prints/calibrar-bot.html).

   Depende de: stockfish-manager.js, pgn-parser.js, free-play.js (regras)
   ============================================================== */
const BotEngine = (() => {
  // Níveis medidos (bot contra bot). O Jogar oferece de 200 a 3200.
  const NIVEIS = [400, 800, 1200, 1500, 1800, 2200, 2500];
  const MIN = 200, MAX = 3200, PASSO = 50;
  // O 100 saiu das opções, mas partidas salvas e em andamento contra ele continuam (e a linha
  // dele na tabela é a ponta para calcular o 200 de antes dela).
  const valido = n => typeof n === 'number' && n >= 100 && n <= MAX && n % PASSO === 0;
  const DESVANTAGEM_CLARA = 150; // centipeões: abaixo disso, repetir para empatar vale

  // Perda de cada tipo de lance, em pontos de CHANCE DE VITÓRIA (0–100), a
  // mesma escala da precisão da análise (MoveClassifier). Em centipeões, um
  // bot ganhando por +8 podia "errar" dois peões sem que isso contasse na
  // precisão, e o 800 saía com 90%; em chance de vitória, cada tipo de erro
  // custa o mesmo na precisão em qualquer posição.
  const FAIXAS = {
    melhor:     [0, 2],
    bom:        [2, 5],
    imprecisao: [5, 10],
    erro:       [10, 16],
    gafe:       [16, Infinity]   // na análise a gafe é 20+; a folga cobre a conta mais curta do bot
  };
  const TIPOS = Object.keys(FAIXAS);
  const limitar = cp => Math.max(-2000, Math.min(2000, cp));
  const chance = cp => { const v = limitar(cp); return 100 / (1 + Math.exp(-0.3 * Math.sign(v) * Math.pow(Math.abs(v) / 100, 1.3))); };

  // Preferência por categoria (%) em cada nível; entre dois níveis, mistura.
  //                melhor  bom  imprecisão  erro  gafe
  const PREFERENCIAS = [
    [100,  [0,    14,   42,   34,   10]],   // o 100 nunca escolhe o melhor (pedido do dono, 2026-12-17)
    [400,  [5,    25,   40,   25,   5]],
    [800,  [16,   32,   36,   14.5, 1.5]],
    [1200, [34,   40,   17,   4.5,  4.5]],
    [1500, [47,   35,   11,   3.5,  3.5]],
    // 1500 em diante mais humanos: o 1800 jogava com 98% de precisão e nunca errava (dono, 2026-12-17).
    // 2026-12-18, pedido do dono: o 1800 com 86–88% de precisão em média, a escada toda mais
    // fraca, sem mais gafes (só menos "melhor" e mais bom/imprecisão; erro e gafe nunca acima do
    // nível de baixo). Medido na bancada (_prints/calibrar-bot.html, bot contra bot, 10–14 lados
    // por nível): 1200 84,7 · 1500 86,8 · 1800 87,3 · 2000 88,7 · 2200 92,1. Bot contra bot
    // infla o nível estimado (~+300 a +500); a palavra final é do dono, jogando.
    // 2026-12-26, dono aprovou mais gafes do 1200 ao 1800 (o 1600 quase não entregava o jogo).
    // Na análise real do site, gafes por 40 lances: 1200 1,1 · 1500 a 1800 ~0,9 (gente 1,1–1,7).
    [1800, [46,   34,   14,   3,    3]],
    [2000, [50,   31,   16,   3,    0]],
    [2200, [69,   22,   8,    1,    0]],
    [2400, [72,   20,   7,    1,    0]]
  ];
  const CHANCE_MIN = .03;    // erro só se ao menos 3 em 100 pessoas do nível jogariam o lance
  const NA_ABERTURA = .8;      // até o lance 15 errava bem mais que gente (abaixo do 2000)
  const NO_MEIO = -.25;         // lances 16 a 30: saía uns 7 pontos acima de gente (abaixo do 2000)
  const NO_FINAL = -.3;       // do lance 31 em diante o bot jogava certo demais: menos força
  const ABERTURA = 5;        // primeiros lances de cada lado: só melhor ou bom, entre os 6 do motor (nada de h5, Ca6)
  const DIRETO = [[2450, { depth: 13, movetime: 600 }], [2500, { depth: 16, movetime: 1000 }], [3200, { depth: 18, movetime: 1600 }]];

  function perfil(nivel) {
    if (!valido(nivel)) nivel = 1200;
    if (nivel > 2400) return (DIRETO.find(d => nivel <= d[0]) || DIRETO[2])[1];
    const k = Math.max(1, PREFERENCIAS.findIndex(x => nivel <= x[0]));
    const [n1, a] = PREFERENCIAS[k - 1], [n2, b] = PREFERENCIAS[k];
    const t = (nivel - n1) / (n2 - n1), x = (nivel - 100) / 2300;
    return {
      pref: a.map((v, i) => v + (b[i] - v) * t),
      depth: Math.round(6 + 6 * x),          // quanto ele calcula para avaliar os lances
      // Conferência: perda máxima aceita e quanto o motor calcula para conferir.
      // só barra a gafe: com 8,5 e 7 o erro sorteado virava o melhor lance e o 1800 jogava perfeito
      limite: nivel < 1000 ? Infinity : FAIXAS.gafe[0],
      conferir: nivel < 1800 ? { depth: 14, movetime: 600 } : { depth: 18, movetime: 1200 },
      // Deixar passar uma captura óbvia: normal até o 500, erro até o 950, gafe do 1000 em diante.
      deixou: nivel <= 500 ? 0 : nivel < 1000 ? FAIXAS.erro[0] : FAIXAS.gafe[0],
      // Chance de largar uma peça de graça (ver ingenuo): toda hora no 100, some no 800.
      // Os níveis baixos eram firmes demais (pedido do dono, 2026-12-16).
      solto: Math.max(0, (800 - nivel) / 700),
      // Categoria sorteada sem lance: chance de procurar um lance pior que não
      // perca (deixar a peça solta passar) em vez de cair no melhor. Sempre no
      // 100, some no 1000: era assim que o 100 acabava jogando o melhor.
      desvia: Math.max(0, Math.min(1, (1000 - nivel) / 900)),
      // quantos lances entram na avaliação; do 1000 ao 1999 todos, senão a gafe
      // (o lance que não vê a ameaça) fica fora da lista e nunca sai
      linhas: nivel >= 1000 && nivel < 2000 ? 99 : Math.round(40 - 28 * x)
    };
  }

  // ── Jogar como gente (modelo h1, 2026-12-28) ──────────────────
  // Nível do site → [nível no modelo (escala do Lichess), temperatura (menor que 1
  // concentra nos lances mais comuns), peso da gafe, força]. Força: quanto pesa contra o
  // lance a perda dele (0 = só a chance de gente; negativa enfraquece). Entre duas linhas, mistura.
  const HUMANO = [
    // [nível, modelo, concentração, peso da gafe, força, precisão a manter na partida]. Força e
    // alvo calculados em posições reais e conferidos em partidas inteiras. 2026-12-28.
    [200, 500, 1, 1, -.4, 62], [400, 700, 1, 1, -.4, 65], [600, 900, 1, 1.8, -.4, 68], [800, 1100, 1, 1.8, -.8, 70],
    [1000, 1300, 1, 1.8, -.7, 73], [1200, 1500, 1, 1.8, -1, 73], [1400, 1700, 1, 1.8, -.9, 77], [1600, 1800, 1, 1.8, -1, 79],
    [1800, 1950, 1, 1.2, -1.2, 80], [2000, 1700, 1, .03, -1.4, 76], [2200, 1800, 1, .015, -1.2, 79], [2400, 1800, 1, .012, -1.1, 80],
    [2600, 1800, 1, .01, -1, 81], [2800, 2500, .75, 0, 0, 86], [3000, 2900, .55, 0, .4, 88]
  ];
  function doHumano(nivel) {
    const k = Math.max(1, HUMANO.findIndex(x => nivel <= x[0]));
    const a = HUMANO[k - 1], b = HUMANO[k], t = Math.max(0, Math.min(1, (nivel - a[0]) / (b[0] - a[0])));
    return [1, 2, 3, 4, 5].map(i => (a[i] || 0) + ((b[i] || 0) - (a[i] || 0)) * t);
  }
  // Abaixo de 600 o modelo é mais fraco: vai entrando aos poucos (no 200, nada).
  const usaModelo = nivel => typeof ModeloHumano !== 'undefined' && nivel > 200 && nivel <= 3000 && Math.random() < (nivel - 200) / 400;
  // O arquivo (6 MB) baixa uma vez; enquanto não chega, o bot joga como antes, sem esperar.
  let pronto = false;
  function chancesDeGente(pos) {
    const pedido = ModeloHumano.lances(pos).then(r => { if (r) pronto = true; return r; });
    return Promise.race([pedido, new Promise(ok => setTimeout(() => ok(null), pronto ? 8000 : 500))]);
  }
  function preparar() {
    if (typeof ModeloHumano === 'undefined' || pronto) return;
    chancesDeGente({ fens: [PGNParser.INITIAL_FEN], legais: FreePlay.regras.lancesLegais(PGNParser.INITIAL_FEN), nivel: 1500 });
  }

  const sortear = lista => lista[Math.floor(Math.random() * lista.length)];

  // ── O mínimo de qualquer jogador ──────────────────────────────
  // Até um 400 não leva uma peça para onde ela é capturada de graça (ou por
  // uma peça mais barata) e não passeia com o rei. Os erros do bot são os de
  // gente: deixar uma peça que já estava atacada, não ver o garfo ou o mate.
  const VALOR = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const pecaEm = (board, sq) => board[8 - +sq[1]][sq.charCodeAt(0) - 97];
  const valor = pc => (pc ? VALOR[pc.toLowerCase()] : 0);
  // Lance de rei que não é roque.
  function reiAnda(st, u) {
    const peca = pecaEm(st.board, u.slice(0, 2));
    return !!peca && peca.toLowerCase() === 'k' && Math.abs(u.charCodeAt(0) - u.charCodeAt(2)) < 2;
  }
  function ingenuo(fen, u) {
    const st = PGNParser.fenToBoard(fen);
    const eu = fen.split(' ')[1];
    const de = u.slice(0, 2), para = u.slice(2, 4);
    const peca = pecaEm(st.board, de);
    if (!peca) return false;
    // Rei andando à toa no meio-jogo (o roque e a captura com o rei valem;
    // no final, com poucas peças, o rei pode e deve andar).
    if (peca.toLowerCase() === 'k') {
      const pecas = st.board.flat().filter(x => x && !'pPkK'.includes(x)).length;
      return pecas > 6 && Math.abs(de.charCodeAt(0) - para.charCodeAt(0)) < 2 && !pecaEm(st.board, para);
    }
    const depois = PGNParser.applyMoveUCI(st, u);
    if (!depois) return false;
    const fenDepois = PGNParser.boardToFen(depois);
    const movida = u.length > 4 ? (eu === 'w' ? u[4].toUpperCase() : u[4]) : peca;
    const ganho = valor(pecaEm(st.board, para));
    // Capturas que ganham ou trocam material ficam de fora.
    if (ganho >= valor(movida)) return false;
    const capturas = FreePlay.regras.lancesLegais(fenDepois).filter(m => m.slice(2, 4) === para);
    if (!capturas.length) return false;
    const menor = Math.min(...capturas.map(m => valor(pecaEm(depois.board, m.slice(0, 2)))));
    if (menor < valor(movida) - ganho) return true;
    // Atacada por peça igual ou maior: só é ruim se ninguém defende a casa.
    const teste = PGNParser.fenToBoard(fenDepois);
    teste.board[8 - +para[1]][para.charCodeAt(0) - 97] = eu === 'w' ? 'q' : 'Q';
    const f = PGNParser.boardToFen(teste).split(' ');
    f[1] = eu; f[3] = '-';
    const defesa = FreePlay.regras.lancesLegais(f.join(' ')).some(m => m.slice(2, 4) === para);
    return !defesa;
  }
  // Posições da partida, lances legais e os que repetiriam posição.
  function contexto(inicio, lances) {
    const R = FreePlay.regras;
    const fens = [inicio];
    let st = PGNParser.fenToBoard(inicio);
    for (const u of lances) { st = PGNParser.applyMoveUCI(st, u); fens.push(PGNParser.boardToFen(st)); }
    const fen = fens[fens.length - 1];
    const vistas = new Map();
    for (const f of fens) { const s = R.assinatura(f); vistas.set(s, (vistas.get(s) || 0) + 1); }
    const aqui = vistas.get(R.assinatura(fen)) || 0;
    const legais = R.lancesLegais(fen);
    const evitar = legais.filter(u => {
      let n = 0;
      try { n = vistas.get(R.assinatura(PGNParser.boardToFen(PGNParser.applyMoveUCI(st, u)))) || 0; } catch (e) { /* lance inválido */ }
      return n >= 2 || (aqui >= 2 && n >= 1);
    });
    return { fen, fens, legais, evitar, alternativas: legais.filter(u => !evitar.includes(u)) };
  }

  // Linhas de uma busca: [{ uci, cp }] com cp do ponto de vista de quem joga.
  function linhas(res, legais) {
    const out = [];
    if (!res || !res.pvLines) return out;
    for (let k = 0; k < res.pvLines.length; k++) {
      const pv = res.pvLines[k], cp = res.evals[k];
      if (!pv || cp == null) continue;
      const uci = pv.split(' ')[0];
      if (legais.includes(uci) && !out.some(l => l.uci === uci)) out.push({ uci, cp });
    }
    return out;
  }

  // Perda de um lance, em pontos de chance de vitória. Ganhando com folga,
  // quase todo lance perde ~0 de chance; aí a perda vem do material (e da
  // distância do mate), senão o bot passeava sem nunca dar o mate.
  function perdaDe(melhor, cp) {
    let d = Math.max(0, chance(melhor) - chance(cp));
    if (melhor >= 400) {
      d = Math.max(d, (Math.min(melhor, 3000) - Math.min(cp, 3000)) / 50);
      if (melhor > 20000) d = Math.max(d, cp > 20000 ? (melhor - cp) * 1.5 : 25);
    }
    return Math.min(d, 60);
  }
  const tipoDe = perda => TIPOS.find(t => perda < FAIXAS[t][1]) || 'gafe';

  // Personalidade: o que o lance é (captura, xeque, peça, avanço, roque),
  // para cada bot preferir o seu jeito entre lances parecidos.
  function feitio(fen, st, u) {
    const de = u.slice(0, 2), para = u.slice(2, 4);
    const peca = pecaEm(st.board, de), alvo = pecaEm(st.board, para);
    const eu = fen.split(' ')[1];
    const t = peca ? peca.toLowerCase() : '';
    const depois = PGNParser.applyMoveUCI(st, u);
    const frente = eu === 'w' ? +para[1] - +de[1] : +de[1] - +para[1];
    return {
      captura: !!alvo || (t === 'p' && de[0] !== para[0]),
      troca: !!alvo && valor(alvo) === valor(peca),
      xeque: !!depois && PGNParser.isInCheck(depois.board, eu !== 'w'),
      peca: t,
      avanco: frente > 0 && (eu === 'w' ? +para[1] >= 5 : +para[1] <= 4),
      recuo: frente < 0,
      roque: t === 'k' && Math.abs(de.charCodeAt(0) - para.charCodeAt(0)) === 2,
      rei: !!depois && pertoDoRei(depois.board, para, eu === 'w' ? 'k' : 'K')
    };
  }
  // A casa de chegada fica a até 2 casas do rei adversário.
  function pertoDoRei(board, sq, rei) {
    const r = board.findIndex(l => l.includes(rei));
    if (r < 0) return false;
    const c = board[r].indexOf(rei);
    return Math.max(Math.abs(8 - +sq[1] - r), Math.abs(sq.charCodeAt(0) - 97 - c)) <= 2;
  }
  // Estilos que o jogador escolhe no /jogar. Só pesam DENTRO da categoria que
  // o nível sorteou (ver _porCategoria), então não mudam a força do nível.
  const ESTILOS = {
    agressivo: { captura: 1.8, xeque: 2.5, ataque: 1.8, rei: 2, recuo: .4, troca: .8 },
    solido: { captura: .8, xeque: .6, ataque: .6, rei: .7, recuo: 1.4, troca: 1.6, roque: 3, dama: .6 },
    // 2026-12-21: mais três. Gambitista: peões na frente, evita trocar, mantém a tensão.
    gambitista: { peao: 1.9, ataque: 1.5, troca: .5, dama: .7, xeque: 1.3, recuo: .6 },
    trocador: { troca: 3.2, captura: 1.5, dama: 1.2, xeque: .8, ataque: .7 },
    tatico: { xeque: 3, captura: 1.8, rei: 1.5, troca: .7, recuo: .6, dama: 1.2 }
  };
  function pesoEstilo(estilo, f) {
    if (!estilo) return 1;
    let w = 1;
    if (f.captura) w *= estilo.captura || 1;
    if (f.troca) w *= estilo.troca || 1;
    if (f.xeque) w *= estilo.xeque || 1;
    if (f.avanco) w *= estilo.ataque || 1;
    if (f.recuo) w *= estilo.recuo || 1;
    if (f.roque) w *= estilo.roque || 1;
    if (f.rei) w *= estilo.rei || 1;
    if (f.peca === 'p') w *= estilo.peao || 1;
    if (f.peca === 'q') w *= estilo.dama || 1;
    return w;
  }

  // Perda de um lance do bot. Além da chance de vitória, conta o material:
  // com a partida decidida a chance quase não muda, mas deixar de pegar um
  // cavalo continua sendo gafe para quem joga (pedido do dono, 2026-12-12).
  // 75 centipeões = imprecisão, 150 = erro, 240 = gafe.
  function perda(melhor, cp) {
    if (cp < -20000 && melhor > -20000) return 60;   // entrou em mate evitável
    const ate = v => Math.max(-1000, Math.min(1000, v));
    return Math.max(perdaDe(melhor, cp), (ate(melhor) - ate(cp)) / 15);
  }
  // Captura óbvia: toma peça mais valiosa, ou peça (não peão) sem defesa.
  function capturaObvia(fen, st, u) {
    const alvo = valor(pecaEm(st.board, u.slice(2, 4))), minha = valor(pecaEm(st.board, u.slice(0, 2)));
    if (alvo < 3) return false;
    if (alvo - minha >= 2 && minha < 100) return true;
    const depois = PGNParser.boardToFen(PGNParser.applyMoveUCI(st, u));
    return !FreePlay.regras.lancesLegais(depois).some(m => m.slice(2, 4) === u.slice(2, 4));
  }
  // Até 2400: avalia os lances possíveis, separa por categoria e sorteia a
  // categoria pela preferência do nível. Categoria sem lance nesta posição
  // passa a vez para a mais leve ao lado, nunca para uma pior: assim a gafe
  // só sai na frequência dela. Exceção nos níveis bem baixos (p.desvia): aí
  // ele prefere um lance pior que não perca a partida a cair no melhor.
  // Dentro da categoria, os lances que perdem menos e o gosto da
  // personalidade pesam mais.
  async function _porCategoria(p, inicio, lances, permitidos, estilo) {
    const res = await StockfishManager.analyzePosition(inicio, p.depth, Math.min(permitidos.length, p.linhas), lances, null,
      { movetime: 1800, searchMoves: permitidos });
    const cands = linhas(res, permitidos);
    if (!cands.length) return { uci: res && permitidos.includes(res.bestMove) ? res.bestMove : sortear(permitidos), melhor: null };
    const melhor = cands[0].cp;
    const st = lances.reduce((s, u) => PGNParser.applyMoveUCI(s, u), PGNParser.fenToBoard(inicio));
    const fen = PGNParser.boardToFen(st);
    const comeco = Math.floor(lances.length / 2) < ABERTURA;
    const grupos = TIPOS.map(() => []);
    const obvias = new Set(cands.filter(c => capturaObvia(fen, st, c.uci)).map(c => c.uci));
    // Só cobra a captura se ela é mesmo o lance (o melhor pode ser um mate, ou ela pode ser armadilha).
    const pegar = obvias.has(cands[0].uci) && melhor < 20000;
    (comeco ? cands.slice(0, 6) : cands).forEach((c, i) => {
      c.perda = perda(melhor, c.cp);
      if (pegar && !obvias.has(c.uci) && c.perda < p.deixou) c.perda = p.deixou;
      c.k = TIPOS.indexOf(tipoDe(c.perda));
      // O mínimo (ver ingenuo): não leva a peça para onde ela é tomada de graça.
      if (i !== 0 && c.k >= 2 && Math.random() >= p.solto && ingenuo(fen, c.uci)) return;
      // Em nenhum nível o rei anda com erro ou gafe (pedido do dono,
      // 2026-12-17); o roque vale. Sai um lance de outra peça da categoria.
      if (i !== 0 && c.k >= 3 && reiAnda(st, c.uci)) return;
      grupos[c.k].push(c);
    });
    let r = Math.random() * p.pref.reduce((a, b) => a + b, 0), k = 0;
    while (k < TIPOS.length - 1 && (r -= p.pref[k]) > 0) k++;
    if (comeco) k = Math.min(k, 1);
    if (k > 0 && !grupos[k].length && Math.random() < p.desvia) {
      // "Não perde": não deixa o bot pior do que -1,5 (ou 1,5 abaixo do melhor,
      // se ele já está perdendo). Recapturar e fugir do mate seguem valendo,
      // porque aí todo outro lance perde.
      const naoPerde = c => c.cp > Math.min(-150, melhor - 150);
      const ordem = [];
      for (let j = k - 1; j >= 1; j--) ordem.push(j);
      for (let j = k + 1; j <= (comeco ? 2 : TIPOS.length - 1); j++) ordem.push(j);
      const j = ordem.find(x => grupos[x].some(naoPerde));
      if (j != null) { k = j; grupos[k] = grupos[k].filter(naoPerde); }
    }
    while (!grupos[k].length) k--;           // "melhor" nunca está vazio
    // Ficou no grupo "melhor" (abertura, ou nada pior que não perca): os
    // níveis bem baixos ainda trocam o lance do motor por outro do grupo.
    if (k === 0 && grupos[0].length > 1 && Math.random() < p.desvia) grupos[0] = grupos[0].filter(c => c !== cands[0]);
    // Gafe é gafe também na análise (20+): se der, não fica na beirada dos 16.
    const claras = k === 4 ? grupos[k].filter(c => c.perda >= 22) : [];
    const lista = claras.length ? claras : grupos[k], base = Math.min(...lista.map(c => c.perda));
    const pesos = lista.map(c => Math.exp(-(c.perda - base) / (1 + 2 * k)) * pesoEstilo(estilo, feitio(fen, st, c.uci)));
    let q = Math.random() * pesos.reduce((a, b) => a + b, 0), i = 0;
    while (i < lista.length - 1 && (q -= pesos[i]) > 0) i++;
    const escolha = { uci: lista[i].uci, melhor, cp: lista[i].cp, tipo: TIPOS[k], perda: lista[i].perda, primeiro: lista[i] === cands[0] };
    if (escolha.tipo === 'gafe' || p.limite === Infinity) return escolha;
    return _conferir(p, inicio, lances, permitidos, escolha);
  }

  async function _conferir(p, inicio, lances, permitidos, escolha) {
    // Conferência: força total, todos os lances contra o escolhido.
    const [topo, meu] = [
      linhas(await StockfishManager.analyzePosition(inicio, p.conferir.depth, 1, lances, null, { movetime: p.conferir.movetime, searchMoves: permitidos }), permitidos)[0],
      linhas(await StockfishManager.analyzePosition(inicio, p.conferir.depth, 1, lances, null, { movetime: p.conferir.movetime, searchMoves: [escolha.uci] }), permitidos)[0]
    ];
    if (!topo || !meu || topo.uci === meu.uci) return escolha;
    return perda(topo.cp, meu.cp) < p.limite ? escolha : { uci: topo.uci, melhor: topo.cp, cp: topo.cp, tipo: 'melhor', perda: 0 };
  }

  // O sorteio é pela chance humana. O motor avalia só os lances que gente jogaria
  // (mais o melhor dele) e tira os que quebram as regras: abertura só com lance
  // bom, peça não vai de graça (ver ingenuo), rei não anda com erro, e do 2000
  // para cima não existe gafe. Sem modelo, devolve null.
  // Peso de cada lance avaliado: a chance de gente, menos o que as regras barram.
  // `notas` vem do melhor para o pior. Separado para a bancada usar a mesma conta.
  function pesar(p, fen, jogados, notas, topo, gente, temp, pesoGafe, estilo, forca = 0) {
    const melhor = Math.max(notas[0].cp, topo ? topo.cp : -Infinity);
    const st = PGNParser.fenToBoard(fen);
    const comeco = Math.floor(jogados / 2) < ABERTURA;
    const obvias = new Set(notas.filter(c => capturaObvia(fen, st, c.uci)).map(c => c.uci));
    const pegar = obvias.has(notas[0].uci) && melhor < 20000;
    const lista = [];
    const f = forca + (jogados >= 60 ? NO_FINAL : p.nivel >= 2000 ? 0 : jogados < 30 ? NA_ABERTURA : NO_MEIO);
    for (const c of notas) {
      c.perda = perda(melhor, c.cp);
      if (pegar && !obvias.has(c.uci) && c.perda < p.deixou) c.perda = p.deixou;
      c.k = TIPOS.indexOf(tipoDe(c.perda));
      const chanceDele = gente.find(x => x.uci === c.uci)?.p || 0;
      if (c !== notas[0]) {
        if (c.k >= 2 && chanceDele < CHANCE_MIN) continue;
        if (comeco && c.k >= 2) continue;
        if (c.k >= 2 && Math.random() >= p.solto && ingenuo(fen, c.uci)) continue;
        if (c.k >= 3 && reiAnda(st, c.uci)) continue;
      }
      c.peso = Math.pow(chanceDele, 1 / temp) * (c.k === 4 ? pesoGafe : 1) * Math.exp(-f * Math.min(c.perda, 20) / 10)
        * pesoEstilo(estilo, feitio(fen, st, c.uci));
      lista.push(c);
    }
    return { melhor, lista };
  }

  // A mesma força em toda partida (dono: o nível escolhido é o que se enfrenta): o bot acompanha a
  // própria precisão; acima do alvo, solta mais os erros que gente faz; abaixo, segura. Cada gafe
  // já feita deixa a próxima mais rara. A memória é pelos lances jogados, então voltar lance vale.
  const feitos = new Map(), PESO_ALVO = 6, GANHO = .12, LIMITE_AJUSTE = 1.2;
  const precisaoLance = d => 100 * Math.exp(-Math.pow(Math.max(0, d - 1) / 7, 1.3));   // a da análise do site
  function historico(lances) {
    for (let k = lances.length - 1; k > 0; k -= 2) { const h = feitos.get(lances.slice(0, k).join(' ')); if (h) return h; }
    return { n: 0, s: 0, g: 0 };
  }
  function ajuste(alvo, h) {
    const atual = Math.pow((PESO_ALVO * Math.sqrt(alvo) + h.s) / (PESO_ALVO + h.n), 2);
    return Math.max(-LIMITE_AJUSTE, Math.min(LIMITE_AJUSTE, (alvo - atual) * GANHO));
  }
  const anotar = (lances, r, h) => r && feitos.set([...lances, r.uci].join(' '),
    { n: h.n + 1, s: h.s + Math.sqrt(Math.max(1, precisaoLance(r.perda || 0) - (lances.length < 30 ? 8 : 0))), g: h.g + (r.perda >= FAIXAS.gafe[0] ? 1 : 0) });

  async function _humano(p, ctx, inicio, lances, permitidos, estilo) {
    const [rating, temp, pesoGafe, forca, alvo] = doHumano(p.nivel);
    const h = historico(lances);
    const gente = await chancesDeGente({ fens: ctx.fens.slice(-8), legais: ctx.legais, nivel: Math.round(rating), ritmo: 'rapida' });
    if (!gente) return null;
    const cands = [];
    let soma = 0;
    for (const x of gente) {
      if (!permitidos.includes(x.uci)) continue;
      cands.push(x); soma += x.p;
      if (cands.length >= 12 || cands.length >= 5 && soma > .97) break;
    }
    const prof = p.nivel < 1800 ? 12 : 14;
    const buscar = async (ucis, n) => linhas(await StockfishManager.analyzePosition(inicio, prof, n, lances, null, { movetime: 1200, searchMoves: ucis }), ucis);
    const topo = (await buscar(permitidos, 1))[0];
    const ucis = cands.map(x => x.uci);
    if (topo && !ucis.includes(topo.uci)) ucis.push(topo.uci);
    const notas = await buscar(ucis, ucis.length);
    if (!notas.length) return null;
    const { melhor, lista } = pesar(p, ctx.fen, lances.length, notas, topo, gente, temp, pesoGafe * Math.pow(.4, h.g), estilo, forca + ajuste(alvo, h));
    let q = Math.random() * lista.reduce((a, c) => a + c.peso, 0), i = 0;
    while (i < lista.length - 1 && (q -= lista[i].peso) > 0) i++;
    const c = lista[i];
    const escolha = { uci: c.uci, melhor, cp: c.cp, tipo: TIPOS[c.k], perda: c.perda, primeiro: c === notas[0] };
    const r = p.nivel >= 2000 && escolha.tipo !== 'gafe' ? await _conferir(p, inicio, lances, permitidos, escolha) : escolha;
    anotar(lances, r, h);
    return r;
  }

  // 2450 em diante: o Stockfish direto.
  async function _direto(p, inicio, lances, permitidos) {
    const res = await StockfishManager.analyzePosition(inicio, p.depth, 1, lances, null,
      { movetime: p.movetime, searchMoves: permitidos.length ? permitidos : null });
    const uci = res && permitidos.includes(res.bestMove) ? res.bestMove : null;
    return { uci: uci || sortear(permitidos), melhor: res && res.evals ? res.evals[0] : null };
  }

  /**
   * Lance do bot na posição depois de `lances` (UCI) a partir de `inicio`.
   * Resolve com { uci, melhor (avaliação do bot, cp do lado dele), tipo }.
   */
  async function escolher({ inicio, lances, nivel, estilo }) {
    const p = perfil(nivel);
    const ctx = contexto(inicio, lances);
    if (!ctx.legais.length) return null;
    if (ctx.legais.length === 1) return { uci: ctx.legais[0], melhor: null, tipo: 'unico' };
    p.nivel = valido(nivel) ? nivel : 1200;
    // Do 2600 ao 3000 também é gente (modelo), com o perfil do 2400; sem o modelo (sala de aula), o motor.
    const humano = usaModelo(p.nivel) ? (p.pref ? p : Object.assign(perfil(2400), { nivel: p.nivel })) : null;
    const buscar = async permitidos => (humano && await _humano(humano, ctx, inicio, lances, permitidos, estilo))
      || (p.pref ? _porCategoria : _direto)(p, inicio, lances, permitidos, estilo);
    if (ctx.evitar.length && ctx.alternativas.length) {
      const r = await buscar(ctx.alternativas);
      // Sem repetir, o bot ficaria claramente pior: aí repetir (empatar) vale.
      if (r && r.melhor != null && r.melhor < -DESVANTAGEM_CLARA) return buscar(ctx.legais);
      return r;
    }
    return buscar(ctx.legais);
  }

  // Desistência: gente desiste quando a partida está perdida de vez, em
  // vez de levar o mate. `avaliacoes` são as avaliações do próprio bot nos
  // lances dele (cp do lado dele, a mais recente por último). Desiste com
  // ~6 peões ou mais de desvantagem em 3 lances seguidos, nunca antes do
  // lance 15. Sem isso, os últimos lances de uma partida perdida (que a
  // análise conta quase todos como 100%) inflavam a precisão e o nível
  // estimado do bot.
  const DESISTE_CP = -600, DESISTE_SEGUIDOS = 3, DESISTE_LANCE = 15;
  function deveDesistir(avaliacoes, lances) {
    // Lances sem avaliação (lance único) não contam.
    const av = (avaliacoes || []).filter(v => v != null);
    if (av.length < DESISTE_SEGUIDOS || Math.floor((lances || 0) / 2) < DESISTE_LANCE) return false;
    return av.slice(-DESISTE_SEGUIDOS).every(v => v <= DESISTE_CP);
  }

  // Avaliação da posição para o lado `cor` ('w' ou 'b'), força total.
  async function avaliar({ inicio, lances, cor }) {
    const res = await StockfishManager.analyzePosition(inicio, 12, 1, lances, null, { movetime: 900 });
    const cp = res && res.evals ? res.evals[0] : null;
    if (cp == null) return null;
    const vez = contexto(inicio, lances).fen.split(' ')[1];
    return vez === cor ? cp : -cp;
  }

  // perdaDe e feitio também servem às peças fantasmas (fantasmas.js).
  return { NIVEIS, MIN, MAX, PASSO, ESTILOS, valido, escolher, avaliar, ajuste, preparar, HUMANO, pesar, perda, contexto, perfil, ingenuo, deveDesistir, perdaDe, feitio };
})();
