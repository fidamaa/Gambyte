/* Página /dna, Visão geral: abrir, entender e treinar.
   À esquerda, os diagnósticos que pesam para esta pessoa, em ordem: o pior
   problema, a pior abertura, o momento em que ela mais erra e o resto. Cada um
   é uma frase, um número, um desenho pequeno e o botão do treino.
   Ao lado: a dose de treino de hoje, poucos números e uma linha das outras abas.
   Nada é calculado de novo: os erros vêm de DNATreino.perfil (por
   js/pages/dna-plano.js) e as aberturas, da mesma conta da aba Aberturas.
   Com poucas partidas não afirma "pior": diz quantas faltam. */
const DNAVisao = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MIN_AB = 8;       // partidas com a mesma abertura para comparar
  const DIF_AB = 0.10;    // pontos por partida abaixo (ou acima) das outras da mesma cor
  const CLARO = 0.20;     // parte mínima para dizer que um problema domina
  const PESA = 0.10;      // parte mínima para um problema entrar na lista
  const FASE = 1.25;      // erro por lance acima da média para apontar uma fase
  const MAX = 5;          // diagnósticos na tela
  const pct = v => Math.round(v * 100) + '%';
  const dec = v => PlayerDNA.num(v);
  const deCor = c => (c === 'w' ? 'de brancas' : 'de pretas');
  const pl = (n, um, v) => `${n} ${n === 1 ? um : v}`;
  const media = l => (l.length ? l.reduce((a, x) => a + x, 0) / l.length : null);

  /* ── Aberturas ── */
  function aberturas(ps) {
    const com = ps.filter(p => p.minha && p.pontos != null), m = new Map();
    com.forEach(p => { const k = p.cor + '|' + p.minha; (m.get(k) || m.set(k, []).get(k)).push(p); });
    const lista = Array.from(m.values(), l => {
      const { cor, minha: nome } = l[0], fora = com.filter(p => p.cor === cor && p.minha !== nome);
      const pts = media(l.map(p => p.pontos)), resto = media(fora.map(p => p.pontos));
      // a diferença passa do acaso? (z >= 1,64, o mesmo corte das tendências)
      const varia = x => { const a = media(x.map(p => p.pontos)); return x.length ? media(x.map(p => (p.pontos - a) ** 2)) / x.length : 0; };
      const ep = Math.sqrt(varia(l) + varia(fora));
      return { cor, nome, l, n: l.length, pts, fora, resto, firme: resto != null && Math.abs(pts - resto) >= 1.64 * Math.max(ep, 0.01) };
    });
    const vale = lista.filter(a => a.n >= MIN_AB && a.fora.length >= MIN_AB).sort((a, b) => a.pts - b.pts);
    const pior = vale[0] && vale[0].resto - vale[0].pts >= DIF_AB ? vale[0] : null;
    const topo = vale[vale.length - 1], melhor = topo && topo !== pior && topo.pts - topo.resto >= DIF_AB ? topo : null;
    return { lista: lista.sort((a, b) => b.n - a.n), vale, pior, melhor };
  }
  // Guia e treino da abertura; vazio quando não existe material próprio dela
  function materialAb(a) {
    const [id, g] = (DNABiblioteca.ABERTURAS[a.cor] || {})[a.nome.split(',')[0]] || [];
    const G = GuiasDicas, guia = g || (id && G.ab[id]) || '', sl = guia.split('#')[0];
    return { id: id || '', guia, titulo: sl ? G.planos[sl].t : '', planos: (sl && G.planos[sl][a.cor]) || [], aula: sl && G.aulas.includes(sl) ? sl : '' };
  }
  // O começo mais jogado nessas partidas (o lance mais comum, até o 4º de cada lado)
  function caminhoAb(ps) {
    let l = ps.filter(p => p.inicio), st = PGNParser.fenToBoard(PGNParser.INITIAL_FEN);
    const sans = [];
    for (let i = 0; i < 8; i++) {
      const c = {}; l.forEach(p => { const s = p.inicio[i]; if (s) c[s] = (c[s] || 0) + 1; });
      const [s, n] = Object.entries(c).sort((x, y) => y[1] - x[1])[0] || [];
      if (!s || n < Math.max(Math.min(2, ps.length), ps.length / 3)) break;
      const prox = PGNParser.applyMove(st, s); if (!prox) break;
      sans.push(s); st = prox; l = l.filter(p => p.inicio[i] === s);
    }
    return { sans, fen: PGNParser.boardToFen(st) };
  }
  const posicaoAb = a => caminhoAb(a.l).fen;

  /* ── Os diagnósticos ── */
  // Uma frase por tipo de erro, com o fato primeiro (vale para todos os subtipos)
  const FRASE = {
    pecas: 'Você deixa peças e peões sem defesa', troca: 'Você perde material nas trocas', golpe: 'Você cai em golpes do adversário',
    rei: 'Seu rei fica exposto a ataque e mate', perdido: 'Você deixa passar golpes que ganham', abrigo: 'Seu rei fica sem abrigo',
    conversao: 'Você ganha vantagem e deixa escapar', abertura: 'Você sai mal da abertura', plano: 'Sua posição piora aos poucos no meio-jogo', tecnica: 'Você escorrega no final',
  };
  const MOMENTO = {
    pouco: ['Com pouco tempo, você erra mais', 'o seu erro por lance de quando tem tempo', 'Chegue ao lance 15 com pelo menos metade do tempo.', 'Com tempo', 'Sem tempo'],
    ganha: ['Com a partida ganha, você erra mais', 'o seu erro por lance de quando está igual', 'Na frente, troque peças (não peões) e ache a ameaça dele antes de cada lance.', 'Igual', 'Ganha'],
    abertura: ['É na abertura que você mais erra', 'o seu erro médio por lance', 'Uma peça nova por lance, e roque até o lance 10.'],
    meio: ['É no meio-jogo que você mais erra', 'o seu erro médio por lance', 'Sem xeque nem captura boa, leve a sua pior peça para uma casa melhor.'],
    final: ['É no final que você mais erra', 'o seu erro médio por lance', 'Leve o rei para o centro antes de correr com os peões.'],
  };
  const artigo = n => (/^(Sistema|Gambito|Ataque|Fianqueto|Peão)/.test(n) ? 'o' : /^(Quatro|Três|Dois) /.test(n) ? 'os' : 'a');
  // a dose cabe num dia: até 5, mesmo quando a fila do Pro tem 10
  const posicoes = n => `${Math.min(5, n)} ${n === 1 ? 'posição sua' : 'das suas posições'}`;
  const link = (href, txt, sec) => `<a class="dna-btn${sec ? ' dna-btn-sec' : ''}" href="${href}">${txt}</a>`;
  const como = k => `<button type="button" class="dg-como" data-corrigir="${k}">Como corrigir</button>`;
  // Em quantas partidas aconteceu: um quadradinho por partida
  const quadros = (n, de) => `<div class="dg-quadros" aria-hidden="true">${Array.from({ length: de }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</div>`;
  function barras(l) {
    const mx = Math.max(...l.map(x => x[1] || 0)), alta = l.findIndex(x => x[1] === mx);
    return `<div class="dg-barras" role="img" aria-label="Erro por lance: ${l.map(x => `${x[0]} ${x[1] == null ? 'sem dados' : dec(x[1]) + 'x'}`).join(', ')}">${l.map((x, i) => `<div${i === alta ? ' class="on"' : ''}><i style="height:${x[1] == null ? 0 : Math.max(6, Math.round(x[1] / mx * 100))}%"></i><span>${x[0]}</span></div>`).join('')}</div>`;
  }
  const item = x => `<li class="dg-i ${x.cls || ''}"><div class="dg-des">${x.des}${x.leg ? `<small>${x.leg}</small>` : ''}</div>
      <div class="dg-txt"><span>${x.rot}</span><h2>${x.tit}</h2></div>
      <p class="dg-num"><b>${x.num}</b><span>${x.prova}</span></p>
      ${x.oq ? `<div class="dg-oq">${x.oq}</div>` : ''}<div class="dg-ac">${x.ac}</div></li>`;

  function doProblema(v, i, pf, ctx) {
    const P = DNAPlano, [s, q, nome] = v.sub[0] || [], pz = P.puzzlesDe(v), livre = ctx.livre || i === 0;
    const diag = DNABiblioteca.de(v.k, s), ids = ctx.idsPorK[v.k] || [];
    const detalhe = v.sub.length > 1 || DNABiblioteca.D[v.k + '.' + s] ? `Mais comum: ${esc(nome)} (${pl(q, 'vez', 'vezes')}).` : esc(diag.observado);
    const base = { tit: FRASE[v.k] || esc(v.nome), num: `${v.jogos} de ${pf.n}`, prova: i ? 'partidas' : `partidas tiveram esse erro`, des: quadros(v.jogos, pf.n) };
    if (i) return item(Object.assign(base, { rot: 'Também pesa', oq: `<p>${detalhe}</p>`,
      // sem o Pro, do 2º em diante ficam abertos o erro e o guia (como na aba Erros)
      ac: (livre && pz ? link(pz.href, pz.txt, 1) : diag.ler[0] ? link(P.linkGuia(diag.ler[0], v.k), 'Ler o guia', 1) : '') + como(v.k) }));
    const n = Math.min(ids.length, P.hojeLista().lista.length), ex = DNATreino.exemplos(pf, v.k, 1)[0];
    // os puzzles do tema são conferidos; as posições da pessoa nem sempre saem boas: por isso vêm depois
    const bts = [pz && [pz.href, pz.txt], n && [P.linkTreino(v.k), `Treinar ${posicoes(n)}`]].filter(Boolean);
    if (!bts.length && diag.ler[0]) bts.push([P.linkGuia(diag.ler[0], v.k), 'Ler o guia']);
    return item(Object.assign(base, { cls: 'dg-1', rot: v.parte >= CLARO ? 'Seu pior problema' : 'O que mais pesa, por pouco',
      oq: `<p>${detalhe}</p><p class="dg-hab"><b>Em todo lance</b> ${esc(v.habito)}</p>`,
      des: ex ? P.miniTab(ex) : base.des, leg: ex && `Em amarelo, o seu lance${ex.adv ? ' contra ' + esc(ex.adv) : ''}`,
      ac: bts.map((b, j) => link(b[0], b[1], j)).join('') + como(v.k) }));
  }
  function daAbertura(a) {
    const M = materialAb(a);
    return item({ cls: 'dg-ab', rot: a.firme ? 'Sua pior abertura' : 'A abertura que menos rende, por enquanto', tit: `Você perde pontos com ${artigo(a.nome)} ${esc(a.nome)}`,
      des: GambytePuzzle.tabuleiroHTML(posicaoAb(a), a.cor === 'b'), leg: 'Onde você mais chega',
      num: pct(a.pts), prova: `dos pontos. Nas outras, ${pct(a.resto)}.`, oq: `<p>${a.n} partidas ${deCor(a.cor)}.</p>`,
      ac: (M.id ? link('/aberturas#' + M.id, 'Treinar as linhas') : M.guia ? link('/aprender/' + M.guia, 'Ler o guia') : '') + como('abertura:') });
  }
  // O momento em que ela mais erra: os contextos do DNA ou, sem nenhum forte, a fase acima da média
  function momento(pf) {
    const q = pf.quando.find(x => MOMENTO[x.k] && !(x.k === 'ganha' && pf.vazamentos.slice(0, MAX).some(v => v.k === 'conversao')));
    if (q) return q;
    return pf.fases.filter(f => f.vezes >= FASE && f.parte >= 0.15).sort((a, b) => b.vezes - a.vezes)[0] || null;
  }
  // tema dos puzzles do momento: meio-jogo usa o golpe que ela mais perde
  function puzzlesMomento(k, pf) {
    if (k === 'pouco') return null;
    const v = k === 'meio' && pf.vazamentos.find(x => x.k === 'golpe' || x.k === 'perdido');
    return k === 'meio' ? (v ? DNAPlano.puzzlesDe(v) : DNAPlano.doTema('cravada')) : DNAPlano.doTema(k === 'abertura' ? 'abertura' : 'final');
  }
  function doMomento(q, pf) {
    const [tit, prova, habito, r1, r2] = MOMENTO[q.k], pz = puzzlesMomento(q.k, pf);
    const g = (DNABiblioteca.D['ctx.' + q.k] || { ler: ['plano-no-meio-jogo'] }).ler[0];
    return item({ rot: 'Quando você mais erra', tit, num: dec(q.vezes) + 'x', prova, oq: `<p>${habito}</p>`,
      des: r1 ? barras([[r1, 1], [r2, q.vezes]]) : barras(pf.fases.map(f => [{ abertura: 'Abertura', meio: 'Meio', final: 'Final' }[f.k], f.vezes])),
      ac: (pz ? link(pz.href, pz.txt, 1) : '') + (pz ? `<a class="dg-como" href="/aprender/${g}">Ler o guia</a>` : link('/aprender/' + g, 'Ler o guia', 1)) });
  }
  // Partidas guardadas antes de o diagnóstico existir: explica e, até ele chegar, aponta a nota mais baixa
  function semDiagnostico(ps, prontas) {
    const M = DNAPlano.MIN, n = ps.length - prontas, d = PlayerDNA.calcular(PlayerDNA.meusNomes());
    const f = d.radar.filter(e => e.v != null && e.firme !== false).sort((a, b) => a.v - b.v)[0], P = f && f.v < 75 && DNAPagina.PASSO[f.k];
    return `<li class="dg-i dg-falta"><h2>O diagnóstico das suas partidas ainda não ficou pronto</h2>
        <p>${pl(n, 'partida sua foi analisada', 'partidas suas foram analisadas')} antes de ele existir. As mais recentes das suas contas são analisadas de novo sozinhas, e o seu pior problema aparece com ${M} prontas.</p>
        ${P ? `<p><b>Enquanto isso</b> A sua nota mais baixa é ${esc(DNAPagina.NOME_LONGO[f.k] || f.nome)}, ${f.v} de 100.</p>${link(P[1], 'Ler o guia: ' + esc(P[2]))}` : link('/#analise', 'Analisar uma partida')}</li>`;
  }
  function lista({ pf, ctx, A, ps }) {
    const out = [], v = ctx ? pf.vazamentos : [];
    if (pf.n < DNAPlano.MIN && ps.length > pf.n) out.push(semDiagnostico(ps, pf.n));
    else if (!v.length) {
      const f = DNAPlano.MIN - pf.n;
      out.push(`<li class="dg-i dg-falta"><h2>${f > 0 ? `${f === 1 ? 'Falta 1 partida' : `Faltam ${f} partidas`} para o seu diagnóstico` : 'Nenhum erro seu se repete'}</h2>
        <p>${f > 0 ? `Com ${DNAPlano.MIN} analisadas, aparecem aqui o seu pior problema e o treino para ele. Com menos, um erro isolado pareceria um padrão.` : `Olhamos as suas ${pf.n} partidas mais recentes e nenhum tipo de erro voltou vezes suficientes para virar um padrão.`}</p>
        ${link('/#analise', 'Analisar uma partida')}</li>`);
    } else out.push(doProblema(v[0], 0, pf, ctx));
    if (A.pior) out.push(daAbertura(A.pior));
    const q = ctx && momento(pf);
    if (q) out.push(doMomento(q, pf));
    v.slice(1).filter(x => x.parte >= PESA).slice(0, MAX - out.length).forEach(x => out.push(doProblema(x, v.indexOf(x), pf, ctx)));
    return `<ol class="dg dg-m${out.length - 1 - !!A.pior}">${out.join('')}</ol>`;   // dg-m: quantos além dos dois principais
  }

  /* ── Treino de hoje: pouco, em ordem ── */
  const SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  function dose({ pf, ctx, A }) {
    const box = $('dna-dose'), v = ctx && pf.vazamentos[0], l = [];
    box.hidden = !v;
    if (!v) return;
    const h = DNAPlano.hojeLista(), pz = DNAPlano.puzzlesDe(v), M = A.pior && materialAb(A.pior);
    if (pz) l.push([pz.href, pz.txt, 'No seu rating de puzzles']);
    if (M && M.id) l.push(['/aberturas#' + M.id, '1 linha de abertura', esc(A.pior.nome)]);
    if (h.lista.length) l[pz ? 'push' : 'unshift']([DNAPlano.linkTreino(v.k), posicoes(h.lista.length), 'Lances em que você errou']);
    box.innerHTML = `<h2 id="dna-dose-tit">Treino de hoje</h2><ol>${l.map(x => `<li><a href="${x[0]}"><span><b>${x[1]}</b><small>${x[2]}</small></span>${SETA}</a></li>`).join('')}</ol>
      ${h.total && !h.lista.length ? '<p>As suas posições de hoje já foram.</p>' : ''}`;
  }

  /* ── Poucos números; o detalhe fica na aba Estatísticas ── */
  function numeros(d) {
    const r = d.rating, ev = d.evolucao.filter(p => p.acc != null).map(p => p.accMedia).slice(-30), t = DNAPagina.tendencia(d), l = [];
    const li = (nome, val, sub, extra) => `<li><span>${nome}</span><b>${val}</b>${extra || ''}<small>${sub}</small></li>`;
    l.push(li('Nível estimado', Math.round(r.valor), `${r.preliminar ? 'Por enquanto, ' : ''}${r.preliminar ? 'entre' : 'Entre'} ${Math.round(r.min)} e ${Math.round(r.max)}`));
    if (d.precisao != null) {
      let graf = '';
      if (ev.length >= 8) {
        const lo = Math.min(...ev), hi = Math.max(...ev), P = ev.map((x, i) => `${(i / (ev.length - 1) * 116 + 2).toFixed(1)},${(30 - (x - lo) / (hi - lo || 1) * 26).toFixed(1)}`);
        const [cx, cy] = P[P.length - 1].split(',');
        graf = `<svg viewBox="0 0 122 34" aria-hidden="true"><polyline points="${P.join(' ')}"/><circle cx="${cx}" cy="${cy}" r="3"/></svg>`;
      }
      l.push(li('Precisão', PlayerDNA.fmtPct(d.precisao), t ? { bom: 'Subindo nas últimas 5 partidas', fraco: 'Caindo nas últimas 5 partidas', medio: 'Estável nas últimas 5 partidas' }[t[2]] : `Média de ${pl(d.n, 'partida', 'partidas')}`, graf));
    }
    if (d.pontos != null) l.push(li('Pontos feitos', Math.round(d.pontos * 100) + '%', `${pl(d.vde.v, 'vitória', 'vitórias')} e ${pl(d.vde.d, 'derrota', 'derrotas')} em ${pl(d.n, 'partida', 'partidas')}`));
    return `<h2 id="dna-numeros-tit">Seus números</h2><ul>${l.join('')}</ul><button type="button" class="dg-como" data-ir="estatisticas" data-alvo="">Ver as estatísticas</button>`;
  }
  function resumos({ ps, A, pf, ctx }) {
    const it = (aba, alvo, nome, txt) => `<button type="button" data-ir="${aba}" data-alvo="${alvo}"><span>${nome}</span><b>${txt}</b>${SETA}</button>`;
    const nV = ctx ? Math.min(6, pf.vazamentos.length) : 0, m = A.melhor;
    const ult = ps.filter(p => p.pontos != null).slice(-10), c = v => ult.filter(p => p.pontos === v).length;
    return [
      it('erros', '#dna-plano', 'Erros', nV ? `${pl(nV, 'tipo de erro', 'tipos de erro')}, com exemplos seus` : 'O diagnóstico, erro por erro'),
      it('aberturas', '', 'Aberturas', m ? `A melhor: ${esc(m.nome)}, ${pct(m.pts)}` : A.vale.length ? 'Todas rendem parecido' : `A pior aparece com ${MIN_AB} partidas na mesma abertura`),
      it('historico', '.h-lista-bloco', 'Histórico', ult.length ? `${ult.length === 1 ? 'Última' : `Últimas ${ult.length}`}: ${[[1, 'vitória', 'vitórias'], [.5, 'empate', 'empates'], [0, 'derrota', 'derrotas']].filter(x => c(x[0])).map(x => pl(c(x[0]), x[1], x[2])).join(', ')}` : 'Suas partidas analisadas'),
    ].join('');
  }

  /* ── "Como corrigir" da abertura, na mesma área dos problemas ── */
  function corrigirAbertura() {
    const a = dados().A.pior;
    if (!a) return '';
    const M = materialAb(a);
    // o começo da partida é o problema, ou a perda vem depois?
    const prec = l => { const v = l.map(p => p.eu.fases && p.eu.fases.opening).filter(x => x != null); return v.length >= MIN_AB ? media(v) : null; };
    const pa = prec(a.l), pf = prec(a.fora), minhas = a.l.filter(p => p.saida && p.saida.cor === p.cor).map(p => Math.floor(p.saida.ply / 2) + 1).sort((x, y) => x - y);
    const onde = pa == null || pf == null ? 'Veja nas suas partidas em que lance a posição começa a piorar.'
      : pf - pa >= 3 ? 'O problema começa nos primeiros lances.' : 'Os primeiros lances vão bem: a perda vem depois, no meio-jogo que sai dela.';
    const fatos = [];
    if (pa != null && pf != null) fatos.push(`Precisão nos primeiros lances: ${Math.round(pa)}% com ela, ${Math.round(pf)}% nas outras ${deCor(a.cor)}.`);
    if (minhas.length >= 4) fatos.push(`Em ${minhas.length} de ${a.n} partidas, foi você quem saiu da teoria primeiro, quase sempre por volta do lance ${minhas[Math.floor(minhas.length / 2)]}.`);
    const passo = (b, s, href, txt, sec) => `<li><span><b>${b}</b><small>${s}</small></span>${link(href, txt, sec)}</li>`;
    const passos = [];
    if (M.guia) passos.push(passo('Leia o guia', esc(M.titulo), '/aprender/' + M.guia, 'Ler o guia'));
    if (M.aula) passos.push(passo('Veja a aulinha', `${esc(M.titulo)}, passo a passo no tabuleiro`, '/aprender/aula-' + M.aula, 'Ver a aulinha', 1));
    if (M.id) passos.push(passo('Treine 1 linha por dia', 'A teoria, lance a lance, até sair de cor', '/aberturas#' + M.id, 'Treinar', passos.length));
    passos.push(`<li><span><b>Reveja as suas partidas</b><small>Onde cada uma saiu da teoria e quanto rendeu</small></span><button type="button" class="dna-btn dna-btn-sec" data-ver-ab>Ver as ${a.n}</button></li>`);
    return `${DNAPlano.cabCorrigir('Corrigir esta abertura', `${a.nome}, ${deCor(a.cor)}`, `${pct(a.pts)} dos pontos em ${a.n} partidas. Nas outras ${deCor(a.cor)}, ${pct(a.resto)}.`)}
      <div class="dc-corpo">
        <div class="dc-sol"><h3>Onde você perde</h3><p class="dc-frase">${onde}</p>${fatos.map(f => `<p class="dc-dica">${f}</p>`).join('')}</div>
        <div class="dc-via"><h3>Como resolver, em ordem</h3><ol>${passos.join('')}</ol></div>
        ${M.planos.length ? `<div class="dc-pratica"><h3>Os planos ${a.cor === 'w' ? 'das brancas' : 'das pretas'}</h3><ul class="dc-lista">${M.planos.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="dc-fonte">Do guia <a href="/aprender/${M.guia}">${esc(M.titulo)}</a></p></div>`
          : M.guia ? '' : '<div class="dc-pratica"><p class="dc-dica">Ainda não há um guia desta abertura na Biblioteca.</p></div>'}
      </div>`;
  }

  function dados() {
    const ps = PlayerDNA.partidasDe(PlayerDNA.meusNomes());
    return Object.assign({ ps, A: aberturas(ps) }, DNAPlano.dados());
  }
  function render() {
    const x = dados();
    if (!x.pf || !x.ps.length) { ['dna-prioridades', 'dna-numeros', 'dna-resumos'].forEach(i => { $(i).innerHTML = ''; }); $('dna-dose').hidden = true; return; }
    $('dna-prioridades').innerHTML = lista(x);
    dose(x);
    $('dna-numeros').innerHTML = numeros(PlayerDNA.calcular(PlayerDNA.meusNomes()));
    $('dna-resumos').innerHTML = resumos(x);
  }
  $('sec-visao').addEventListener('click', e => {
    const c = e.target.closest('[data-corrigir]'), i = e.target.closest('[data-ir]');
    if (c) DNAPlano.corrigir(c.dataset.corrigir);
    else if (i) DNAHub.ir(i.dataset.ir, i.dataset.alvo);
    else if (e.target.closest('[data-ver-ab]')) { const a = dados().A.pior; DNAHub.verAbertura(a.cor, a.nome); }
  });
  return { render, corrigirAbertura, aberturas, materialAb, caminhoAb, artigo };
})();
