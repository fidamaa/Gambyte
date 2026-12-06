/* Página /dna: o plano de treino personalizado (js/modules/dna-treino.js).
   Os vazamentos da pessoa em ordem de custo, cada um com exemplos das
   próprias partidas, o hábito que resolve e o treino; e o treino com as
   posições em que ela errou, com repetição espaçada.
   Grátis: o vazamento nº 1 inteiro e 3 posições por dia. Pro (e o DNA de
   exemplo): tudo. */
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
  const feitosEx = new Set();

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
  function tendTxt(v) {
    if (!v.tend || v.tend.antes < 0.15) return '';
    const r = v.tend.depois / v.tend.antes;
    if (r <= 0.7) return '<span class="dp-tend dp-bom">diminuindo</span>';
    if (r >= 1.3) return '<span class="dp-tend dp-mau">aumentando</span>';
    return '';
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
      <a href="/?fen=${encodeURIComponent(d.f)}">Abrir a posição no tabuleiro</a></figcaption></figure>`;
  }
  function vazHTML(v, i, livre, foco, nPos) {
    const aberta = aberto === v.k;
    const bloqueado = !livre && i > 0;
    const pos = nPos[v.k] || 0;
    let det = '';
    if (aberta) {
      if (bloqueado) {
        det = `<div class="dp-det">${subsTxt(v)}<p class="dp-trava">Os exemplos das suas partidas, o hábito que resolve e o treino deste ponto são do <a href="/gambyte-premium">Gambyte Pro</a>. O ponto nº 1, o que mais custa, fica aberto para todos.</p></div>`;
      } else {
        const exs = DNATreino.exemplos(pf, v.k, 3);
        det = `<div class="dp-det">
          ${subsTxt(v)}
          ${exs.length ? `<div class="dp-exs">${exs.map(exemploHTML).join('')}</div><p class="dp-leg"><i class="dp-leg-u"></i>o seu lance <i class="dp-leg-m"></i>o melhor</p>` : ''}
          <p class="dp-habito"><b>O hábito que resolve</b>${esc(v.habito)}</p>
          <div class="dp-acoes">
            ${pos ? `<button type="button" class="dna-btn" data-treinar="${v.k}">Treinar com as suas posições (${pos})</button>` : ''}
            ${v.tema ? `<a class="dna-btn dna-btn-sec" href="/puzzles?tema=${v.tema}">Puzzles do tema</a>` : ''}
            ${v.guia ? `<a class="dp-guia" href="/aprender/${v.guia}">Ler o guia</a>` : ''}
          </div>
        </div>`;
      }
    }
    return `<li class="dp-v${aberta ? ' aberta' : ''}${foco && foco.k === v.k ? ' foco' : ''}">
      <button type="button" class="dp-v-cab" data-vaz="${v.k}" aria-expanded="${aberta}">
        <span class="dp-n">${i + 1}</span>
        <span class="dp-v-nome"><b>${esc(v.nome)}</b><small>${dec(v.porPartida)} por partida · em ${v.jogos} de ${pf.n} partidas ${tendTxt(v)}</small></span>
        <span class="dp-v-parte"><i style="width:${Math.max(4, Math.round(v.parte / pf.vazamentos[0].parte * 100))}%"></i><em>${pctTxt(v.parte)}</em></span>
      </button>${det}</li>`;
  }

  function render() {
    const box = $('dna-plano');
    if (!box || typeof DNATreino === 'undefined') return;
    const ps = partidas();
    pf = DNATreino.perfil(ps);
    if (!ps.length) { box.hidden = true; return; }
    box.hidden = false;
    const topo = `<header class="dp-topo"><h2>Seu plano de treino</h2>
      <p>Cada erro das suas partidas foi conferido no tabuleiro: o que aconteceu, em que fase e com quanto tempo no relógio. Aqui estão os que mais custam, em ordem.</p></header>`;
    if (pf.n < MIN) {
      const f = MIN - pf.n;
      box.innerHTML = `${topo}<p class="dp-falta">O plano aparece com ${MIN} partidas analisadas com o diagnóstico novo. ${f === 1 ? 'Falta 1' : 'Faltam ' + f}.${typeof DNASync !== 'undefined' ? ' As suas partidas mais recentes das contas vinculadas são reanalisadas sozinhas.' : ''}</p>`;
      return;
    }
    const livre = liberado();
    const foco = DNATreino.foco(pf);
    if (aberto == null && pf.vazamentos[0]) aberto = pf.vazamentos[0].k;
    const fila = DNATreino.fila(pf, foco && foco.k);
    const nPos = {};
    fila.todas.forEach(d => { const k = DNATreino.chaveVaz(d.t[0], d.t[1]); nPos[k] = (nPos[k] || 0) + 1; });
    const quando = pf.quando.slice(0, 2).map(q => `<li>Você erra <b>${dec(q.vezes)} vezes mais</b> por lance ${esc(q.texto)}${q.k === 'pouco' ? '. Veja o guia de <a href="/aprender/gestao-do-tempo">gestão do tempo</a>' : ''}.</li>`).join('');
    const fortes = pf.fortes.map(f => `<li>${esc(f.texto)}</li>`).join('');
    const prog = DNATreino.progresso(pf, foco);
    const vf = foco && pf.vazamentos.find(v => v.k === foco.k);
    const progTxt = prog && vf ? (prog.nDepois >= 3 && prog.antes != null
      ? `<p class="dp-prog">Desde ${dataCurta(foco.desde)}, quando começou a treinar <b>${esc(vf.nome.toLowerCase())}</b>: ${dec(prog.antes)} por partida antes, <b>${dec(prog.depois)}</b> nas ${prog.nDepois} partidas seguintes.</p>`
      : `<p class="dp-prog">Treinando <b>${esc(vf.nome.toLowerCase())}</b> desde ${dataCurta(foco.desde)}. A comparação aparece depois de 3 partidas novas (${prog.nDepois} até agora).</p>`) : '';
    box.innerHTML = `${topo}
      <p class="dp-base">Base: ${pf.n} partidas, de ${dataCurta(pf.desde)} até hoje. A barra mostra quanto de cada erro pesa no total do que você deixou escapar.</p>
      <ol class="dp-vaz">${pf.vazamentos.slice(0, 6).map((v, i) => vazHTML(v, i, livre, foco, nPos)).join('')}</ol>
      ${quando || fortes ? `<div class="dp-extra">${quando ? `<div><h3>Quando acontece</h3><ul>${quando}</ul></div>` : ''}${fortes ? `<div><h3>O que já funciona</h3><ul>${fortes}</ul></div>` : ''}</div>` : ''}
      <section class="dp-treino" id="dp-treino" aria-label="Treino com as suas posições">
        <div class="dp-treino-cab"><div><h3>Treino com as suas posições</h3>
          <p>As posições em que você errou e havia um lance claro voltam como exercício. Acertou, ela volta em 1, 3, 7 e depois 21 dias; errou, volta amanhã.</p></div>
          <span class="dp-cont" id="dp-cont"></span></div>
        ${progTxt}
        <div id="dp-pz"></div>
      </section>`;
    proxima();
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
      alvo.innerHTML = `<p class="dp-vazio">${h.feitos ? 'Treino de hoje feito.' : 'Nada para hoje.'} As posições voltam no dia certo para fixar.${liberado() ? '' : ` Sem o Pro são ${NOVAS_GRATIS} por dia; com o <a href="/gambyte-premium">Pro</a>, ${NOVAS_PRO}.`} Enquanto isso, os <a href="/puzzles">puzzles</a> treinam os mesmos temas.</p>`;
      return;
    }
    atual = h.lista[0];
    const d = atual.pz, vez = d.f.split(' ')[1];
    const lado = vez === 'w' ? '<span class="tab-vez vb">Você joga de brancas</span>' : '<span class="tab-vez vp">Você joga de pretas</span>';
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
      erro: 'Não foi esse. Pense no que mudou depois do lance do adversário.',
      aoErrar() { if (primeira) { primeira = false; contar(id, false); } },
      aoTerminar(r) {
        if (primeira) { primeira = false; contar(id, r.acertou && r.limpo); }
        raiz.querySelector('.dp-expl').textContent = 'Na partida: ' + DNATreino.explicar(atual);
        const b = raiz.querySelector('.dp-prox');
        b.hidden = false;
        b.onclick = proxima;
        const c = $('dp-cont');
        if (c) { const hh = hojeLista(); c.textContent = `${hh.feitos} de ${Math.min(hh.limite, hh.feitos + hh.lista.length)} hoje`; }
      },
    });
  }

  function contar(id, acertou) { if (exemplo()) feitosEx.add(id); else DNATreino.responder(id, acertou); }
  function init() {
    const box = $('dna-plano');
    if (!box) return;
    box.addEventListener('click', e => {
      const v = e.target.closest('[data-vaz]');
      if (v) { aberto = aberto === v.dataset.vaz ? '' : v.dataset.vaz; render(); return; }
      const t = e.target.closest('[data-treinar]');
      if (t) {
        DNATreino.definirFoco(t.dataset.treinar);
        render();
        const tr = $('dp-treino');
        if (tr) tr.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
