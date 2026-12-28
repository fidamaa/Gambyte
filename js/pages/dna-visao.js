/* Página /dna, a parte sempre aberta: abrir, entender e treinar.
   No alto, quem você é e três números. Depois o pior problema, com o treino de
   hoje no mesmo cartão, e a pior abertura, cada um com um botão que abre a seção
   onde se corrige. Escreve também a linha de resumo de cada seção fechada e o
   cartão do momento em que a pessoa mais erra (seção Seus erros).
   Nada é calculado de novo: os erros vêm de DNATreino.perfil (por
   js/pages/dna-plano.js) e as aberturas, da mesma conta da seção Aberturas.
   Com poucas partidas não afirma "pior": diz quantas faltam. */
const DNAVisao = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MIN_AB = 8;       // partidas com a mesma abertura para comparar
  const DIF_AB = 0.10;    // pontos por partida abaixo (ou acima) das outras da mesma cor
  const CLARO = 0.20;     // parte mínima para dizer que um problema domina
  const FASE = 1.25;      // erro por lance acima da média para apontar uma fase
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
    pecas: 'Você deixa peças sem defesa', troca: 'Você perde material nas trocas', golpe: 'Você cai em golpes do adversário',
    rei: 'Seu rei fica exposto a ataque e mate', perdido: 'Você deixa passar golpes que ganham', abrigo: 'Seu rei fica sem abrigo',
    conversao: 'Você ganha vantagem e deixa escapar', abertura: 'Você sai mal da abertura', plano: 'Sua posição piora aos poucos no meio-jogo', tecnica: 'Você escorrega no final',
  };
  const MOMENTO = {
    pouco: ['Com pouco tempo, você erra mais', 'o erro por lance de quando você tem tempo', 'Chegue ao lance 15 com pelo menos metade do tempo.', 'Com tempo', 'Sem tempo'],
    ganha: ['Com a partida ganha, você erra mais', 'o erro por lance de quando está igual', 'Na frente, troque peças (não peões) e ache a ameaça dele antes de cada lance.', 'Igual', 'Ganha'],
    abertura: ['É na abertura que você mais erra', 'a sua média de erro por lance', 'Uma peça nova por lance, e roque até o lance 10.'],
    meio: ['É no meio-jogo que você mais erra', 'a sua média de erro por lance', 'Sem xeque nem captura boa, leve a sua pior peça para uma casa melhor.'],
    final: ['É no final que você mais erra', 'a sua média de erro por lance', 'Leve o rei para o centro antes de correr com os peões.'],
  };
  const artigo = n => (/^(Sistema|Gambito|Ataque|Fianqueto|Peão)/.test(n) ? 'o' : /^(Quatro|Três|Dois) /.test(n) ? 'os' : 'a');
  // a dose cabe num dia: até 5, mesmo quando a fila do Pro tem 10
  const posicoes = n => `${Math.min(5, n)} ${n === 1 ? 'posição sua' : 'das suas posições'}`;
  const link = (href, txt, sec) => `<a class="dna-btn${sec ? ' dna-btn-sec' : ''}" href="${href}">${txt}</a>`;
  const botao = (dados, txt) => `<button type="button" class="dna-btn dna-btn-sec" ${dados}>${txt}</button>`;
  const SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
  // Em quantas partidas aconteceu: um quadradinho por partida
  const quadros = (n, de) => `<div class="dg-quadros" aria-hidden="true">${Array.from({ length: de }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</div>`;
  function barras(l) {
    const mx = Math.max(...l.map(x => x[1] || 0)), alta = l.findIndex(x => x[1] === mx);
    return `<div class="dg-barras" role="img" aria-label="Erro por lance: ${l.map(x => `${x[0]} ${x[1] == null ? 'sem dados' : dec(x[1]) + 'x'}`).join(', ')}">${l.map((x, i) => `<div${i === alta ? ' class="on"' : ''}><i style="height:${x[1] == null ? 0 : Math.max(6, Math.round(x[1] / mx * 100))}%"></i><span>${x[0]}</span></div>`).join('')}</div>`;
  }
  const item = x => `<li class="dg-i ${x.cls || ''}"><div class="dg-des">${x.des}${x.leg ? `<small>${x.leg}</small>` : ''}</div>
      <div class="dg-txt"><span>${x.rot}</span><h2>${x.tit}</h2></div>
      <p class="dg-num"><b>${x.num}</b><span>${x.prova}</span></p>
      ${x.oq ? `<div class="dg-oq">${x.oq}</div>` : ''}<div class="dg-ac">${x.ac}</div>${x.fim || ''}</li>`;

  function doProblema(v, x) {
    const [s, q, nome] = v.sub[0] || [], diag = DNABiblioteca.de(v.k, s);
    const detalhe = v.sub.length > 1 || DNABiblioteca.D[v.k + '.' + s] ? `Mais comum: ${esc(nome)} (${pl(q, 'vez', 'vezes')}).` : esc(diag.observado);
    const base = { tit: FRASE[v.k] || esc(v.nome), num: `${v.jogos} de ${x.pf.n}`, prova: 'partidas tiveram esse erro', des: quadros(v.jogos, x.pf.n), ac: botao(`data-erro="${v.k}"`, 'Como corrigir') };
    const ex = DNATreino.exemplos(x.pf, v.k, 1)[0];
    // no computador o primeiro treino vira o botão grande do quadro (css/dna-quadros.css)
    const um = opcoes(v, x)[0], oq = um && um[1].match(/^\d+ (puzzles|posiç\S+|das suas posições|linha)/);
    const rotulo = !oq ? um && um[1] : 'Treinar ' + oq[0].replace('das suas posições', 'posições');
    if (um) base.ac = `<a class="dna-btn dg-treinar" href="${um[0]}">${rotulo}</a>` + base.ac;
    // contra o normal do nível quando dá para comparar; senão, o que o nível pede (js/data/dna-normal.js)
    const c = DNANormal.compara(x.ps, DNATreino.perfil, v.k);
    if (c) base.num = String(c.seu);
    const prova = c ? `a cada 10 partidas. O normal do seu nível é ${c.normal}.` : v.k === 'pecas' ? 'partidas. É o que mais pesa no seu nível.' : 'partidas. No seu nível, treine antes peça solta.';
    return item(Object.assign(base, { cls: 'dg-1', prova, rot: v.parte >= CLARO ? '' : 'O que mais pesa, por pouco',
      oq: `<p class="dg-comum">${detalhe}</p><p class="dg-hab"><b>Em todo lance</b> ${esc(v.habito)}</p>`,
      des: ex ? DNAPlano.miniTab(ex) : base.des, leg: ex && `Em amarelo, o seu lance${ex.adv ? ' contra ' + esc(ex.adv) : ''}`, fim: dose(v, x) }));
  }
  /* Treino de hoje: pouco, em ordem. Os puzzles do tema são conferidos; as posições
     da pessoa nem sempre saem boas: por isso vêm depois. */
  function opcoes(v, { ctx, A }) {
    const P = DNAPlano, l = [], h = P.hojeLista(), pz = P.puzzlesDe(v), M = A.pior && materialAb(A.pior), n = Math.min((ctx.idsPorK[v.k] || []).length, h.lista.length);
    const guia = DNABiblioteca.de(v.k, (v.sub[0] || [])[0]).ler[0];
    if (pz) l.push([pz.href, pz.txt, 'Na sua dificuldade']);
    if (n) l.push([P.linkTreino(v.k), posicoes(n), 'Lances em que você errou']);
    if (M && M.id) l.push(['/aberturas#' + M.id, '1 linha de abertura', `${esc(A.pior.nome)}, lance a lance`]);
    if (!l.length && guia) l.push([P.linkGuia(guia, v.k), 'Ler o guia', esc(DNABiblioteca.titulo(guia))]);
    return l;
  }
  function dose(v, x) {
    const l = opcoes(v, x), h = DNAPlano.hojeLista();
    return `<div class="vg-dose"><h3>Treino de hoje</h3><ol>${l.map(x => `<li><a href="${x[0]}"><span><b>${x[1]}</b><small>${x[2]}</small></span>${SETA}</a></li>`).join('')}</ol>
      ${h.total && !h.lista.length ? '<p>As suas posições de hoje já foram.</p>' : ''}</div>`;
  }
  function daAbertura(a) {
    return item({ rot: a.firme ? 'Sua pior abertura' : 'A abertura que menos rende, por enquanto', tit: `Você perde pontos com ${artigo(a.nome)} ${esc(a.nome)}`,
      des: GambytePuzzle.tabuleiroHTML(posicaoAb(a), a.cor === 'b'), leg: 'Onde você mais chega',
      num: pct(a.pts), prova: `dos pontos em ${a.n} partidas`, oq: `<p>Nas outras aberturas ${deCor(a.cor)}, você faz ${pct(a.resto)}.</p>`,
      ac: botao('data-ver-ab', 'Ver onde você perde') });
  }
  // O momento em que ela mais erra: os contextos do DNA ou, sem nenhum forte, a fase acima da média
  function momento(pf) {
    const q = pf.quando.find(x => MOMENTO[x.k] && !(x.k === 'ganha' && pf.vazamentos.slice(0, 5).some(v => v.k === 'conversao')));
    if (q) return q;
    return pf.fases.filter(f => f.vezes >= FASE && f.parte >= 0.15).sort((a, b) => b.vezes - a.vezes)[0] || null;
  }
  // tema dos puzzles do momento: meio-jogo usa o golpe que ela mais perde
  function puzzlesMomento(k, pf) {
    if (k === 'pouco') return null;
    const v = k === 'meio' && pf.vazamentos.find(x => x.k === 'golpe' || x.k === 'perdido');
    return k === 'meio' ? (v ? DNAPlano.puzzlesDe(v) : DNAPlano.doTema('cravada')) : DNAPlano.doTema(k === 'abertura' ? 'abertura' : 'final');
  }
  function momentoHTML(pf) {
    const q = momento(pf);
    if (!q) return '';
    const [tit, prova, habito, r1, r2] = MOMENTO[q.k], pz = puzzlesMomento(q.k, pf);
    const g = (DNABiblioteca.D['ctx.' + q.k] || { ler: ['plano-no-meio-jogo'] }).ler[0];
    return `<ol class="dg dg-momento">${item({ rot: 'Quando você mais erra', tit, num: dec(q.vezes) + 'x', prova, oq: `<p>${habito}</p>`,
      des: r1 ? barras([[r1, 1], [r2, q.vezes]]) : barras(pf.fases.map(f => [{ abertura: 'Abertura', meio: 'Meio', final: 'Final' }[f.k], f.vezes])),
      ac: (pz ? link(pz.href, pz.txt, 1) : '') + link('/aprender/' + g, 'Ler o guia', 1) })}</ol>`;
  }
  // Partidas guardadas antes de o diagnóstico existir: explica e, até ele chegar, aponta a nota mais baixa
  function semDiagnostico(ps, prontas) {
    const M = DNAPlano.MIN, n = ps.length - prontas, d = PlayerDNA.calcular(PlayerDNA.meusNomes());
    const f = d.radar.filter(e => e.v != null && e.firme !== false).sort((a, b) => a.v - b.v)[0], P = f && f.v < 75 && DNAPagina.PASSO[f.k];
    return `<li class="dg-i dg-falta"><h2>O diagnóstico das suas partidas ainda não ficou pronto</h2>
        <p>${pl(n, 'partida sua foi analisada', 'partidas suas foram analisadas')} antes. O Gambyte está refazendo as recentes. Com ${M}, aparece aqui.</p>
        ${P ? `<p class="dg-enq"><b>Enquanto isso</b> A sua nota mais baixa é ${esc(DNAPagina.NOME_LONGO[f.k] || f.nome)}, ${f.v} de 100.</p>${link(P[1], 'Ler o guia: ' + esc(P[2]))}` : link('/#analise', 'Analisar uma partida')}</li>`;
  }
  function lista(x) {
    const { pf, ctx, A, ps } = x, out = [], v = ctx ? pf.vazamentos : [];
    if (pf.n < DNAPlano.MIN && ps.length > pf.n) out.push(semDiagnostico(ps, pf.n));
    else if (!v.length) {
      const f = DNAPlano.MIN - pf.n;
      out.push(`<li class="dg-i dg-falta"><h2>${f > 0 ? `${f === 1 ? 'Falta 1 partida' : `Faltam ${f} partidas`} para o seu diagnóstico` : 'Nenhum erro seu se repete'}</h2>
        <p>${f > 0 ? `Com ${DNAPlano.MIN}, aparecem o seu pior erro e o treino. ` : `Olhamos as suas ${pf.n} partidas mais recentes e nenhum tipo de erro voltou vezes suficientes para virar um padrão.`}</p>
        ${link('/#analise', 'Analisar uma partida')}</li>`);
    } else out.push(doProblema(v[0], x));
    if (A.pior) out.push(daAbertura(A.pior));
    return `<ol class="dg dg-m${out.length - 1}">${out.join('')}</ol>`;   // dg-m: quantos além do principal
  }

  /* ── Três números; o detalhe fica na seção da evolução ── */
  function numeros(d) {
    const r = d.rating, t = DNAPagina.tendencia(d), li = (nome, val, sub) => `<li><span>${nome}</span><b>${val}</b><small>${sub}</small></li>`;
    return `<ul>${li('Nível', Math.round(r.valor), r.palpite ? 'só um palpite' : `${Math.round(r.min)} a ${Math.round(r.max)}`)
      }${d.precisao == null ? '' : li('Precisão', PlayerDNA.fmtPct(d.precisao), t ? { bom: 'subindo', fraco: 'caindo', medio: 'estável' }[t[2]] : `em ${pl(d.n, 'partida', 'partidas')}`)
      }${d.pontos == null ? '' : li('Pontos', Math.round(d.pontos * 100) + '%', `${pl(d.vde.v, 'vitória', 'vitórias')}, ${pl(d.vde.d, 'derrota', 'derrotas')}`)}</ul>`;
  }

  /* ── O que a seção Aberturas diz da escolhida: quanto rende e onde se perde ── */
  function resumoAb(ps, cor, nome) {
    const A = aberturas(ps), a = A.lista.find(x => x.cor === cor && x.nome === nome);
    if (!a) return '';
    // o começo da partida é o problema, ou a perda vem depois?
    const prec = l => l.map(p => p.eu.fases && p.eu.fases.opening).filter(x => x != null), va = prec(a.l), vf = prec(a.fora);
    const pa = media(va), pf = media(vf), firme = va.length >= MIN_AB && vf.length >= MIN_AB, fora = a.fora.length >= MIN_AB;
    const minhas = a.l.filter(p => p.saida && p.saida.cor === p.cor).map(p => Math.floor(p.saida.ply / 2) + 1).sort((x, y) => x - y);
    const out = [`<b>${pct(a.pts)} dos pontos</b> em ${pl(a.n, 'partida', 'partidas')}${fora ? `; nas outras ${deCor(cor)}, ${pct(a.resto)}` : ''}.`];
    if (a === A.pior) out.push(!firme ? 'Veja nas suas partidas em que lance a posição começa a piorar.' : pf - pa >= 3 ? 'O problema começa nos primeiros lances.' : 'Os primeiros lances vão bem: a perda vem depois, no meio-jogo.');
    if (pa != null) out.push(`Precisão na abertura: ${Math.round(pa)}%${!firme ? '' : Math.round(pa) === Math.round(pf) ? ', igual às outras' : `, contra ${Math.round(pf)}% nas outras`}.`);
    if (minhas.length >= 4) out.push(`${minhas.length === a.n ? 'Em todas' : `Em ${minhas.length} de ${a.n}`}, foi você quem saiu da teoria primeiro, por volta do lance ${minhas[Math.floor(minhas.length / 2)]}.`);
    return out.join(' ');
  }

  function dados() {
    const ps = PlayerDNA.partidasDe(PlayerDNA.meusNomes());
    return Object.assign({ ps, A: aberturas(ps) }, DNAPlano.dados());
  }
  /* ── O que cada seção diz fechada: o principal, sem precisar abrir ── */
  function resumos({ pf, ctx, A, ps }) {
    const v = ctx ? pf.vazamentos.slice(0, 6) : [], falta = DNAPlano.MIN - pf.n;
    const erros = v.length ? `${pl(v.length, 'tipo de erro se repete', 'tipos de erro se repetem')}. O pior é ${pct(v[0].parte)} do que você deixa escapar.`
      : falta > 0 ? `Aparecem com ${DNAPlano.MIN} partidas analisadas. ${falta === 1 ? 'Falta 1' : 'Faltam ' + falta}.` : 'Nenhum tipo de erro seu se repete.';
    const um = (rot, a) => `${rot}: ${esc(a.nome)}, ${pct(a.pts)} dos pontos.`, mais = A.lista[0];
    // a pior abertura já é um cartão no alto
    const ab = A.melhor ? um('Melhor', A.melhor) : A.pior ? `${pl(A.lista.length, 'abertura reconhecida', 'aberturas reconhecidas')}.` : (mais ? `A que você mais joga: ${esc(mais.nome)}, em ${pl(mais.n, 'partida', 'partidas')}.` : 'Nenhuma abertura reconhecida ainda.');
    [['erros', erros], ['aberturas', ab], ['evolucao', DNAHub.resumo(ps)]].forEach(([k, t]) => { $('res-' + k).innerHTML = t; });
  }
  function render() {
    const x = dados(), vazio = !x.pf || !x.ps.length;
    $('dna-prioridades').innerHTML = vazio ? '' : lista(x);
    $('dna-numeros').innerHTML = vazio ? '' : numeros(PlayerDNA.calcular(PlayerDNA.meusNomes()));
    if (!vazio) resumos(x);
    if (window.DNACelular) DNACelular.treino();
    if (window.DNAQuadros) DNAQuadros.render(x);
  }
  $('dna-corpo').addEventListener('click', e => {
    const c = e.target.closest('[data-erro]');
    if (c) DNAPlano.abrir(c.dataset.erro);
    else if (e.target.closest('[data-ver-ab]')) { const a = dados().A.pior; DNAHub.verAbertura(a.cor, a.nome); }
  });
  return { render, momento, momentoHTML, resumoAb, aberturas, materialAb, caminhoAb };
})();
