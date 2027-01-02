/* Página /dna: desenha o DNA geral a partir de PlayerDNA (só este aparelho). */
(function () {
  const $ = id => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const num = PlayerDNA.num, pct = PlayerDNA.fmtPct;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const milhar = v => String(Math.round(v));   // rating de xadrez se escreve sem ponto
  let recorte = 'todas', serie = 'nivel', eixoAtivo = null;
  let _atual = null;

  function el(tag, attrs, pai) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (pai) pai.appendChild(e);
    return e;
  }

  /* ── Quem é você ─────────────────────────────────────────── */
  function renderNomes() {
    const disp = PlayerDNA.nomesDisponiveis();
    const meus = new Set(PlayerDNA.meusNomes().map(n => n.toLowerCase()));
    const box = $('dna-nomes');
    $('dna-quem').hidden = !disp.length || PlayerDNA.emExemplo();
    box.innerHTML = disp.slice(0, 12).map(d => `<button type="button" data-nome="${esc(d.nome)}" aria-pressed="${meus.has(d.nome.toLowerCase())}">${esc(d.nome)}<small>${d.partidas}</small></button>`).join('');
  }
  $('dna-nomes').addEventListener('click', e => {
    const b = e.target.closest('[data-nome]');
    if (!b) return;
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    const nomes = Array.from($('dna-nomes').querySelectorAll('[aria-pressed="true"]')).map(x => x.dataset.nome);
    PlayerDNA.definirMeusNomes(nomes);
    render();
    window.dispatchEvent(new Event('dna:nomes'));
  });

  /* ── Rating ──────────────────────────────────────────────── */
  function renderRating(d) {
    const r = d.rating;
    $('dna-rating-valor').innerHTML = `${milhar(r.valor)}<small>${r.preliminar ? 'preliminar' : ''}</small>`;
    $('dna-rating-faixa').innerHTML = `Provavelmente entre <b>${milhar(r.min)} e ${milhar(r.max)}</b>`;
    $('dna-aviso').textContent = r.palpite
      ? 'Estas partidas não trazem o rating dos adversários, então o número é só um palpite. Com partidas do Chess.com ou do Lichess ele fica confiável.'
      : d.n < d.minimo
      ? `Ainda faltam informações: com ${d.n === 1 ? 'uma partida' : d.n + ' partidas'} a estimativa é só um começo. Analise pelo menos ${d.minimo} partidas suas para uma faixa mais confiável.`
      : (r.max - r.min > 500 ? 'A faixa ainda é larga: seus resultados variam bastante. Mais partidas analisadas deixam a estimativa mais firme.' : '');
    renderRitmos(d);
  }

  // Uma barra por ritmo: a faixa provável (80%) e o ponto da estimativa, na
  // mesma escala, para comparar os ritmos de relance. Cada ritmo usa as suas
  // 10 partidas mais recentes daquele ritmo.
  const RITMOS = [['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapida', 'Rápida']];
  const MIN_RITMO = 3;
  function renderRitmos(d) {
    const box = $('dna-ritmos'), info = $('dna-ritmos-info');
    if (!box) return;
    const linhas = [{ nome: 'Todas', n: d.n, r: d.rating, geral: true }].concat(RITMOS.map(([g, nome]) => {
      const ps = d.partidas.filter(p => PlayerDNA.grupoRitmo(p.ritmo) === g).slice(-10);
      return { g, nome, n: ps.length, r: ps.length >= MIN_RITMO ? PlayerDNA.rating(ps) : null };
    }));
    const com = linhas.filter(l => l.r);
    const mostrar = linhas.filter(l => l.n > 0);
    const lo = Math.floor((Math.min(...com.map(l => l.r.min)) - 50) / 100) * 100;
    const hi = Math.ceil((Math.max(...com.map(l => l.r.max)) + 50) / 100) * 100;
    const P = v => ((v - lo) / (hi - lo) * 100).toFixed(1) + '%';
    const pl = n => `${n} ${n === 1 ? 'partida' : 'partidas'}`;
    const sel = document.querySelector('[data-hrit][aria-pressed="true"]')?.dataset.hrit || '';
    const papel = l => matchMedia('(min-width: 1000px)').matches ? `role="button" tabindex="0" data-g="${l.g || ''}" aria-pressed="${(l.g || '') === sel}"` : 'role="listitem"';
    box.innerHTML = mostrar.map(l => l.r
      ? `<div class="rr${l.geral ? ' rr-geral' : ''}" ${papel(l)} title="Provavelmente entre ${milhar(l.r.min)} e ${milhar(l.r.max)}, em ${pl(l.n)}">
          <span class="rr-nome">${l.nome}<small>${pl(l.n)}</small></span>
          <span class="rr-barra"><i style="left:${P(l.r.min)};width:calc(${P(l.r.max)} - ${P(l.r.min)})"></i><b style="left:${P(l.r.valor)}"></b></span>
          <span class="rr-val">${milhar(l.r.valor)}</span></div>`
      : `<div class="rr rr-pouco" ${papel(l)}><span class="rr-nome">${l.nome}<small>${pl(l.n)}</small></span>
          <span class="rr-falta">Faltam ${MIN_RITMO - l.n} para estimar</span></div>`).join('')
      + `<div class="rr-escala" aria-hidden="true"><span>${milhar(lo)}</span><span>${milhar(hi)}</span></div>`;
    // O ritmo em que você rende mais e o de menos, quando a diferença é clara
    const firmes = linhas.filter(l => !l.geral && l.r && l.n >= 5).sort((a, b) => b.r.valor - a.r.valor);
    const dif = firmes.length >= 2 ? firmes[0].r.valor - firmes[firmes.length - 1].r.valor : 0;
    const no = g => (g === 'rapida' ? 'na rápida' : 'no ' + g), txt = [];
    if (dif >= 150) txt.push(`Você joga melhor ${no(firmes[0].g)}: cerca de ${milhar(dif)} pontos acima do que faz ${no(firmes[firmes.length - 1].g)}.`);
    else if (firmes.length >= 2) txt.push('Seu nível é parecido nos ritmos que você joga.');
    const pr = RITMOS.map(([g]) => { const v = d.partidas.filter(p => PlayerDNA.grupoRitmo(p.ritmo) === g && p.eu.acc != null).map(p => p.eu.acc); return { g, n: v.length, a: v.reduce((s, x) => s + x, 0) / (v.length || 1) }; }).filter(x => x.n >= MIN_RITMO).sort((a, b) => b.a - a.a);
    const pf = pr[pr.length - 1];
    if (pr.length >= 2 && pr[0].a - pf.a >= 4) txt.push(`Precisão: ${pct(pr[0].a)} ${no(pr[0].g)} e ${pct(pf.a)} ${no(pf.g)}.`);
    info.textContent = txt.join(' ');
  }

  /* ── Seu perfil ──────────────────────────────────────────────
     Diagnóstico rápido a partir do radar: o perfil (o eixo mais forte),
     os destaques com um rótulo cada e o próximo passo (o eixo mais
     fraco, com um guia). A teia, mais abaixo, tem o detalhe de cada nota.
     Só com partidas suficientes: com poucas, diz quantas faltam. */
  const MIN_ESTILO = 5;
  const PERFIL = {
    tatica:       ['Tático', 'Você enxerga as combinações e acha o lance certo nos momentos forçados.'],
    meio:         ['Estrategista', 'Você se sente em casa no meio-jogo, com muitas peças e decisões.'],
    final:        ['Finalizador', 'Você conduz bem as posições com poucas peças.'],
    abertura:     ['Bem preparado', 'Você sai da abertura com boas posições.'],
    consistencia: ['Regular', 'Seu nível se repete de uma partida para outra.'],
    seguranca:    ['Cuidadoso', 'Você raramente entrega material ou a partida.']
  };
  const PASSO = {
    abertura:     ['Revisar os princípios de abertura: centro, desenvolvimento e roque cedo.', '/aprender/principios-de-abertura', 'Princípios de abertura'],
    meio:         ['Treinar o meio-jogo: cravadas, espetos e planos a partir da estrutura de peões.', '/aprender/cravada-e-espeto', 'Cravada e espeto'],
    final:        ['Treinar finais básicos, começando por rei e peão.', '/aprender/finais-de-rei-e-peao', 'Finais de rei e peão'],
    tatica:       ['Resolver 5 puzzles de tática por dia e aprender os golpes mais comuns, como o garfo.', '/aprender/garfo', 'Garfo e ataques duplos'],
    consistencia: ['Dividir o relógio: chegar ao lance 15 com pelo menos metade do tempo.', '/aprender/gestao-do-tempo', 'Gestão do relógio'],
    seguranca:    ['Antes de jogar, ver o que o último lance dele ataca e se a peça que vai mover deixa outra solta. E 5 puzzles de peça solta por dia.', '/aprender/pecas-indefesas', 'Peças indefesas']
  };
  // Onde treinar cada nota nos Puzzles (tema e texto do botão); Regularidade não tem tema
  const TREINO_PZ = {
    abertura: ['abertura', 'Puzzles de abertura'], meio: ['cravada', 'Puzzles de cravada'], final: ['final', 'Puzzles de finais'],
    tatica: ['', 'Puzzles de tática'], seguranca: ['pecasolta', 'Puzzles de peça solta']
  };
  const rotuloEixo = v => v >= 75 ? ['Forte', 'bom'] : v >= 55 ? ['Bom', 'bom'] : v >= 40 ? ['Regular', 'medio'] : ['Precisa melhorar', 'fraco'];
  // Nome de cada parte do jogo numa frase ("Treinar primeiro: ...")
  const NOME_LONGO = { abertura: 'Abertura', meio: 'Meio-jogo', final: 'Finais', tatica: 'Tática', consistencia: 'Regularidade', seguranca: 'Cuidado com as peças' };
  const sem = s => String(s || '').toLowerCase();
  // "Com base em 12 partidas" / amostra pequena, para a nota não virar regra cedo demais
  const baseTxt = e => e.base == null ? '' : `Com base em ${e.base} ${e.base === 1 ? e.baseUn : e.baseUn.replace(/o tático$/, 'os táticos').replace(/a$/, 'as')}${e.firme === false ? ' (amostra pequena)' : ''}.`;
  function tendencia(d) {
    const ev = d.evolucao.filter(p => p.acc != null);
    if (ev.length < 8) return null;
    const m = l => l.reduce((a, p) => a + p.acc, 0) / l.length;
    const dif = m(ev.slice(-5)) - m(ev.slice(0, -5));
    // 5 partidas são pouco: o texto diz o que foi medido e não trata a diferença como regra
    const como = q => `Precisão das últimas 5 partidas: ${q} das ${ev.length - 5} anteriores.`;
    return dif >= 2 ? ['Acima da sua média', como(`${Math.round(dif)} pontos acima`), 'bom']
      : dif <= -2 ? ['Abaixo da sua média', como(`${Math.round(-dif)} pontos abaixo`), 'fraco']
      : ['Estável', como('quase igual à'), 'medio'];
  }
  // O mesmo ponto forte no alto e na teia: só notas firmes, e não elogia o que
  // logo abaixo aparece como problema ("deixa passar golpes", "escorrega no final"…)
  const NOTA = { perdido: 'tatica', tecnica: 'final', abertura: 'abertura', plano: 'meio', pecas: 'seguranca' };
  function destaques(d) {
    const ax = d.radar.filter(e => e.v != null && e.firme !== false).sort((a, b) => b.v - a.v);
    if (d.n < MIN_ESTILO || ax.length < 2) return { forte: null, fraco: null, faixa: 0 };
    let ruins = [];
    try { ruins = DNATreino.perfil(d.partidas).vazamentos.slice(0, 4).map(v => NOTA[v.k]); } catch (e) { /* sem diagnóstico */ }
    const fraco = ax[ax.length - 1], forte = ax.find(e => e !== fraco && !ruins.includes(e.k)) || null;
    return { forte, fraco, faixa: ax[0].v - fraco.v };
  }
  function renderIdentidade(d) {
    const box = $('dna-identidade');
    if (!box) return;
    const r = d.rating;
    // Ponto forte e o que treinar só saem de notas com base firme (firme: 5+ partidas; tática: 8+ momentos)
    const ax = d.radar.filter(e => e.v != null && e.firme !== false).sort((a, b) => b.v - a.v);
    const E = d.estilo;
    const temPerfil = d.n >= MIN_ESTILO && ax.length >= 2;
    const estilo = temPerfil && E ? sem(E.estilo.nome) : '';
    const frase = estilo ? `Você é um jogador <b>${esc(estilo)}</b>.` : `Seu nível está perto de <b>${milhar(r.valor)}</b>${r.preliminar ? ', por enquanto' : ''}.`;
    const { forte, fraco } = destaques(d);
    const f = MIN_ESTILO - d.n;
    // o ponto forte já aparece na teia e em "Seus erros": aqui só o aviso de que ainda é cedo
    const pontoForte = forte ? '' : (f > 0 || temPerfil ? '' : '<p class="vg-forte">Ainda há poucas partidas em cada fase do jogo para apontar um ponto forte.</p>');
    box.innerHTML = `<div class="vg-quem"><h2 class="rs-frase">${frase}</h2>${pontoForte}</div>
      ${typeof DNACartao !== 'undefined' && !PlayerDNA.emExemplo() ? '<button type="button" class="dc-abrir" id="dna-cartao-bt" aria-label="Compartilhar meu DNA"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/></svg><span>Compartilhar</span></button>' : ''}`;
    // Cartão para o story: os mesmos números e frases do resumo
    $('dna-cartao-bt')?.addEventListener('click', e => {
      let v1 = null;
      try { if (temPerfil && typeof DNATreino !== 'undefined') { const pf = DNATreino.perfil(d.partidas || PlayerDNA.partidasDe(PlayerDNA.meusNomes())); if (pf.n >= 5) v1 = pf.vazamentos[0]; } } catch (er) { v1 = null; }
      const stats = [];
      if (d.precisao != null) stats.push(['Precisão', pct(d.precisao)]);
      if (d.pontos != null) stats.push(['Resultados', `${Math.round(d.pontos * 100)}%`]);
      stats.push(['Partidas', String(d.n)]);
      DNACartao.abrir({
        estilo: estilo || null,
        nivel: milhar(r.valor),
        preliminar: !!r.preliminar,
        faixa: `Provavelmente entre ${milhar(r.min)} e ${milhar(r.max)}`,
        stats,
        tracos: temPerfil && E ? Object.entries(E.tracos).filter(([k, v]) => v != null && E.nomes[k]).sort((a, b) => b[1] - a[1]).map(([k, v]) => [E.nomes[k], v]) : [],
        forte: forte ? (NOME_LONGO[forte.k] || forte.nome) : null,
        treinar: v1 ? v1.nome : fraco && fraco.v < 75 ? (NOME_LONGO[fraco.k] || fraco.nome) : null,
      }, e.currentTarget);
    });
    renderEstilo(d);
  }
  // Detalhes do estilo: a mistura de estilos e os traços, cada um com uma frase
  function renderEstilo(d) {
    const box = $('dna-estilo');
    if (!box) return;
    const E = d.estilo;
    if (!E || d.n < MIN_ESTILO) { box.hidden = true; return; }
    box.hidden = false;
    const SIG = { agress: 'quanto você parte para o ataque', golpes: 'quantos lances brilhantes e ótimos você acha', calmo: 'quanto acerta os lances tranquilos', resist: 'quanto aguenta quando está pior' };
    const mix = E.ranking.filter(x => x.pct >= 10).slice(0, 3);
    box.innerHTML = `<h2>Seu estilo</h2>
      <p class="dna-sub">${esc(E.estilo.desc)}${mix.length > 1 ? ` Com um pouco de ${mix.slice(1).map(x => esc(sem(x.nome))).join(' e ')}.` : ''}</p>
      <ul class="di-tracos" aria-label="Traços do seu estilo, de 0 a 100">${Object.entries(E.tracos).filter(([k, v]) => v != null && SIG[k]).map(([k, v]) => `<li><span>${esc(E.nomes[k])}</span><i style="width:${Math.max(4, v)}%"></i><b>${v}</b><small>${esc(SIG[k])}</small></li>`).join('')}</ul>`;
  }

  /* ── Teia ────────────────────────────────────────────────── */
  // O mesmo desenho da teia dos Puzzles (.pzp-rd-* em aprender.css), com as notas de 0 a 100.
  // Tocar num nome explica a nota; tocar de novo fecha.
  // A teia leva também a Precisão da partida inteira. Ela resume as outras, então fica só no desenho:
  // não está em d.radar e nunca vira ponto forte, "o que treinar" ou tipo de jogador.
  function eixosDe(d) {
    const p = d.precisao, v = p == null ? null : Math.max(0, Math.min(100, Math.round((p - 40) / 0.6)));
    const prec = { k: 'precisao', nome: 'Precisão', v, base: d.n, baseUn: 'partida', firme: d.n >= MIN_ESTILO,
      o: 'O quanto os seus lances chegam perto dos melhores, na partida inteira.',
      como: 'A precisão média das partidas, na escala das fases: 40% vira 0 e 100% vira 100.',
      info: p == null ? 'Ainda não há precisão medida.' : `Precisão média de ${pct(p)} em ${d.n} ${d.n === 1 ? 'partida' : 'partidas'}, que nesta escala vale ${v}.` };
    // Tática e Regularidade trocam de lugar: o nome comprido fica embaixo, onde há largura
    return [prec, ...['abertura', 'meio', 'final', 'consistencia', 'tatica', 'seguranca'].map(k => d.radar.find(e => e.k === k))];
  }
  function renderRadar(d, comp) {
    const svg = $('dna-radar'), info = $('dna-radar-info');
    const todos = eixosDe(d), eixos = todos.filter(e => e.v != null), semNota = todos.filter(e => e.v == null);
    const { forte, fraco, faixa } = destaques(d);
    const temForma = eixos.length >= 3, f = MIN_ESTILO - d.n;
    const nomeDe = e => esc(NOME_LONGO[e.k] || e.nome);
    $('dna-teia').classList.toggle('sem-forma', !temForma);
    // no computador a frase do forte e do fraco repetiria o quadro: a teia já marca os dois
    $('dna-teia-frase').classList.toggle('repete', !!(temForma && f <= 0 && fraco && faixa >= 5));
    $('dna-teia-frase').innerHTML = !temForma ? 'A teia aparece quando três notas já puderem ser medidas.'
      : f > 0 ? `Ainda é cedo: as notas podem mudar muito.`
      : !fraco ? 'Ainda há poucas partidas em cada parte do jogo para apontar o forte e o fraco.'
      : faixa < 5 ? 'Suas notas estão parecidas, sem uma que se destaque.'
      : forte ? `Seu ponto forte é <b>${nomeDe(forte)}</b> e o que mais falta é <b class="fraco">${nomeDe(fraco)}</b>.`
      : `O que mais falta é <b class="fraco">${nomeDe(fraco)}</b>.`;
    const poucos = eixos.filter(e => e.firme === false), lista = l => l.map(e => esc(e.nome)).join(', ').replace(/, ([^,]*)$/, ' e $1');
    $('dna-teia-falta').innerHTML = [poucos.length && f <= 0 ? `Com poucos dados ainda: ${lista(poucos)}.` : '', semNota.length ? `Sem nota por enquanto: ${lista(semNota)}.` : ''].filter(Boolean).join(' ');
    $('dna-teia-nota').textContent = comp ? 'Linha tracejada: todas as partidas.' : 'De 0 a 100. Toque num nome para ver o que é.';

    const W = 460, H = 350, cx = W / 2, cy = H / 2, R = 118, n = eixos.length;
    const ponto = (i, p) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * p, cy + Math.sin(a) * R * p]; };
    const xy = p => p.map(c => c.toFixed(1)).join(',');
    const fr = v => Math.max(4, v) / 100;
    const poli = (cls, p) => el('polygon', { class: cls, points: eixos.map((e, i) => xy(ponto(i, p(e, i)))).join(' ') }, svg);
    svg.innerHTML = '';
    if (temForma) {
      [0.25, 0.5, 0.75, 1].forEach(a => poli('rd-anel', () => a));
      eixos.forEach((_, i) => { const [x, y] = ponto(i, 1); el('line', { class: 'rd-raio', x1: cx, y1: cy, x2: x, y2: y }, svg); });
      [50, 100].forEach(v => { el('text', { class: 'rd-esc', x: cx + 4, y: cy - R * v / 100 + 12 }, svg).textContent = v; });
      if (comp) { const c = new Map(eixosDe(comp).map(e => [e.k, e.v])); poli('rd-comp', e => fr(c.get(e.k) == null ? e.v : c.get(e.k))); }
      poli('rd-forma', e => fr(e.v));
      eixos.forEach((e, i) => { const [x, y] = ponto(i, fr(e.v)); el('circle', { class: 'rd-pt' + (forte && e.k === forte.k && faixa >= 5 ? ' bom' : fraco && e.k === fraco.k && faixa >= 5 ? ' fraco' : ''), cx: x, cy: y, r: 4 }, svg); });
    }

    const explicar = () => {
      const e = eixos.find(x => x.k === eixoAtivo);
      svg.querySelectorAll('.rd-eixo-g').forEach(g => { const on = g.dataset.k === eixoAtivo; g.classList.toggle('on', on); g.setAttribute('aria-expanded', on); });
      info.hidden = !e; info.classList.toggle('aberta', !!e);
      if (!e) { info.innerHTML = ''; return; }
      // Comparação com as partidas anteriores: as 5 mais recentes contra as outras
      let comparar = '';
      const geral = comp && eixosDe(comp).find(x => x.k === e.k);
      if (geral && geral.v != null) comparar = `Nas suas partidas todas: ${geral.v}.`;
      else if (_atual && _atual.n >= 8) {
        const ids = new Set(_atual.partidas.slice(0, -5).map(p => p.id));
        const antes = eixosDe(PlayerDNA.calcular(PlayerDNA.meusNomes(), PlayerDNA.ler().filter(x => ids.has(x.id)))).find(x => x.k === e.k);
        const va = antes && antes.v;
        if (va != null) comparar = e.v - va >= 3 ? `Subiu ${e.v - va} pontos com as 5 partidas mais recentes.` : va - e.v >= 3 ? `Caiu ${va - e.v} pontos com as 5 partidas mais recentes.` : 'Estável nas partidas mais recentes.';
      }
      info.innerHTML = `<button type="button" class="ri-x" aria-label="Fechar">×</button><b class="ri-tit">${e.nome}: ${e.firme === false ? 'poucos dados' : rotuloEixo(e.v)[0].toLowerCase()}</b>
        <span class="ri-l"><i>O que é</i>${esc(e.o || '')}</span>
        <span class="ri-l"><i>Você</i>${esc(e.info)}${e.firme === false ? ' ' + esc(baseTxt(e)) : ''}</span>
        ${comparar ? `<span class="ri-l"><i>Ultimamente</i>${esc(comparar)}</span>` : ''}
        <span class="ri-l"><i>A conta</i>${esc(e.como || '')}</span>
        ${PASSO[e.k] ? `<span class="ri-l"><i>Como melhorar</i>${esc(PASSO[e.k][0])}</span>
        <span class="ri-melhorar"><a href="${PASSO[e.k][1]}">Guia: ${esc(PASSO[e.k][2])}</a>${TREINO_PZ[e.k] ? `<a href="/puzzles${TREINO_PZ[e.k][0] ? '?tema=' + TREINO_PZ[e.k][0] : ''}">${esc(TREINO_PZ[e.k][1])}</a>` : ''}</span>` : ''}`;
    };
    if (temForma) eixos.forEach((e, i) => {
      const [x, y] = ponto(i, 1.17), anc = Math.abs(x - cx) < 8 ? 'middle' : x > cx ? 'start' : 'end';
      const dy = y < cy - R * 0.8 ? -10 : y > cy + R * 0.8 ? 6 : -2;
      const g = el('g', { class: 'rd-eixo-g' + (e.firme === false && f <= 0 ? ' pouco' : ''), 'data-k': e.k, tabindex: 0, role: 'button', 'aria-controls': 'dna-radar-info', 'aria-label': `${e.nome}: ${e.v} de 100. Ver o que é` }, svg);
      el('circle', { class: 'rd-alvo', cx: x + (anc === 'start' ? 34 : anc === 'end' ? -34 : 0), cy: y + dy + 6, r: 40 }, g);
      const t = el('text', { class: 'rd-rot', x, y: y + dy, 'text-anchor': anc }, g);
      el('tspan', {}, t).textContent = e.nome;
      el('tspan', { class: 'rd-num', x, dy: '1.2em' }, t).textContent = e.v;
      // no computador a explicação abre embaixo da teia, que pode estar no pé da tela: traz à vista (no celular, a folha cuida disso)
      const tocar = () => { eixoAtivo = eixoAtivo === e.k ? null : e.k; explicar(); if (eixoAtivo && innerWidth > 760) info.scrollIntoView({ block: 'nearest' }); };
      g.addEventListener('click', tocar);
      g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tocar(); } });
    });
    info.onclick = ev => { if (ev.target.closest('.ri-x')) { eixoAtivo = null; explicar(); } };
    explicar();
  }

  // Marcas do eixo em números redondos: o menor passo que cabe em até 5 intervalos
  function escala(min, max, passos) {
    const p = passos.find(x => Math.ceil(max / x) - Math.floor(min / x) <= 5) || passos[passos.length - 1];
    const lo = Math.floor(min / p) * p, hi = Math.max(lo + p, Math.ceil(max / p) * p), marcas = [];
    for (let v = lo; v <= hi; v += p) marcas.push(v);
    return { lo, hi, marcas };
  }

  /* ── Evolução ────────────────────────────────────────────── */
  function renderEvolucao(d) {
    const svg = $('dna-evo'); svg.innerHTML = '';
    const tip = $('dna-tip'); tip.hidden = true;
    const ev = d.evolucao.filter(p => p.acc != null);
    const W = Math.max(300, Math.round(svg.clientWidth || 800)), H = Math.round(svg.clientHeight || 240), dq = document.body.classList.contains('dq'), pad = { l: dq ? 8 : 44, r: dq ? 8 : 12, t: 22, b: 26 };
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (ev.length < 2) {
      const t = el('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', class: 'ev-rot' }, svg);
      t.textContent = 'A evolução aparece a partir da segunda partida analisada.';
      return;
    }
    const val = p => p.acc, med = p => p.accMedia;
    const vs = ev.map(val);
    const { lo, hi, marcas } = escala(Math.min(...vs), Math.max(...vs), [5, 10, 20]);
    const X = i => pad.l + i / (ev.length - 1) * (W - pad.l - pad.r);
    const Y = v => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
    const defs = el('defs', {}, svg);
    const g = el('linearGradient', { id: 'ev-grad', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: '0', 'stop-color': '#f6c3bd', 'stop-opacity': '.22' }, g);
    el('stop', { offset: '1', 'stop-color': '#f6c3bd', 'stop-opacity': '0' }, g);
    for (const v of marcas) {
      const y = Y(v);
      el('line', { class: 'ev-grade', x1: pad.l, x2: W - pad.r, y1: y, y2: y }, svg);
      const t = el('text', { class: 'ev-rot', x: pad.l - 8, y: y + 4, 'text-anchor': 'end' }, svg);
      t.textContent = dq ? '' : v + '%';   // nos quadros só Início e Agora levam número
    }
    const linha = ev.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(med(p)).toFixed(1)}`).join('');
    el('path', { class: 'ev-area', d: linha + `L${X(ev.length - 1)},${H - pad.b}L${X(0)},${H - pad.b}Z` }, svg);
    const caminho = el('path', { class: 'ev-linha', d: linha }, svg);
    const comp = caminho.getTotalLength ? caminho.getTotalLength() : 0;
    if (comp && !document.body.classList.contains('dq') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      caminho.style.strokeDasharray = comp; caminho.style.strokeDashoffset = comp;
      caminho.getBoundingClientRect();
      caminho.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.2,.75,.2,1)';
      requestAnimationFrame(() => { caminho.style.strokeDashoffset = 0; });
    }
    [[0, 'start', 'Início', 'ini'], [ev.length - 1, 'end', 'Agora', 'fim']].forEach(([i, anc, txt, cls]) => {
      el('text', { class: 'h-marca-rot ' + cls, x: X(i), y: 12, 'text-anchor': anc }, svg).textContent = `${txt} ${Math.round(med(ev[i]))}%`;
    });
    const cursor = el('line', { class: 'ev-cursor', x1: 0, x2: 0, y1: pad.t, y2: H - pad.b, visibility: 'hidden' }, svg);
    const pts = ev.map((p, i) => el('circle', { class: 'ev-pt ' + (p.pontos === 1 ? 'v' : p.pontos === 0 ? 'd' : p.pontos === 0.5 ? 'e' : ''), cx: X(i), cy: Y(val(p)), r: ev.length > 60 ? 2.5 : 3.5 }, svg));
    const passo = Math.max(1, Math.ceil(ev.length / 8));
    ev.forEach((p, i) => {
      if (i % passo && i !== ev.length - 1) return;
      const t = el('text', { class: 'ev-rot', x: X(i), y: H - 6, 'text-anchor': 'middle' }, svg);
      t.textContent = String(i + 1);
    });
    // Interação: o ponto mais próximo do mouse/dedo
    const alvo = el('rect', { x: pad.l, y: 0, width: W - pad.l - pad.r, height: H, fill: 'transparent' }, svg);
    const mover = e => {
      const r = svg.getBoundingClientRect();
      const xv = (e.clientX - r.left) / r.width * W;
      const i = Math.max(0, Math.min(ev.length - 1, Math.round((xv - pad.l) / (W - pad.l - pad.r) * (ev.length - 1))));
      const p = ev[i];
      pts.forEach((c, k) => c.classList.toggle('on', k === i));
      cursor.setAttribute('x1', X(i)); cursor.setAttribute('x2', X(i)); cursor.setAttribute('visibility', 'visible');
      const data = new Date(p.quando);
      const res = p.pontos === 1 ? 'vitória' : p.pontos === 0 ? 'derrota' : p.pontos === 0.5 ? 'empate' : 'sem resultado';
      tip.innerHTML = `Partida ${i + 1} · ${isNaN(data) ? '' : data.toLocaleDateString('pt-BR')}<br>${esc(p.rotulo)} · ${res}<br>Precisão <b>${pct(p.acc)}</b> · nível <b>${p.nivel ? milhar(p.nivel) : '—'}</b>`;
      tip.style.left = (X(i) / W * r.width) + 'px';
      tip.style.top = (Y(val(p)) / H * r.height) + 'px';
      tip.hidden = false;
    };
    alvo.addEventListener('pointermove', mover);
    alvo.addEventListener('pointerdown', mover);
    alvo.addEventListener('pointerleave', () => { tip.hidden = true; cursor.setAttribute('visibility', 'hidden'); pts.forEach(c => c.classList.remove('on')); });
  }

  /* ── Erros por partida ───────────────────────────────────── */
  function renderErros(d) {
    const itens = [['Gafes', d.erros.blunder, 'var(--blunder)'], ['Erros', d.erros.mistake, 'var(--mistake)'], ['Chances perdidas', d.erros.miss, 'var(--miss)'], ['Imprecisões', d.erros.inaccuracy, 'var(--inaccuracy)']];
    const mx = Math.max(4, ...itens.map(i => i[1]));
    // (os números já são por 40 lances seus, o tamanho de uma partida típica)
    $('dna-erros').innerHTML = itens.map(([n, v, c]) => `<div class="db-linha"><span>${n}</span><div class="db-trilho"><div class="db-barra" style="--c:${c}" data-w="${(v / mx * 100).toFixed(1)}"></div></div><span class="db-num">${num(v)}</span></div>`).join('');
    requestAnimationFrame(() => requestAnimationFrame(() => $('dna-erros').querySelectorAll('.db-barra').forEach(b => { b.style.width = b.dataset.w + '%'; })));
  }

  /* ── Tudo ────────────────────────────────────────────────── */
  function render() {
    renderNomes();
    const nomes = PlayerDNA.meusNomes();
    const todas = PlayerDNA.calcular(nomes);
    const vazio = !todas.n;
    $('dna-vazio').hidden = !vazio;
    $('dna-corpo').hidden = vazio;
    if (vazio) {
      if (PlayerDNA.ler().length) {
        $('dna-vazio').querySelector('h2').textContent = 'Escolha acima quais nomes são seus';
        $('dna-vazio').querySelector('p').textContent = 'Há partidas analisadas neste aparelho, mas nenhuma com os nomes marcados. Toque no seu usuário (e em "Você", para as partidas contra o bot).';
      }
      return;
    }
    let mostrado = todas, comp = null;
    if (recorte === 'ultimas' && todas.n > 12) {
      const ids = new Set(todas.partidas.slice(-12).map(p => p.id));
      mostrado = PlayerDNA.calcular(nomes, PlayerDNA.ler().filter(x => ids.has(x.id)));
      comp = todas;
    }
    _atual = todas;
    renderIdentidade(todas);
    $('dna-teia-recorte').hidden = todas.n <= 12;
    renderRadar(mostrado, comp);
    // das seções, só a aberta é desenhada
    const aberta = document.body.dataset.hub;
    if (aberta === 'erros') renderErros(todas);
    if (aberta !== 'evolucao' && !window.DNAQuadros?.vale()) return;   // no computador, moram no quadro
    renderRating(todas);
    if (serie === 'acc') renderEvolucao(todas);
  }

  document.querySelectorAll('[data-recorte]').forEach(b => b.addEventListener('click', () => {
    recorte = b.dataset.recorte;
    document.querySelectorAll('[data-recorte]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    render();
  }));
  document.querySelectorAll('[data-serie]').forEach(b => b.addEventListener('click', () => {
    serie = b.dataset.serie;
    document.querySelectorAll('[data-serie]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    ['nivel', 'acc'].forEach(k => { $('ev-' + k).hidden = k !== serie; });
    // os gráficos medem a largura: desenham de novo (no computador, já estão no quadro)
    if (window.DNAQuadros?.vale()) { render(); DNAHub.renderNivel(); } else DNAHub.mostrar('evolucao');
  }));
  $('dna-apagar').addEventListener('click', e => {
    const b = e.currentTarget;
    if (b.dataset.confirma !== '1') { b.dataset.confirma = '1'; b.textContent = 'Clique de novo para apagar de vez'; return; }
    PlayerDNA.apagar(); if (typeof DNANuvem !== 'undefined') DNANuvem.apagarTudo(); b.dataset.confirma = ''; b.textContent = 'Dados apagados';
    render();
    window.dispatchEvent(new Event('dna:nomes'));
  });
  if (typeof AuthSystem !== 'undefined' && AuthSystem.onChange) AuthSystem.onChange(() => { try { render(); } catch (e) { /* ainda carregando */ } });
  window.addEventListener('dna:nomes', () => { try { renderIdentidade(PlayerDNA.calcular(PlayerDNA.meusNomes())); } catch (e) { /* sem partidas */ } });
  let t = 0;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(render, 200); });
  window.DNAPagina = { render, tendencia, NOME_LONGO, PASSO, escala };
  render();
})();
