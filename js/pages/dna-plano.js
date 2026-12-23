/* Página /dna, aba Erros: o diagnóstico e o plano de evolução
   (js/modules/dna-treino.js). A Visão geral (js/pages/dna-visao.js) mostra só
   o essencial dele e abre daqui a área "Corrigir".
   Os vazamentos da pessoa em ordem de custo, numa lista que abre no lugar.
   Cada ponto separa o erro observado, as causas
   prováveis (hipóteses, com a evidência medida quando há) e a habilidade;
   traz exemplos das próprias partidas, o hábito, o guia da Biblioteca que
   ensina a corrigir (js/data/dna-biblioteca.js) e os exercícios. O treino
   com as posições em que a pessoa errou (repetição espaçada) fica nos
   Puzzles, em "Suas posições" (js/pages/puzzles-posicoes.js).
   Grátis: o vazamento nº 1 inteiro e 3 posições por dia; nos outros, o
   observado e o guia ficam abertos. Pro (e o DNA de exemplo): tudo. */
const DNAPlano = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MIN = 5;           // partidas com diagnóstico para montar o plano
  const NOVAS_GRATIS = 3;  // posições por dia sem o Pro
  const NOVAS_PRO = 10;
  const pctTxt = v => Math.round(v * 100) + '%';
  const dec = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  const fmtCurta = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });   // um só: criar um por data pesava na carga
  const dataCurta = ts => fmtCurta.format(new Date(ts));
  let pf = null, aberto = null;   // ponto aberto; "" = nenhum; null = ainda não escolheu (abre o nº 1)
  const exemplo = () => !!(PlayerDNA.emExemplo && PlayerDNA.emExemplo());
  const foraEx = new Set();
  // Treino com as suas posições, nos Puzzles (com o foco no ponto, se houver)
  const linkTreino = k => `/puzzles?posicoes=1${k ? '&ponto=' + encodeURIComponent(k) : ''}${exemplo() ? '&exemplo=1' : ''}`;

  function liberado() {
    if (PlayerDNA.emExemplo && PlayerDNA.emExemplo()) return true;
    try { const s = AuthSystem.currentSession && AuthSystem.currentSession(); return !!(s && AuthSystem.isPremium()); } catch (e) { return false; }
  }
  function partidas() {
    try { return PlayerDNA.partidasDe(PlayerDNA.meusNomes()); } catch (e) { return []; }
  }
  // Tabuleiro parado com o lance jogado (amarelo) e a casa do melhor (verde)
  function miniTab(d) {
    const virado = d.f.split(' ')[1] === 'b';
    const box = document.createElement('div');
    box.innerHTML = GambytePuzzle.tabuleiroHTML(d.f, virado);
    const tab = box.firstChild;
    tab.setAttribute('aria-label', 'Posição antes do seu lance');
    const marca = (sq, cls) => { const c = tab.querySelector(`[data-sq="${sq}"]`); if (c) c.classList.add(cls); };
    if (d.j) { marca(d.j.slice(0, 2), 'u'); marca(d.j.slice(2, 4), 'u'); }
    if (d.m) { marca(d.m.slice(0, 2), 'dp-de'); marca(d.m.slice(2, 4), 'm'); }
    return tab.outerHTML;
  }
  // Só fala em tendência quando a diferença passa do acaso (DNATreino.comparaTaxa)
  function tendTxt(v) {
    const t = v.tend;
    if (!t || !t.sinal) return '';
    const base = `${dec(t.antes)} por partida nas ${t.nA} mais antigas, ${dec(t.depois)} nas ${t.nD} mais recentes`;
    return t.sinal < 0 ? `<span class="dp-tend dp-bom" title="${base}">diminuindo</span>` : `<span class="dp-tend dp-mau" title="${base}">aumentando</span>`;
  }
  function subsTxt(v) {
    const s = v.sub.filter(x => x[1] >= 1).slice(0, 3).map(([, q, nome]) => `${esc(nome)} (${q})`);
    return s.length ? `<p class="dp-subs">Mais comum: ${s.join(', ')}.</p>` : '';
  }
  function exemploHTML(d) {
    const quem = d.adv ? `contra ${esc(d.adv)}` : 'numa partida sua';
    const lance = Math.floor(d.p / 2) + 1;
    return `<figure class="dp-ex">${miniTab(d)}<figcaption>
      <span class="dp-ex-rot">${quem}, lance ${lance}${d.x && d.x[2] === 'pouco' ? ' · com pouco tempo' : ''}</span>
      <p>${esc(d.texto)}</p>
      <span class="dp-ex-links"><a href="/?fen=${encodeURIComponent(d.f)}">Abrir a posição no tabuleiro</a>${d.t ? `<a href="${linkTreino(DNATreino.chaveVaz(d.t[0], d.t[1]))}">Treinar com as suas posições</a>` : ''}
      <button type="button" class="dp-nao" data-nao="${esc(d.id)}" title="Tira este lance dos exemplos, do treino e da conta">Não foi isso</button></span></figcaption></figure>`;
  }
  // Cada ponto: a linha com os números e, aberto, o plano embaixo dela
  function itemHTML(v, i, foco) {
    const sel = aberto === v.k;
    return `<li class="dp-v${sel ? ' aberta' : ''}${i === 0 ? ' dp-prio' : ''}${foco && foco.k === v.k ? ' foco' : ''}">
      <button type="button" class="dp-v-cab" data-vaz="${v.k}" aria-expanded="${sel}" aria-controls="dp-det-${v.k}">
        <span class="dp-n">${i + 1}</span>
        <span class="dp-v-nome"><b>${esc(v.nome)}${exemplo() && i > 0 ? ' <span class="tab-pro" role="img" aria-label="Pro" title="Do Gambyte Pro"></span>' : ''}</b><small>${dec(v.porPartida)} por partida · em ${v.jogos} de ${pf.n} partidas ${tendTxt(v)}</small></span>
        ${i === 0 ? '<em class="dp-prio-rot">Principal problema</em>' : ''}
        <span class="dp-v-parte" title="Parte da chance de vitória que você deixou escapar nessas partidas que veio deste erro"><i style="width:${Math.max(4, Math.round(v.parte / pf.vazamentos[0].parte * 100))}%"></i><em>${pctTxt(v.parte)}</em></span>
      </button>
      ${sel ? `<div class="dp-det" id="dp-det-${v.k}">${detalheHTML(v, i, ctx.livre, foco, ctx.idsPorK)}</div>` : ''}</li>`;
  }
  // Evidência medida para as causas: quando os erros deste ponto acontecem
  // (só os momentos guardados, os mais caros de cada partida). Só diz o que conta.
  function evidencias(v) {
    const ms = DNATreino.momentosDe(pf.lista, pf.fora).filter(d => DNATreino.chaveVaz(d.t[0], d.t[1]) === v.k);
    const n = ms.length, out = [];
    if (n < 4) return out;
    const conta = f => ms.filter(f).length;
    const pouco = conta(d => d.x && d.x[2] === 'pouco'), ganha = conta(d => d.x && d.x[1] === 'ganha');
    if (pouco / n >= 0.4 && pouco >= 3) out.push(`${pouco} de ${n} aconteceram com pouco tempo no relógio: a pressa pode ser parte da causa.`);
    if (ganha / n >= 0.4 && ganha >= 3 && v.k !== 'conversao') out.push(`${ganha} de ${n} aconteceram com a partida ganha: relaxar com a vantagem pode ser parte da causa.`);
    const fases = { abertura: 'na abertura', meio: 'no meio-jogo', final: 'no final' };
    Object.keys(fases).forEach(f => { const q = conta(d => d.x && d.x[0] === f); if (q / n >= 0.6 && q >= 3) out.push(`${q} de ${n} aconteceram ${fases[f]}.`); });
    return out;
  }
  // Guia da Biblioteca e exercícios (js/data/dna-biblioteca.js)
  const B = () => (typeof DNABiblioteca !== 'undefined' ? DNABiblioteca : null);
  function linkGuia(l, k) { const [s, h] = l.split('#'); return `/aprender/${s}?de=dna&ponto=${encodeURIComponent(k)}${h ? '#' + h : ''}`; }
  function linhasHTML(diag, v, ids) {
    const T = (B() || {}).TEMAS || {}, out = [], temas = diag.treinar.filter(t => T[t]);
    const li = (href, nome, acao) => `<li><a href="${href}"><span>${nome}</span><em>${acao}</em></a></li>`;
    if (temas.length) out.push(li(`/puzzles?tema=${temas[0]}`, `Puzzles relacionados: ${esc(temas.map(t => T[t].toLowerCase()).slice(0, 3).join(', '))}`, 'Abrir puzzles'));
    diag.treinar.forEach(t => {
      if (t === 'posicoes') { if (ids.length) out.push(li(linkTreino(v.k), `Suas posições (${ids.length})`, 'Abrir treino')); }
      else if (t === 'aberturas') out.push(li('/aberturas', 'Treino de aberturas', 'Abrir treino'));
    });
    return out.join('');
  }
  // Progresso de cada ponto: a tendência (com o teste do acaso) e as posições dele no treino
  function progPonto(v, ids, foco) {
    const t = v.tend;
    let tend;
    if (!t) tend = `A tendência aparece com 16 partidas no plano (agora são ${pf.n}).`;
    else {
      const num = `${dec(t.antes)} por partida nas ${t.nA} mais antigas, ${dec(t.depois)} nas ${t.nD} mais recentes`;
      tend = t.sinal < 0 ? `Está <b>diminuindo</b>: ${num}.` : t.sinal > 0 ? `Está <b>aumentando</b>: ${num}.` : `Sem mudança clara ainda: ${num}. A diferença cabe no acaso.`;
    }
    const cx = (DNATreino.lerT().cx) || {};
    const vistas = ids.filter(id => cx[id]).length, fixadas = ids.filter(id => cx[id] && cx[id][0] >= 3).length;
    const treino = ids.length ? ` No treino: ${ids.length === 1 ? '1 posição sua' : ids.length + ' posições suas'}, ${vistas} já ${vistas === 1 ? 'vista' : 'vistas'}, ${fixadas} ${fixadas === 1 ? 'fixada' : 'fixadas'} (acertada de novo depois de 3 dias ou mais).` : '';
    // desde que começou a treinar este ponto: o antes e depois, com as amostras
    const desde = exemplo() ? 0 : DNATreino.inicioEstudo(v.k, ids);
    const prog = desde ? DNATreino.progresso(pf, { k: v.k, desde }) : null;
    const semEstudo = exemplo() ? '' : '<p class="dp-prog">Quando você ler o guia até o fim ou treinar posições deste ponto, o DNA passa a comparar esse erro nas partidas de antes e de depois do estudo.</p>';
    return `<div class="dp-progp">${prog ? progHTML(prog, v, desde) : semEstudo}<p>${tend}${treino}</p></div>`;
  }
  function detalheHTML(v, i, livre, foco, idsPorK) {
    const bloqueado = !livre && i > 0, pz = bloqueado ? null : puzzlesDe(v);
    const ids = idsPorK[v.k] || [];
    const sub1 = (v.sub[0] || [])[0];
    const diag = B() ? B().de(v.k, sub1) : { observado: '', causas: [], habilidade: '', ler: v.guia ? [v.guia] : [], treinar: [] };
    const aprender = diag.ler[0] ? `<a class="dna-btn${pz ? ' dna-btn-sec' : ''}" href="${linkGuia(diag.ler[0], v.k)}">Aprender a corrigir esse problema</a>` : '';
    const leiaTb = diag.ler.slice(1, 4).map(l => `<a href="${linkGuia(l, v.k)}">${esc(B() ? B().titulo(l) : l)}</a>`).join(' · ');
    const observado = `<h4 class="dp-obs-t">O erro</h4><p class="dp-obs">${esc(diag.observado)}</p>${subsTxt(v)}`;
    if (bloqueado) {
      // o erro, um exemplo em texto (mostra que o diagnóstico é das partidas dela) e o guia, que é grátis
      const ex = DNATreino.exemplos(pf, v.k, 1)[0];
      return `<div class="dp-grade dp-grade-trava"><div class="dp-sec dp-g-erro">${observado}</div>${ex ? `<div class="dp-sec dp-g-ex"><h4>Exemplo da sua partida</h4><p class="dp-amostra"><span class="dp-ex-rot">${ex.adv ? 'contra ' + esc(ex.adv) : 'numa partida sua'}, lance ${Math.floor(ex.p / 2) + 1}</span>${esc(ex.texto)}</p></div>` : ''}
        <div class="dp-g-acoes"><div class="dp-acoes">${aprender}</div>
        <p class="dp-trava">${ex ? 'Os outros exemplos' : 'Os exemplos das suas partidas'}, a causa provável, o hábito e o treino deste ponto são do <a href="/gambyte-premium">Gambyte Pro</a>. O ponto nº 1, o que mais custa, fica aberto para todos.</p></div></div>`;
    }
    const exs = DNATreino.exemplos(pf, v.k, 3);
    const ev = evidencias(v);
    const [c1, ...cOutras] = diag.causas;
    /* Desktop: duas colunas. Esquerda, o problema e o porquê; direita, como
       aparece nas partidas; embaixo, como corrigir ao lado de onde treinar.
       No celular vira uma coluna, nessa mesma ordem de leitura. */
    return `<div class="dp-grade">
      <div class="dp-sec dp-g-erro">${observado}</div>
      ${exs.length ? `<div class="dp-sec dp-g-ex"><h4>Exemplo da sua partida</h4><div class="dp-exs">${exemploHTML(exs[0])}</div><p class="dp-leg"><i class="dp-leg-u"></i>o seu lance <i class="dp-leg-m"></i>o melhor</p>${exs.length > 1 ? `<details class="dp-mais"><summary>Mais ${exs.length - 1} ${exs.length > 2 ? 'exemplos' : 'exemplo'} das suas partidas</summary><div class="dp-exs">${exs.slice(1).map(exemploHTML).join('')}</div></details>` : ''}</div>` : ''}
      ${c1 ? `<div class="dp-sec dp-g-causa"><h4>O que pode estar causando isso?</h4>${ev.length ? `<ul class="dp-ev">${ev.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
        <p class="dp-c1"><b>Causa mais comum neste tipo de erro:</b> ${esc(c1)}</p>
        ${cOutras.length ? `<details class="dp-mais"><summary>Outras causas possíveis</summary><ul class="dp-causas">${cOutras.map(c => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}
        <p class="dp-hip">Hipótese: o motor vê o lance jogado, não o que você pensou.</p></div>` : ''}
      <div class="dp-sec dp-g-corr"><h4>Como corrigir</h4><p class="dp-habito">${esc(v.habito)}</p>${pz ? `<p class="dp-pz"><a class="dna-btn" href="${pz.href}">Fazer ${pz.txt}</a></p>` : ''}</div>
      <div class="dp-g-acoes">
        <div class="dp-acoes">${aprender}</div>
        <ul class="dp-linhas">${linhasHTML(diag, v, ids)}
          <li><details class="dp-prog-det"><summary><span>Seu progresso neste ponto</span><em>Ver evolução</em></summary>${progPonto(v, ids, foco)}</details></li></ul>
        ${leiaTb ? `<p class="dp-leia">Outros guias: ${leiaTb}</p>` : ''}
      </div></div>`;
  }
  /* "Corrigir": um problema (ou a abertura, em dna-visao.js) numa área só.
     Solução em uma frase, o caminho em ordem (guia, aulinha, puzzles,
     suas posições) e as dicas dos guias. Tudo vem do mapa (dna-biblioteca.js) e dos
     trechos reais dos guias (guias-dicas.js, gerado pelo build).
     Grátis: do nº 2 em diante, só o erro e o guia, como na aba Erros. */
  /* Dose diária de puzzles do tema que treina este erro (o banco tem 11 temas e
     escolhe a dificuldade pelo rating de puzzles da pessoa). */
  const DOSE = 5;
  const PZ_DE = { mate: 'de mate', garfo: 'de garfo', cravada: 'de cravada', espeto: 'de espeto', descoberto: 'de ataque descoberto', pecasolta: 'de peça solta', desvio: 'de desvio', sacrificio: 'de sacrifício', promocao: 'de promoção', final: 'de finais', abertura: 'de abertura' };
  const doTema = t => ({ href: '/puzzles?tema=' + t, txt: `${DOSE} puzzles ${PZ_DE[t]}` });
  function puzzlesDe(v) {
    if (!B()) return null;
    // o tema do subtipo mais comum que tem um (garfo, cravada, mate...); sem nenhum, o da causa
    const tema = l => (l || []).find(x => PZ_DE[x]), D = B().D;
    const t = v.sub.map(([s]) => tema((D[v.k + '.' + s] || {}).treinar)).find(Boolean) || tema(D[v.k] && D[v.k].treinar);
    return PZ_DE[t] ? doTema(t) : null;
  }
  let corrigindo = '';   // causa aberta, "abertura:" para a abertura, "" = fechada
  const cabCorrigir = (rot, nome, peso) => `<div class="dc-cab"><div><span class="dc-rot">${rot}</span><h2>${esc(nome)}</h2>
        <p class="dc-peso">${peso}</p></div>
        <button type="button" class="dc-fechar" data-fechar-corrigir>Voltar</button></div>`;
  function corrigirHTML(v, i) {
    const Bi = B(), G = typeof GuiasDicas !== 'undefined' ? GuiasDicas : { aulas: [], t: {} };
    if (!Bi) return '';
    const sub1 = (v.sub[0] || [])[0], diag = Bi.de(v.k, sub1), ids = ctx.idsPorK[v.k] || [];
    const tr = r => G.t[r] || {}, aula = r => G.aulas.includes(r.split('#')[0]);
    const nomeG = r => esc(Bi.titulo(r));
    const cab = cabCorrigir('Corrigir este problema', v.nome, `${pctTxt(v.parte)} do que você deixa escapar nas partidas vem daqui, ${dec(v.porPartida)} por partida.`);
    const ver = `<p class="dc-rodape"><button type="button" class="dc-ver" data-ver-diag>Ver o diagnóstico completo, com exemplos das suas partidas</button></p>`;
    const principal = diag.ler[0], tp = principal ? tr(principal) : {};
    if (!ctx.livre && i > 0) return `${cab}<div class="dc-corpo">
        <div class="dc-sol"><h3>O erro</h3><p class="dc-frase">${esc(diag.observado)}</p></div>
        <div class="dc-via"><h3>Comece por aqui</h3><ol><li><span><b>Leia o guia</b><small>${nomeG(principal)}</small></span><a class="dna-btn" href="${linkGuia(principal, v.k)}">Ler o guia</a></li></ol>
        <p class="dp-trava">O hábito, o treino com as suas posições e a causa provável deste ponto são do <a href="/gambyte-premium">Gambyte Pro</a>. O ponto nº 1, o que mais custa, fica aberto para todos.</p></div></div>${ver}`;
    // a rotina do guia principal: a lista numerada dele, ou o quadro de dica
    const rotina = tp.p ? `<h3>Na prática</h3><ol class="dc-lista">${tp.p.map(x => `<li>${esc(x)}</li>`).join('')}</ol>`
      : tp.d ? `<h3>Na prática</h3><p class="dc-dica"><b>${esc(tp.d[0])}.</b> ${esc(tp.d[1])}</p>` : '';
    const fonte = principal ? `<p class="dc-fonte">Do guia <a href="${linkGuia(principal, v.k)}">${nomeG(principal)}</a></p>` : '';
    // o caminho, em ordem: ler, ver, treinar
    const pz = puzzlesDe(v);
    const aulas = [...new Set(diag.ler.filter(aula).map(r => r.split('#')[0]))].slice(0, 2);
    const passos = [], temPos = diag.treinar.includes('posicoes') && ids.length;
    if (principal) passos.push(`<li><span><b>Leia o guia</b><small>${nomeG(principal)}</small></span><a class="dna-btn${pz || temPos ? ' dna-btn-sec' : ''}" href="${linkGuia(principal, v.k)}">Ler o guia</a></li>`);
    if (aulas.length) passos.push(`<li><span><b>Veja a aulinha</b><small>${aulas.map(s => esc(Bi.titulo(s))).join(' · ')}, passo a passo no tabuleiro</small></span>${aulas.map(s => `<a class="dna-btn dna-btn-sec" href="/aprender/aula-${s}">${aulas.length > 1 ? esc(Bi.titulo(s)) : 'Ver a aulinha'}</a>`).join('')}</li>`);
    if (pz) passos.push(`<li><span><b>Faça ${pz.txt} por dia</b><small>Na dificuldade do seu rating de puzzles</small></span><a class="dna-btn" href="${pz.href}">Puzzles</a></li>`);
    else if (diag.treinar.includes('aberturas')) passos.push('<li><span><b>Pratique a abertura</b><small>Treino de aberturas</small></span><a class="dna-btn dna-btn-sec" href="/aberturas">Treinar</a></li>');
    if (temPos) passos.push(`<li><span><b>Treine com as suas posições</b><small>${ids.length === 1 ? '1 posição' : ids.length + ' posições'} das suas partidas em que você errou assim, até ${ctx.livre ? NOVAS_PRO : NOVAS_GRATIS} por dia</small></span><a class="dna-btn${pz ? ' dna-btn-sec' : ''}" href="${linkTreino(v.k)}">Treinar</a></li>`);
    // dicas dos outros guias que ajudam (uma linha de cada, do próprio guia)
    const dicas = diag.ler.slice(1, 5).map(r => {
      const t = tr(r), x = t.d ? t.d[1] : t.p ? t.p[0] : t.r || '';
      return `<li><a href="${linkGuia(r, v.k)}">${nomeG(r)}</a>${x ? `<span>${esc(x)}</span>` : ''}${aula(r) ? `<a class="dc-aula" href="/aprender/aula-${r.split('#')[0]}">aulinha</a>` : ''}</li>`;
    }).join('');
    return `${cab}
      <div class="dc-corpo">
        <div class="dc-sol"><h3>O hábito, em todo lance</h3><p class="dc-frase">${esc(v.habito)}</p></div>
        <div class="dc-via"><h3>Como resolver, em ordem</h3><ol>${passos.join('')}</ol></div>
        ${rotina ? `<div class="dc-pratica">${rotina}${fonte}</div>` : ''}
      </div>
      ${dicas ? `<div class="dc-dicas"><h3>Dicas dos guias que ajudam</h3><ul>${dicas}</ul></div>` : ''}
      ${ver}`;
  }
  function renderCorrigir() {
    const box = $('dna-corrigir');
    if (!box) return;
    let html = '';
    if (corrigindo && pf) {
      if (corrigindo === 'abertura:') html = typeof DNAVisao !== 'undefined' ? DNAVisao.corrigirAbertura() : '';
      else { const i = ctx ? pf.vazamentos.findIndex(v => v.k === corrigindo) : -1; if (i >= 0) html = corrigirHTML(pf.vazamentos[i], i); }
    }
    box.innerHTML = html;
    box.hidden = !html;
    $('sec-visao').classList.toggle('corrigindo', !!html);   // a área toma o lugar da lista, sem rolar até ela
  }
  // Os botões da Visão geral abrem a área e levam até ela
  function corrigir(k) {
    corrigindo = k;
    renderCorrigir();
    const box = $('dna-corrigir');
    if (!box.hidden) scrollTo(0, 0);
  }
  let ctx = null; // o que a lista e o detalhe precisam, montado em render()
  function renderPontos() {
    const lista = $('dp-vaz');
    if (!lista || !ctx) return;
    $('dna-plano').classList.toggle('lendo', !!aberto);   // ponto aberto usa a largura toda
    lista.innerHTML = pf.vazamentos.slice(0, 6).map((v, j) => itemHTML(v, j, ctx.foco)).join('');
  }

  // Evolução do foco, com as amostras e sem afirmar o que o acaso explica
  function progHTML(prog, vf, inicio) {
    const nome = `<b>${esc(vf.nome.toLowerCase())}</b>`;
    const desde = dataCurta(inicio);
    if (prog.nDepois < 5 || prog.antes == null || prog.nAntes < 5) {
      return `<p class="dp-prog">Você começou a estudar ${nome} em ${desde}. A comparação aparece depois de 5 partidas novas (${prog.nDepois} até agora): com menos que isso, a diferença ainda pode ser acaso.</p>`;
    }
    const num = `${dec(prog.antes)} por partida nas ${prog.nAntes} partidas antes, ${dec(prog.depois)} nas ${prog.nDepois} depois (contado por lance, para partidas longas e curtas pesarem igual)`;
    if (prog.sinal < 0) return `<p class="dp-prog dp-prog-bom">Desde ${desde}, quando começou a estudar ${nome}, esse erro <b>caiu</b>: ${num}.</p>`;
    if (prog.sinal > 0) return `<p class="dp-prog">Desde ${desde}, ${nome} apareceu <b>mais</b>: ${num}. Vale rever os exemplos e o hábito acima.</p>`;
    return `<p class="dp-prog">Desde ${desde}, quando começou a estudar ${nome}: ${num}. Ainda não dá para dizer que mudou; mais partidas deixam a comparação firme.</p>`;
  }

  function render() {
    const box = $('dna-plano');
    if (!box || typeof DNATreino === 'undefined') return;
    montar(box);
    renderCorrigir();
    if (typeof DNAVisao !== 'undefined') DNAVisao.render();
  }
  function montar(box) {
    const ps = partidas();
    pf = DNATreino.perfil(ps, exemplo() ? { descartados: foraEx } : undefined);
    if (!ps.length) { box.hidden = true; ctx = null; return; }
    box.hidden = false;
    const topo = `<header class="dp-topo"><h2>Onde você mais perde</h2>
      <p>Os erros que mais custam nas suas partidas, do pior para o menor. Toque em um para ver o exemplo e como corrigir.</p></header>${exemplo() ? '<p class="dp-ex-pro">No exemplo, tudo aberto. Na sua conta grátis, o ponto nº 1 fica aberto; os marcados com <span class="tab-pro" role="img" aria-label="Pro"></span> são do <a href="/gambyte-premium">Gambyte Pro</a>.</p>' : ''}`;
    if (pf.n < MIN) {
      const f = MIN - pf.n;
      box.innerHTML = `${topo}<p class="dp-falta">O plano aparece com ${MIN} partidas analisadas com o diagnóstico novo. ${f === 1 ? 'Falta 1' : 'Faltam ' + f}.${typeof DNASync !== 'undefined' ? ' As suas partidas mais recentes das contas vinculadas são reanalisadas sozinhas.' : ''}</p>`;
      ctx = null; return;
    }
    const livre = liberado();
    const foco = DNATreino.foco(pf);
    if (aberto !== '' && !pf.vazamentos.slice(0, 6).some(v => v.k === aberto)) aberto = pf.vazamentos[0] ? pf.vazamentos[0].k : '';
    const fila = DNATreino.fila(pf, foco && foco.k);
    const idsPorK = {};
    fila.todas.forEach(d => { const k = DNATreino.chaveVaz(d.t[0], d.t[1]); (idsPorK[k] = idsPorK[k] || []).push(d.id); });
    ctx = { livre, foco, idsPorK };
    const quando = pf.quando.slice(0, 2).map(q => { const g = B() && B().D['ctx.' + q.k]; const l = g && g.ler[0]; return `<li>Você erra <b>${dec(q.vezes)} vezes mais</b> por lance ${esc(q.texto)}${l ? `. Guia: <a href="${linkGuia(l, 'ctx.' + q.k)}">${esc(B().titulo(l))}</a>` : ''}.</li>`; }).join('');
    const fortes = pf.fortes.filter(f => f.k !== 'tatica' || !pf.vazamentos.slice(0, 3).some(v => v.k === 'perdido')).map(f => `<li>${esc(f.texto)}</li>`).join('');
    const est = DNATreino.estado(pf);
    const estTxt = [est.seq >= 2 ? `<b>${est.seq} dias seguidos</b> treinando` : '', est.rev ? `nas posições que voltaram, ${est.revOk} de ${est.rev} certas de primeira` : ''].filter(Boolean).join(' · ');
    box.innerHTML = `${topo}
      <p class="dp-base">Base: ${ps.length > pf.n ? `as ${pf.n} partidas mais recentes com diagnóstico, das ${ps.length} do seu DNA` : `${pf.n} partidas`} (de ${dataCurta(pf.desde)} até hoje). A porcentagem é a parte da chance de vitória que você deixou escapar por causa de cada erro.</p>
      <ol class="dp-vaz" id="dp-vaz" aria-label="Seus pontos, do que mais custa para o que menos custa"></ol>
      ${irTreinoHTML(foco, estTxt)}
      ${quando || fortes ? `<div class="dp-extra">${quando ? `<div><h3>Quando acontece</h3><ul>${quando}</ul></div>` : ''}${fortes ? `<div><h3>O que já funciona</h3><ul>${fortes}</ul></div>` : ''}</div>` : ''}`;
    renderPontos();
    // os Puzzles usam as mesmas partidas (as das contas vinculadas)
    if (!exemplo()) { try { localStorage.setItem('gambyte_treino_ctx_v1', JSON.stringify({ sites: PlayerDNA.sitesAtivos() || [], nomes: PlayerDNA.meusNomes() })); } catch (e) { /* ok */ } }
  }
  // Atalho para o treino nos Puzzles, com quantas posições há hoje
  function irTreinoHTML(foco, estTxt) {
    const h = hojeLista();
    if (!h.total) return '';
    const vf = foco && pf.vazamentos.find(v => v.k === foco.k);
    const qtd = h.lista.length ? `${h.lista.length === 1 ? '1 posição' : h.lista.length + ' posições'} para hoje` : (h.feitos ? 'treino de hoje feito' : 'nada para hoje');
    return `<a class="dp-irpz" href="${linkTreino(foco && foco.k)}">
      <span class="dp-irpz-txt"><b>Treine com as suas posições</b><small>Os lances em que você errou viram exercício, nos Puzzles · ${qtd}${vf ? ' · foco: ' + esc(vf.nome.toLowerCase()) : ''}${estTxt ? ' · ' + estTxt : ''}</small></span>
      <span class="dp-irpz-bt">Abrir nos Puzzles <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></span></a>`;
  }

  // Próxima posição do treino de hoje
  function hojeLista() {
    const foco = DNATreino.foco(pf);
    const f = DNATreino.fila(pf, foco && foco.k);
    const ex = exemplo();
    const feitos = ex ? 0 : DNATreino.feitosHoje();
    const limite = liberado() ? NOVAS_PRO : NOVAS_GRATIS;
    const resta = Math.max(0, limite - feitos);
    const lista = (ex ? f.todas : f.vencidas.concat(f.novas)).slice(0, resta);
    return { lista, feitos, limite, total: f.todas.length };
  }
  function init() {
    const box = $('dna-plano');
    if (!box) return;
    box.addEventListener('click', e => {
      const n = e.target.closest('[data-nao]');
      if (n) {
        if (!exemplo()) DNATreino.descartar(n.dataset.nao); else foraEx.add(n.dataset.nao);
        render();
        return;
      }
      const v = e.target.closest('[data-vaz]');
      if (v) {
        aberto = aberto === v.dataset.vaz ? '' : v.dataset.vaz;
        renderPontos();
        // a linha aberta fica no alto da tela (o detalhe é longo)
        const li = aberto && box.querySelector(`[data-vaz="${aberto}"]`);
        if (li && li.getBoundingClientRect().top < 0) li.scrollIntoView({ block: 'start' });
        return;
      }
    });
    const cor = $('dna-corrigir');
    if (cor) cor.addEventListener('click', e => {
      if (e.target.closest('[data-fechar-corrigir]')) {
        corrigindo = ''; renderCorrigir();
        scrollTo(0, 0);
      } else if (e.target.closest('[data-ver-diag]')) {
        aberto = corrigindo; renderPontos();
        DNAHub.ir('erros', `[data-vaz="${aberto}"]`);
      }
    });
    const atualizar = () => { try { render(); } catch (e) { console.warn('[Plano]', e); } };
    if (typeof AuthSystem !== 'undefined' && AuthSystem.onChange) AuthSystem.onChange(atualizar);
    window.addEventListener('dna:nomes', atualizar);
    let t = 0;
    if (typeof DNASync !== 'undefined' && DNASync.onChange) DNASync.onChange(e => { if (e && e.nova) { clearTimeout(t); t = setTimeout(atualizar, 1500); } });
    atualizar();
  }
  // dados: o que a Visão geral resume (ctx null = poucas partidas com diagnóstico)
  return { init, render, corrigir, cabCorrigir, miniTab, linkGuia, linkTreino, puzzlesDe, doTema, hojeLista, exemplo, MIN, dados: () => ({ pf, ctx }) };
})();
DNAPlano.init();
