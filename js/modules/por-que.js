/* Por que um lance que deixa uma peça para ser capturada funciona: a captura, a melhor continuação até o
   material voltar (ou até o mate) e uma frase por passo. Cada frase é um fato visto no tabuleiro.
   Sem confirmação do motor não há explicação: analisar() devolve null e a tela não mostra nada.
   buscar(fen, lances, prof) é injetada (tela: porMotor; teste: tools/teste-por-que.js) e devolve
   { uci, cp (de quem joga), antes: { uci, cp } na profundidade anterior }, ou null se a busca não chegou ao fim. */
const PorQue = (() => {
  const D = DNATreino;
  const PROF = 18, PROF_LINHA = 16;    // as buscas que decidem se funciona; as de cada passo da linha
  const MAX = 10;                      // meios-lances, contando a captura
  const BOA = 100, ENTREGA = 200;      // nota mínima de quem jogou; perda à primeira vista que pede explicação
  const MELHOR = 60;                   // quanto a outra resposta tem que valer a mais para dizer que o motor a prefere
  const MATE = 29000;

  const saldo = (st, eu) => { let v = 0; for (const f of st.board) for (const p of f) if (p) v += D.ehBranca(p) === eu ? D.val(p) : -D.val(p); return v; };
  const maiorGanho = st => Math.max(0, ...D.casasDe(st.board, st.turn !== 'w').map(sq => D.ganhoEm(st, sq)));
  const fenDe = st => PGNParser.boardToFen(st), san = (st, u) => PGNParser.uciToSan(st, u) || u;
  const artigo = n => n.replace(/^o /, 'um ').replace(/^a /, 'uma ');
  const pecaDe = (b, sq) => D.nomeDe(b, sq).replace(/ de \w\d$/, '');
  const maiuscula = s => s[0].toUpperCase() + s.slice(1);

  // As capturas que ganham material à primeira vista depois do lance (com as recapturas), já descontado o que ele tomou.
  // A que mais ganha vem primeiro.
  function entregas(fen, uci) {
    const s0 = D.ler(fen), s1 = D.aplicar(s0, uci);
    if (!s1) return [];
    const eu = s0.turn === 'w', pego = saldo(s1, eu) - saldo(s0, eu), l = [];
    for (const de of D.casasDe(s1.board, !eu)) for (const u of D.lancesDe(s1, de)) {
      const para = u.slice(2, 4);
      if (!D.naCasa(s1.board, para)) continue;
      const s2 = D.aplicar(s1, u);
      const perde = saldo(s1, eu) - saldo(s2, eu) - D.ganhoEm(s2, para) - pego;
      if (perde >= ENTREGA) l.push({ u, perde });
    }
    return l.sort((a, b) => b.perde - a.perde);
  }

  // O que o lance u faz: captura, xeque, peças que ficam atacadas de verdade (captura legal que ganha material) ou ameaça de mate
  function fatos(st, u, nv, ataca) {
    const eu = st.turn === 'w', para = u.slice(2, 4), alvo = D.naCasa(st.board, para), f = [];
    if (alvo) f.push('captura ' + D.nomeDe(st.board, para));
    else if (/p/i.test(D.naCasa(st.board, u.slice(0, 2))) && u[0] !== u[2]) f.push('captura o peão ao passar');
    if (u[4]) f.push('vira ' + pecaDe(nv.board, para).slice(2));
    const x = D.xeque(nv, !eu);
    if (x) f.push('dá xeque');
    if (!ataca) return f;
    const vez = D.passar(nv), alvos = D.lancesDe(vez, para).filter(v => {
      const sq = v.slice(2, 4), p = D.naCasa(nv.board, sq);
      if (!p || /k/i.test(p)) return false;   // o rei é o xeque
      const s2 = D.aplicar(vez, v);
      return D.val(p) - D.ganhoEm(s2, sq) >= ENTREGA;
    }).map(v => v.slice(2, 4));
    const nomes = [...new Set(alvos)].sort((a, b) => D.val(D.naCasa(nv.board, b)) - D.val(D.naCasa(nv.board, a))).map(sq => D.nomeDe(nv.board, sq));
    if (nomes.length) f.push('ataca ' + D.juntar(nomes));
    else if (!x) { const m = D.mateEmUm(vez); if (m) f.push('ameaça mate com ' + san(vez, m).replace(/#$/, '')); }
    return f;
  }

  // resposta: a do motor na análise da partida (a que a tela mostra), para a última frase falar da mesma
  async function analisar(fen, uci, buscar, resposta) {
    const l = entregas(fen, uci), caps = l.map(x => x.u);
    if (!l.length) return null;
    const s0 = D.ler(fen), s1 = D.aplicar(s0, uci), f1 = fenDe(s1), eu = s0.turn === 'w', base = saldo(s0, eu);
    const quem = eu ? 'as brancas' : 'as pretas', eles = eu ? 'as pretas' : 'as brancas';
    const boa = (r, meu) => r && [r, r.antes].every(x => x && (meu ? x.cp : -x.cp) >= BOA);

    // A melhor resposta e a melhor das capturas têm que deixar quem jogou bem: aguentando a melhor, aguenta todas.
    // Mostra a do motor, se for captura; senão, a que mais ganha à primeira vista.
    const resp = await buscar(f1, null, PROF);
    if (!boa(resp, false)) return null;
    const vista = l.filter(x => x.perde === l[0].perde).map(x => x.u);
    let cap = resp;
    if (!caps.includes(resp.uci)) {
      if (vista.length < caps.length && !boa(await buscar(f1, caps, PROF), false)) return null;
      cap = await buscar(f1, vista, PROF);
    }
    if (!boa(cap, false)) return null;

    const passos = [], linha = [];
    let st = s1, fim = '', nota = 0, calma = null;
    const anda = u => {
      const nv = D.aplicar(st, u); if (!nv) return false;
      const meu = (st.turn === 'w') === eu, n = linha.length, s = san(st, u), f = fatos(st, u, nv, meu);
      const mate = /#$/.test(s);
      const fala = D.juntar(f), sujeito = n === 1 ? pecaDe(st.board, u.slice(0, 2)) + ' ' : '';
      const t = !n ? `Se ${s}, ${eles} ficam com ${D.nomeDe(st.board, u.slice(2, 4))}.`
        : mate ? `${s}: xeque-mate.`
        : meu ? `${n === 1 ? 'Vem' : 'Depois,'} ${s}${f.length ? ': ' + sujeito + fala : ''}.`
        : `${maiuscula(eles)} ${D.juntar(['jogam ' + s, ...f]).replace('captura ', 'capturam ').replace('dá xeque', 'dão xeque').replace('vira ', 'promovem a ')}.`;
      linha.push(u); st = nv;
      passos.push({ fen: fenDe(nv), uci: u, texto: t });
      if (mate) fim = 'mate';
      return true;
    };
    if (!anda(cap.uci)) return null;
    while (!fim) {
      const meu = (st.turn === 'w') === eu, r = await buscar(fenDe(st), null, linha.length === 1 ? PROF : PROF_LINHA);
      if (!boa(r, meu) || !r.uci) break;
      if (linha.length === 1 && r.uci !== r.antes.uci) break;   // a ideia: o mesmo lance em duas profundidades seguidas
      nota = meu ? r.cp : -r.cp;
      const falta = MAX - linha.length, ateMate = nota >= MATE ? 2 * (30000 - nota) - (meu ? 1 : 0) : Infinity;
      // O material voltou e ninguém tem captura nem xeque pendente. Se quem jogou ainda ameaça ganhar mais, segue um pouco.
      if (ateMate > falta && linha.length > 1 && saldo(st, eu) >= base && !D.xeque(st, st.turn === 'w') && maiorGanho(st) < ENTREGA) {
        calma = { n: linha.length, st, nota };
        if (meu || maiorGanho(D.passar(st)) < ENTREGA) break;
      }
      if (!falta || !anda(r.uci)) break;
    }
    if (!fim) {
      if (!calma) return null;
      ({ st, nota } = calma); passos.length = calma.n; fim = 'calma';
    }

    // Como a peça ficou: sem defesa, ou atacada por outra que vale menos
    const sq = cap.uci.slice(2, 4), [r, c] = D.rc(sq), nome = D.nomeDe(s1.board, sq), a = /^a /.test(nome);
    const estava = D.naCasa(s0.board, sq) === D.naCasa(s1.board, sq) && D.ganhoEm(D.passar(s0), sq) > 0;
    const solta = !D.atacantes(s1.board, r, c, eu).length;
    const abre = maiuscula(nome) + (solta ? (estava ? ' continua' : ' fica') + ' sem defesa.' : (estava ? ' continua' : ' fica') + ` atacad${a ? 'a' : 'o'} por ${artigo(pecaDe(s1.board, cap.uci.slice(0, 2)))}.`);
    const mais = (saldo(st, eu) - base) / 100, pontos = Math.round(mais);
    const conta = fim === 'mate' ? '' : pontos > 0 ? `Nesta linha, ${quem} ganham ${pontos} ${pontos === 1 ? 'ponto' : 'pontos'} em peças.` : `Nesta linha, ${quem} recuperam todo o material.`;
    // Por que não capturar: a resposta que a tela mostra ou a desta busca, se for mesmo melhor que a captura
    let outra = '';
    if (!caps.includes(resp.uci)) {
      const u = resposta || resp.uci, x = caps.includes(u) ? null : await buscar(f1, [u], PROF);
      if (x && x.antes && x.cp >= cap.cp + MELHOR && x.antes.cp >= cap.antes.cp + MELHOR) outra = x.uci;
    }
    const recusa = outra && `Por isso o motor não captura: prefere ${san(s1, outra)}.`;
    return { abre, passos, fecha: [conta, recusa].filter(Boolean).join(' '), fim, pontos, nota, captura: cap.uci, resposta: outra };
  }

  /* ── Com o motor da página ─────────────────────────────────── */
  const GRUPO = 'por-que', prontos = new Map();   // fen|lance → promessa
  let atual = '';
  async function porMotor(fen, lances, prof) {
    const l = [];
    const r = await StockfishManager.analyzePosition(fen, prof, 1, [], u => { l[u.depth] = { uci: u.bestMove, cp: u.eval }; }, { movetime: 15000, grupo: GRUPO, searchMoves: lances || null });
    if (r.cancelled || r.motor === 'lite' || r.evals[0] == null || !r.reachedDepth) return null;
    const mate = Math.abs(r.evals[0]) >= MATE;   // com mate o motor pode parar antes
    if (r.reachedDepth < prof && !mate) return null;
    const fim = { uci: r.bestMove, cp: r.evals[0] };
    return { ...fim, antes: l[r.reachedDepth - 1] || (mate ? fim : null) };
  }
  // A explicação do lance (promessa), ou null na hora quando ele não entrega nada. Uma busca de cada vez.
  function pedir(fen, uci, resposta) {
    const k = fen + '|' + uci;
    if (prontos.has(k)) return prontos.get(k);
    if (!entregas(fen, uci).length) return null;
    parar(); atual = k;
    let falhou = false;   // interrompida ou sem profundidade: pode tentar de novo depois
    const p = analisar(fen, uci, async (f, l, d) => { const r = atual === k ? await porMotor(f, l, d) : null; falhou = falhou || !r; return r; }, resposta).catch(() => null)
      .then(x => { if (atual === k) atual = ''; if (falhou && !x) prontos.delete(k); return x; });
    prontos.set(k, p);
    return p;
  }
  function parar() { if (atual) { prontos.delete(atual); atual = ''; StockfishManager.cancelar(GRUPO); } }

  return { analisar, entregas, pedir, parar };
})();
