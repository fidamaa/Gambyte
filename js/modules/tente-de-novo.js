/* Os erros grandes da partida (gafe, erro, chance perdida) e as regras da revisão deles, feita no tabuleiro
   da análise (js/pages/index-redesign.js): os passos do "Ver o erro" e o que vale no "Tentar achar".
   Errou a primeira tentativa: a posição entra na repetição espaçada do Suas posições (DNATreino), quando o
   DNA guardou o momento.
   Quem é "você": o lado que a pessoa tocou nesta partida; depois, o nome do DNA (PlayerDNA.meusNomes).
   Sem nenhum é palpite: o último lado escolhido em "Mostrar análise de" ou o de baixo do tabuleiro. */
const TenteDeNovo = (() => {
  const GRAVES = ['blunder', 'mistake', 'miss'];
  const norm = s => String(s || '').trim().toLowerCase();
  let escolha = '';

  document.addEventListener('click', e => { const b = e.target.closest('[data-pov]'); if (b) escolha = b.dataset.pov === 'both' ? '' : b.dataset.pov; }, true);
  window.addEventListener('gambyte:partida', () => { escolha = ''; });

  // O lado com o seu nome. seguro: false quando o nome é só o mais visto em uma ou duas partidas guardadas
  function peloNome(p) {
    const h = (p || UIController.partida() || {}).headers || {};
    try {
      const nomes = PlayerDNA.meusNomes().map(norm), cor = nomes.includes(norm(h.White)) ? 'white' : nomes.includes(norm(h.Black)) ? 'black' : '';
      if (!cor) return { cor };
      const nome = norm(cor === 'white' ? h.White : h.Black), visto = PlayerDNA.nomesDisponiveis().find(d => norm(d.nome) === nome);
      const buscado = norm(JSON.parse(localStorage.getItem('gambyte_import_v1') || '{}').usuario);
      return { cor, seguro: !!PlayerDNA.sitesAtivos() || nomes.length > 1 || nome === 'você' || nome === buscado || !visto || visto.partidas > 2 };
    } catch (e) { return { cor: '' }; }   // sem DNA
  }
  // O lado de quem a partida é, ou '' quando não se sabe
  function certo(p) {
    if (escolha) return escolha;
    const n = peloNome(p);
    return n.seguro ? n.cor : '';
  }
  function lado(p) {
    const c = escolha || peloNome(p).cor;
    if (c) return c;
    let pov = '';
    try { pov = localStorage.getItem('gambyte_pov') || ''; } catch (e) { /* sem armazenamento */ }
    return pov === 'white' || pov === 'black' ? pov : BoardUI.isFlipped() ? 'black' : 'white';
  }
  function momentos(cor) {
    const p = typeof UIController !== 'undefined' && UIController.partida();
    if (!p || !p.movesData || !p.fensBefore) return [];
    cor = cor || lado(p);
    return p.movesData.filter((m, i) => m && m.color === cor && GRAVES.includes(m.classification) && m.bestMoveUCI && p.fensBefore[i] && !m.isCheckmate);
  }

  // id do momento no treino do DNA (gid:ply), só se o DNA guardou esse momento
  function idTreino(partida, i) {
    try {
      const chave = partida.moves.join(' ').slice(0, 600);
      const item = PlayerDNA.lerTudo().find(x => x.chave === chave);
      if (!item) return null;
      const det = [item.w, item.b].flatMap(l => (l && l.tr && l.tr.det) || []);
      return det.some(d => d.p === i) ? (item.gameId || PlayerDNA.hashChave(item.chave)) + ':' + i : null;
    } catch (e) { return null; }
  }

  // A primeira tentativa errada (ou desistir sem tentar) conta no treino
  function errou(p, i) {
    const id = idTreino(p, i);
    if (id && typeof DNATreino !== 'undefined') DNATreino.responder(id, false, true);
  }
  const san = (fen, uci) => PGNParser.uciToSan(PGNParser.fenToBoard(fen), uci) || uci;
  const joga = (fen, uci) => { const s = uci && PGNParser.applyMoveUCI(PGNParser.fenToBoard(fen), uci); return s ? PGNParser.boardToFen(s) : null; };
  // O melhor lance, outro do motor quase igual a ele (Excelente ou melhor) ou um xeque-mate
  function acertou(m, fen, uci) {
    const EP = MoveClassifier.epFromCp;
    return uci === m.bestMoveUCI || san(fen, uci).includes('#')
      || (m.altUCI || []).some(a => a && a.uci === uci && a.ev != null && m.bestEval != null && EP(m.bestEval) - EP(a.ev) < 0.02);
  }

  // "Ver o erro", um meio-lance por passo (os campos são os de UIController.quadro; espera: até o passo seguinte).
  // Só lances da partida e da linha que a análise guardou.
  function passos(p, i) {
    const m = p.movesData[i], antes = p.fensBefore[i], BOM = ['brilliant', 'great', 'best-move', 'excellent'];
    const captura = (fen, u) => { const s = PGNParser.fenToBoard(fen).board, c = q => s[8 - q[1]][q.charCodeAt(0) - 97]; return !!c(u.slice(2, 4)) || (/p/i.test(c(u.slice(0, 2))) && u[0] !== u[2]); };
    const casa = u => u.slice(2, 4), lances = (fen, ucis) => {
      const l = [];
      for (const uci of ucis) { const depois = joga(fen, uci); if (!depois) break; l.push({ uci, fen: depois, tira: captura(fen, uci), san: san(fen, uci) }); fen = depois; }
      return l;
    };
    // O erro; a resposta, se ela foi o castigo; e a retomada na mesma casa, para a troca aparecer inteira.
    // O lance guardado não diz a peça da promoção: ela sai da posição seguinte da partida.
    const casas = fen => String(fen).split(' ')[0], jogado = k => {
      const u = (p.movesData[k] || {}).playedMoveUCI;
      return u && ['', 'q', 'r', 'b', 'n'].map(x => u + x).find(x => casas(joga(p.fensBefore[k], x)) === casas(p.fensAfter[k]));
    };
    const r = p.movesData[i + 1], ruim = lances(antes, [i, i + 1, i + 2].map(jogado));
    const castigo = m.classification !== 'miss' && ruim[1] && ((m.pvDepois || [])[0] === ruim[1].uci || BOM.includes(r.classification));
    ruim.length = Math.min(ruim.length, !castigo ? 1 : ruim[2] && ruim[1].tira && ruim[2].tira && casa(ruim[2].uci) === casa(ruim[1].uci) ? 3 : 2);
    // O melhor lance; mais dois da linha do motor quando a ideia só aparece no terceiro (captura, xeque ou promoção).
    const pv = m.pvMelhor || [], bom = lances(antes, pv[0] === m.bestMoveUCI ? pv.slice(0, 3) : [m.bestMoveUCI]);
    const forte = x => !!x && (x.tira || /[+#=]/.test(x.san)), retoma = bom[1] && bom[1].tira && casa(bom[1].uci) === casa(bom[0].uci);
    if (bom.length && (/#/.test(bom[0].san) || (bom[0].tira && !retoma) || !forte(bom[2]))) bom.length = 1;

    const ult = i > 0 && p.movesData[i - 1] && p.movesData[i - 1].playedMoveUCI, sq = u => [u.slice(0, 2), casa(u)];
    const hl0 = ult ? sq(ult) : [], linha = (l, n) => l.slice(0, n).map(x => x.uci), melhor = { color: m.color, evalAfter: m.bestEval ?? m.evalBefore };
    const l = ruim.map((x, k) => ({ fen: x.fen, uci: x.uci, linha: linha(ruim, k + 1), cls: k ? null : m.classification, barra: p.movesData[i + k].evalAfter == null ? null : p.movesData[i + k], espera: k === ruim.length - 1 ? 1500 : 1000 }));
    for (let k = ruim.length - 1; k >= 0; k--) l.push({ fen: k ? ruim[k - 1].fen : antes, uci: ruim[k].uci, reverso: true, antes: !k, linha: linha(ruim, k), hl: k ? sq(ruim[k - 1].uci) : hl0, espera: 650 });
    l.push({ fen: antes, uci: null, antes: true, hl: hl0, seta: m.bestMoveUCI, barra: melhor.evalAfter == null ? null : melhor, espera: 1300 });
    bom.forEach((x, k) => l.push({ fen: x.fen, uci: x.uci, linha: linha(bom, k + 1), cls: k ? null : 'best-move', motor: k === bom.length - 1, espera: 1000 }));
    return l;
  }

  return { momentos, lado, certo, passos, acertou, errou, san, joga };
})();
