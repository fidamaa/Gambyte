/* A regra do Radar de perigo (/radar): que peças de quem joga estão em perigo, e por quê. É a mesma que fez js/data/radar-posicoes.js
   (_prints/treino/radar-fonte/regra.mjs). Aqui ela tira posições das partidas da própria pessoa. Teste: tools/teste-radar-minhas.js. */
const RadarRegra = (() => {
const P = PGNParser, { val, ehBranca, rc, atacantes, nomeCasa, xeque, passar, naCasa, aplicar, ganhoEm, capturaEm } = DNATreino;
const N = { p: ['o', 'peão'], n: ['o', 'cavalo'], b: ['o', 'bispo'], r: ['a', 'torre'], q: ['a', 'dama'], k: ['o', 'rei'] };
const nome = (b, sq) => { const [a, n] = N[naCasa(b, sq).toLowerCase()]; return `${a} ${n} de ${sq}`; }, cap = s => s[0].toUpperCase() + s.slice(1), fem = (b, sq) => N[naCasa(b, sq).toLowerCase()][0] === 'a';

// A regra do site captura sempre com a peça mais barata, e o rei fica por último; aqui valem todas as ordens.
const todas = (st, sq) => { const eu = st.turn === 'w', p = naCasa(st.board, sq), [r, c] = rc(sq); return Math.max(0, ...atacantes(st.board, r, c, eu).map(a => aplicar(st, nomeCasa(a.r, a.c) + sq + (a.p.toLowerCase() === 'p' && r % 7 === 0 ? 'q' : ''))).filter(n => n && !xeque(n, eu)).map(n => val(p) - todas(n, sq))); };
// Todos que participam da troca, também quem está atrás de outra peça na mesma linha
const todos = (b0, r, c, lado) => { const b = b0.map(l => l.slice()), o = []; let a; while ((a = atacantes(b, r, c, lado).sort((x, y) => val(x.p) - val(y.p))[0])) { o.push(nomeCasa(a.r, a.c)); b[a.r][a.c] = ''; } return o; };
function olha(st) {   // null: posição que não serve. Só entram posições com UM tipo de perigo, sem mistura.
  const eu = st.turn === 'w', b = st.board; if (xeque(st, eu) || (st.ep && st.ep !== '-')) return null;
  const op = passar(st), per = [], seg = {}, parece = new Set(), reis = b.flatMap((l, r) => l.map((p, c) => p && /k/i.test(p) && ehBranca(p) === eu ? [r, c] : null)).find(Boolean); let n = 0;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
    const p = b[r][c]; if (!p) continue; n++; if (ehBranca(p) !== eu || /k/i.test(p)) continue;
    const sq = nomeCasa(r, c), at = atacantes(b, r, c, !eu); if (!at.length) continue; const v = val(p), def = atacantes(b, r, c, eu), minimo = Math.min(...at.map(z => val(z.p)));
    const x = capturaEm(op, sq); if (!x) { seg[sq] = `${cap(nome(b, nomeCasa(at[0].r, at[0].c)))} não pode capturar ${nome(b, sq)}.`; if (v >= 300) parece.add(minimo < v ? 'barata' : 'solta'); continue; }
    if (x.promo) return null;
    const g = ganhoEm(op, sq); if ((g >= 100) !== (todas(op, sq) >= 100)) return null; const de = x.u.slice(0, 2), volta = capturaEm(x.nv, sq), vis = atacantes(x.nv.board, r, c, eu), presa = vis.find(z => { if (/k/i.test(z.p)) return false; const d = aplicar(x.nv, nomeCasa(z.r, z.c) + sq); return d && xeque(d, eu); });
    if (g < 100) { seg[sq] = `${cap(nome(b, sq))} está defendid${fem(b, sq) ? 'a' : 'o'}.`;
      if (presa) parece.add('cravada'); if (at.length > 1 && def.length > 1) parece.add('conta'); if (v >= 300 && def.length === 1) parece.add('solta'); if (v >= 300 && minimo <= v) parece.add('barata'); continue; }
    const va = val(naCasa(b, de)); let tipo, txt, mais = [];
    if (va < v) { if (!volta) return null; tipo = 'barata'; txt = `${cap(nome(b, de))} ataca ${nome(b, sq)}, que vale mais.`; }
    else if (!volta && !vis.length) { tipo = 'solta'; txt = `${cap(nome(b, de))} ataca ${nome(b, sq)}, e ninguém defende.`; }
    else if (!volta && presa) { tipo = 'cravada'; const d = nomeCasa(presa.r, presa.c), fim = aplicar(x.nv, d + sq), quem = atacantes(fim.board, reis[0], reis[1], !eu)[0], k = nomeCasa(quem.r, quem.c); if (k === sq || k === de) return null; mais = [d, k];
      txt = `${cap(nome(b, d))} não defende ${nome(b, sq)}: está cravad${fem(b, d) ? 'a' : 'o'} por ${nome(b, k)}.`.replace('por o ', 'pelo ').replace('por a ', 'pela '); }
    else { tipo = 'conta'; const livre = [...at.map(z => [op, z]), ...vis.map(z => [x.nv, z])].every(([s, z]) => { const d = aplicar(s, nomeCasa(z.r, z.c) + sq); return /k/i.test(z.p) || (d && !xeque(d, s.turn === 'w')); }), A = todos(b, r, c, !eu), D = todos(b, r, c, eu);
      txt = livre && A.length > D.length ? `${cap(nome(b, sq))}: ${A.length} atacam e ${D.length} defende${D.length > 1 ? 'm' : ''}. Nas trocas, você perde material.` : `${cap(nome(b, sq))} está defendid${fem(b, sq) ? 'a' : 'o'}, mas nas trocas ali você perde material.`; mais = ['', '', A.join(' ')]; }
    per.push({ sq, de, tipo, g, v, txt, mais });
  }
  per.sort((x, y) => y.g - x.g || y.v - x.v); if (per.length > 2) return null;
  const tipo = per.length ? per[0].tipo : null, faixa = n <= (tipo === 'conta' || tipo === 'cravada' ? 20 : 18) ? 0 : n <= 25 ? 1 : 2;
  if (!per.length) return parece.size ? { nivel: faixa, per, seg, n, parece: [...parece] } : null;
  if (per.some(x => x.tipo !== tipo) || (per[0].v < 300 && (tipo === 'solta' || tipo === 'barata'))) return null;
  if (tipo === 'solta' && !faixa) { const minhas = b.flat().filter(p => p && ehBranca(p) === eu && !/[kp]/i.test(p)).map(val); if (minhas.length < 2 || per[0].v >= Math.max(...minhas)) return null; }   // a maior peça não pode ser sempre a resposta
  return { nivel: Math.min(2, faixa + (per.length > 1)), per, seg, n, tipo };
}
/* Partidas do DNA -> posições no formato do Radar. É o tabuleiro logo depois do lance que deixou a peça cair, visto por quem jogou.
   Só entra com UMA peça em perigo e quando a melhor resposta que o motor achou na análise captura justamente ela. */
function minhas(partidas) {
  const out = [], ja = new Set();
  for (const p of partidas) for (const d of (p.eu && p.eu.tr && p.eu.tr.det) || []) {
    if (!d.t || (d.t[0] !== 'pecas' && d.t[0] !== 'troca') || !d.r || !d.r[0]) continue;
    const st0 = P.fenToBoard(d.f), st1 = st0 && aplicar(st0, d.j), st = st1 && passar(st1), x = st && olha(st);
    if (!x || x.per.length !== 1 || x.per[0].sq !== d.r[0].slice(2, 4)) continue;
    const f = P.boardToFen(st).split(' ').slice(0, 2).join(' '); if (ja.has(f)) continue; ja.add(f);
    out.push({ f, n: x.nivel, p: x.per.map(z => [z.sq, z.de, z.tipo, z.txt, ...z.mais]), s: x.seg, contra: (p.adv && p.adv.nome) || '', quando: p.quando || 0 });
  }
  return out.sort((a, b) => b.quando - a.quando);
}
return { olha, minhas };
})();
if (typeof module !== 'undefined') module.exports = RadarRegra;
