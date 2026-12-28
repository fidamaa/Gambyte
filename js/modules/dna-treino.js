/* ==============================================================
   MODULE: dna-treino.js
   O treino personalizado do DNA: transforma cada erro das partidas da
   pessoa em um diagnóstico concreto e num treino feito com as posições
   dela. Tudo no navegador, sem API: são regras de xadrez em cima da
   análise do Stockfish.

   1. Ao registrar uma partida (PlayerDNA.registrar), cada lance que
      perdeu chance de vitória ganha uma CAUSA (o que aconteceu no
      tabuleiro) e um CONTEXTO (fase, relógio, se estava melhor):
        pecas     peça deixada sem defesa (moveu para casa atacada, tirou
                  a defesa de outra, não viu a ameaça, peão perdido)
        troca     conta errada numa troca (capturou e perdeu mais)
        golpe     golpe do adversário (garfo, cravada/espeto, ataque
                  descoberto, combinação)
        rei       mate permitido ou ataque ao rei com xeques
        perdido   golpe que você tinha e não viu (mate, garfo, peça
                  solta, promoção)
        abertura / plano / tecnica   lance sem perda de material que
                  piora a posição (na abertura, no meio-jogo, no final)
      O CUSTO de cada lance é a chance de vitória que ele jogou fora
      (a mesma conta da classificação: Expected Points). Somado por
      partida, vira "quanto esse tipo de erro custa por partida".
   2. perfil(): junta as últimas partidas e ordena os vazamentos pelo
      custo, com exemplos das próprias partidas, quando acontecem e se
      estão diminuindo.
   3. Treino: as posições em que a pessoa errou e havia um lance claro
      voltam como exercício, com repetição espaçada (caixas de Leitner).

   Depende de: pgn-parser.js, move-classifier.js (epFromCp)
   ============================================================== */
const DNATreino = (() => {
  /* ── Tabuleiro ─────────────────────────────────────────────── */
  const V = { p: 100, n: 300, b: 300, r: 500, q: 900, k: 1000 };
  const val = p => (p ? V[p.toLowerCase()] : 0);
  const ehBranca = p => !!p && p === p.toUpperCase();
  const rc = sq => [8 - +sq[1], sq.charCodeAt(0) - 97];
  const nomeCasa = (r, c) => String.fromCharCode(97 + c) + (8 - r);
  const dentro = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const ler = fen => { try { return PGNParser.fenToBoard(fen); } catch (e) { return null; } };
  function aplicar(st, uci) {
    if (!st || !uci) return null;
    try { return PGNParser.applyMoveUCI(st, uci); } catch (e) { return null; }
  }
  const RAIOS = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
  RAIOS.q = RAIOS.b.concat(RAIOS.r);
  const SALTO = { n: [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]],
    k: [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] };
  // Casas que a peça em (r, c) ataca (para peões, só as diagonais).
  function ataques(b, r, c) {
    const p = b[r][c];
    if (!p) return [];
    const t = p.toLowerCase(), out = [];
    if (t === 'p') {
      const d = ehBranca(p) ? -1 : 1;
      [-1, 1].forEach(dc => { if (dentro(r + d, c + dc)) out.push([r + d, c + dc]); });
    } else if (SALTO[t]) {
      SALTO[t].forEach(([dr, dc]) => { if (dentro(r + dr, c + dc)) out.push([r + dr, c + dc]); });
    } else {
      RAIOS[t].forEach(([dr, dc]) => {
        let rr = r + dr, cc = c + dc;
        while (dentro(rr, cc)) { out.push([rr, cc]); if (b[rr][cc]) break; rr += dr; cc += dc; }
      });
    }
    return out;
  }
  // Peças da cor `brancas` que atacam (r, c)
  function atacantes(b, r, c, brancas) {
    const out = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const p = b[i][j];
      if (!p || ehBranca(p) !== brancas) continue;
      if (ataques(b, i, j).some(([x, y]) => x === r && y === c)) out.push({ r: i, c: j, p });
    }
    return out;
  }
  // A peça em (r, c) está "pendurada": atacada e sem defesa, ou atacada
  // por uma peça que vale menos que ela.
  function pendurada(b, r, c) {
    const p = b[r][c];
    if (!p || p.toLowerCase() === 'k') return false;
    const minha = ehBranca(p);
    const at = atacantes(b, r, c, !minha);
    if (!at.length) return false;
    if (Math.min(...at.map(a => val(a.p))) < val(p)) return true;
    return !atacantes(b, r, c, minha).length;
  }
  function material(b, brancas) {
    let s = 0;
    for (const lin of b) for (const p of lin) if (p && p.toLowerCase() !== 'k' && ehBranca(p) === brancas) s += val(p);
    return s;
  }
  const pecasMenoresMaiores = b => b.flat().filter(p => p && !/[pPkK]/.test(p)).length;
  // Material de `brancas` ao longo de uma linha, relativo ao começo, e o
  // resultado quando a sequência assenta: o saldo depois do último lance
  // sem captura (no meio de uma troca, a recaptura ainda vem).
  function saldoNaLinha(fen, linha, brancas, plies) {
    let st = ler(fen);
    const v = [];
    if (!st || !linha) return { ganho: 0, perda: 0, fim: 0, v };
    const dif = s => material(s.board, brancas) - material(s.board, !brancas);
    const ini = dif(st);
    for (const u of linha.slice(0, plies || 8)) { const nv = aplicar(st, u); if (!nv) break; st = nv; v.push(dif(st) - ini); }
    let fim = v.length ? v[v.length - 1] : 0;
    for (let i = v.length - 1; i >= 1; i--) if (v[i] === v[i - 1] && v.slice(0, i).some(x => x !== 0)) { fim = v[i]; break; }
    return { ganho: Math.max(0, fim), perda: Math.max(0, -fim), fim, v };
  }

  /* ── Custo de um lance: chance de vitória jogada fora ─────────── */
  const ep = cp => (typeof MoveClassifier !== 'undefined' && MoveClassifier.epFromCp)
    ? MoveClassifier.epFromCp(cp) : 1 / (1 + Math.exp(-0.00368208 * cp));
  const clampCp = v => (v == null ? 0 : Math.max(-3000, Math.min(3000, v)));
  function custoDe(m) {
    if (!m || m.isBook || m.isCheckmate || m.evalAfter == null) return 0;
    const ref = m.bestEval != null ? m.bestEval : m.evalBefore;
    if (ref == null) return 0;
    return Math.max(0, ep(clampCp(ref)) - ep(clampCp(m.evalAfter)));
  }

  /* ── Causa de um lance ruim ────────────────────────────────────
     Olha a posição antes (f0), depois do lance (f1) e a linha que o
     motor espera do adversário (pvDepois). Devolve [causa, detalhe]. */
  function causaDe(m, f0) {
    const meuBranco = m.color === 'white';
    const st0 = ler(f0), st1 = ler(m.fenAfter) || aplicar(st0, m.playedMoveUCI);
    if (!st0 || !st1 || !m.playedMoveUCI) return ['plano', ''];
    const b0 = st0.board, b1 = st1.board;
    const resp = m.pvDepois || [];
    const L = custoDe(m);
    // 1. Mate permitido
    if (m.evalAfter != null && m.evalAfter <= -29000 && (m.bestEval == null || m.bestEval > -29000)) return ['rei', 'mate'];
    // capturei na mesma casa que o melhor lance, mas com outra peça
    const best = m.bestMoveUCI || '';
    const [jr, jc] = rc(m.playedMoveUCI.slice(2, 4));
    const pecaErrada = !!best && best.slice(2, 4) === m.playedMoveUCI.slice(2, 4) && best.slice(0, 2) !== m.playedMoveUCI.slice(0, 2) && !!b0[jr][jc] && ehBranca(b0[jr][jc]) !== meuBranco;
    // 2. Perda de material: medida desde antes do meu lance até a linha assentar
    let perda = saldoNaLinha(f0, [m.playedMoveUCI].concat(resp), meuBranco, 9).perda;
    // linha curta demais ou queda na avaliação pequena para a perda: não confia
    const queda = clampCp(m.bestEval ?? m.evalBefore) - clampCp(m.evalAfter);
    if (resp.length < 2 || queda < Math.min(perda, 300) * 0.6) perda = 0;
    if (perda >= 200 || (perda >= 100 && L >= 0.06)) {
      const r0 = resp[0];
      const [dr, dc] = rc(m.playedMoveUCI.slice(2, 4));
      const capturei = b0[dr][dc] && ehBranca(b0[dr][dc]) !== meuBranco;
      if (r0) {
        const [pr, pc] = rc(r0.slice(2, 4)), alvo = b1[pr][pc];
        // a resposta captura uma peça minha que estava sem defesa
        if (alvo && ehBranca(alvo) === meuBranco && pendurada(b1, pr, pc)) {
          if (val(alvo) <= 100) return ['pecas', 'peao'];
          if (r0.slice(2, 4) === m.playedMoveUCI.slice(2, 4)) return [capturei ? 'troca' : 'pecas', capturei ? 'troca' : 'moveu'];
          const jaEstava = b0[pr][pc] === alvo && pendurada(b0, pr, pc);
          return ['pecas', jaEstava ? 'ameaca' : 'defesa'];
        }
      }
      const g = golpeDaResposta(st1, r0, meuBranco);
      if (g) return ['golpe', g];
      if (capturei) return ['troca', pecaErrada ? 'peca-errada' : 'troca'];
      if (perda < 200) return ['pecas', 'peao'];
      return ['golpe', 'combinacao'];
    }
    // 3. Sem perda de material: xeques seguidos contra o meu rei?
    let xeques = 0, st = st1;
    for (let i = 0; i < Math.min(resp.length, 6); i++) {
      const nv = aplicar(st, resp[i]);
      if (!nv) break;
      st = nv;
      if ((st.turn === 'w') === meuBranco && PGNParser.isInCheck(st.board, meuBranco)) xeques++;
    }
    if (xeques >= 2 && L >= 0.1) return ['rei', 'ataque'];
    if (pecaErrada) return ['troca', 'peca-errada'];
    // 4. Havia um golpe meu e eu não vi
    const perdido = golpeMeu(m, f0, meuBranco);
    if (perdido) return ['perdido', perdido];
    // 5. Lance que piora a posição sem tática: pela fase, com o padrão
    const fase = faseDoLance(f0, m);
    const causa = fase === 'final' ? 'tecnica' : fase === 'abertura' ? 'abertura' : 'plano';
    return [causa, padraoPosicional(m, st0, causa, meuBranco)];
  }
  // O que o lance tem de concreto, sem tática: roque, peões do roque, dama
  // cedo, desenvolvimento, lance forçante ignorado, rei passivo no final.
  function padraoPosicional(m, st0, causa, meuBranco) {
    const b0 = st0.board, j = m.playedMoveUCI, best = m.bestMoveUCI || '';
    const [jr, jc] = rc(j.slice(0, 2)), pj = (b0[jr][jc] || '').toLowerCase();
    const [br, bc] = best ? rc(best.slice(0, 2)) : [0, 0], pb = best ? (b0[br][bc] || '').toLowerCase() : '';
    const capturaJ = !!b0[rc(j.slice(2, 4))[0]][rc(j.slice(2, 4))[1]];
    const roqueBest = pb === 'k' && Math.abs(best.charCodeAt(0) - best.charCodeAt(2)) === 2;
    if (roqueBest && pj !== 'k') return 'roque';
    // peões na frente do próprio rei já rocado
    const rei = (() => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b0[r][c] === (meuBranco ? 'K' : 'k')) return [r, c]; return null; })();
    const linhaBase = meuBranco ? 7 : 0;
    if (rei && pj === 'p' && !capturaJ && causa !== 'tecnica' && Math.abs(rei[0] - linhaBase) <= 1 && (rei[1] >= 5 || rei[1] <= 2) && Math.abs(jc - rei[1]) <= 2) return 'peoes-rei';
    if (causa === 'abertura') {
      if (pj === 'q') return 'dama';
      if ((pb === 'n' || pb === 'b') && br === linhaBase) return 'desenvolver';
      if (pj === 'p' && (jc <= 1 || jc >= 6)) return 'peao-flanco';
    }
    if (causa === 'tecnica') {
      if (pb === 'k' && pj !== 'k') return 'rei-ativo';
      if (pb === 'p' && pj !== 'p') return 'peao-passado';
    }
    // o melhor era forçante (xeque ou captura) e o jogado não
    if (best && st0) {
      const [tr, tc] = rc(best.slice(2, 4));
      const st1 = aplicar(st0, best);
      const forc = !!b0[tr][tc] || (st1 && PGNParser.isInCheck(st1.board, !meuBranco));
      const stj = aplicar(st0, j);
      const forcJ = capturaJ || (stj && PGNParser.isInCheck(stj.board, !meuBranco));
      if (forc && !forcJ) return 'forcante';
    }
    if ((m.bestEval ?? m.evalBefore ?? 0) >= 200) return 'conversao';
    return '';
  }

  // Casas atacadas num garfo: a peça que chegou em `u` ataca duas peças do
  // outro lado que valem mais que ela (ou estão sem defesa), contando o rei,
  // e ela mesma não pode ser capturada de graça.
  function alvosGarfo(st, u) {
    const st2 = aplicar(st, u);
    if (!st2) return [];
    const b2 = st2.board, [tr, tc] = rc(u.slice(2, 4)), atac = b2[tr][tc];
    if (!atac) return [];
    const quem = ehBranca(atac);
    if (pendurada(b2, tr, tc)) return [];
    const alvos = ataques(b2, tr, tc).filter(([r, c]) => {
      const p = b2[r][c];
      if (!p || ehBranca(p) === quem) return false;
      if (p.toLowerCase() === 'k') return true;
      return val(p) > val(atac) || (val(p) >= 300 && !atacantes(b2, r, c, !quem).length);
    });
    return alvos.length >= 2 ? alvos.map(([r, c]) => nomeCasa(r, c)) : [];
  }
  // A resposta do adversário é um garfo, uma cravada/espeto ou um ataque descoberto?
  const golpeDaResposta = (st1, u, meuBranco) => { const g = golpeInfo(st1, u, meuBranco); return g ? g.tipo : null; };
  // O mesmo, com as casas envolvidas (para a explicação):
  // garfo {alvos}, cravada/espeto {frente, atras}, descoberto {de, alvo}
  function golpeInfo(st1, u, meuBranco) {
    if (!u) return null;
    const st2 = aplicar(st1, u);
    if (!st2) return null;
    const b1 = st1.board, b2 = st2.board;
    const [tr, tc] = rc(u.slice(2, 4)), atac = b2[tr][tc];
    if (!atac) return null;
    const alvos = alvosGarfo(st1, u);
    if (alvos.length) return { tipo: 'garfo', alvos };
    // Cravada / espeto: numa linha da peça que chegou, uma peça minha e,
    // atrás dela, outra minha mais valiosa (cravada) ou menos (espeto).
    const t = atac.toLowerCase();
    if (RAIOS[t]) {
      for (const [dr, dc] of RAIOS[t]) {
        let r = tr + dr, c = tc + dc, a = null;
        while (dentro(r, c)) {
          const p = b2[r][c];
          if (p) {
            if (ehBranca(p) !== meuBranco) break;
            if (!a) a = [r, c, p];
            else {
              const info = { frente: nomeCasa(a[0], a[1]), atras: nomeCasa(r, c) };
              if (val(p) > val(a[2]) && val(a[2]) >= 300) return Object.assign({ tipo: 'cravada' }, info);
              if (val(a[2]) > val(p) && val(a[2]) >= 500 && val(p) >= 300) return Object.assign({ tipo: 'espeto' }, info);
              break;
            }
          }
          r += dr; c += dc;
        }
      }
    }
    // Ataque descoberto: outra peça do adversário passou a atacar uma peça
    // valiosa minha (ou dar xeque) porque a que se mexeu saiu da frente.
    const [fr, fc] = rc(u.slice(0, 2));
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const p = b2[i][j];
      if (!p || ehBranca(p) === meuBranco || (i === tr && j === tc) || !RAIOS[p.toLowerCase()]) continue;
      const antes = new Set(ataques(b1, i, j).map(x => x.join()));
      for (const [r, c] of ataques(b2, i, j)) {
        const alvo = b2[r][c];
        if (!alvo || ehBranca(alvo) !== meuBranco || antes.has(r + ',' + c)) continue;
        if (alvo.toLowerCase() === 'k' || (val(alvo) >= 500 && (val(alvo) > val(p) || !atacantes(b2, r, c, meuBranco).length))) {
          // a linha passava pela casa que ficou vazia
          if (entre(i, j, r, c, fr, fc)) return { tipo: 'descoberto', de: nomeCasa(i, j), alvo: nomeCasa(r, c) };
        }
      }
    }
    return null;
  }
  function entre(r1, c1, r2, c2, r, c) {
    const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
    let x = r1 + dr, y = c1 + dc;
    while (x !== r2 || y !== c2) { if (x === r && y === c) return true; x += dr; y += dc; }
    return false;
  }
  // O melhor lance (que eu não joguei) era um golpe? Que tipo?
  function golpeMeu(m, f0, meuBranco, achou) {
    const best = m.bestMoveUCI, pv = m.pvMelhor || (best ? [best] : []);
    if (!best) return null;
    if (!achou && ((m.playedMoveUCI && best.slice(0, 4) === m.playedMoveUCI.slice(0, 4)) || custoDe(m) < 0.08)) return null;
    if (m.bestEval != null && m.bestEval >= 29000) return 'mate';
    if (best.length === 5) return 'promocao';
    const ganho = saldoNaLinha(f0, pv, meuBranco, 8).ganho;
    if (ganho < 200) return pv.slice(0, 5).some((x, i) => i % 2 === 0 && x.length === 5) ? 'promocao' : null;
    const st0 = ler(f0);
    if (!st0) return 'ganho';
    const [tr, tc] = rc(best.slice(2, 4));
    const alvo0 = st0.board[tr][tc];
    if (alvo0 && ehBranca(alvo0) !== meuBranco && pendurada(st0.board, tr, tc)) return 'solta';
    // garfo em algum dos meus lances da linha
    let st = st0;
    for (let i = 0; i < Math.min(pv.length, 5); i++) {
      if (i % 2 === 0 && alvosGarfo(st, pv[i]).length) return 'garfo';
      st = aplicar(st, pv[i]);
      if (!st) break;
    }
    return 'ganho';
  }

  /* ── Contexto ──────────────────────────────────────────────── */
  function faseDoLance(f0, m) {
    const st = ler(f0);
    const n = st ? pecasMenoresMaiores(st.board) : 14;
    const lance = st ? st.full : 20;
    if (n <= 6) return 'final';
    if (lance <= 10 && n > 10) return 'abertura';
    return 'meio';
  }
  // Base do relógio pelo TimeControl ("180+2" → 180 s, +2)
  function baseRelogio(tc) {
    const m = String(tc || '').match(/^(\d+)(?:\+(\d+))?/);
    return m && !/^\s*\d+\//.test(tc) ? { base: +m[1], inc: +m[2] || 0 } : null;
  }
  function pouco(seg, rel) {
    if (seg == null || !rel) return null;
    return seg <= Math.max(10, Math.min(60, rel.base * 0.1));
  }

  // Vazamento a que o erro pertence: os padrões posicionais concretos viram
  // vazamentos próprios (abrigo do rei, vantagem que escapa).
  function chaveVaz(causa, sub) {
    if (sub === 'roque' || sub === 'peoes-rei') return 'abrigo';
    if (sub === 'conversao') return 'conversao';
    if (sub === 'forcante') return 'perdido';
    return causa;
  }
  /* ── O que entra no resumo de cada partida ─────────────────────
     Para cada cor: cst (erros e custo por causa), ctx ([custo, lances]
     por contexto), op (chances táticas: [vistas, achadas] por tipo) e
     det (os momentos mais caros, para os exemplos e o treino). */
  const MAX_DET = 9;
  const r3 = v => Math.round(v * 1000) / 1000;
  function lado(parsed, moves, cor) {
    const meuBranco = cor === 'white';
    const tc = baseRelogio(parsed.headers && parsed.headers.TimeControl);
    const clocks = parsed.clocks || null;
    const cst = {}, ctx = {}, op = {}, momentos = [];
    const soma = (k, L) => { const v = ctx[k] || [0, 0]; v[0] = r3(v[0] + L); v[1]++; ctx[k] = v; };
    let total = 0, lances = 0;
    moves.forEach((m, i) => {
      if (!m || m.color !== cor || m.isBook) return;
      lances++;
      const f0 = parsed.fensBefore[i];
      const L = custoDe(m);
      total += L;
      const seg = clocks ? clocks[i] : null;
      const apertado = pouco(seg, tc);
      const ref = m.bestEval ?? m.evalBefore ?? 0;
      const fase = faseDoLance(f0, m);
      const vant = ref >= 200 ? 'ganha' : ref <= -200 ? 'perdida' : 'igual';
      soma(fase, L); soma(vant, L);
      if (apertado != null) soma(apertado ? 'pouco' : 'tempo', L);
      // Chance tática: o melhor lance ganhava material ou dava mate (sem
      // contar recapturas: o lance anterior do adversário não capturou)
      const recaptura = i > 0 && (() => { const a = ler(parsed.fensBefore[i - 1]), b = ler(f0); return a && b && material(a.board, true) + material(a.board, false) !== material(b.board, true) + material(b.board, false); })();
      if (!recaptura && ref < 700 && ref > -500 && m.bestMoveUCI && m.pvMelhor) {
        const g = m.bestEval >= 29000 ? 'mate' : saldoNaLinha(f0, m.pvMelhor, meuBranco, 6).ganho >= 200 ? 'ganho' : null;
        if (g) {
          const achou = L < 0.05;
          const tipo = g === 'mate' ? 'mate' : (golpeMeu(m, f0, meuBranco, true) || 'ganho');
          const v = op[tipo] || [0, 0]; v[0]++; if (achou) v[1]++; op[tipo] = v;
        }
      }
      if (L < 0.05) return; // abaixo disso o lance é "bom" na classificação
      const [causa, sub] = causaDe(m, f0);
      const kv = chaveVaz(causa, sub);
      const c = cst[kv] || [0, 0, {}]; c[0]++; c[1] = r3(c[1] + L); if (sub) c[2][sub] = (c[2][sub] || 0) + 1; cst[kv] = c;
      if (L >= 0.06) {
        const ev = m.multiPVEvals || [];
        const unico = m.bestEval >= 29000 || (ev.length >= 2 && ev[1] != null ? ep(clampCp(ev[0])) - ep(clampCp(ev[1])) >= 0.1 : false);
        momentos.push({
          p: i, f: f0, s: m.san, j: m.playedMoveUCI, m: m.bestMoveUCI, pv: (m.pvMelhor || []).slice(0, 5), r: (m.pvDepois || []).slice(0, 5),
          l: Math.round(L * 100) / 100, e: clampCp(m.bestEval ?? m.evalBefore), a: clampCp(m.evalAfter),
          t: [causa, sub], x: [fase, vant, apertado ? 'pouco' : ''], u: unico ? 1 : 0,
          k: seg == null ? undefined : Math.round(seg),
        });
      }
    });
    momentos.sort((a, b) => b.l - a.l);
    return { v: 1, total: r3(total), lances, cst, ctx, op, rel: tc ? tc.base : 0, det: momentos.slice(0, MAX_DET) };
  }
  function resumir(parsed, moves) {
    try {
      if (!parsed || !moves || !parsed.fensBefore) return null;
      return { w: lado(parsed, moves, 'white'), b: lado(parsed, moves, 'black') };
    } catch (e) { console.warn('[DNA treino] resumo', e); return null; }
  }

  /* ── Textos ────────────────────────────────────────────────── */
  // Notação em inglês, a mesma da lista de lances, dos puzzles e do campo de lance
  const sanPt = s => String(s || '');
  const NOME_PECA = { p: 'o peão', n: 'o cavalo', b: 'o bispo', r: 'a torre', q: 'a dama', k: 'o rei' };
  const NOME_PECA_S = { p: 'peão', n: 'cavalo', b: 'bispo', r: 'torre', q: 'dama', k: 'rei' };
  function sanDe(fen, uci) {
    const st = ler(fen);
    if (!st || !uci) return uci || '';
    try { return sanPt(PGNParser.uciToSan(st, uci)); } catch (e) { return uci; }
  }
  // Linha em notação, a partir da posição: "15. Cxe5 dxe5 16. Dxd8+"
  function linhaTxt(fen, ucis, max) {
    let st = ler(fen);
    const out = [];
    for (const u of (ucis || []).slice(0, max || 4)) {
      if (!st) break;
      const b = st.turn === 'w';
      let s;
      try { s = sanPt(PGNParser.uciToSan(st, u)); } catch (e) { break; }
      out.push((b ? st.full + '. ' : out.length === 0 ? st.full + '... ' : '') + s);
      st = aplicar(st, u);
    }
    return out.join(' ');
  }
  const fmtEv = cp => cp >= 2900 ? 'mate a favor' : cp <= -2900 ? 'mate contra' : (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1).replace('.', ',');
  // Uma frase sobre o momento, com os lances da partida
  function explicar(d) {
    const fen = d.f;
    if (!fen) return '';
    const st0 = ler(fen), meuBranco = st0 && st0.turn === 'w';
    const st1 = aplicar(st0, d.j);
    const fen1 = st1 ? PGNParser.boardToFen(st1) : null;
    const jog = sanPt(d.s) || sanDe(fen, d.j), melhor = sanDe(fen, d.m);
    const resp = fen1 && d.r && d.r[0] ? sanDe(fen1, d.r[0]) : '';
    const [causa, sub] = d.t || [];
    const peca = sq => { const b = st1 && st1.board; if (!b || !sq) return ''; const [r, c] = rc(sq); const p = b[r][c]; return p ? NOME_PECA[p.toLowerCase()] + ' de ' + sq : ''; };
    // primeira peça minha capturada na linha do adversário (o peão, se o caso é de peão)
    let capt = '', captLance = '', captSq = '';
    if (st1 && d.r) {
      let st = st1;
      for (const u of d.r.slice(0, 5)) {
        const [r, c] = rc(u.slice(2, 4)), alvo = st.board[r][c];
        if (alvo && ehBranca(alvo) === meuBranco && (st.turn === 'w') !== meuBranco && (sub !== 'peao' || alvo.toLowerCase() === 'p')) {
          capt = NOME_PECA[alvo.toLowerCase()] + ' de ' + u.slice(2, 4); captSq = u.slice(2, 4);
          try { captLance = sanPt(PGNParser.uciToSan(st, u)); } catch (e) { captLance = ''; }
          break;
        }
        st = aplicar(st, u); if (!st) break;
      }
    }
    const fimMelhor = ` O melhor era ${melhor}.`;
    // O porquê: quem defendia, quem atacava, o que estava na linha
    const nomeEm = (b, sq) => { if (!b || !sq) return ''; const [r, c] = rc(sq); const p = b[r][c]; return p ? NOME_PECA[p.toLowerCase()] + ' de ' + sq : ''; };
    const menorAtac = (b, sq, brancas) => { const [r, c] = rc(sq); const at = atacantes(b, r, c, brancas).sort((x, y) => val(x.p) - val(y.p)); return at[0] ? nomeCasa(at[0].r, at[0].c) : ''; };
    const ataca = (b, de, sq) => { const [r, c] = rc(orig), [x, y] = rc(sq); return ataques(b, r, c).some(([i, j]) => i === x && j === y); };
    const b0 = st0 && st0.board, b1 = st1 && st1.board;
    const doNome = n => String(n || '').replace(/^o /, 'do ').replace(/^a /, 'da ');
    const ga = (b, sq) => { if (!b || !sq) return 'o'; const [r, c] = rc(sq); return /[qr]/i.test(b[r][c] || '') ? 'a' : 'o'; };
    const orig = d.j && d.j.slice(0, 2), para = d.j && d.j.slice(2, 4);
    // a peça que eu mexi defendia a que caiu?
    const saiuDaDefesa = () => captSq && b0 && b1 && b0[rc(orig)[0]][rc(orig)[1]] && ataca(b0, orig, captSq) && !ataca(b1, para, captSq)
      ? `${cap(nomeEm(b0, orig))} defendia ${capt}; com ${jog} ${b0[rc(orig)[0]][rc(orig)[1]].toLowerCase() === 'q' || b0[rc(orig)[0]][rc(orig)[1]].toLowerCase() === 'r' ? 'ela' : 'ele'} saiu da defesa e o adversário captura com ${captLance || resp}.` : '';
    if (causa === 'pecas') {
      if (sub === 'moveu' && b1 && para) {
        const [r, c] = rc(para);
        const quem = nomeEm(b1, para), at = menorAtac(b1, para, !meuBranco);
        const defendida = atacantes(b1, r, c, meuBranco).length > 0;
        if (at && !defendida) return `Você levou ${quem.replace(/ de \w\d$/, '')} para ${para}, onde ${nomeEm(b1, at)} ataca e nenhuma peça sua defende: o adversário captura com ${resp}.${fimMelhor}`;
        if (at) return `Em ${para}, ${quem.replace(/ de \w\d$/, '')} fica sob ataque ${doNome(nomeEm(b1, at))}, que vale menos: mesmo com defesa, a troca perde material (${resp}).${fimMelhor}`;
        return `Você jogou ${jog} e a peça ficou sem defesa: o adversário captura com ${resp}.${fimMelhor}`;
      }
      if (sub === 'ameaca' && captSq && b0) {
        const at = menorAtac(b0, captSq, !meuBranco);
        if (at) return `${cap(capt)} já estava sob ataque ${doNome(nomeEm(b0, at))}, e ${jog} não resolveu: o adversário captura com ${captLance || resp}.${fimMelhor}`;
      }
      const porque = saiuDaDefesa();
      if (porque) return porque + fimMelhor;
      if (sub === 'peao') return `Depois de ${jog}, ${capt || 'um peão seu'} ficou sem defesa${captLance ? ' (' + captLance + ')' : ''}.${fimMelhor}`;
      if (sub === 'ameaca') return `${cap(capt) || 'Uma peça sua'} já estava sob ataque e ${jog} não resolveu: o adversário captura com ${resp}.${fimMelhor}`;
      return `${jog} deixou ${capt || 'uma peça'} sem defesa: o adversário responde ${resp}.${fimMelhor}`;
    }
    if (causa === 'troca' && sub === 'peca-errada') return `Você capturou com ${jog}, mas a captura certa era ${melhor}: a outra peça fica melhor depois da troca (${linhaTxt(fen, d.pv, 3)}).`;
    if (causa === 'troca') {
      if (b0 && b1 && para) {
        const [r, c] = rc(para), minha = b0[rc(orig)[0]][rc(orig)[1]], tomada = b0[r][c];
        const defensores = atacantes(b1, r, c, !meuBranco).length;
        if (minha && tomada && defensores && val(minha) > val(tomada)) return `Você capturou ${NOME_PECA[tomada.toLowerCase()]} (vale ${val(tomada) / 100}) com ${NOME_PECA[minha.toLowerCase()]} (vale ${val(minha) / 100}), e ${para} estava defendida: na recaptura você entrega mais do que ganhou (${linhaTxt(fen1, d.r, 3)}).${fimMelhor}`;
        const meus = atacantes(b0, r, c, meuBranco).length, deles = atacantes(b0, r, c, !meuBranco).length;
        if (deles >= meus && deles) return `Em ${para} eram ${meus} ${meus === 1 ? 'peça sua' : 'peças suas'} contra ${deles} ${deles === 1 ? 'defensor' : 'defensores'}: quem tem a última captura ganha a troca (${linhaTxt(fen1, d.r, 3)}).${fimMelhor}`;
      }
      return `A troca com ${jog} saiu cara: ${linhaTxt(fen1, d.r, 3)} e você fica com menos material.${fimMelhor}`;
    }
    if (causa === 'golpe') {
      const gi = st1 && d.r && d.r[0] ? golpeInfo(st1, d.r[0], meuBranco) : null;
      const st2 = gi && aplicar(st1, d.r[0]), b2 = st2 && st2.board;
      if (gi && gi.tipo === 'garfo' && b2) {
        const nomes = gi.alvos.map(sq => { const [r, c] = rc(sq); return NOME_PECA_S[b2[r][c].toLowerCase()]; });
        const comRei = nomes.indexOf('rei') >= 0;
        return `Depois de ${jog}, o adversário tinha ${resp}, um garfo: ataca ${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]} ao mesmo tempo${comRei ? '; o rei tem que sair do xeque e a outra peça cai' : ', e só dá para salvar uma'}.${fimMelhor}`;
      }
      if (gi && gi.tipo === 'cravada' && b2) return `Depois de ${jog}, o adversário tinha ${resp}, uma cravada: ${nomeEm(b2, gi.frente)} fica cravad${ga(b2, gi.frente)} na frente ${doNome(nomeEm(b2, gi.atras))}${capt ? ', e cai ' + capt : ''}.${fimMelhor}`;
      if (gi && gi.tipo === 'espeto' && b2) return `Depois de ${jog}, o adversário tinha ${resp}, um espeto: ataca ${nomeEm(b2, gi.frente)} e, quando ${ga(b2, gi.frente) === 'a' ? 'ela' : 'ele'} sair, cai ${nomeEm(b2, gi.atras)}, que está atrás na mesma linha.${fimMelhor}`;
      if (gi && gi.tipo === 'descoberto' && b2) return `Depois de ${jog}, o adversário tinha ${resp}: a peça sai da frente e ${nomeEm(b2, gi.de)} passa a atacar ${nomeEm(b2, gi.alvo)}, um ataque descoberto${capt ? '; cai ' + capt : ''}.${fimMelhor}`;
      const g = { garfo: 'um garfo', cravada: 'uma cravada', espeto: 'um espeto', descoberto: 'um ataque descoberto' }[sub];
      if (g) return `Depois de ${jog}, o adversário tinha ${resp}, ${g}${capt ? ', e cai ' + capt : ''}.${fimMelhor}`;
      // numa combinação a 1ª peça que cai pode ser só uma troca: diz o saldo no fim
      const perda = fen1 ? saldoNaLinha(fen1, d.r, meuBranco, 8).perda : 0;
      const q = perda >= 800 ? 'a dama' : perda >= 450 ? 'uma torre' : perda >= 250 ? 'uma peça' : perda >= 200 ? 'dois peões' : perda >= 100 ? 'um peão' : '';
      return `${jog} permitiu uma combinação: ${linhaTxt(fen1, d.r, 4)}${q ? ', e no fim você fica com ' + q + ' a menos' : ''}.${fimMelhor}`;
    }
    if (causa === 'rei') {
      if (sub === 'mate') return `${jog} permitiu mate. A linha do adversário: ${linhaTxt(fen1, d.r, 5)}.${fimMelhor}`;
      return `${jog} expôs o seu rei: o adversário tinha ${linhaTxt(fen1, d.r, 4)}, com xeques seguidos.${fimMelhor}`;
    }
    if (causa === 'perdido') {
      if (sub === 'mate' && (!d.pv || d.pv.length <= 1 || /#/.test(melhor))) return `Você tinha ${melhor}, mate em um lance, e jogou ${jog}.`;
      if (sub === 'solta' && b0 && d.m) {
        const alvo = nomeEm(b0, d.m.slice(2, 4));
        const def = atacantes(b0, rc(d.m.slice(2, 4))[0], rc(d.m.slice(2, 4))[1], !meuBranco).length;
        if (alvo) return `Você tinha ${melhor}: ${alvo} do adversário ${def ? 'só tinha defesa contra uma peça que vale mais que a sua' : 'estava sem defesa'}. Você jogou ${jog}.`;
      }
      if (sub === 'garfo' && st0 && d.pv) {
        let st = st0;
        for (let i = 0; i < Math.min(d.pv.length, 5) && st; i++) {
          const al = i % 2 === 0 ? alvosGarfo(st, d.pv[i]) : [];
          if (al.length) {
            const st2 = aplicar(st, d.pv[i]);
            const nomes = al.map(sq => { const [r, c] = rc(sq); return NOME_PECA_S[st2.board[r][c].toLowerCase()]; });
            const lanceG = sanDe(PGNParser.boardToFen(st), d.pv[i]);
            return `Você tinha ${i ? linhaTxt(fen, d.pv, i + 1) : melhor}: ${lanceG} ataca ${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]} ao mesmo tempo, um garfo. Você jogou ${jog}.`;
          }
          st = aplicar(st, d.pv[i]);
        }
      }
      const g = { mate: 'que leva a mate', garfo: 'um garfo', solta: 'que ganha uma peça solta', promocao: 'que promove o peão', ganho: 'que ganha material' }[sub] || 'que ganha material';
      return `Você tinha ${melhor}, ${g} (${linhaTxt(fen, d.pv, 4)}), e jogou ${jog}.`;
    }
    const de = `de ${fmtEv(d.e)} para ${fmtEv(d.a)}`;
    if (sub === 'roque') return `Ainda sem roque, você jogou ${jog} (${de}). O melhor era rocar: ${melhor}.`;
    if (sub === 'peoes-rei') return `${jog} mexeu num peão do roque e abriu o seu rei (${de}). O melhor era ${melhor}.`;
    if (sub === 'dama') return `A dama saiu cedo com ${jog} (${de}). O melhor era ${melhor}.`;
    if (sub === 'desenvolver') return `${jog} deixou uma peça em casa (${de}). O melhor era desenvolver com ${melhor}.`;
    if (sub === 'peao-flanco') return `${jog} gastou um lance com peão de flanco na abertura (${de}). O melhor era ${melhor}.`;
    if (sub === 'forcante') return `Você jogou ${jog}, mas tinha ${melhor}, um lance forçante (${linhaTxt(fen, d.pv, 3)}). A avaliação foi ${de}.`;
    if (sub === 'conversao') return `Com a partida ganha (${fmtEv(d.e)}), ${jog} deixou a vantagem cair para ${fmtEv(d.a)}. O melhor era ${melhor}.`;
    if (sub === 'rei-ativo') return `No final, o rei tinha que entrar no jogo: ${melhor} em vez de ${jog} (${de}).`;
    if (sub === 'peao-passado') return `No final, o peão tinha que andar: ${melhor} em vez de ${jog} (${de}).`;
    const onde = { abertura: 'na abertura', plano: 'no meio-jogo', tecnica: 'no final' }[causa] || '';
    return `${jog} piorou a posição ${onde} (${de}, do seu lado).${fimMelhor}`;
  }
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

  /* ── O comentário do lance no painel da análise ─────────────────
     Uma ou duas frases com o que o lance faz, o que deixa solto, a resposta que
     castiga e o que o melhor lance conseguia. Cada parte é um fato visto no
     tabuleiro (com as recapturas) ou na linha do motor, e só vale como motivo se
     muda entre o lance jogado e o melhor. O que não passa na conferência não é dito. */
  const xeque = (st, branco) => PGNParser.isInCheck(st.board, branco);
  const passar = st => Object.assign({}, st, { turn: st.turn === 'w' ? 'b' : 'w', ep: '-' });
  const naCasa = (b, sq) => { const [r, c] = rc(sq); return b[r][c]; };
  const nomeDe = (b, sq) => { const p = naCasa(b, sq); return p ? NOME_PECA[p.toLowerCase()] + ' de ' + sq : ''; };
  const contra = n => n.replace(/^o /, 'do ').replace(/^a /, 'da ');
  const juntar = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
  const casasDe = (b, brancas) => { const o = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] && ehBranca(b[r][c]) === brancas) o.push(nomeCasa(r, c)); return o; };
  const sanEm = (st, u) => { try { return PGNParser.uciToSan(st, u) || u; } catch (e) { return u; } };
  const LONGE = { r: 1, b: 1, q: 1 };
  // Lances legais da peça em `de` (sem roque nem en passant)
  function lancesDe(st, de) {
    const b = st.board, [r, c] = rc(de), p = b[r][c], eu = ehBranca(p), d = eu ? -1 : 1, peao = p.toLowerCase() === 'p';
    const casas = ataques(b, r, c).filter(([x, y]) => b[x][y] ? ehBranca(b[x][y]) !== eu : !peao);
    if (peao && dentro(r + d, c) && !b[r + d][c]) { casas.push([r + d, c]); if (r === (eu ? 6 : 1) && !b[r + 2 * d][c]) casas.push([r + 2 * d, c]); }
    return casas.map(([x, y]) => de + nomeCasa(x, y) + (peao && (x === 0 || x === 7) ? 'q' : '')).filter(u => { const nv = aplicar(st, u); return nv && !xeque(nv, eu); });
  }
  // o site guarda o lance só com origem e destino; a peça da promoção está na notação
  const comPromo = (st, u, san) => u && u.length === 4 && /[18]/.test(u[3]) && /p/i.test(naCasa(st.board, u.slice(0, 2))) ? u + (/=([QRBN])/.exec(san) || ' q')[1].toLowerCase() : u;
  const podeIr = (st, u) => { const p = naCasa(st.board, u.slice(0, 2)); return !!p && ehBranca(p) === (st.turn === 'w') && lancesDe(st, u.slice(0, 2)).some(x => x.slice(0, 4) === u.slice(0, 4)); };
  // O que quem joga ganha capturando em sq, com as recapturas (0: nada)
  function ganhoEm(st, sq) {
    const eu = st.turn === 'w', alvo = naCasa(st.board, sq), [r, c] = rc(sq);
    if (!alvo || ehBranca(alvo) === eu || alvo.toLowerCase() === 'k') return 0;
    const x = capturaEm(st, sq, eu, r, c);
    return x ? Math.max(0, val(alvo) + (x.promo ? 800 : 0) - ganhoEm(x.nv, sq)) : 0;
  }
  function capturaEm(st, sq, eu = st.turn === 'w', r = rc(sq)[0], c = rc(sq)[1]) {
    for (const a of atacantes(st.board, r, c, eu).sort((x, y) => val(x.p) - val(y.p))) {
      const promo = a.p.toLowerCase() === 'p' && (r === 0 || r === 7), u = nomeCasa(a.r, a.c) + sq + (promo ? 'q' : ''), nv = aplicar(st, u);
      if (nv && !xeque(nv, eu)) return { u, nv, promo };
    }
    return null;
  }
  function mateEmUm(st) {
    const eu = st.turn === 'w';
    for (const de of casasDe(st.board, eu)) for (const u of lancesDe(st, de)) if (xeque(aplicar(st, u), !eu) && /#$/.test(sanEm(st, u))) return u;
    return null;
  }
  // O material que muda de dono na linha, somadas as recapturas que faltam na última casa. `antes`: o que `eu`
  // tinha acabado de perder ali. pendente: o que o lado que saiu perdendo ainda captura no fim.
  function balanco(st, linha, eu, antes) {
    const mais = [], menos = antes ? [antes] : [];
    let s = st, ult = '', misto = false;
    const anda = u => {
      const nv = aplicar(s, u); if (!nv) return false;
      const lado = (s.turn === 'w') === eu ? mais : menos, para = u.slice(2, 4), p = naCasa(s.board, u.slice(0, 2)).toLowerCase();
      const alvo = naCasa(s.board, para) || (p === 'p' && u[0] !== u[2] ? 'p' : '');
      if (alvo) lado.push(alvo.toLowerCase());
      if (u[4]) lado.push('promo');
      ult = alvo ? para : ''; s = nv; return true;
    };
    for (const u of linha) if (!anda(u)) break;
    while (ult && ganhoEm(s, ult)) anda(capturaEm(s, ult).u);
    const g = p => (p === 'b' ? 'n' : p);   // cavalo e bispo valem o mesmo: um pelo outro se cancela
    for (let i = mais.length - 1; i >= 0; i--) { const j = menos.findIndex(x => g(x) === g(mais[i])); if (j >= 0) { misto = misto || menos[j] !== mais[i]; mais.splice(i, 1); menos.splice(j, 1); } }
    const soma = l => l.reduce((t, x) => t + (x === 'promo' ? 800 : val(x)), 0), saldo = soma(mais) - soma(menos), venceu = saldo >= 0 ? eu : !eu, vez = (s.turn === 'w') === venceu;
    const pendente = () => casasDe(s.board, venceu).map(sq => ganhoEm(vez ? passar(s) : s, sq)).sort((x, y) => y - x)[vez && !xeque(s, venceu) ? 1 : 0] || 0;
    return { mais, menos, saldo, misto, pendente };
  }
  const UM = { p: 'um peão', n: 'um cavalo', b: 'um bispo', r: 'uma torre', q: 'a dama', m: 'uma peça' };
  function lista(l) {
    const pecas = l.filter(x => x !== 'p').sort((x, y) => (val(y) || 300) - (val(x) || 300)), n = l.length - pecas.length;
    const DOIS = { n: 'dois cavalos', b: 'dois bispos', r: 'duas torres', m: 'duas peças' };
    return juntar([...new Set(pecas)].map(x => pecas.filter(y => y === x).length > 1 ? DOIS[x] || '' : UM[x]).concat(n ? ['', 'um peão', 'dois peões', 'três peões'][n] || n + ' peões' : []));
  }
  // Nome do que se ganhou; '' quando não cabe num nome curto e certo
  function nomeMaterial(mais, menos, misto) {
    if (mais.concat(menos).includes('promo') || mais.length + menos.length > 4) return '';
    const menor = menos.length === 1 && 'nb'.includes(menos[0]), r = mais.indexOf('r'), geral = l => misto ? l.map(x => 'nb'.includes(x) ? 'm' : x) : l;
    if (menor && r >= 0 && mais.every((x, i) => i === r || x === 'p')) return juntar(['a qualidade'].concat(lista(mais.filter((x, i) => i !== r)) || []));
    return lista(geral(mais)) + (menos.length ? ' por ' + lista(geral(menos)).replace(/^a dama/, 'uma dama') : '');
  }
  // O ganho que aparece em até 5 lances e que a linha inteira confirma. O fim da linha do motor é menos certo: no
  // quinto lance só conta uma peça inteira, e recaptura recusada só conta de dois peões para cima. A peça que o
  // outro lado leva por vontade própria para a casa da captura (sem xeque nem ameaça de mate) não é ganho do lance.
  function ganhoNaLinha(st, linha, eu, antes, castigo, jogado) {
    const fim = balanco(st, linha, eu, antes), L = []; let resto = null;
    if (fim.saldo < 100) return null;
    for (let n = 1, s = st, nosso = null, base = 0; n <= Math.min(jogado ? 3 : 5, linha.length); n += 2) {   // no lance jogado, ganho no quinto lance da linha quase sempre dependia de defesa ruim
      const presa = naCasa(s.board, linha[n - 1].slice(2, 4));
      s = aplicar(s, linha[n - 1]); if (!s) break;
      const sq = linha[n - 1].slice(2, 4), volta = ganhoEm(s, sq) > 0 && linha[n] && linha[n].slice(2, 4) !== sq, recusa = volta && n < 5, b = balanco(st, linha.slice(0, recusa ? n + 1 : n), eu, antes);
      const certo = fim.saldo - (linha.length >= n + 3 ? 0 : resto == null ? resto = fim.pendente() : resto);
      if (n > 1 && b.saldo >= 100 && sq === linha[n - 2].slice(2, 4) && !xeque(nosso, !eu) && !mateEmUm(passar(nosso))) break;
      if (n === 1) base = val(presa) - val(antes);
      const conta = b.saldo >= (n > 3 ? 300 : recusa ? 200 : 100) && b.saldo <= certo + 100;
      // o ganho que depende da resposta: não pode ser peça que já estava solta, nem ter resposta que o evite, nem deixar outra peça nossa cair
      const evita = conta && n === 3 && !forcado(nosso, linha[1], sq, b.saldo * 0.6 - base);
      if (conta && n > 1 && ((!castigo && (evita || (presa && presa === naCasa(st.board, sq) && ganhoEm(st, sq) >= 100)))
        || (!xeque(s, !eu) && casasDe(s.board, eu).some(x => x !== sq && ganhoEm(s, x) > b.saldo - 100)))) break;
      const nome = conta ? nomeMaterial(b.mais, b.menos, b.misto) : '';
      if (nome) L.push({ n, incerto: evita, ate: recusa && naCasa(s.board, linha[n].slice(2, 4)) ? n + 1 : n, nome, saldo: b.saldo, so: !b.menos.length && b.mais.length === 1 ? b.mais[0] : '' });
      if ((volta && !nome) || evita || !linha[n]) break;
      nosso = s; s = aplicar(s, linha[n]); if (!s) break;
    }
    const C = L.some(x => !x.incerto) ? L.filter(x => !x.incerto) : L, max = Math.max(...C.map(x => x.saldo));
    return C.find(x => x.saldo >= max * 0.6) || null;
  }

  // Depois do nosso lance (st), toda resposta ainda deixa ganhar `falta`? `sq`: a casa que a linha do motor captura
  function forcado(st, resposta, sq, falta) {
    const deles = st.turn === 'w', m = !xeque(st, deles) && mateEmUm(passar(st));   // com ameaça de mate, só vale a resposta que o evita
    return casasDe(st.board, deles).every(de => lancesDe(st, de).every(r => {
      const nv = aplicar(st, r), pede = falta + val(naCasa(st.board, r.slice(2, 4))), alvo = de === sq ? r.slice(2, 4) : sq;
      return r === resposta || pede <= 0 || ganhoEm(nv, alvo) >= pede || casasDe(nv.board, deles).some(x => x !== alvo && ganhoEm(nv, x) >= pede) || (m && podeIr(nv, m) && /#$/.test(sanEm(nv, m)));
    }));
  }

  // Os fatos sobre o lance `u`, do mais forte para o mais fraco. Cada um traz a frase no presente
  // e no imperfeito (o que o melhor lance fazia); `sobre` diz de que casa ou material ele fala.
  function oQueFaz(st0, u, linha, ev, ant, jogado, castigo) {
    const eu = st0.turn === 'w', st1 = aplicar(st0, u), F = [];
    if (!st1) return F;
    const b0 = st0.board, b1 = st1.board, de = u.slice(0, 2), para = u.slice(2, 4), [pr, pc] = rc(para);
    const era = naCasa(b0, de).toLowerCase(), alvo = b0[pr][pc], fen1 = PGNParser.boardToFen(st1);
    const diz = (k, peso, sobre, pres, imp, x) => F.push(Object.assign({ k, peso, sobre, pres, imp, u }, x));
    if (/#$/.test(sanEm(st0, u))) { diz('mate', 100, '', 'é xeque-mate', 'era xeque-mate'); return F; }
    if (ev >= 29000) {
      // a nota do lance jogado é de depois dele: a conta começa no lance seguinte
      const n = 30000 - ev, ate = 2 * n - (jogado ? 0 : 1), l = n <= 3 && linha.length > ate - (jogado ? 0 : 1) ? ` (${linhaTxt(fen1, linha.slice(1, jogado ? ate + 1 : ate), 6)})` : '', q = jogado ? `mais ${n} lance${n > 1 ? 's' : ''}` : n;
      diz('mateN', 99, '', `força mate em ${q}${l}`, `forçava mate em ${q}${l}`, { n }); return F;
    }
    const emXeque = xeque(st0, eu), daXeque = xeque(st1, !eu), solta = ganhoEm(st1, para) > 0, vez = passar(st1), cai = sq => ganhoEm(vez, sq);

    // Material: a captura que fica, a recaptura, a troca ou o que a linha ganha
    const volta = ant && ant.sq === para && alvo ? ant.p : null, g = ganhoNaLinha(st0, linha, eu, volta, castigo, jogado), txt = g && g.ate > 1 ? ` (${linhaTxt(fen1, linha.slice(1, g.ate), 5)})` : '';
    const livre = g && val(alvo) >= 300 && !atacantes(b0, pr, pc, !eu).length ? ' de graça' : '', ganho = g ? { ganho: g.saldo, n: g.n, ate: g.ate, nome: g.nome, incerto: g.incerto } : {};
    if (volta) diz('recaptura', g ? 82 : 45, para, `recaptura ${nomeDe(b0, para)}` + (g ? ` e ganha ${g.nome}${txt}` : ''), `recapturava ${nomeDe(b0, para)}` + (g ? ` e ganhava ${g.nome}${txt}` : ''), ganho);
    else if (alvo && (g ? g.n === 1 && g.so === alvo.toLowerCase() : val(alvo) - ganhoEm(st1, para) >= 100 && balanco(st0, linha, eu).saldo >= 100))
      diz('captura', g ? 90 : 75, para, `captura${livre} ${nomeDe(b0, para)}`, `capturava${livre} ${nomeDe(b0, para)}`, ganho);
    else if (g) diz('ganha', 88, g.nome, `ganha ${g.nome}${txt}`, `ganhava ${g.nome}${txt}`, ganho);
    else if (alvo && era !== 'p' && val(era) === val(alvo) && linha[1] && linha[1].slice(2, 4) === para) {
      const t = era !== alvo.toLowerCase() ? `${NOME_PECA[era]} pel${NOME_PECA[alvo.toLowerCase()]}` : era === 'q' ? 'as damas' : era === 'r' ? 'uma torre pela outra' : `um ${NOME_PECA_S[era]} pelo outro`;
      diz('troca', 30, para, `troca ${t}`, `trocava ${t}`);
    }

    if (u[4] && !solta) diz('promove', 91, para, `promove o peão a ${NOME_PECA_S[u[4]]}`, `promovia o peão a ${NOME_PECA_S[u[4]]}`);

    // Garfo, cravada, espeto e ataque descoberto: só se a captura que eles prometem ganha mesmo
    const cai2 = sq => linha.some((x, i) => i > 1 && i % 2 === 0 && x.slice(2, 4) === sq);   // a linha captura ali
    const gi = golpeInfo(st0, u, !eu), novo = sq => !ataques(b0, ...rc(de)).some(([r, c]) => nomeCasa(r, c) === sq), rei = sq => /k/i.test(naCasa(b1, sq)), presas = new Set();
    if (gi && gi.tipo === 'garfo' && !solta) {
      const al = gi.alvos.filter(sq => rei(sq) || cai(sq) >= 200).sort((x, y) => val(naCasa(b1, y)) - val(naCasa(b1, x)));
      if (al.length >= 2) { const l = juntar(al.map(sq => (rei(sq) ? 'o rei' : nomeDe(b1, sq)).replace(/^o /, 'no ').replace(/^a /, 'na '))); 
        const outros = juntar(al.filter(sq => !rei(sq)).map(sq => nomeDe(b1, sq)));
        if (g && al.some(cai2)) { al.forEach(sq => presas.add(sq)); diz('garfo', 85, al.join(), `faz um garfo ${l}`, `fazia um garfo ${l}`); }
        else if (daXeque) diz('garfo', 58, al.join(), `dá xeque e ataca ${outros}`, `dava xeque e atacava ${outros}`);
      }
    } else if (gi && gi.tipo === 'cravada' && !solta && novo(gi.frente)) {
      const sem = Object.assign({}, vez, { board: b1.map(l => l.slice()) }), [r, c] = rc(gi.frente); sem.board[r][c] = '';
      if (rei(gi.atras) || ganhoEm(sem, gi.atras) >= 200) { const t = `${nomeDe(b1, gi.frente)} ${rei(gi.atras) ? 'no rei' : nomeDe(b1, gi.atras).replace(/^o /, 'no ').replace(/^a /, 'na ')}`; diz('crava', 55, gi.frente, `crava ${t}`, `cravava ${t}`); }
    } else if (gi && gi.tipo === 'espeto' && !solta && novo(gi.frente) && cai(gi.frente) >= 200) {
      const t = `${nomeDe(b1, gi.frente)}, com ${nomeDe(b1, gi.atras)} atrás na mesma linha (espeto)`;
      presas.add(gi.frente); diz('espeto', 72, gi.frente, `ataca ${t}`, `atacava ${t}`);
    } else if (gi && gi.tipo === 'descoberto' && (!solta || g) && (rei(gi.alvo) || (cai(gi.alvo) >= 200 && (daXeque || !ataques(b1, ...rc(gi.alvo)).some(([r, c]) => nomeCasa(r, c) === gi.de))))) {
      const t = `${contra(nomeDe(b1, gi.de))} contra ${rei(gi.alvo) ? 'o rei' : nomeDe(b1, gi.alvo)}`;
      presas.add(gi.alvo); diz('descoberto', 70, gi.alvo, `abre o ataque ${t}`, `abria o ataque ${t}`);
    }

    if (daXeque && linha[1] && /k/i.test(naCasa(b1, linha[1].slice(0, 2))) && (eu ? /[kq]/ : /[KQ]/).test(st1.castling)
      && (castigo || casasDe(b1, !eu).every(sq => rei(sq) || lancesDe(st1, sq).every(r => { const nv = aplicar(st1, r); return casasDe(nv.board, !eu).some(x => ganhoEm(nv, x) >= 100); }))))   // tapar ou capturar perde material
      diz('tiraRoque', 57, '', `dá xeque e tira o roque (a melhor saída é ${sanEm(st1, linha[1])})`, `dava xeque e tirava o roque (a melhor saída era ${sanEm(st1, linha[1])})`);

    // O que o lance ameaça: o que ele ganharia se o outro lado passasse a vez
    const mutuo = (sq, a) => val(naCasa(b1, a)) === val(naCasa(b1, sq)) && ataques(b1, ...rc(sq)).some(([r, c]) => nomeCasa(r, c) === a);
    if (!daXeque && !solta) {
      const m1 = mateEmUm(vez), st2 = linha[1] && aplicar(st1, linha[1]);
      if (m1) { const s = sanEm(vez, m1); diz('ameacaMate', 84, m1, `ameaça mate com ${s}`, `ameaçava mate com ${s}`); }
      const novas = casasDe(b1, !eu).filter(sq => !presas.has(sq) && !(m1 && m1.slice(2, 4) === sq)).map(sq => ({ sq, v: cai(sq) })).filter(o => o.v >= 100 && o.v > ganhoEm(st0, o.sq) && ganhoEm(st1, o.a = capturaEm(vez, o.sq).u.slice(0, 2)) < 100 && !mutuo(o.sq, o.a)
        // a resposta esperada ignora a ameaça e o motor não captura: ela não é de verdade
        && !(st2 && linha[2] && naCasa(st2.board, o.sq) === naCasa(b1, o.sq) && ganhoEm(st2, o.sq) >= 100 && !cai2(o.sq))).sort((x, y) => y.v - x.v);
      const boas = novas.filter(o => o.v >= 200).slice(0, 2), certa = o => cai2(o.sq) || (st2 && !xeque(st2, eu) && naCasa(st2.board, o.sq) === naCasa(b1, o.sq) && ganhoEm(st2, o.sq) < 100);
      const usa = boas.length ? boas : novas.filter(certa).slice(0, 1);
      if (usa.length) {
        const presa = usa.length === 1 && boas.length && !lancesDe(st1, usa[0].sq).length ? ', que não pode sair' : '', l = juntar(usa.map(o => nomeDe(b1, o.sq))) + presa;
        const G = g && g.n > 1 && usa.length === 1 && linha[g.n - 1].slice(2, 4) === usa[0].sq && F.find(x => x.k === 'ganha');
        if (G && !boas.length) { /* "ganha um peão" já diz */ }
        else if (G) { G.pres = `ataca ${l}${presa && ','} e ${G.pres}`; G.imp = `atacava ${l}${presa && ','} e ${G.imp}`; }
        else diz('ameaca', boas.length ? 60 : 26, usa.map(o => o.sq).join(), `ameaça capturar ${l}`, `ameaçava capturar ${l}`, { v: usa[0].v });
      }
    }

    if (era === 'q' && !alvo && !solta && !daXeque) {
      const q = casasDe(b1, !eu).find(sq => /q/i.test(naCasa(b1, sq)));
      if (q && ataques(b1, pr, pc).some(([r, c]) => nomeCasa(r, c) === q) && !ataques(b0, ...rc(de)).some(([r, c]) => nomeCasa(r, c) === q)) diz('ofereceTroca', 27, q, 'oferece a troca das damas', 'oferecia a troca das damas');
    }

    // O que o lance defende: o que o outro lado ganharia se fosse a vez dele, antes e depois
    if (!emXeque) {
      const deles = passar(st0), m0 = mateEmUm(deles);
      if (m0 && !mateEmUm(st1)) { const s = sanEm(deles, m0); diz('impedeMate', 86, m0, `impede o mate com ${s}`, `impedia o mate com ${s}`); }
      const risco = casasDe(b0, eu).map(sq => ({ sq, v: ganhoEm(deles, sq) })).filter(o => o.v >= 100).sort((x, y) => y.v - x.v)[0];
      if (risco && !ganhoEm(st1, risco.sq === de ? para : risco.sq)) {
        const x = capturaEm(deles, risco.sq), at = x.u.slice(0, 2), forte = risco.v >= 200, quem = nomeDe(b0, risco.sq), t = `${quem} do ataque ${contra(nomeDe(b0, at))}`;
        const cobre = ataques(b1, pr, pc).some(([r, c]) => nomeCasa(r, c) === risco.sq), corta = LONGE[naCasa(b0, at).toLowerCase()] && entre(...rc(at), ...rc(risco.sq), pr, pc);
        if (risco.sq === de) { if (!alvo && forte) diz('salva', 65, de, `tira ${t}`, `tirava ${t}`); }
        else if (para !== at && (cobre || corta)) diz('defende', forte ? 64 : 28, risco.sq, `defende ${quem}`, `defendia ${quem}`);
      }
    }

    // Sem tática: só o que dá para apontar no tabuleiro
    const semPeao = (b, col) => b.every(l => (l[col] || '').toLowerCase() !== 'p');
    if (era === 'k' && Math.abs(u.charCodeAt(0) - u.charCodeAt(2)) === 2) diz('roque', 50, '', 'tira o rei do centro', 'tirava o rei do centro');
    else if (alvo || solta || u[4]) return F.sort((x, y) => y.peso - x.peso);
    else if (era === 'p') {
      let passado = eu ? pr <= 4 : pr >= 3;
      for (let r = pr + (eu ? -1 : 1); r >= 0 && r < 8; r += eu ? -1 : 1) for (const c of [pc - 1, pc, pc + 1]) if (dentro(r, c) && b1[r][c] && b1[r][c].toLowerCase() === 'p' && (ehBranca(b1[r][c]) !== eu || c === pc)) passado = false;
      if (passado) diz('passado', 40, para, 'avança o peão passado', 'avançava o peão passado');
    } else if (era === 'r' && de[0] !== para[0] && !semPeao(b0, rc(de)[1]) && semPeao(b1, pc)) diz('coluna', 38, para[0], `põe a torre na coluna ${para[0]}, que está aberta`, `punha a torre na coluna ${para[0]}, que está aberta`);
    else if (era === 'k' && !emXeque && pecasMenoresMaiores(b0) <= 4) {
      const longe = sq => { const [r, c] = rc(sq); return Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)); };
      if (longe(para) < longe(de)) diz('reiCentro', 25, '', 'leva o rei para perto do centro', 'levava o rei para perto do centro');
    }
    return F.sort((x, y) => y.peso - x.peso);
  }

  const DEFESA = { salva: 1, defende: 1, impedeMate: 1 }, ERROS = { blunder: 1, mistake: 1, miss: 1, inaccuracy: 1 };
  // O fato principal (a recaptura vem antes de tudo) e, se somar alguma coisa, mais um
  const doisFatos = L => { const F = L.filter(x => x.k === 'recaptura').concat(L.filter(x => x.k !== 'recaptura')); return F.slice(0, 1).concat(F.slice(1).find(x => (x.peso >= 50 || (F[0].peso < 50 && x.peso >= 26)) && !(F[0].ganho && DEFESA[x.k]) && x.k !== 'tiraRoque' && !(x.sobre && F[0].sobre.includes(x.sobre))) || []); };
  // Junta os fatos sem repetir o "e": "recaptura X, ganha Y e ameaça Z"
  const unir = (F, t) => F.length < 2 ? F[0][t] : F[0][t].replace(/,? e (ganh|ataca|tira(?:va)? o roque)/, ', $1') + (/^d(á|ava) xeque e /.test(F[1][t]) ? ', ' : ' e ') + F[1][t];
  // md: o lance analisado; f0: a posição antes; ant: { u, f } do lance anterior (para saber se é recaptura)
  function comentar(md, f0, antes) {
    const st0 = ler(f0), j = st0 && md && comPromo(st0, md.playedMoveUCI, md.san), st1 = aplicar(st0, j), nada = { texto: '', fatos: [] };
    if (!st1 || !md.classification || md.classification === 'book' || md.evalAfter == null || !md.pvDepois) return nada;
    const eu = st0.turn === 'w', b0 = st0.board, b1 = st1.board, fen1 = PGNParser.boardToFen(st1), resp = md.pvDepois, r0 = resp[0], best = md.bestMoveUCI;
    const de = j.slice(0, 2), para = j.slice(2, 4), frases = [], fatos = [];
    const diz = (t, ...f) => { frases.push((/^[a-h]x?[a-h]?[1-8]/.test(t) ? t : cap(t)) + '.'); fatos.push(...f); }, fim = () => ({ texto: frases.join(' '), fatos });
    const perdida = (f, u) => { const b = f && u && ler(f), p = b && naCasa(b.board, u.slice(2, 4)); return p ? { sq: u.slice(2, 4), p: p.toLowerCase() } : null; };
    const ant = antes ? perdida(antes.f, antes.u) : null, J = oQueFaz(st0, j, [j].concat(resp), md.evalAfter, ant, true);

    if (!ERROS[md.classification] || !best || best.slice(0, 4) === j.slice(0, 4)) {
      const dada = md.classification === 'brilliant' && casasDe(b1, eu).map(sq => ({ sq, v: ganhoEm(st1, sq) })).filter(o => o.v >= 200).sort((x, y) => y.v - x.v)[0];
      if (dada && r0) diz(r0.slice(2, 4) === dada.sq ? `entrega ${nomeDe(b1, dada.sq)} (${linhaTxt(fen1, resp, 3)})` : `deixa ${nomeDe(b1, dada.sq)} para o adversário capturar, e mesmo assim a melhor resposta é ${sanEm(st1, r0)}`, { k: 'entrega', sobre: dada.sq });
      const F = doisFatos(J);
      if (F.length) diz(unir(F, 'pres'), ...F);
      const alt = (md.altUCI || [])[1];
      if (md.classification === 'great' && alt && alt.ev != null && alt.ev < 29000 && md.bestEval != null && best && best.slice(0, 4) === j.slice(0, 4) && ep(clampCp(md.bestEval)) - ep(clampCp(alt.ev)) >= 0.1)
        diz(`era o único lance bom: o segundo melhor, ${sanEm(st0, alt.uci)}, ${alt.ev <= -29000 ? 'levava mate' : 'levava a avaliação para ' + fmtEv(eu ? alt.ev : -alt.ev)}`, { k: 'unico', u: alt.uci, ev: alt.ev });
      return fim();
    }

    const stB = aplicar(st0, best), pm = md.pvMelhor && md.pvMelhor[0] === best ? md.pvMelhor : [best], melhor = sanEm(st0, best);
    const M = oQueFaz(st0, best, pm, md.bestEval, ant).filter(x => !J.some(y => y.k === x.k && y.sobre === x.sobre));
    const deixou = balanco(st0, pm, eu).saldo, perdeu = -balanco(st0, [j].concat(resp), eu).saldo, piorou = deixou + perdeu >= 100, queda = clampCp(md.bestEval ?? md.evalBefore) - clampCp(md.evalAfter), vale = x => piorou && queda >= 0.35 * Math.min(x.ganho, 300);
    const fatosM = () => doisFatos(M.filter(x => !x.ganho || vale(x)));
    // depois de dizer o castigo, um mérito pequeno do melhor lance só faz barulho
    const doMelhor = (passou, ln = '') => { const F = fatosM().filter((x, i, a) => !ln || (a[0].peso >= 55 && !(a[0].ate > 1))); if (F.length && (!frases.length || F[0].peso >= 45)) diz(`${passou && (ln || F[0].peso >= 70) ? 'deixa passar ' + melhor + ', que' : melhor} ${unir(F, 'imp')}${ln}`, ...F.map(x => Object.assign({ best: 1 }, x))); else if (ln) diz(`deixa passar ${melhor}${ln}`, { best: 1, k: 'linha' }); };
    if (md.evalAfter <= -29000 && !(md.bestEval <= -29000)) { const n = 30000 + md.evalAfter; diz(`permite mate em ${n}: ${linhaTxt(fen1, resp, 5)}`, { k: 'permiteMate', n }); doMelhor(); return fim(); }
    if (md.bestEval >= 29000) { doMelhor(true); return fim(); }

    // A resposta que castiga. Só conta o que ela faz agora e não faria depois do melhor lance.
    const R = r0 ? oQueFaz(st1, r0, resp, -md.evalAfter, perdida(f0, j), false, true).filter(x => !DEFESA[x.k] && x.peso >= 55) : [], G = R.find(x => x.ganho && vale(x));
    const RB = !G && stB && r0 && podeIr(stB, r0) ? oQueFaz(stB, r0, [r0], 0, perdida(f0, best)) : [];
    const F = R.filter(x => !x.ganho && x.k !== 'recaptura' && !RB.some(y => y.k === x.k && y.sobre === x.sobre)), K = G || F.filter(x => x.k === 'captura').map(x => Object.assign({ n: 1, ate: 1 }, x))[0];
    if (ant && best.slice(2, 4) === ant.sq && para !== ant.sq && piorou) { diz(`deixa de recapturar em ${ant.sq} (${melhor})`, { k: 'naoRecaptura', sobre: ant.sq }); M.splice(0, M.length, ...M.filter(x => x.k !== 'recaptura')); }
    else if (K) {
      const sq = resp[K.n - 1].slice(2, 4), direto = K.n === 1, [x, y] = rc(sq), minha = naCasa(b1, sq) && ehBranca(naCasa(b1, sq)) === eu, p = minha ? nomeDe(b1, sq) : '';
      const st2 = direto && aplicar(st1, r0), volta = st2 && ganhoEm(st2, sq) && capturaEm(st2, sq), mate = volta && mateEmUm(volta.nv);
      const cs = K.ate > 1 ? linhaTxt(fen1, resp, K.ate) : sanEm(st1, r0) + (mate ? `, e se ${sanEm(st2, volta.u)}, ${sanEm(volta.nv, mate)}` : ''), f = Object.assign({}, K, { resp: 1 }), quem = nomeDe(b1, r0.slice(0, 2)), parada = minha && naCasa(b0, sq) === naCasa(b1, sq);
      const cobria = (b, c) => ataques(b, ...rc(c)).some(([r, s]) => nomeCasa(r, s) === sq), jaCaia = parada && ganhoEm(passar(st0), sq) >= 100, semDefesa = !atacantes(b1, x, y, eu).length, ultimo = resp.slice(0, K.n - 1).reduce(aplicar, st1), de2 = resp[K.n - 1].slice(0, 2), capt = ultimo ? naCasa(ultimo.board, de2) : '';
      if (direto && sq === para) diz(G && naCasa(b0, para) ? `a troca em ${para} perde ${G.nome}: ${linhaTxt(fen1, resp, Math.max(K.ate, resp.findIndex(z => z.slice(2, 4) !== para)))}` : `${j[4] ? 'promove em ' + para : `leva ${NOME_PECA[naCasa(b1, para).toLowerCase()]} para ${para}`}, onde ${quem} captura${semDefesa ? ' de graça' : ''} (${cs})`, Object.assign(f, { k: naCasa(b0, para) ? 'trocaRuim' : 'moveu' }));
      else if (parada && !jaCaia && cobria(b0, de) && !cobria(b1, para) && val(capt) >= val(naCasa(b1, sq))) diz(`tira a defesa ${contra(p)}: ${cs}`, Object.assign(f, { k: 'tiraDefesa' }));
      else if (direto && jaCaia) diz(`não cuida ${contra(p)}, que já estava sob ataque: ${cs}`, Object.assign(f, { k: 'naoCuida' }));
      else if (parada && naCasa(b0, de2) === capt && LONGE[capt.toLowerCase()] && entre(...rc(de2), x, y, ...rc(de)) && !entre(...rc(de2), x, y, ...rc(para))) diz(`abre a linha ${contra(nomeDe(b1, de2))} até ${p}: ${cs}`, Object.assign(f, { k: 'abreLinha' }));
      else if (direto && parada) diz(`deixa ${p} ${semDefesa ? 'sem defesa' : 'sem defesa suficiente'}: ${cs}`, Object.assign(f, { k: 'deixaSolta' }));
      else if (!K.incerto) { const D = doisFatos(G ? R : F); diz(`permite ${sanEm(st1, r0)}, que ${unir(D, 'pres')}`, ...D.map(z => Object.assign({ resp: 1 }, z))); }
    }
    if (!frases.length) {
      const a = F.find(x => x.k === 'ameaca');
      const velha = a && a.sobre.split(',').find(sq => ganhoEm(passar(st0), sq) >= 100 && ganhoEm(st1, sq) >= 100 && naCasa(b0, sq) === naCasa(b1, sq));
      if (velha) F.splice(F.indexOf(a), 1);
      const usa = doisFatos(F);
      if (velha && stB && !ganhoEm(stB, velha)) diz(`não cuida ${contra(nomeDe(b0, velha))}, que já estava sob ataque`, { k: 'naoCuida', sobre: velha });
      else if (usa.length) diz(`permite ${sanEm(st1, r0)}, que ${unir(usa, 'pres')}`, ...usa.map(x => Object.assign({ resp: 1 }, x)));
    }
    let ln = '';
    if (!frases.length && !fatosM().some(x => x.ganho >= Math.min(300, queda / 2))) {
      // nada explica o tamanho da queda: mostra a linha
      const emCasa = ['b', 'c', 'f', 'g'].filter(c => /[nb]/i.test(naCasa(b0, c + (eu ? '1' : '8')))).length;
      if (naCasa(b0, de).toLowerCase() === 'q' && emCasa > 2 && de[1] === (eu ? '1' : '8') && !naCasa(b0, para)) diz(`sai com a dama no lance ${st0.full}, antes de desenvolver as outras peças`, { k: 'damaCedo' });
      else if (md.classification !== 'inaccuracy' && pm.length > 2 && perdeu < 100 && deixou >= 100 && md.evalAfter > -60 && !fatosM().some((x, i) => !i && DEFESA[x.k])) {
        // o jogado não perde nada: o erro é o que deixou de ganhar. Mostra a linha até o ganho aparecer
        let k = 3; while (k + 2 <= Math.min(5, pm.length) && balanco(st0, pm.slice(0, k), eu).saldo < deixou * 0.6) k += 2;
        ln = ` (${linhaTxt(PGNParser.boardToFen(stB), pm.slice(1, k), 4)})`;
      }
      else if ((md.classification === 'blunder' || md.classification === 'mistake') && resp.length > 2) diz(`a ${queda >= 150 && r0.slice(2, 4) !== para ? 'resposta que castiga' : 'melhor resposta'}: ${linhaTxt(fen1, resp, 3)}`, { k: 'castiga', u: r0 });
    }
    doMelhor(!frases.length, ln);
    return fim();
  }

  /* ── O perfil: os vazamentos de cada pessoa ─────────────────── */
  const GUIA_SUB = { garfo: 'garfo', cravada: 'cravada-e-espeto', espeto: 'cravada-e-espeto', descoberto: 'ataque-descoberto', mate: 'padroes-de-mate', promocao: 'finais-de-rei-e-peao', solta: 'pecas-indefesas' };
  const TEMA_SUB = { garfo: 'garfo', cravada: 'cravada', espeto: 'espeto', descoberto: 'descoberto', mate: 'mate', promocao: 'promocao', solta: 'pecasolta', combinacao: 'sacrificio' };
  const CAT = {
    pecas: { nome: 'Peças e peões sem defesa', guia: 'pecas-indefesas', tema: 'pecasolta',
      habito: 'Antes de jogar, veja o que o último lance dele ataca e se a peça que você vai mover deixa outra solta.',
      sub: { moveu: 'peça levada para uma casa atacada', defesa: 'lance que tira a defesa de outra peça', ameaca: 'ameaça do adversário que passou despercebida', peao: 'peão deixado sem defesa' } },
    troca: { nome: 'Contas erradas nas trocas', guia: 'valor-das-pecas', tema: 'pecasolta',
      habito: 'Antes de capturar, conte quantas peças atacam e quantas defendem a casa, e capture com a que vale menos.',
      sub: { troca: 'troca que deixa você com menos material', 'peca-errada': 'captura com a peça errada' } },
    golpe: { nome: 'Golpes do adversário', guia: 'garfo', tema: 'garfo',
      habito: 'Depois de cada lance dele, ache um por um os xeques e as capturas que ele tem, antes de escolher o seu.',
      sub: { garfo: 'garfo', cravada: 'cravada', espeto: 'espeto', descoberto: 'ataque descoberto', combinacao: 'combinação de alguns lances' } },
    rei: { nome: 'Segurança do rei', guia: 'padroes-de-mate', tema: 'mate',
      habito: 'Com peças dele perto do seu rei, ache todos os xeques que ele tem antes de escolher o lance.',
      sub: { mate: 'mate permitido', ataque: 'ataque com xeques seguidos' } },
    perdido: { nome: 'Golpes que você não viu', guia: 'garfo', tema: 'garfo',
      habito: 'Em todo lance, procure primeiro os seus xeques, depois as capturas, depois as ameaças.',
      sub: { mate: 'mate', garfo: 'garfo', solta: 'peça solta do adversário', promocao: 'promoção', ganho: 'ganho de material', forcante: 'xeque ou captura forte' } },
    abrigo: { nome: 'Abrigo do rei', guia: 'principios-de-abertura', tema: 'mate',
      habito: 'Roque até o lance 10, e depois dele os três peões na frente do rei só andam com um motivo claro.',
      sub: { roque: 'roque adiado', 'peoes-rei': 'peão do roque mexido' } },
    conversao: { nome: 'Vantagem que escapa', guia: 'como-estudar-suas-partidas', tema: '',
      habito: 'Com vantagem, troque peças (não peões) e ache a ameaça dele antes de cada lance.',
      sub: { conversao: 'vantagem desperdiçada' } },
    abertura: { nome: 'Saída da abertura', guia: 'principios-de-abertura', tema: 'abertura',
      habito: 'Nos primeiros dez lances: uma peça nova por lance, roque cedo e nada de mexer a mesma peça duas vezes sem motivo.',
      sub: { roque: 'roque adiado', dama: 'dama na rua cedo', desenvolver: 'peça que ficou em casa', 'peao-flanco': 'lance de peão de flanco', 'peoes-rei': 'peão do roque mexido', forcante: 'lance forçante ignorado', conversao: 'vantagem desperdiçada' } },
    plano: { nome: 'Lances sem plano no meio-jogo', guia: 'estrutura-de-peoes', tema: '',
      habito: 'Sem xeque nem captura boa, ache a sua pior peça e leve ela para uma casa melhor.',
      sub: { roque: 'roque adiado', 'peoes-rei': 'peão do roque mexido', forcante: 'lance forçante ignorado', conversao: 'vantagem desperdiçada' } },
    tecnica: { nome: 'Técnica de final', guia: 'finais-de-rei-e-peao', tema: 'final',
      habito: 'No final: o rei vira peça de ataque, peão passado anda, e conte os lances antes de correr.',
      sub: { 'rei-ativo': 'rei parado no final', 'peao-passado': 'peão que devia andar', forcante: 'lance forçante ignorado', conversao: 'vantagem desperdiçada' } },
  };
  const NOME_CTX = { abertura: 'na abertura', meio: 'no meio-jogo', final: 'no final', ganha: 'com a partida ganha', igual: 'com a partida equilibrada', perdida: 'já perdendo', pouco: 'com pouco tempo no relógio' };

  // partidas: as de PlayerDNA.partidasDe (com eu.tr), qualquer ordem.
  const JANELA = 40;
  /* Comparar dois períodos sem se enganar: taxa por lance (partidas longas
     têm mais chances de errar) e um teste de Poisson; só dizemos que mudou
     quando a diferença passa do que o acaso explicaria (z >= 1,64, ~90%). */
  function comparaTaxa(q1, l1, q2, l2) {
    if (!l1 || !l2) return null;
    const r1 = q1 / l1, r2 = q2 / l2;
    const ep2 = Math.max(q1, 1) / (l1 * l1) + Math.max(q2, 1) / (l2 * l2);
    const z = (r2 - r1) / Math.sqrt(ep2);
    return { r1, r2, z, sinal: q1 + q2 < 5 ? 0 : z <= -1.64 ? -1 : z >= 1.64 ? 1 : 0 };
  }
  // Ids dos momentos que a pessoa disse que não foram isso
  const descartados = () => new Set(Object.keys(lerT().nao || {}));
  const idMomento = (p, d) => (p.gid || p.id) + ':' + d.p;
  function perfil(partidas, opts) {
    opts = opts || {};
    const fora = opts.descartados || descartados();
    const todas = (partidas || []).filter(p => p && p.eu && p.eu.tr).sort((a, b) => a.quando - b.quando);
    const lista = todas.slice(-JANELA);
    const n = lista.length;
    if (!n) return { n: 0, semDados: (partidas || []).length };
    const tot = {}, ctx = {}, op = {}, porJogo = [];
    let custoTotal = 0, lancesTot = 0;
    lista.forEach(p => {
      const t = p.eu.tr;
      custoTotal += t.total; lancesTot += t.lances;
      const linha = { _l: t.lances || 1 };
      // tira do total os momentos que a pessoa contestou
      const cstP = {};
      Object.entries(t.cst || {}).forEach(([k, [q, c, sb]]) => { cstP[k] = [q, c, Object.assign({}, sb)]; });
      (t.det || []).forEach(d => {
        if (!fora.has(idMomento(p, d))) return;
        const k = chaveVaz(d.t[0], d.t[1]), v = cstP[k];
        if (!v) return;
        v[0] = Math.max(0, v[0] - 1); v[1] = Math.max(0, v[1] - d.l);
        if (d.t[1] && v[2][d.t[1]]) v[2][d.t[1]]--;
      });
      Object.entries(cstP).forEach(([k, [q, c, sb]]) => {
        if (!q) return;
        const v = tot[k] || { q: 0, c: 0, jogos: 0, sub: {} };
        v.q += q; v.c += c; v.jogos++; tot[k] = v; linha[k] = q;
        Object.entries(sb || {}).forEach(([x, y]) => { v.sub[x] = (v.sub[x] || 0) + y; });
      });
      Object.entries(t.ctx || {}).forEach(([k, [c, q]]) => { const v = ctx[k] || [0, 0]; v[0] += c; v[1] += q; ctx[k] = v; });
      Object.entries(t.op || {}).forEach(([k, [a, b]]) => { const v = op[k] || [0, 0]; v[0] += a; v[1] += b; op[k] = v; });
      porJogo.push(linha);
    });
    const somaErros = Object.values(tot).reduce((s, v) => s + v.c, 0) || 1;
    const meio = Math.floor(n / 2);
    const mediaLances = lancesTot / n;
    const soma = (arr, k) => arr.reduce((s, l) => s + (l[k] || 0), 0);
    // primeira metade x segunda metade, por lance, levado à partida média
    const tendDe = k => {
      if (n < 16) return null;
      const a = porJogo.slice(0, meio), b = porJogo.slice(meio);
      const t = comparaTaxa(soma(a, k), soma(a, '_l'), soma(b, k), soma(b, '_l'));
      return t && { antes: t.r1 * mediaLances, depois: t.r2 * mediaLances, nA: a.length, nD: b.length, sinal: t.sinal };
    };
    const vaz = Object.entries(tot).map(([k, v]) => {
      const cat = CAT[k] || CAT.plano;
      const subs = Object.entries(v.sub).sort((a, b) => b[1] - a[1]);
      const sub1 = (subs.find(([x]) => GUIA_SUB[x]) || [])[0];
      const tend = tendDe(k);
      return {
        k, nome: cat.nome, parte: v.c / somaErros, porPartida: v.q / n, qtd: v.q, jogos: v.jogos,
        sub: subs.map(([s, q]) => [s, q, cat.sub[s] || s]),
        guia: (sub1 && GUIA_SUB[sub1] && (k === 'golpe' || k === 'perdido')) ? GUIA_SUB[sub1] : cat.guia,
        tema: (sub1 && TEMA_SUB[sub1] && (k === 'golpe' || k === 'perdido')) ? TEMA_SUB[sub1] : cat.tema,
        habito: cat.habito, tend,
      };
    // só é vazamento o que se repete em partidas diferentes (um erro isolado não é padrão)
    }).filter(v => v.qtd >= 2 && v.jogos >= (n >= 10 ? 3 : 2)).sort((a, b) => b.parte - a.parte);
    // Quando: contextos em que a pessoa erra bem mais por lance que no resto
    const taxa = k => (ctx[k] && ctx[k][1] >= 12) ? ctx[k][0] / ctx[k][1] : null;
    const geral = lancesTot ? custoTotal / lancesTot : 0;
    const quando = [];
    const compara = (k, outro) => {
      const a = taxa(k), b = outro ? taxa(outro) : geral;
      if (a == null || b == null || b <= 0) return;
      const x = a / b;
      if (x >= 1.6 && ctx[k][0] / (custoTotal || 1) >= 0.15) quando.push({ k, vezes: x, parte: ctx[k][0] / custoTotal, lances: ctx[k][1], texto: NOME_CTX[k] });
    };
    compara('pouco', 'tempo'); compara('ganha', 'igual'); compara('final'); compara('abertura');
    quando.sort((a, b) => b.vezes - a.vezes);
    // Pontos fortes
    const fortes = [];
    const opTot = Object.values(op).reduce((s, v) => [s[0] + v[0], s[1] + v[1]], [0, 0]);
    if (opTot[0] >= 8 && opTot[1] / opTot[0] >= 0.6) fortes.push({ k: 'tatica', texto: `Você acha os golpes: ${opTot[1]} de ${opTot[0]} chances de ganhar material ou dar mate aproveitadas.` });
    ['abertura', 'meio', 'final'].map(k => [k, taxa(k)]).filter(x => x[1] != null).sort((a, b) => a[1] - b[1]).slice(0, 1)
      .forEach(([k, t]) => { if (t < geral * 0.7) fortes.push({ k, texto: `Você joga melhor ${NOME_CTX[k]}: erra ${Math.round((1 - t / geral) * 100)}% menos por lance que no resto da partida.` }); });
    const tp = taxa('perdida'), ti = taxa('igual');
    if (tp != null && ti != null && tp < ti * 0.7) fortes.push({ k: 'resiste', texto: 'Você resiste bem quando a posição fica ruim: erra menos por lance do que nas posições equilibradas.' });
    // Chances perdidas por tipo (o que buscar nos puzzles)
    const chances = Object.entries(op).map(([k, [a, b]]) => ({ k, vistas: a, achadas: b, nome: CAT.perdido.sub[k] || k })).sort((a, b) => b.vistas - a.vistas);
    // erro por lance em cada fase, comparado com a média da pessoa (o desenho da Visão geral)
    const fases = ['abertura', 'meio', 'final'].map(k => ({ k, vezes: taxa(k) == null || !geral ? null : taxa(k) / geral, parte: ctx[k] ? ctx[k][0] / (custoTotal || 1) : 0 }));
    return { n, fases, total: todas.length, custo: custoTotal / n, vazamentos: vaz, quando, fortes, chances, lista, desde: lista[0].quando, mediaLances, fora };
  }

  // Momentos de uma partida com a posição (FEN); recompõe pelo PGN guardado
  const _fens = new Map();
  function fensDe(id) {
    if (_fens.has(id)) return _fens.get(id);
    let f = null;
    try { const pgn = PlayerDNA.pgnDe(id); if (pgn) f = PGNParser.parsePGN(pgn).fensBefore; } catch (e) { f = null; }
    _fens.set(id, f);
    return f;
  }
  function momentosDe(lista, fora) {
    const out = [];
    fora = fora || descartados();
    (lista || []).forEach(p => (p.eu.tr.det || []).forEach(d => {
      if (fora.has(idMomento(p, d))) return;
      const f = d.f || (fensDe(p.id) || [])[d.p];
      if (!f) return;
      out.push(Object.assign({}, d, { f, id: idMomento(p, d), jogo: p.id, quando: p.quando, cor: p.cor, adv: (p.adv && p.adv.nome) || '' }));
    }));
    return out;
  }
  // Exemplos de um vazamento: os mais caros e recentes, um por partida
  function exemplos(pf, k, max) {
    const ms = momentosDe(pf.lista, pf.fora).filter(d => chaveVaz(d.t[0], d.t[1]) === k);
    const agora = Date.now();
    ms.sort((a, b) => (b.l + (b.quando > agora - 30 * 864e5 ? 0.1 : 0)) - (a.l + (a.quando > agora - 30 * 864e5 ? 0.1 : 0)));
    const vistos = new Set(), out = [];
    for (const d of ms) { if (vistos.has(d.jogo)) continue; vistos.add(d.jogo); out.push(Object.assign(d, { texto: explicar(d) })); if (out.length >= (max || 3)) break; }
    return out;
  }

  /* ── Treino com as próprias posições (repetição espaçada) ────────
     Caixas de Leitner: acertou sobe uma caixa (volta em 1, 3, 7, 21
     dias); errou volta para a primeira (volta amanhã). */
  const DIAS = [0, 1, 3, 7, 21, 60];
  const KEY = 'gambyte_treino_v1';
  const chaveT = () => (window.GambytePuzzle && GambytePuzzle.chave) ? GambytePuzzle.chave(KEY) : KEY;
  function lerT() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(chaveT()) || 'null'); } catch (e) { s = null; }
    return Object.assign({ v: 1, foco: null, cx: {}, dia: '', feitosHoje: 0, hist: [], nao: {} }, s && typeof s === 'object' ? s : {});
  }
  function gravarT(s) { try { localStorage.setItem(chaveT(), JSON.stringify(s)); } catch (e) { /* sem armazenamento */ } }
  const hoje = () => new Date().toISOString().slice(0, 10);
  /* Posições que viram exercício, no formato que ensina o padrão do erro:
     - "adv": o seu lance é jogado no tabuleiro e você joga pelo adversário
       o que ele tinha (a peça que ficou sem defesa, o garfo, a cravada, o
       mate). Treina olhar as respostas dele antes de soltar a peça.
     - "lance": a posição antes do erro, ache o lance (o golpe que você não
       viu, o lance forçante, salvar a peça atacada). Só quando havia um
       lance claramente melhor que os outros (d.u). */
  const POS_SUB = { forcante: 1, conversao: 1, 'rei-ativo': 1, 'peao-passado': 1, roque: 1, desenvolver: 1 };
  function linhaDeMate(f, lin, max) {
    for (let k = 1; k <= Math.min(lin.length, max); k += 2) {
      let x = f;
      for (const u of lin.slice(0, k)) x = x && GambytePuzzle.jogar(x, u);
      if (x && GambytePuzzle.ehMate(x)) return lin.slice(0, k);
    }
    return null;
  }
  function exercicio(d) {
    const G = window.GambytePuzzle;
    if (!G || d.l < 0.1 || !d.j) return null;
    const [causa, sub] = d.t || [];
    const jog = sanPt(d.s) || sanDe(d.f, d.j);
    const f1 = G.jogar(d.f, d.j);
    const r0 = d.r && d.r[0];
    const adv = () => {
      if (!f1 || !r0 || !G.jogar(f1, r0)) return null;
      const b1 = (ler(f1) || {}).board;
      const alvo = b1 && b1[rc(r0.slice(2, 4))[0]][rc(r0.slice(2, 4))[1]];
      const base = { f: d.f, o: true, tipo: 'adv', inicio: `Na partida você jogou ${jog}…` };
      if (causa === 'rei' && sub === 'mate') {
        const lin = linhaDeMate(f1, d.r, 5);
        return lin && Object.assign(base, { m: [d.j].concat(lin), obj: `Agora pelo adversário: depois de ${jog}, ache o mate que ele tinha.` });
      }
      if ((causa === 'pecas' || (causa === 'troca' && sub === 'troca')) && alvo) {
        // qualquer captura da mesma peça vale
        return Object.assign(base, { m: [d.j, r0], alvo: r0.slice(2, 4), obj: `Agora pelo adversário: depois de ${jog}, o que ele ganha?` });
      }
      if (causa === 'golpe' && sub !== 'combinacao' && golpeDaResposta(ler(f1), r0, ler(d.f).turn === 'w')) {
        return Object.assign(base, { m: [d.j, r0], obj: `Agora pelo adversário: depois de ${jog}, ache o golpe que ele tinha.` });
      }
      return null;
    };
    const lance = () => {
      if (!d.u || !d.m || !G.jogar(d.f, d.m)) return null;
      if (!(causa === 'perdido' || causa === 'pecas' || causa === 'golpe' || causa === 'troca' || causa === 'rei' || POS_SUB[sub])) return null;
      let m = [d.m];
      if (d.e >= 2900 && d.pv && d.pv[0] === d.m) m = linhaDeMate(d.f, d.pv, 5) || m;
      const obj = d.e >= 2900 ? 'Há um mate aqui.'
        : causa === 'perdido' ? 'Você tinha um golpe aqui e não viu. Ache.'
        : (causa === 'pecas' || causa === 'golpe' || causa === 'troca' || causa === 'rei') ? 'Há um perigo nesta posição. Ache o lance certo.'
        : 'Ache o lance que você não viu na partida.';
      return { f: d.f, m, o: false, tipo: 'lance', obj };
    };
    // peça que já estava atacada: o que ensina é salvá-la (lance); o resto, ver a resposta dele
    return sub === 'ameaca' ? (lance() || adv()) : (adv() || lance());
  }
  const feitos = new Map();
  function posicoes(pf) {
    if (!window.GambytePuzzle) return [];
    return momentosDe(pf.lista, pf.fora).map(d => {
      // a página se desenha mais de uma vez com as mesmas partidas: cada exercício é montado uma vez só
      const k = JSON.stringify(d);
      if (!feitos.has(k)) feitos.set(k, exercicio(d));
      const pz = feitos.get(k); return pz ? Object.assign(d, { pz }) : null; }).filter(Boolean);
  }
  // A fila de hoje: vencidas primeiro, depois novas do foco, depois as outras
  function fila(pf, foco) {
    const s = lerT(), agora = Date.now();
    const ps = posicoes(pf);
    const vencidas = ps.filter(d => s.cx[d.id] && s.cx[d.id][1] <= agora).sort((a, b) => s.cx[a.id][1] - s.cx[b.id][1]);
    const novas = ps.filter(d => !s.cx[d.id]).sort((a, b) => ((chaveVaz(b.t[0], b.t[1]) === foco) - (chaveVaz(a.t[0], a.t[1]) === foco)) || (b.l - a.l));
    return { vencidas, novas, todas: ps, guardadas: ps.filter(d => s.cx[d.id]).length };
  }
  // semContar: vem do "Tente de novo" da análise, não gasta as posições do dia
  function responder(id, acertou, semContar) {
    const s = lerT();
    const c = s.cx[id] || [0, 0, 0, 0];
    c[0] = acertou ? Math.min(c[0] + 1, DIAS.length - 1) : 1;
    c[1] = Date.now() + DIAS[c[0]] * 864e5 - 36e5; // uma hora de folga
    if (acertou) c[2]++; else c[3]++;
    s.cx[id] = c;
    if (s.dia !== hoje()) { s.dia = hoje(); s.feitosHoje = 0; }
    if (!semContar) s.feitosHoje++;
    s.hist.push([Date.now(), id, acertou ? 1 : 0]);
    if (s.hist.length > 500) s.hist = s.hist.slice(-500);
    gravarT(s);
    return c;
  }
  function feitosHoje() { const s = lerT(); return s.dia === hoje() ? s.feitosHoje : 0; }
  // Foco: o vazamento que a pessoa está treinando, com a marca de quando começou
  function foco(pf) {
    const s = lerT();
    if (s.foco && pf.vazamentos.some(v => v.k === s.foco.k)) return s.foco;
    return pf.vazamentos[0] ? { k: pf.vazamentos[0].k, desde: 0, auto: true } : null;
  }
  function definirFoco(k) {
    const s = lerT();
    if (s.foco && s.foco.k === k && s.foco.desde) return s.foco;
    s.foco = { k, desde: Date.now() };
    gravarT(s);
    return s.foco;
  }
  // Progresso do foco: erros desse tipo antes e depois de começar, por lance
  // (levado à partida média) e com o teste de comparaTaxa.
  function progresso(pf, f) {
    if (!f || !f.desde) return null;
    const q = l => l.reduce((a, p) => a + (((p.eu.tr.cst || {})[f.k] || [0])[0]), 0);
    const ls = l => l.reduce((a, p) => a + (p.eu.tr.lances || 0), 0);
    const antes = pf.lista.filter(p => p.quando < f.desde), depois = pf.lista.filter(p => p.quando >= f.desde);
    const t = comparaTaxa(q(antes), ls(antes), q(depois), ls(depois));
    const ml = pf.mediaLances || 30;
    return { antes: t ? t.r1 * ml : null, depois: t ? t.r2 * ml : null, nAntes: antes.length, nDepois: depois.length, sinal: t ? t.sinal : 0 };
  }
  // Quando a pessoa começou a estudar o ponto k: o que vier primeiro entre
  // terminar o guia vindo do DNA (aprender.js grava gambyte_estudo_v1),
  // escolher o ponto como foco e responder uma posição dele no treino.
  function inicioEstudo(k, ids) {
    const s = lerT();
    let t = Infinity;
    try { const e = JSON.parse(localStorage.getItem(chaveT().replace(KEY, 'gambyte_estudo_v1')) || '{}'); if (e[k] > 0) t = e[k]; } catch (e) { /* ok */ }
    if (s.foco && s.foco.k === k && s.foco.desde) t = Math.min(t, s.foco.desde);
    const set = new Set(ids || []);
    const h = s.hist.find(x => set.has(x[1])); // hist está em ordem de tempo
    if (h) t = Math.min(t, h[0]);
    return t < Infinity ? t : 0;
  }
  // "Não foi isso": o momento sai dos exemplos, do treino e da conta
  function descartar(id) {
    const s = lerT();
    s.nao = s.nao || {};
    s.nao[id] = Date.now();
    gravarT(s);
  }
  // Para voltar amanhã: sequência de dias, o que volta amanhã, revisões
  function estado(pf) {
    const s = lerT(), dia = ts => { const x = new Date(ts); return x.getFullYear() + '-' + x.getMonth() + '-' + x.getDate(); };
    const dias = new Set(s.hist.map(h => dia(h[0])));
    let seq = 0, t = Date.now();
    if (!dias.has(dia(t))) t -= 864e5; // a sequência só quebra se ontem também ficou vazio
    while (dias.has(dia(t))) { seq++; t -= 864e5; }
    const amanha = new Date(); amanha.setHours(23, 59, 59, 999); amanha.setDate(amanha.getDate() + 1);
    const ps = pf ? posicoes(pf) : [];
    const voltam = ps.filter(d => s.cx[d.id] && s.cx[d.id][1] > Date.now() && s.cx[d.id][1] <= amanha.getTime()).length;
    const novas = ps.filter(d => !s.cx[d.id]).length;
    // revisões: respostas a posições que já tinham aparecido antes
    const vistos = new Set();
    let rev = 0, revOk = 0;
    s.hist.forEach(([, id, ok]) => { if (vistos.has(id)) { rev++; revOk += ok; } vistos.add(id); });
    return { seq, voltam, novas, rev, revOk };
  }

  return { resumir, perfil, chaveVaz, exemplos, explicar, comentar, posicoes, exercicio, fila, responder, feitosHoje, foco, definirFoco, progresso, inicioEstudo, descartar, estado, comparaTaxa, lerT, momentosDe, linhaTxt, sanDe, sanPt, fmtEv, CAT, custoDe, causaDe, golpeDaResposta, golpeMeu, faseDoLance, pendurada, ataques, atacantes, saldoNaLinha, ler, aplicar, ehBranca, val, rc, nomeCasa, baseRelogio, ganhoEm, lancesDe, casasDe, naCasa, nomeDe, juntar, mateEmUm, passar, xeque, capturaEm };
})();
