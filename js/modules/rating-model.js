/* ==============================================================
   MODULE: RatingModel
   Nível estimado de cada jogador numa partida.

   PIPELINE:
     MoveClassifier.computeStats() → precisão (escala dos grandes sites)
     RatingModel.fromAccuracy(precisão, lances, gafes, erros) → nível
     RatingModel.correlateOpponents() → ajuste quando os dois são fortes
   ============================================================== */
const RatingModel = (() => {

  // ──────────────────────────────────────────────────────────
  // fromAccuracy — NÍVEL DA PARTIDA A PARTIR DA PRECISÃO
  //
  // A precisão (já na escala dos grandes sites) é o que mais diz sobre o
  // nível de uma partida. Pontos da curva:
  //   50% → 550    70% → 1000   80% → 1350   85% → 1600   90% → 1850
  //   91% → 1900   93% → 2075   95% → 2300   96% → 2400   97% → 2500
  //   98% → 2600   99% → 2750
  // Ajustes:
  //   • Partida curta: poucos lances dizem menos, então o resultado fica
  //     um pouco mais perto de 1500 (com 12 lances fora do livro, 15% mais
  //     perto; a partir de 18 lances, sem ajuste).
  //   • Gafes e erros: cada gafe tira 90 pontos e cada erro 30, além do
  //     que já custaram na precisão (no máximo 3 gafes e 5 erros contam).
  // ──────────────────────────────────────────────────────────
  const CURVA = [
    [0, 300], [40, 400], [50, 550], [60, 775], [70, 1000], [75, 1175], [80, 1350],
    [85, 1600], [88, 1750], [90, 1850], [91, 1900], [93, 2075], [95, 2300], [96, 2400],
    [97, 2500], [98, 2600], [99, 2750], [100, 2900]
  ];
  function _curva(acc) {
    for (let i = 1; i < CURVA.length; i++) {
      const [a1, r1] = CURVA[i - 1], [a2, r2] = CURVA[i];
      if (acc <= a2) return r1 + (r2 - r1) * (acc - a1) / (a2 - a1);
    }
    return CURVA[CURVA.length - 1][1];
  }

  function _bruto(accuracy, nMoves, blunders, mistakes) {
    let r = _curva(Math.max(0, Math.min(100, accuracy)));
    r -= 90 * Math.min(blunders || 0, 3) + 30 * Math.min(mistakes || 0, 5);
    // Partida curta e fraca: poucos lances dizem pouco, puxa para 1500.
    if (r < 1500) {
      const peso = Math.min(1, 0.55 + (nMoves || 0) / 40);
      r = r * peso + 1500 * (1 - peso);
    }
    return r;
  }
  const _arred = r => Math.max(400, Math.min(3200, Math.round(r / 25) * 25));

  // Nível de um lado olhando só para ele (sem adversário nem contexto).
  function fromAccuracy(accuracy, nMoves, blunders, mistakes) {
    if (accuracy == null || !nMoves) return 1500;
    return _arred(_bruto(accuracy, nMoves, blunders, mistakes));
  }

  // ══════════════════════════════════════════════════════════════
  // estimarPartida — NÍVEL DOS DOIS LADOS, COM CONTEXTO
  //
  // Ajustado em 2026-11-18 contra o rating real de 30 partidas do
  // Chess.com (5 por faixa: ~400, 1000, 1500, 2000, 2400–2500 e GMs) e
  // mais 43 partidas da conta do dono do site.
  //   1. Precisão (curva acima) — sozinha separa mal os níveis: um 400
  //      faz 93% contra quem entrega peças, e um GM faz 88% numa partida
  //      dura contra outro GM.
  //   2. EQUILÍBRIO: por quantos meios-lances a partida ficou sem ninguém
  //      com +3 de vantagem. É o sinal que mais separa os níveis — entre
  //      fortes a partida segue parelha por muito tempo; entre fracos
  //      alguém entrega material cedo. Também cobre o tamanho da partida:
  //      acertar tudo em 8 lances diz pouco; segurar 70 lances diz muito.
  //   3. Adversário: o nível de cada um é puxado para o do outro, somado
  //      à diferença de precisão (jogou melhor que um 2000 → acima dele).
  //   4. Rating conhecido (WhiteElo/BlackElo do PGN, ex.: partidas
  //      importadas do Chess.com/Lichess): 45% do resultado (menos com
  //      precisão acima de 90%, ver _pesoElo).
  //   Quem jogou pior nunca fica acima de quem jogou melhor.
  //   Piso: o nível nunca fica mais de 100 abaixo da curva da precisão
  //   (pedido do dono: 95% x 74% numa partida curta ≈ 1875 x 1150).
  //   Resultado no teste: sem rating no PGN, 35 de 60 a até 500 pontos do
  //   rating real (antes 29); com rating no PGN, 51 de 60.
  //   O ritmo (bullet/blitz) foi testado e não ajudou — fica de fora.
  //
  // lado = { accuracy, lances, equilibrio } (de computeStats);
  // ctx  = cabeçalhos do PGN (opcional).
  // ══════════════════════════════════════════════════════════════
  const NIV_A = -1890, NIV_PREC = 0.347, NIV_EQ = 819, NIV_PISO = 100;
  const NIV_ADV = 0.2, NIV_DIF = 20, NIV_ELO = 0.45, NIV_ADV_FOLGA = 400;
  // 2026-12-03, pedido do dono: os níveis estavam um pouco baixos (94% de
  // precisão num bullet entre jogadores de ~900 dava só 1450). Os dois
  // lados sobem 125 pontos, depois de todo o resto do cálculo.
  // 2026-12-12, pedido do dono: partida ruim não ganha o bônus (um 200 com
  // 50% saía 625). Inteiro a partir de 70% de precisão, zero em 50% ou menos.
  const NIV_BONUS = 125;
  const _bonus = acc => NIV_BONUS * Math.max(0, Math.min(1, (acc - 50) / 20));
  // 2026-12-11, pedido do dono: 98,4% num PGN com rating ~1000 dava só
  // ~1900, porque o rating do PGN levava metade do resultado. Como no Game
  // Review do Chess.com (nível da partida pela qualidade dos lances), uma
  // atuação muito acima do rating deve aparecer: o peso do rating cai de
  // 0,5 (precisão até 90%) para 0,25 (98% ou mais). Abaixo de 90% nada muda.
  // Mesmo dia, pedido do dono ("diminui um pouquinho esse viés": um 2850
  // com 92% contra um 1000 saía 2400 só pelo próprio rating): meio-termo
  // 0,45 até 90% e 0,2 com 98% ou mais. Bateria por faixa: 47 de 60 a até
  // 500 do rating real (48 com 0,5/0,25; 44 com 0,35/0,15, que pesava
  // demais nos GMs).
  const NIV_ELO_ALTA = 0.2;
  const _pesoElo = acc => NIV_ELO - (NIV_ELO - NIV_ELO_ALTA) * Math.max(0, Math.min(1, (acc - 90) / 8));

  // 2026-12-26: com rating no PGN, a partida é comparada com o que este
  // cálculo costuma dar a quem tem aquele rating, numa partida daquele
  // tamanho (ajustado em 1.440 partidas de 400 a GM, conferido em outras
  // 1.440). Antes era comparada com o próprio rating; como o cálculo muda
  // pouco de um nível para o outro, um 400 saía 479 acima e um GM 468 abaixo.
  // Partida normal = o próprio rating; melhor ou pior, acima ou abaixo.
  const NIV_NORMAL = 1576, NIV_NORMAL_ELO = 0.138, NIV_NORMAL_TAM = 136;
  const _entre0e1 = v => Math.max(0, Math.min(1, v));
  function _comparado(r, p, elo, lances, acc, distancia) {
    const normal = NIV_NORMAL + NIV_NORMAL_ELO * elo + NIV_NORMAL_TAM * Math.log(lances / 60);
    // Partida ótima de quem tem rating baixo continua aparecendo inteira
    // (pedido de 2026-12-11), e ratings muito distantes, que a referência não
    // tem, ficam na conta antiga.
    const k = (normal > elo ? _entre0e1((98 - acc) / 8) : 1) * _entre0e1(2 - distancia / 300);
    return elo + (1 - p) * (r - elo - k * (normal - elo));
  }

  // 2026-12-24: um final parelho e arrastado (rei e peão contra rei, 169
  // meios-lances) dava 3050 a quem fez 88%. Partida longa só mostra força
  // com precisão alta: o que passa de 70 meios-lances já no final, com poucas
  // peças, conta inteiro com 93% de média dos dois lados e nada com 90% ou
  // menos. Só o final: cortar toda partida longa piorava os GMs (288 partidas).
  const NIV_EQ_LIVRE = 70;
  function _equilibrio(eu, adv) {
    const e = eu.equilibrio || 0;
    const k = Math.max(0, Math.min(1, ((eu.accuracy + adv.accuracy) / 2 - 90) / 3));
    const livre = Math.max(NIV_EQ_LIVRE, eu.equilibrioPecas || 0);
    return Math.min(e, livre) + Math.max(0, e - livre) * k;
  }

  function _base(lado, eq) {
    const c = _curva(Math.max(0, Math.min(100, lado.accuracy)));
    const r = NIV_A + NIV_PREC * c + NIV_EQ * Math.log(1 + eq);
    return Math.max(r, c - NIV_PISO);
  }

  function _um(eu, adv, eloEu, eloAdv) {
    const eq = _equilibrio(eu, adv);
    const dif = Math.max(-400, Math.min(400, NIV_DIF * (eu.accuracy - adv.accuracy)));
    let r = _base(eu, eq) * (1 - NIV_ADV) + (_base(adv, eq) + dif) * NIV_ADV;
    // Só o rating do adversário é conhecido (ex.: partida contra o bot):
    // vale o dele somado à diferença de precisão.
    // No máximo 400 acima do que os lances mostram: 60% contra o 3200 dava 2725.
    const elo = eloEu > 0 ? eloEu : eloAdv > 0 ? Math.min(eloAdv, r + NIV_ADV_FOLGA) + dif : 0;
    const p = _pesoElo(eu.accuracy);
    if (elo > 0) r = _comparado(r, p, elo, eu.lances + adv.lances, eu.accuracy, eloEu > 0 && eloAdv > 0 ? Math.abs(eloEu - eloAdv) : 0);
    return r + _bonus(eu.accuracy);
  }

  // 2026-12-28, pedido do dono: 88% dos dois lados entre dois 1465 dava 1625, e
  // quem faz 86 a 90% tem rating mediano de 1850 (519 jogadores). O nível da
  // PARTIDA pesa mais os lances: nada até 78% de precisão, 60% a partir de 86%,
  // só para cima e no máximo 250 pontos (sem o limite, um 600 com 88% ia de 750
  // a 1425). O nível geral da pessoa (DNA) passa ctx.pessoa e não usa isto.
  const NIV_LANCES = 0.6, NIV_LANCES_MAX = 250;
  // 2026-12-28: partida decidida cedo contava como jogo fraco até para quem a
  // decidiu (1300 a 1700 que venceram rápido com 75 a 80% saíam 196 abaixo do
  // rating). Quem vence sem ter sido menos preciso conta como se o equilíbrio
  // tivesse durado 60% da partida, até 40 lances; sobe no máximo 250 pontos.
  const _rapida = (eu, adv) => ({ ...eu, equilibrio: Math.max(eu.equilibrio || 0, Math.min(40, .6 * (eu.lances + adv.lances))) });
  // 2027-01-01, o dono: 97% contra o bot de 1600 dava 2400, com a partida ganha
  // desde o lance 9. Com o jogo decidido é fácil acertar: o que passa do rating
  // só conta inteiro se a partida ficou disputada por 45 meios-lances (erro em
  // 5.760 atuações: 201 para 169).
  const NIV_DISPUTA = 45;
  function _daPartida(eu, adv, eloEu, eloAdv, venceu) {
    const disputa = eu.equilibrio == null ? 1 : eu.equilibrio / NIV_DISPUTA;
    let r = _um(eu, adv, eloEu, eloAdv);
    if (venceu && eu.accuracy >= adv.accuracy) {
      eu = _rapida(eu, adv);
      r = Math.max(r, Math.min(r + NIV_LANCES_MAX, _um(eu, adv, eloEu, eloAdv)));
    }
    r += Math.min(NIV_LANCES_MAX, NIV_LANCES * _entre0e1((eu.accuracy - 78) / 8) * Math.max(0, _um(eu, adv, 0, 0) - r));
    // Pedido do dono: 3 lances com 100% davam 2500. Com menos de 20 lances
    // próprios fora do livro, o que passa do rating (1200, sem rating) encolhe.
    const ref = eloEu || Math.min(eloAdv || 1200, 1600);
    return r > ref ? ref + (r - ref) * _entre0e1(Math.min(eu.lances / 20, disputa)) : r;
  }

  function estimarPartida(w, b, ctx) {
    if (!w || !b || w.accuracy == null || b.accuracy == null || !(w.lances > 0) || !(b.lances > 0)) {
      return { white: w ? w.rating : null, black: b ? b.rating : null };
    }
    const elo = k => parseInt((ctx && ctx[k]) || '', 10) || 0;
    const conta = ctx && ctx.pessoa ? _um : _daPartida;
    let rw = conta(w, b, elo('WhiteElo'), elo('BlackElo'), ctx && ctx.Result === '1-0');
    let rb = conta(b, w, elo('BlackElo'), elo('WhiteElo'), ctx && ctx.Result === '0-1');
    if (w.accuracy > b.accuracy + 0.5 && rb > rw - 25) rb = rw - 25;
    if (b.accuracy > w.accuracy + 0.5 && rw > rb - 25) rw = rb - 25;
    return { white: _arred(rw), black: _arred(rb) };
  }

  // Contexto da partida aberta (cabeçalhos do PGN), para quem não tem.
  let _ctxAtual = null;
  function definirContexto(headers) { _ctxAtual = headers || null; }
  function contextoAtual() { return _ctxAtual; }

  // ══════════════════════════════════════════════════════════════
  // correlateOpponents — CONTEXTO DE CONFRONTO
  //
  // Problema que resolve: fromAccuracy avalia cada jogador isoladamente,
  // olhando só pra qualidade dos próprios lances. Isso funciona bem
  // quando os dois jogadores têm nível parecido, mas falha quando um
  // grande mestre enfrenta outro grande mestre: o VENCEDOR já recebe
  // o rating que merece (isso já está ótimo, não mexemos nisso), mas
  // o PERDEDOR pode ser jogado lá pra baixo (ex.: 1600, 2150) só
  // porque, em termos absolutos, seus lances "perderam" mais
  // centipawns contra uma defesa/ataque de outro GM — o que não
  // significa que ele jogue nesse nível.
  //
  // Regra geral pedida:
  //   • Contra oponente fraco/mediano → não faz sentido puxar nada,
  //     a avaliação isolada já é confiável (não mexe).
  //   • "Player normal" perdendo pra um GM → a faixa dele continua
  //     em torno do próprio rating (não infla só por causa do
  //     adversário ser forte).
  //   • Nível alto perdendo pra nível alto → o rating do perdedor
  //     sobe em direção ao nível da partida, MAS só se o desempenho
  //     dele não mostrar sinais reais de jogo ruim (poucos erros
  //     graves, precisão ainda alta). Se ele realmente jogou mal
  //     (tipo um 2000 jogando igual um 1000, por desatenção), o
  //     rating cai mesmo — isso é natural e deve ser preservado.
  //
  // selfStats = { accuracy, blunders, mistakes } do PRÓPRIO jogador
  // (os mesmos valores já calculados por computeStats/fromAccuracy).
  // Nunca altera o lado com rating mais alto — o vencedor/melhor
  // desempenho sempre fica com o valor que já calculou sozinho.
  // ══════════════════════════════════════════════════════════════
  function correlateOpponents(selfRating, selfStats, opponentRating) {
    if (selfRating == null || opponentRating == null) return selfRating;
    // Só o lado mais fraco na comparação pode ser puxado para cima.
    if (selfRating >= opponentRating) return selfRating;

    const gap = opponentRating - selfRating;

    // Oponente precisa ser efetivamente forte (nível Mestre+) para
    // "carregar" o nível da partida. Contra oponentes medianos, a
    // avaliação isolada de fromAccuracy já é confiável — não mexe.
    if (opponentRating < 2200) return selfRating;

    // Gap pequeno = já estão em faixas parecidas, não precisa ajustar.
    if (gap < 250) return selfRating;

    const acc       = selfStats?.accuracy  ?? 100;
    const blunders  = selfStats?.blunders  ?? 0;
    const mistakes  = selfStats?.mistakes  ?? 0;

    // Só puxa pra cima quem REALMENTE sustentou um nível de jogo alto
    // naquela partida (mesmo perdendo): precisão sólida, zero blunders e
    // no máximo um erro leve. Isso é o que separa "GM teve um jogo duro
    // contra outro GM" de "player normal perdeu pro GM jogando do jeito
    // dele" — o segundo caso não bate nesse padrão e fica com sua própria
    // faixa de rating, como pedido. Se o desempenho realmente despencou
    // (poucos acertos, blunders, vários erros), a queda é natural e não
    // deve ser corrigida — fica como está.
    const sustentouNivelAlto = acc >= 72 && blunders === 0 && mistakes <= 2;
    if (!sustentouNivelAlto) return selfRating;

    // ── Magnitude do "puxão" ──────────────────────────────────
    // Cresce com a força do oponente (mais forte = "carrega" mais
    // o nível da partida) e com o próprio desempenho (precisão alta
    // e zero blunders puxam mais forte que uma vitória "suja").
    const forcaOponente = Math.max(0, Math.min(1, (opponentRating - 2200) / 500)); // 0 em 2200 → 1 em 2700+
    const qualidadeProp = Math.max(0, Math.min(1, (acc - 72) / 23));               // 0 em 72% → 1 em 95%+

    const puxaoBase = Math.min(gap * 0.6, 550);
    const puxao = puxaoBase * (0.4 + 0.4 * forcaOponente + 0.2 * qualidadeProp);

    // Nunca ultrapassa (nem encosta) no rating do oponente — o
    // vencedor/melhor desempenho sempre fica no topo.
    const ratingAjustado = Math.min(selfRating + puxao, opponentRating - 50);
    return Math.round(ratingAjustado / 25) * 25;
  }

  // ── Texto de faixa ──────────────────────────────────────────
  function toRange(rating) {
    if (rating >= 2700) return { label: String(rating), range: 'Nível Super-GM',            emoji: '👑' };
    if (rating >= 2500) return { label: String(rating), range: 'Nível Grande Mestre',        emoji: '🏆' };
    if (rating >= 2300) return { label: String(rating), range: 'Nível Mestre Internacional', emoji: '⭐' };
    if (rating >= 2000) return { label: String(rating), range: 'Nível Mestre',               emoji: '🎓' };
    if (rating >= 1800) return { label: String(rating), range: 'Avançado',                   emoji: '🔥' };
    if (rating >= 1500) return { label: String(rating), range: 'Intermediário+',             emoji: '📈' };
    if (rating >= 1200) return { label: String(rating), range: 'Intermediário',              emoji: '📊' };
    if (rating >= 1000) return { label: String(rating), range: 'Iniciante+',                 emoji: '🌱' };
    return               { label: String(rating), range: 'Iniciante',                        emoji: '♟' };
  }

  return { fromAccuracy, estimarPartida, definirContexto, contextoAtual, toRange, correlateOpponents };
})();