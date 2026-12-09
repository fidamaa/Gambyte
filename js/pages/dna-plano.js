/* Página /dna: o diagnóstico e o plano de evolução (js/modules/dna-treino.js),
   na Visão geral, logo abaixo do resumo.
   Os vazamentos da pessoa em ordem de custo, numa lista que abre no lugar:
   o nº 1 já vem aberto. Cada ponto separa o erro observado, as causas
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
  const dataCurta = ts => new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  let pf = null, aberto; // aberto: undefined = o nº 1; "" = nenhum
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
      <span class="dp-ex-links"><a href="/?fen=${encodeURIComponent(d.f)}">Abrir a posição no tabuleiro</a>
      <button type="button" class="dp-nao" data-nao="${esc(d.id)}" title="Tira este lance dos exemplos, do treino e da conta">Não foi isso</button></span></figcaption></figure>`;
  }
  // Cada ponto: a linha com os números e, aberto, o plano embaixo dela
  function itemHTML(v, i, foco) {
    const sel = aberto === v.k;
    return `<li class="dp-v${sel ? ' aberta' : ''}${i === 0 ? ' dp-prio' : ''}${foco && foco.k === v.k ? ' foco' : ''}">
      <button type="button" class="dp-v-cab" data-vaz="${v.k}" aria-expanded="${sel}" aria-controls="dp-det-${v.k}">
        <span class="dp-n">${i + 1}</span>
        <span class="dp-v-nome"><b>${esc(v.nome)}</b><small>${i === 0 ? '<em class="dp-prio-rot">O que mais custa</em> · ' : ''}${dec(v.porPartida)} por partida · em ${v.jogos} de ${pf.n} ${tendTxt(v)}</small></span>
        <span class="dp-v-parte" title="Parte do que você deixa escapar"><i style="width:${Math.max(4, Math.round(v.parte / pf.vazamentos[0].parte * 100))}%"></i><em>${pctTxt(v.parte)}</em></span>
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
  function exerciciosHTML(diag, v, ids) {
    const T = (B() || {}).TEMAS || {}, out = [];
    diag.treinar.forEach(t => {
      if (t === 'posicoes') { if (ids.length) out.push(`<a class="dna-btn dna-btn-sec" href="${linkTreino(v.k)}">Suas posições (${ids.length})</a>`); }
      else if (t === 'aberturas') out.push('<a class="dna-btn dna-btn-sec" href="/aberturas">Treino de aberturas</a>');
      else if (T[t]) out.push(`<a class="dna-btn dna-btn-sec" href="/puzzles?tema=${t}">Puzzles: ${esc(T[t].toLowerCase())}</a>`);
    });
    return out.slice(0, 4).join('');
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
    const prog = foco && foco.k === v.k && foco.desde ? DNATreino.progresso(pf, foco) : null;
    return `<div class="dp-progp"><h4>Seu progresso neste ponto</h4><p>${tend}${treino}</p>${prog ? progHTML(prog, v, foco) : ''}</div>`;
  }
  function detalheHTML(v, i, livre, foco, idsPorK) {
    const bloqueado = !livre && i > 0;
    const ids = idsPorK[v.k] || [];
    const sub1 = (v.sub[0] || [])[0];
    const diag = B() ? B().de(v.k, sub1) : { observado: '', causas: [], habilidade: '', ler: v.guia ? [v.guia] : [], treinar: [] };
    const aprender = diag.ler[0] ? `<a class="dna-btn" href="${linkGuia(diag.ler[0], v.k)}">Aprender a corrigir esse problema</a>` : '';
    const leiaTb = diag.ler.slice(1, 4).map(l => `<a href="${linkGuia(l, v.k)}">${esc(B() ? B().titulo(l) : l)}</a>`).join(' · ');
    const observado = `<p class="dp-obs"><b>O erro</b>${esc(diag.observado)}</p>${subsTxt(v)}`;
    if (bloqueado) {
      // o erro, um exemplo em texto (mostra que o diagnóstico é das partidas dela) e o guia, que é grátis
      const ex = DNATreino.exemplos(pf, v.k, 1)[0];
      return `${observado}${ex ? `<p class="dp-amostra"><span class="dp-ex-rot">${ex.adv ? 'contra ' + esc(ex.adv) : 'numa partida sua'}, lance ${Math.floor(ex.p / 2) + 1}</span>${esc(ex.texto)}</p>` : ''}
        <div class="dp-acoes">${aprender}</div>
        <p class="dp-trava">${ex ? 'Os outros exemplos' : 'Os exemplos das suas partidas'}, a causa provável, o hábito e o treino deste ponto são do <a href="/gambyte-premium">Gambyte Pro</a>. O ponto nº 1, o que mais custa, fica aberto para todos.</p>`;
    }
    const exs = DNATreino.exemplos(pf, v.k, 3);
    const ev = evidencias(v);
    return `${observado}
      ${exs.length ? `<div class="dp-exs">${exemploHTML(exs[0])}${exs.length > 1 ? `<details class="dp-mais"><summary>Mais ${exs.length - 1} ${exs.length > 2 ? 'exemplos' : 'exemplo'} das suas partidas</summary><div class="dp-exs">${exs.slice(1).map(exemploHTML).join('')}</div></details>` : ''}</div><p class="dp-leg"><i class="dp-leg-u"></i>o seu lance <i class="dp-leg-m"></i>o melhor</p>` : ''}
      <div class="dp-porque">
        <div><h4>Causa provável</h4>${ev.length ? `<ul class="dp-ev">${ev.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
          <p class="dp-hip">O motor vê o lance, não o que você pensou. Costuma ser uma destas:</p><ul>${diag.causas.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>
        <div><h4>A habilidade</h4><p>${esc(diag.habilidade)}</p>
          <p class="dp-habito"><b>O hábito que resolve</b>${esc(v.habito)}</p></div>
      </div>
      <div class="dp-acoes">${aprender}${exerciciosHTML(diag, v, ids)}</div>
      ${leiaTb ? `<p class="dp-leia">Na Biblioteca, também: ${leiaTb}</p>` : ''}
      ${progPonto(v, ids, foco)}`;
  }
  let ctx = null; // o que a lista e o detalhe precisam, montado em render()
  function renderPontos() {
    const lista = $('dp-vaz');
    if (!lista || !ctx) return;
    lista.innerHTML = pf.vazamentos.slice(0, 6).map((v, j) => itemHTML(v, j, ctx.foco)).join('');
  }

  // Evolução do foco, com as amostras e sem afirmar o que o acaso explica
  function progHTML(prog, vf, foco) {
    const nome = `<b>${esc(vf.nome.toLowerCase())}</b>`;
    const desde = dataCurta(foco.desde);
    if (prog.nDepois < 5 || prog.antes == null || prog.nAntes < 5) {
      return `<p class="dp-prog">Treinando ${nome} desde ${desde}. A comparação aparece depois de 5 partidas novas (${prog.nDepois} até agora): com menos que isso, a diferença ainda pode ser acaso.</p>`;
    }
    const num = `${dec(prog.antes)} por partida nas ${prog.nAntes} partidas antes, ${dec(prog.depois)} nas ${prog.nDepois} depois (contado por lance, para partidas longas e curtas pesarem igual)`;
    if (prog.sinal < 0) return `<p class="dp-prog dp-prog-bom">Desde ${desde}, quando começou a treinar ${nome}, esse erro <b>caiu</b>: ${num}.</p>`;
    if (prog.sinal > 0) return `<p class="dp-prog">Desde ${desde}, ${nome} apareceu <b>mais</b>: ${num}. Vale rever os exemplos e o hábito acima.</p>`;
    return `<p class="dp-prog">Desde ${desde}, treinando ${nome}: ${num}. Ainda não dá para dizer que mudou; mais partidas deixam a comparação firme.</p>`;
  }

  function render() {
    const box = $('dna-plano');
    if (!box || typeof DNATreino === 'undefined') return;
    const ps = partidas();
    pf = DNATreino.perfil(ps, exemplo() ? { descartados: foraEx } : undefined);
    if (!ps.length) { box.hidden = true; return; }
    box.hidden = false;
    const topo = `<header class="dp-topo"><h2>Diagnóstico e plano</h2>
      <p>Cada erro das suas partidas foi conferido no tabuleiro: o que aconteceu, em que fase e com quanto tempo no relógio. Aqui estão os que mais custam, em ordem, cada um com o caminho para corrigir.</p></header>`;
    if (pf.n < MIN) {
      const f = MIN - pf.n;
      box.innerHTML = `${topo}<p class="dp-falta">O plano aparece com ${MIN} partidas analisadas com o diagnóstico novo. ${f === 1 ? 'Falta 1' : 'Faltam ' + f}.${typeof DNASync !== 'undefined' ? ' As suas partidas mais recentes das contas vinculadas são reanalisadas sozinhas.' : ''}</p>`;
      return;
    }
    const livre = liberado();
    const foco = DNATreino.foco(pf);
    if (aberto === undefined || (aberto && !pf.vazamentos.slice(0, 6).some(v => v.k === aberto))) aberto = pf.vazamentos[0] ? pf.vazamentos[0].k : null;
    const fila = DNATreino.fila(pf, foco && foco.k);
    const idsPorK = {};
    fila.todas.forEach(d => { const k = DNATreino.chaveVaz(d.t[0], d.t[1]); (idsPorK[k] = idsPorK[k] || []).push(d.id); });
    ctx = { livre, foco, idsPorK };
    const quando = pf.quando.slice(0, 2).map(q => { const g = B() && B().D['ctx.' + q.k]; const l = g && g.ler[0]; return `<li>Você erra <b>${dec(q.vezes)} vezes mais</b> por lance ${esc(q.texto)}${l ? `. Guia: <a href="${linkGuia(l, 'ctx.' + q.k)}">${esc(B().titulo(l))}</a>` : ''}.</li>`; }).join('');
    const fortes = pf.fortes.map(f => `<li>${esc(f.texto)}</li>`).join('');
    const est = DNATreino.estado(pf);
    const estTxt = [est.seq >= 2 ? `<b>${est.seq} dias seguidos</b> treinando` : '', est.rev ? `nas posições que voltaram, ${est.revOk} de ${est.rev} certas de primeira` : ''].filter(Boolean).join(' · ');
    box.innerHTML = `${topo}
      <p class="dp-base">Base: ${pf.n} partidas, de ${dataCurta(pf.desde)} até hoje. A barra mostra quanto de cada erro pesa no total do que você deixou escapar.</p>
      ${irTreinoHTML(foco, estTxt)}
      <ol class="dp-vaz" id="dp-vaz" aria-label="Seus pontos, do que mais custa para o que menos custa"></ol>
      ${quando || fortes ? `<div class="dp-extra">${quando ? `<div><h3>Quando acontece</h3><ul>${quando}</ul></div>` : ''}${fortes ? `<div><h3>O que já funciona</h3><ul>${fortes}</ul></div>` : ''}</div>` : ''}
`;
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
    const atualizar = () => { try { render(); } catch (e) { console.warn('[Plano]', e); } };
    if (typeof AuthSystem !== 'undefined' && AuthSystem.onChange) AuthSystem.onChange(atualizar);
    window.addEventListener('dna:nomes', atualizar);
    let t = 0;
    if (typeof DNASync !== 'undefined' && DNASync.onChange) DNASync.onChange(e => { if (e && e.nova) { clearTimeout(t); t = setTimeout(atualizar, 1500); } });
    atualizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { render };
})();
