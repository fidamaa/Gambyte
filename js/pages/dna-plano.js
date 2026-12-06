/* Página /dna: o plano de treino personalizado (js/modules/dna-treino.js).
   Os vazamentos da pessoa em ordem de custo, cada um com exemplos das
   próprias partidas e o hábito que resolve. O treino com as posições em
   que ela errou (repetição espaçada) fica nos Puzzles, em "Suas posições"
   (js/pages/puzzles-posicoes.js): daqui saem os atalhos para lá.
   Grátis: o vazamento nº 1 inteiro e 3 posições por dia. Pro (e o DNA de
   exemplo): tudo. A aba Plano de treino tem a lista de pontos com o
   detalhe ao lado; a Visão geral recebe a prévia (#dna-previa). */
const DNAPlano = (() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MIN = 5;           // partidas com diagnóstico para montar o plano
  const NOVAS_GRATIS = 3;  // posições por dia sem o Pro
  const NOVAS_PRO = 10;
  const pctTxt = v => Math.round(v * 100) + '%';
  const dec = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  const dataCurta = ts => new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  let pf = null, aberto = null;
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
  // Lista de pontos (à esquerda) e o detalhe do ponto escolhido (à direita)
  function itemHTML(v, i, foco) {
    const sel = aberto === v.k;
    return `<li class="dp-v${sel ? ' aberta' : ''}${foco && foco.k === v.k ? ' foco' : ''}">
      <button type="button" class="dp-v-cab" data-vaz="${v.k}" aria-pressed="${sel}" aria-controls="dp-painel">
        <span class="dp-n">${i + 1}</span>
        <span class="dp-v-nome"><b>${esc(v.nome)}</b><small>${dec(v.porPartida)} por partida · em ${v.jogos} de ${pf.n} ${tendTxt(v)}</small></span>
        <span class="dp-v-parte"><i style="width:${Math.max(4, Math.round(v.parte / pf.vazamentos[0].parte * 100))}%"></i><em>${pctTxt(v.parte)}</em></span>
      </button></li>`;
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
    const cab = `<header class="dp-pcab"><span class="dp-n">${i + 1}</span><div><h3>${esc(v.nome)}</h3>
      <p>${pctTxt(v.parte)} do que você deixa escapar · ${dec(v.porPartida)} por partida · em ${v.jogos} de ${pf.n} partidas</p></div></header>`;
    if (bloqueado) {
      // um exemplo em texto mostra que o diagnóstico é das partidas dela
      const ex = DNATreino.exemplos(pf, v.k, 1)[0];
      return `${cab}${subsTxt(v)}${ex ? `<p class="dp-amostra"><span class="dp-ex-rot">${ex.adv ? 'contra ' + esc(ex.adv) : 'numa partida sua'}, lance ${Math.floor(ex.p / 2) + 1}</span>${esc(ex.texto)}</p>` : ''}<p class="dp-trava">${ex ? 'Os outros exemplos' : 'Os exemplos das suas partidas'}, o hábito que resolve e o treino deste ponto são do <a href="/gambyte-premium">Gambyte Pro</a>. O ponto nº 1, o que mais custa, fica aberto para todos.</p>`;
    }
    const exs = DNATreino.exemplos(pf, v.k, 3);
    return `${cab}
      <h4>O que acontece</h4>
      ${subsTxt(v)}
      ${exs.length ? `<div class="dp-exs">${exs.map(exemploHTML).join('')}</div><p class="dp-leg"><i class="dp-leg-u"></i>o seu lance <i class="dp-leg-m"></i>o melhor</p>` : ''}
      <h4>Como melhorar</h4>
      <p class="dp-habito"><b>O hábito que resolve</b>${esc(v.habito)}</p>
      <div class="dp-acoes">
        ${ids.length ? `<a class="dna-btn" href="${linkTreino(v.k)}">Treinar nos Puzzles com as suas posições (${ids.length})</a>` : ''}
        ${v.tema ? `<a class="dna-btn dna-btn-sec" href="/puzzles?tema=${v.tema}">Puzzles do tema</a>` : ''}
        ${v.guia ? `<a class="dp-guia" href="/aprender/${v.guia}">Ler o guia</a>` : ''}
      </div>
      ${progPonto(v, ids, foco)}`;
  }
  let ctx = null; // o que a lista e o detalhe precisam, montado em render()
  function renderPontos() {
    const md = $('dp-md');
    if (!md || !ctx) return;
    const vs = pf.vazamentos.slice(0, 6);
    const i = Math.max(0, vs.findIndex(v => v.k === aberto));
    md.querySelector('.dp-vaz').innerHTML = vs.map((v, j) => itemHTML(v, j, ctx.foco)).join('');
    $('dp-painel').innerHTML = vs[i] ? detalheHTML(vs[i], i, ctx.livre, ctx.foco, ctx.idsPorK) : '';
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
    if (!ps.length) { box.hidden = true; renderPrevia(); return; }
    box.hidden = false;
    const topo = `<header class="dp-topo"><h2>Seu plano de treino</h2>
      <p>Cada erro das suas partidas foi conferido no tabuleiro: o que aconteceu, em que fase e com quanto tempo no relógio. Aqui estão os que mais custam, em ordem.</p></header>`;
    if (pf.n < MIN) {
      const f = MIN - pf.n;
      renderPrevia();
      box.innerHTML = `${topo}<p class="dp-falta">O plano aparece com ${MIN} partidas analisadas com o diagnóstico novo. ${f === 1 ? 'Falta 1' : 'Faltam ' + f}.${typeof DNASync !== 'undefined' ? ' As suas partidas mais recentes das contas vinculadas são reanalisadas sozinhas.' : ''}</p>`;
      return;
    }
    const livre = liberado();
    const foco = DNATreino.foco(pf);
    if ((aberto == null || !pf.vazamentos.slice(0, 6).some(v => v.k === aberto)) && pf.vazamentos[0]) aberto = pf.vazamentos[0].k;
    const fila = DNATreino.fila(pf, foco && foco.k);
    const idsPorK = {};
    fila.todas.forEach(d => { const k = DNATreino.chaveVaz(d.t[0], d.t[1]); (idsPorK[k] = idsPorK[k] || []).push(d.id); });
    ctx = { livre, foco, idsPorK };
    const quando = pf.quando.slice(0, 2).map(q => `<li>Você erra <b>${dec(q.vezes)} vezes mais</b> por lance ${esc(q.texto)}${q.k === 'pouco' ? '. Veja o guia de <a href="/aprender/gestao-do-tempo">gestão do tempo</a>' : ''}.</li>`).join('');
    const fortes = pf.fortes.map(f => `<li>${esc(f.texto)}</li>`).join('');
    const est = DNATreino.estado(pf);
    const estTxt = [est.seq >= 2 ? `<b>${est.seq} dias seguidos</b> treinando` : '', est.rev ? `nas posições que voltaram, ${est.revOk} de ${est.rev} certas de primeira` : ''].filter(Boolean).join(' · ');
    box.innerHTML = `${topo}
      <p class="dp-base">Base: ${pf.n} partidas, de ${dataCurta(pf.desde)} até hoje. A barra mostra quanto de cada erro pesa no total do que você deixou escapar.</p>
      ${irTreinoHTML(foco, estTxt)}
      <div class="dp-md" id="dp-md"><ol class="dp-vaz" aria-label="Seus pontos, do que mais custa para o que menos custa"></ol><div class="dp-painel" id="dp-painel" aria-live="polite"></div></div>
      ${quando || fortes ? `<div class="dp-extra">${quando ? `<div><h3>Quando acontece</h3><ul>${quando}</ul></div>` : ''}${fortes ? `<div><h3>O que já funciona</h3><ul>${fortes}</ul></div>` : ''}</div>` : ''}
`;
    renderPontos();
    renderPrevia();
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
  /* Prévia na Visão geral: o ponto nº 1 em destaque, com um exemplo real e
     o caminho para o treino, e os próximos pontos em lista curta. */
  function renderPrevia() {
    const box = $('dna-previa');
    if (!box) return;
    const vs = pf && pf.n >= MIN ? pf.vazamentos : [];
    if (!vs.length) { box.hidden = true; box.innerHTML = ''; return; }
    const v = vs[0];
    const ex = DNATreino.exemplos(pf, v.k, 1)[0];
    const h = hojeLista();
    const cta = h.lista.length ? `Treinar agora (${h.lista.length === 1 ? '1 posição' : h.lista.length + ' posições'} hoje)` : 'Treinar nos Puzzles';
    const outros = vs.slice(1, 4);
    box.hidden = false;
    box.innerHTML = `<div class="pv-hero">
        ${ex ? `<div class="pv-tab">${miniTab(ex)}</div>` : ''}
        <div class="pv-txt">
          <span class="pv-rot">Treinar primeiro</span>
          <h2>${esc(v.nome)}</h2>
          <p class="pv-num"><b>${pctTxt(v.parte)}</b> do que você deixa escapar vem daqui · ${dec(v.porPartida)} por partida · em ${v.jogos} de ${pf.n} partidas</p>
          ${ex ? `<p class="pv-ex">${esc(ex.texto)}<small>${ex.adv ? 'contra ' + esc(ex.adv) : 'numa partida sua'}, lance ${Math.floor(ex.p / 2) + 1}</small></p>` : ''}
          <div class="pv-acoes"><a class="dna-btn" href="${linkTreino(v.k)}">${cta}</a><button type="button" class="pv-link" data-ir-plano="${v.k}">Ver o plano completo</button></div>
        </div>
      </div>
      ${outros.length ? `<div class="pv-outros"><h3>Depois, no seu plano</h3><ol>${outros.map((o, j) => `<li><button type="button" data-ir-plano="${o.k}"><span class="dp-n">${j + 2}</span><span>${esc(o.nome)}</span><em>${pctTxt(o.parte)}</em></button></li>`).join('')}</ol></div>` : ''}`;
  }
  function irParaPlano(k) {
    aberto = k;
    if (window.DNAHub) DNAHub.mostrar('plano', true, true); else location.hash = 'plano';
    renderPontos();
    requestAnimationFrame(() => { const alvo = $('dna-plano'); if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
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
        aberto = v.dataset.vaz;
        renderPontos();
        // no celular o detalhe fica embaixo da lista: leva até ele
        const pn = $('dp-painel');
        if (pn && matchMedia('(max-width: 900px)').matches) pn.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    });
    const pv = $('dna-previa');
    if (pv) pv.addEventListener('click', e => {
      const p = e.target.closest('[data-ir-plano]');
      if (p) irParaPlano(p.dataset.irPlano);
    });
    const atualizar = () => { try { render(); } catch (e) { console.warn('[Plano]', e); } };
    if (typeof AuthSystem !== 'undefined' && AuthSystem.onChange) AuthSystem.onChange(atualizar);
    window.addEventListener('dna:nomes', atualizar);
    let t = 0;
    if (typeof DNASync !== 'undefined' && DNASync.onChange) DNASync.onChange(e => { if (e && e.nova) { clearTimeout(t); t = setTimeout(atualizar, 1500); } });
    atualizar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { render, renderPrevia };
})();
