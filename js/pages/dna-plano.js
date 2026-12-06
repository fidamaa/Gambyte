/* Página /dna: o plano de treino personalizado (js/modules/dna-treino.js).
   Os vazamentos da pessoa em ordem de custo, cada um com exemplos das
   próprias partidas, o hábito que resolve e o treino; e o treino com as
   posições em que ela errou, com repetição espaçada.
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
  let pf = null, aberto = null, puzzle = null, atual = null;
  // No DNA de exemplo o treino não grava nada (nem gasta as posições do dia)
  const exemplo = () => !!(PlayerDNA.emExemplo && PlayerDNA.emExemplo());
  const feitosEx = new Set(), foraEx = new Set();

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
    // o progresso desde que começou a treinar este ponto fica no treino, logo abaixo
    const f = foco && foco.k === v.k && foco.desde;
    return `<div class="dp-progp"><h4>Seu progresso neste ponto</h4><p>${tend}${treino}${f ? ' Você está treinando este ponto: o antes e depois está no treino, abaixo.' : ''}</p></div>`;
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
        ${ids.length ? `<button type="button" class="dna-btn" data-treinar="${v.k}">Treinar com as suas posições (${ids.length})</button>` : ''}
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
    const prog = DNATreino.progresso(pf, foco);
    const vf = foco && pf.vazamentos.find(v => v.k === foco.k);
    const progTxt = prog && vf ? progHTML(prog, vf, foco) : '';
    const est = DNATreino.estado(pf);
    const estTxt = [est.seq >= 2 ? `<b>${est.seq} dias seguidos</b> treinando` : '', est.rev ? `nas posições que voltaram, ${est.revOk} de ${est.rev} certas de primeira` : ''].filter(Boolean).join(' · ');
    box.innerHTML = `${topo}
      <p class="dp-base">Base: ${pf.n} partidas, de ${dataCurta(pf.desde)} até hoje. A barra mostra quanto de cada erro pesa no total do que você deixou escapar.</p>
      <div class="dp-md" id="dp-md"><ol class="dp-vaz" aria-label="Seus pontos, do que mais custa para o que menos custa"></ol><div class="dp-painel" id="dp-painel" aria-live="polite"></div></div>
      ${quando || fortes ? `<div class="dp-extra">${quando ? `<div><h3>Quando acontece</h3><ul>${quando}</ul></div>` : ''}${fortes ? `<div><h3>O que já funciona</h3><ul>${fortes}</ul></div>` : ''}</div>` : ''}
      <section class="dp-treino" id="dp-treino" aria-label="Treino com as suas posições">
        <div class="dp-treino-cab"><div><h3>Treino com as suas posições</h3>
          <p>As posições em que você errou voltam como exercício. Quando havia um lance claro, você procura esse lance; quando o erro deixou algo para o adversário, você joga por ele, para treinar o olhar antes de soltar a peça. Acertou, a posição volta em 1, 3, 7 e depois 21 dias; errou, volta amanhã.</p></div>
          <span class="dp-cont" id="dp-cont"></span></div>
        ${progTxt}
        ${estTxt ? `<p class="dp-estado">${estTxt}</p>` : ''}
        <div id="dp-pz"></div>
      </section>`;
    renderPontos();
    proxima();
    renderPrevia();
  }

  // Próxima posição do treino de hoje
  function hojeLista() {
    const foco = DNATreino.foco(pf);
    const f = DNATreino.fila(pf, foco && foco.k);
    const ex = exemplo();
    const feitos = ex ? feitosEx.size : DNATreino.feitosHoje();
    const limite = liberado() ? NOVAS_PRO : NOVAS_GRATIS;
    const resta = Math.max(0, limite - feitos);
    const lista = (ex ? f.todas.filter(d => !feitosEx.has(d.id)) : f.vencidas.concat(f.novas)).slice(0, resta);
    return { lista, feitos, limite, total: f.todas.length };
  }
  function proxima() {
    const alvo = $('dp-pz');
    if (!alvo) return;
    if (puzzle && puzzle.parar) puzzle.parar();
    const h = hojeLista();
    const cont = $('dp-cont');
    if (cont) cont.textContent = `${h.feitos} de ${Math.min(h.limite, h.feitos + h.lista.length)} hoje`;
    if (!h.total) { alvo.innerHTML = '<p class="dp-vazio">Ainda não há posições para treinar: elas surgem dos erros em que havia um lance claramente melhor.</p>'; return; }
    if (!h.lista.length) {
      const e = exemplo() ? null : DNATreino.estado(pf);
      const novasAmanha = e ? Math.min(e.novas, liberado() ? NOVAS_PRO : NOVAS_GRATIS) : 0;
      const amanha = e && (e.voltam || novasAmanha)
        ? ` Amanhã: ${[e.voltam ? (e.voltam === 1 ? '1 posição volta para revisão' : e.voltam + ' posições voltam para revisão') : '', novasAmanha ? (novasAmanha === 1 ? '1 nova' : novasAmanha + ' novas') : ''].filter(Boolean).join(' e ')}.` : '';
      alvo.innerHTML = `<p class="dp-vazio">${h.feitos ? 'Treino de hoje feito.' : 'Nada para hoje.'}${amanha} As posições voltam no dia certo para fixar, e cada partida nova analisada traz posições novas.${liberado() ? '' : ` Sem o Pro são ${NOVAS_GRATIS} por dia; com o <a href="/gambyte-premium">Pro</a>, ${NOVAS_PRO}.`} Enquanto isso, os <a href="/puzzles">puzzles</a> treinam os mesmos temas.</p>`;
      return;
    }
    atual = h.lista[0];
    const d = atual.pz, vez = d.f.split(' ')[1];
    // o tabuleiro fica sempre do seu lado, como na partida; no "adv" você move as peças do adversário
    const cor = c => c === 'w' ? 'brancas' : 'pretas';
    const lado = d.tipo === 'adv'
      ? `<span class="tab-vez ${vez === 'w' ? 'vp' : 'vb'}">Você joga pelo adversário (${cor(vez === 'w' ? 'b' : 'w')})</span>`
      : `<span class="tab-vez ${vez === 'w' ? 'vb' : 'vp'}">Você joga de ${cor(vez)}</span>`;
    const nome = (DNATreino.CAT[DNATreino.chaveVaz(atual.t[0], atual.t[1])] || {}).nome || '';
    alvo.innerHTML = `<div class="pz dp-pz-box"><div class="pz-tab">${GambytePuzzle.tabuleiroHTML(d.f, vez === 'b')}</div><div class="pz-lado">
      <p class="pz-kicker">${atual.adv ? 'Da sua partida contra ' + esc(atual.adv) : 'De uma partida sua'} · ${esc(nome)}</p>
      <p class="pz-obj">${lado}</p>
      <p class="pz-msg" role="status" aria-live="polite"></p>
      <p class="pz-dica" hidden><strong>Dica:</strong> a peça marcada é a que se mexe.</p>
      <div class="pz-expl" hidden><strong>Solução:</strong> <span class="lances pz-linha"></span><p class="dp-expl"></p></div>
      <div class="pz-bts"></div>
      <button type="button" class="dna-btn dp-prox" hidden>Próxima posição</button></div></div>`;
    const raiz = alvo.firstElementChild;
    const id = atual.id;
    let primeira = true;
    puzzle = new GambytePuzzle.Puzzle(raiz, d, {
      dica: true,
      inicio: d.inicio,
      // "o que ele ganha?": qualquer captura da mesma peça vale
      aceitar: d.alvo ? (uci, k) => k === 1 && uci.slice(2, 4) === d.alvo : null,
      erro: d.tipo === 'adv' ? 'Não foi esse. Olhe o que o seu lance deixou atacado ou sem defesa.' : 'Não foi esse. Pense no que mudou depois do lance do adversário.',
      aoErrar() { if (primeira) { primeira = false; contar(id, false); } },
      aoTerminar(r) {
        if (primeira) { primeira = false; contar(id, r.acertou && r.limpo); }
        const ex = raiz.querySelector('.dp-expl');
        ex.textContent = 'Na partida: ' + DNATreino.explicar(atual) + ' ';
        const nao = document.createElement('button');
        nao.type = 'button'; nao.className = 'dp-nao'; nao.dataset.nao = id; nao.textContent = 'Não foi isso';
        nao.title = 'Tira este lance dos exemplos, do treino e da conta';
        ex.appendChild(nao);
        const b = raiz.querySelector('.dp-prox');
        b.hidden = false;
        b.onclick = proxima;
        const c = $('dp-cont');
        if (c) { const hh = hojeLista(); c.textContent = `${hh.feitos} de ${Math.min(hh.limite, hh.feitos + hh.lista.length)} hoje`; }
      },
    });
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
    const cta = h.lista.length ? `Treinar agora (${h.lista.length === 1 ? '1 posição' : h.lista.length + ' posições'} hoje)` : 'Ver o treino';
    const outros = vs.slice(1, 4);
    box.hidden = false;
    box.innerHTML = `<div class="pv-hero">
        ${ex ? `<div class="pv-tab">${miniTab(ex)}</div>` : ''}
        <div class="pv-txt">
          <span class="pv-rot">Treinar primeiro</span>
          <h2>${esc(v.nome)}</h2>
          <p class="pv-num"><b>${pctTxt(v.parte)}</b> do que você deixa escapar vem daqui · ${dec(v.porPartida)} por partida · em ${v.jogos} de ${pf.n} partidas</p>
          ${ex ? `<p class="pv-ex">${esc(ex.texto)}<small>${ex.adv ? 'contra ' + esc(ex.adv) : 'numa partida sua'}, lance ${Math.floor(ex.p / 2) + 1}</small></p>` : ''}
          <div class="pv-acoes"><button type="button" class="dna-btn" data-ir-treino="${v.k}">${cta}</button><button type="button" class="pv-link" data-ir-plano="${v.k}">Ver o plano completo</button></div>
        </div>
      </div>
      ${outros.length ? `<div class="pv-outros"><h3>Depois, no seu plano</h3><ol>${outros.map((o, j) => `<li><button type="button" data-ir-plano="${o.k}"><span class="dp-n">${j + 2}</span><span>${esc(o.nome)}</span><em>${pctTxt(o.parte)}</em></button></li>`).join('')}</ol></div>` : ''}`;
  }
  function irParaPlano(k, treino) {
    aberto = k;
    if (window.DNAHub) DNAHub.mostrar('plano', true, true); else location.hash = 'plano';
    renderPontos();
    requestAnimationFrame(() => { const alvo = $(treino ? 'dp-treino' : 'dna-plano'); if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  }

  function contar(id, acertou) { if (exemplo()) feitosEx.add(id); else DNATreino.responder(id, acertou); }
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
      const t = e.target.closest('[data-treinar]');
      if (t) {
        DNATreino.definirFoco(t.dataset.treinar);
        render();
        const tr = $('dp-treino');
        if (tr) tr.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    const pv = $('dna-previa');
    if (pv) pv.addEventListener('click', e => {
      const t = e.target.closest('[data-ir-treino]');
      if (t) { DNATreino.definirFoco(t.dataset.irTreino); render(); irParaPlano(t.dataset.irTreino, true); return; }
      const p = e.target.closest('[data-ir-plano]');
      if (p) irParaPlano(p.dataset.irPlano, false);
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
