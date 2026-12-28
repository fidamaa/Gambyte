/* Página /dna, seção Seus erros: o diagnóstico e o plano de evolução
   (js/modules/dna-treino.js). O alto da página (js/pages/dna-visao.js) mostra
   só o essencial dele e abre aqui o ponto escolhido (abrir).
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
  let pf = null, aberto = (history.state && history.state.vaz) || '';   // ponto aberto; volta com o F5 e com o voltar do navegador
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
  function exemploHTML(d, i) {
    const quem = d.adv ? `contra ${esc(d.adv)}` : 'numa partida sua';
    const lance = Math.floor(d.p / 2) + 1;
    return `<figure class="dp-ex"${i ? ' hidden' : ''}>${miniTab(d)}<figcaption>
      <span class="dp-ex-rot">${quem}, lance ${lance}${d.x && d.x[2] === 'pouco' ? ' · com pouco tempo' : ''}</span>
      <p>${esc(d.texto)}</p>
      <span class="dp-ex-links"><a href="/?fen=${encodeURIComponent(d.f)}">Abrir a posição no tabuleiro</a>
      <button type="button" class="dp-nao" data-nao="${esc(d.id)}" title="Tira este lance dos exemplos, do treino e da conta">Não foi esse o erro</button></span></figcaption></figure>`;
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
  const trecho = r => (typeof GuiasDicas !== 'undefined' && GuiasDicas.t[r]) || {};
  const temAula = r => typeof GuiasDicas !== 'undefined' && GuiasDicas.aulas.includes(r.split('#')[0]);
  // O caminho, em ordem: ler, ver, treinar. Os puzzles do tema são o botão principal.
  function passosHTML(diag, v, ids, pz) {
    const g = diag.ler[0], T = l => esc(B().titulo(l)), out = [], temPos = diag.treinar.includes('posicoes') && ids.length;
    const passo = (b, s, bts) => out.push(`<li><span><b>${b}</b><small>${s}</small></span>${bts}</li>`);
    const bt = (href, txt, sec) => `<a class="dna-btn${sec ? ' dna-btn-sec' : ''}" href="${href}">${txt}</a>`;
    if (g) passo('Leia o guia', T(g), bt(linkGuia(g, v.k), 'Ler o guia', pz || temPos));
    const aulas = [...new Set(diag.ler.filter(temAula).map(r => r.split('#')[0]))].slice(0, 2);
    if (aulas.length) passo('Veja a aulinha', `${aulas.map(T).join(' · ')}, no tabuleiro`, aulas.map(s => bt('/aprender/aula-' + s, aulas.length > 1 ? T(s) : 'Ver a aulinha', 1)).join(''));
    if (pz) passo(`Faça ${pz.txt} por dia`, 'Na sua dificuldade', bt(pz.href, 'Fazer os puzzles'));
    if (diag.treinar.includes('aberturas')) passo('Pratique a abertura', 'As linhas do seu repertório, lance a lance', bt('/aberturas', 'Treinar aberturas', 1));
    if (temPos) passo('Treine com as suas posições', `${ids.length === 1 ? '1 lance seu' : ids.length + ' lances seus'} com este erro, até ${ctx.livre ? NOVAS_PRO : NOVAS_GRATIS} por dia`, bt(linkTreino(v.k), 'Treinar', pz));
    return `<ol>${out.join('')}</ol>`;
  }
  // A rotina do guia principal (a lista numerada dele ou o quadro de dica) e os outros guias
  function rotinaHTML(g) {
    const t = g ? trecho(g) : {};
    const r = t.p ? `<ol class="dc-lista">${t.p.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : t.d ? `<p class="dc-dica"><b>${esc(t.d[0])}.</b> ${esc(t.d[1])}</p>` : '';
    return r && `<h5>O que conferir, passo a passo</h5>${r}`;
  }
  function outrosHTML(ler, v) {
    const l = ler.slice(1, 5).map(r => `<a href="${linkGuia(r, v.k)}">${esc(B().titulo(r))}</a>`);
    return l.length ? `<p class="dp-tambem">Também ajudam: ${l.join(', ')}.</p>` : '';
  }
  // Progresso de cada ponto: a tendência (com o teste do acaso) e as posições dele no treino
  function progPonto(v, ids) {
    const t = v.tend;
    let tend;
    if (!t) tend = `A tendência aparece com 16 partidas no plano (agora são ${pf.n}).`;
    else {
      const num = `${dec(t.antes)} por partida nas ${t.nA} mais antigas, ${dec(t.depois)} nas ${t.nD} mais recentes`;
      tend = t.sinal < 0 ? `Está <b>diminuindo</b>: ${num}.` : t.sinal > 0 ? `Está <b>aumentando</b>: ${num}.` : `Sem mudança clara ainda: ${num}. A diferença ainda pode ser acaso.`;
    }
    const cx = (DNATreino.lerT().cx) || {};
    const vistas = ids.filter(id => cx[id]).length, fixadas = ids.filter(id => cx[id] && cx[id][0] >= 3).length;
    const treino = vistas ? ` No treino: ${ids.length === 1 ? '1 posição sua' : ids.length + ' posições suas'}, ${vistas} já ${vistas === 1 ? 'vista' : 'vistas'}, ${fixadas} ${fixadas === 1 ? 'aprendida' : 'aprendidas'} (você acertou de novo depois de 3 dias ou mais).` : '';
    // desde que começou a treinar este ponto: o antes e depois, com as amostras
    const desde = exemplo() ? 0 : DNATreino.inicioEstudo(v.k, ids);
    const prog = desde ? DNATreino.progresso(pf, { k: v.k, desde }) : null;
    const semEstudo = exemplo() ? '' : '<p class="dp-prog">Leia o guia até o fim ou treine uma posição, e o DNA passa a comparar esse erro antes e depois do estudo.</p>';
    return `<div class="dp-progp">${prog ? progHTML(prog, v, desde) : ''}<p>${tend}${treino}</p>${prog ? '' : semEstudo}</div>`;
  }
  function detalheHTML(v, i, livre, foco, idsPorK) {
    const bloqueado = !livre && i > 0, pz = bloqueado ? null : puzzlesDe(v);
    const ids = idsPorK[v.k] || [];
    const sub1 = (v.sub[0] || [])[0];
    const diag = B() ? B().de(v.k, sub1) : { observado: '', causas: [], habilidade: '', ler: v.guia ? [v.guia] : [], treinar: [] };
    const aprender = diag.ler[0] ? `<a class="dna-btn" href="${linkGuia(diag.ler[0], v.k)}">Aprender a corrigir</a>` : '';
    const observado = `<h4 class="dp-obs-t">O erro</h4><p class="dp-obs">${esc(diag.observado)}</p>${subsTxt(v)}`;
    const mais = corpo => `<details class="dp-mais"><summary>Ver mais</summary><div>${corpo}</div></details>`;
    if (bloqueado) {
      // a solução grátis é o guia; um exemplo em texto mostra que o diagnóstico é das partidas dela
      const ex = DNATreino.exemplos(pf, v.k, 1)[0];
      return `<div class="dp-grade dp-grade-trava"><div class="dp-sec dp-g-sol"><h4>Como corrigir</h4><p>${esc(diag.observado)}</p><div class="dp-acoes">${aprender}</div>
        <p class="dp-trava">${ex ? 'Os outros exemplos' : 'Os exemplos das suas partidas'}, a causa provável, o hábito e o treino deste ponto são do <a href="/gambyte-premium">Gambyte Pro</a>. O ponto nº 1, o que mais custa, fica aberto para todos.</p></div>
        ${ex ? `<div class="dp-sec dp-g-ex"><h4>Exemplo da sua partida</h4><p class="dp-amostra"><span class="dp-ex-rot">${ex.adv ? 'contra ' + esc(ex.adv) : 'numa partida sua'}, lance ${Math.floor(ex.p / 2) + 1}</span><br>${esc(ex.texto)}</p></div>` : ''}
        ${mais(observado + outrosHTML(diag.ler, v))}</div>`;
    }
    const exs = DNATreino.exemplos(pf, v.k, 3);
    const ev = evidencias(v);
    const [c1, ...cOutras] = diag.causas;
    const temPos = diag.treinar.includes('posicoes') && ids.length;
    const bt = (href, txt, sec) => `<a class="dna-btn${sec ? ' dna-btn-sec' : ''}" href="${href}">${txt}</a>`;
    const treinar = (pz ? bt(pz.href, 'Treinar: ' + pz.txt) : '') + (temPos ? bt(linkTreino(v.k), 'Treinar as suas posições', pz) : '')
      || (diag.treinar.includes('aberturas') ? bt('/aberturas', 'Treinar aberturas') : aprender);
    const aula = diag.ler.filter(temAula).map(r => r.split('#')[0])[0];
    const guia = diag.ler[0] ? `<div class="dp-sec dp-g-guia"><h4>Para aprender</h4><div class="dp-acoes">${bt(linkGuia(diag.ler[0], v.k), 'Ler o guia: ' + esc(B().titulo(diag.ler[0])), 1)}${aula ? bt('/aprender/aula-' + aula, 'Ver a aulinha', 1) : ''}</div></div>` : '';
    return `<div class="dp-grade">
      <div class="dp-sec dp-g-sol"><h4>Como corrigir</h4><p class="dp-habito">${esc(v.habito)}</p><div class="dp-acoes">${treinar}</div></div>
      ${exs.length ? `<div class="dp-sec dp-g-ex"><h4>Exemplo da sua partida</h4><div class="dp-exs">${exs.map(exemploHTML).join('')}</div><p class="dp-leg"><i class="dp-leg-u"></i>o seu lance <i class="dp-leg-m"></i>o melhor</p>${exs.length > 1 ? `<button type="button" class="dp-nao dp-outro" data-outro="0">Ver outro exemplo (1 de ${exs.length})</button>` : ''}</div>` : ''}
      ${guia}
      ${mais(`<div class="dp-sec">${observado}</div>
      ${c1 ? `<div class="dp-sec dp-g-causa"><h4>O que pode estar causando isso?</h4>${ev.length ? `<ul class="dp-ev">${ev.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
        <p class="dp-c1"><b>Causa mais comum neste tipo de erro:</b> ${esc(c1)}</p>
        ${cOutras.length ? `<h5>Outras causas possíveis</h5><ul class="dp-causas">${cOutras.map(c => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
        <p class="dp-hip">É um palpite: o motor vê o lance, não o que você pensou.</p></div>` : ''}
      <div class="dp-sec">${rotinaHTML(diag.ler[0])}<div class="dc-via">${passosHTML(diag, v, ids, pz)}</div>${outrosHTML(diag.ler, v)}</div>
      <div class="dp-sec"><h4>Seu progresso neste ponto</h4>${progPonto(v, ids)}</div>`)}</div>`;
  }
  /* Dose diária de puzzles do tema que treina este erro (o banco tem 11 temas e
     escolhe a dificuldade pelo rating de puzzles da pessoa). */
  const DOSE = 5;
  const PZ_DE = { mate: 'de mate', garfo: 'de garfo', cravada: 'de cravada', espeto: 'de espeto', descoberto: 'de ataque descoberto', pecasolta: 'de peça solta', desvio: 'de desvio', sacrificio: 'de sacrifício', promocao: 'de promoção', final: 'de finais', abertura: 'de abertura' };
  const doTema = t => ({ href: '/puzzles?tema=' + t, txt: `${DOSE} puzzles ${PZ_DE[t]}`, nome: B().TEMAS[t] });
  function puzzlesDe(v) {
    if (!B()) return null;
    // o tema do subtipo mais comum que tem um (garfo, cravada, mate...); sem nenhum, o da causa
    const tema = l => (l || []).find(x => PZ_DE[x]), D = B().D;
    const t = v.sub.map(([s]) => tema((D[v.k + '.' + s] || {}).treinar)).find(Boolean) || tema(D[v.k] && D[v.k].treinar);
    return PZ_DE[t] ? doTema(t) : null;
  }
  // O alto da página abre aqui o problema escolhido
  function abrir(k) {
    aberto = k; renderPontos();
    DNAHub.ir('erros', `[data-vaz="${k}"]`);
    DNAHub.estado({ vaz: k });
    if (!k) $('dna-plano').closest('.sec-dentro').scrollTop = 0;   // a lista toda começa no principal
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
    if (typeof DNAVisao !== 'undefined') DNAVisao.render();
  }
  function montar(box) {
    const ps = partidas();
    pf = DNATreino.perfil(ps, exemplo() ? { descartados: foraEx } : undefined);
    if (!ps.length) { box.hidden = true; ctx = null; return; }
    box.hidden = false;
    const topo = `<header class="dp-topo"><p>Os erros que mais custam, do pior para o menor. Toque em um para ver um exemplo seu e como corrigir.</p></header>${exemplo() ? '<p class="dp-ex-pro">No exemplo, tudo aberto. Na sua conta grátis, o ponto nº 1 fica aberto; os marcados com <span class="tab-pro" role="img" aria-label="Pro"></span> são do <a href="/gambyte-premium">Gambyte Pro</a>.</p>' : ''}`;
    if (pf.n < MIN) {
      const f = MIN - pf.n;
      box.innerHTML = `${topo}<p class="dp-falta">Os seus erros aparecem aqui com ${MIN} partidas analisadas. ${f === 1 ? 'Falta 1' : 'Faltam ' + f}.${ps.length > pf.n ? ' Algumas das suas são de antes deste diagnóstico: o Gambyte analisa de novo as mais recentes, sozinho.' : ''}</p>`;
      ctx = null; return;
    }
    const livre = liberado();
    const foco = DNATreino.foco(pf);
    if (!pf.vazamentos.slice(0, 6).some(v => v.k === aberto)) aberto = '';
    const fila = DNATreino.fila(pf, foco && foco.k);
    const idsPorK = {};
    fila.todas.forEach(d => { const k = DNATreino.chaveVaz(d.t[0], d.t[1]); (idsPorK[k] = idsPorK[k] || []).push(d.id); });
    ctx = { livre, foco, idsPorK };
    const mom = DNAVisao.momento(pf);
    const quando = pf.quando.slice(0, 2).filter(q => q !== mom).map(q => { const g = B() && B().D['ctx.' + q.k]; const l = g && g.ler[0]; return `<li>Você erra <b>${dec(q.vezes)} vezes mais</b> por lance ${esc(q.texto)}${l ? `. Guia: <a href="${linkGuia(l, 'ctx.' + q.k)}">${esc(B().titulo(l))}</a>` : ''}.</li>`; }).join('') + gravesHTML();
    // "O que já vai bem" não some quando os dados mudam: sem um ponto forte, a tela diz isso
    const fortes = (fortesDe(pf).map(f => `<li>${esc(f.texto)}</li>`).join('') + treinoTxt()) ||
      `<li>${pf.n < 10 ? 'Ainda há poucas partidas em cada fase do jogo para apontar um ponto forte.' : 'Suas notas estão parecidas, sem uma que se destaque.'}</li>`;
    box.innerHTML = `${topo}
      <p class="dp-base">${ps.length > pf.n ? `Seu DNA tem ${ps.length} partidas; esta conta usa as ${pf.n} mais recentes` : `Conta das suas ${pf.n} partidas`}, de ${dataCurta(pf.desde)} até hoje. A porcentagem é quanto de tudo o que você deixou escapar veio daquele erro.</p>
      <ol class="dp-vaz" id="dp-vaz" aria-label="Seus pontos, do que mais custa para o que menos custa"></ol>
      ${DNAVisao.momentoHTML(pf)}
      ${quando || fortes ? `<div class="dp-extra">${quando ? `<div><h3>Quando acontece</h3><ul>${quando}</ul></div>` : ''}${fortes ? `<div><h3>O que já vai bem</h3><ul>${fortes}</ul></div>` : ''}</div>` : ''}`;
    if (window.DNACelular?.vale()) box.append(...box.querySelectorAll('.dp-base,.dp-ex-pro'));   // na folha do celular, a lista vem primeiro e as notas, no fim
    renderPontos();
    // os Puzzles usam as mesmas partidas (as das contas vinculadas)
    if (!exemplo()) { try { localStorage.setItem('gambyte_treino_ctx_v1', JSON.stringify({ sites: PlayerDNA.sitesAtivos() || [], nomes: PlayerDNA.meusNomes() })); } catch (e) { /* ok */ } }
  }
  // "você acha os golpes" não aparece junto de "golpes que você não viu" entre os três piores
  const fortesDe = p => p.fortes.filter(f => f.k !== 'tatica' || !p.vazamentos.slice(0, 3).some(v => v.k === 'perdido'));
  // O treino com as posições dela: dias seguidos e acertos nas que voltaram
  function treinoTxt() {
    const e = exemplo() ? { seq: 0, rev: 0 } : DNATreino.estado(pf);
    return (e.seq >= 2 ? `<li><b>${e.seq} dias seguidos</b> treinando com as suas posições.</li>` : '') + (e.rev ? `<li>Nas suas posições que voltaram, você acertou ${e.revOk} de ${e.rev} de primeira.</li>` : '');
  }
  // Dois padrões que só aparecem somando partidas: erros graves na frente e no fim
  function gravesHTML() {
    const soma = c => partidas().reduce((s, p) => s + ((p.eu.pad && p.eu.pad[c]) || 0), 0), g = soma('graves');
    if (g < 4) return '';
    const vant = soma('vant') / g, fim = soma('fim') / g;
    return (vant >= .4 && !pf.quando.slice(0, 2).some(q => q.k === 'ganha') ? `<li><b>${pctTxt(vant)}</b> dos seus ${g} erros graves vieram com a posição a seu favor. Na frente, troque peças (não peões) e veja o que ele ameaça antes de cada lance.</li>` : '')
      + (fim >= .5 ? `<li><b>${pctTxt(fim)}</b> dos seus ${g} erros graves foram no último terço da partida, quando o relógio costuma apertar.</li>` : '');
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
      const o = e.target.closest('[data-outro]');
      if (o) {
        const exs = [...o.parentElement.querySelectorAll('.dp-ex')], i = (+o.dataset.outro + 1) % exs.length;
        exs.forEach((x, j) => { x.hidden = j !== i; });
        o.dataset.outro = i; o.textContent = `Ver outro exemplo (${i + 1} de ${exs.length})`;
        return;
      }
      const v = e.target.closest('[data-vaz]');
      if (!v) return;
      const k = v.dataset.vaz;
      aberto = aberto === k ? '' : k;
      DNAHub.noLugar(() => box.querySelector(`[data-vaz="${k}"]`), renderPontos);
      DNAHub.estado({ vaz: aberto });
    });
    const atualizar = () => { try { render(); } catch (e) { console.warn('[Plano]', e); } };
    if (typeof AuthSystem !== 'undefined' && AuthSystem.onChange) AuthSystem.onChange(atualizar);
    window.addEventListener('dna:nomes', atualizar);
    let t = 0;
    if (typeof DNASync !== 'undefined' && DNASync.onChange) DNASync.onChange(e => { if (e && e.nova) { clearTimeout(t); t = setTimeout(atualizar, 1500); } });
    atualizar();
  }
  // dados: o que o alto da página resume (ctx null = poucas partidas com diagnóstico)
  return { init, render, abrir, fortes: fortesDe, tendTxt, miniTab, linkGuia, linkTreino, puzzlesDe, doTema, hojeLista, exemplo, MIN, dados: () => ({ pf, ctx }) };
})();
DNAPlano.init();
