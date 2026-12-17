/* Puzzles (/puzzles): um puzzle atrás do outro, perto do rating do jogador.
   As posições ficam em js/data/puzzles/f<faixa>.json (faixas de 100 pontos,
   geradas por tools/build.mjs). Só a primeira tentativa conta: errar um
   lance ou pular desconta na hora; acertar tudo sem erro soma; resolver com
   a dica vale meio acerto. O rating (Elo) e os puzzles já vistos ficam
   no aparelho (GambytePuzzle.lerRating) e, logado, também na conta (puzzles-nuvem.js), e aparecem em "Seus temas", abaixo do tabuleiro.
   - O puzzle da vez fica guardado (gambyte_pz_atual): o F5 volta nele, e um
     erro já contado continua contando (não dá para fugir de um puzzle).
   - Pular mostra o resto da sequência no tabuleiro, lance a lance.
   - Resolvido de primeira: vai sozinho para o próximo. Nos outros casos,
     espera o botão "Próximo puzzle", para dar tempo de ver a solução.
   - Os quadradinhos do histórico abrem o puzzle de novo, só para rever. */
(function () {
  const G = window.GambytePuzzle;
  const raiz = document.querySelector('.pzp-pz');
  if (!G || !raiz) return;
  let faixas = [];
  try { faixas = JSON.parse(document.getElementById('pz-faixas').textContent).f || []; } catch (e) { faixas = []; }
  if (!faixas.length) return;

  const TEMAS = { mate: 'Mate', garfo: 'Garfo', cravada: 'Cravada', espeto: 'Espeto', descoberto: 'Ataque descoberto', pecasolta: 'Peça solta', desvio: 'Desvio', sacrificio: 'Sacrifício', promocao: 'Promoção', final: 'Final', abertura: 'Abertura' };
  const $ = sel => document.querySelector(sel);
  const el = {
    r: $('.pzp-r'), delta: $('.pzp-delta'), kicker: raiz.querySelector('.pz-kicker'), obj: raiz.querySelector('.pz-obj'),
    msg: raiz.querySelector('.pz-msg'), expl: raiz.querySelector('.pz-expl'), linha: raiz.querySelector('.pz-linha'),
    seguinte: $('.pzp-seguinte'), tema: $('.pzp-tema'), n: $('.pzp-n'), seq: $('.pzp-seq'), rec: $('.pzp-rec'), hist: $('.pzp-hist'),
  };
  const tt = document.createElement('p');
  tt.className = 'pzp-tt';
  el.expl.append(tt);

  let s = G.lerRating();
  let atual = null, contado = false, jogo = null, pedido = 0, terminado = false, timerProx = 0, revendo = false, refeito = false;

  // Puzzle da vez, para o F5 voltar nele
  const CHAVE_ATUAL = G.chave('gambyte_pz_atual');
  function lerAtual() {
    try { const a = JSON.parse(localStorage.getItem(CHAVE_ATUAL) || 'null'); return a && Array.isArray(a.p) && a.p.length >= 5 ? a : null; }
    catch (e) { return null; }
  }
  function gravarAtual(p, extra) {
    try { localStorage.setItem(CHAVE_ATUAL, JSON.stringify(Object.assign({ p }, extra))); } catch (e) { /* sem armazenamento */ }
  }
  let ultimoP = null, pendente = null;   // pendente: puzzle da vez deixado aberto para rever um anterior

  /* Puzzle do dia: o mesmo para todo mundo, troca à meia-noite de Brasília.
     Sai da data (dias desde 1970 em UTC-3): faixa 1800 a 2199 (mais difícil que os
     normais: é para parar e pensar) e posição fixa na lista. Fica à parte do
     puzzle da vez (gambyte_pz_dia {d, id, contado, fim}); outro id no mesmo dia
     (a faixa mudou) começa do zero, e a sequência do dia já contada fica. */
  const CHAVE_DIA = G.chave('gambyte_pz_dia');
  const hojeBR = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
  let dia = false;
  function lerDia(id) {
    try { const a = JSON.parse(localStorage.getItem(CHAVE_DIA) || 'null'); return a && a.d === hojeBR() && a.id === id ? a : {}; } catch (e) { return {}; }
  }
  function gravarDia(extra) {
    try { localStorage.setItem(CHAVE_DIA, JSON.stringify(Object.assign(lerDia(ultimoP[0]), extra, { d: hojeBR(), id: ultimoP[0] }))); } catch (e) { /* sem armazenamento */ }
  }
  async function puzzleDoDia() {
    const n = Math.floor((Date.now() - 3 * 36e5) / 864e5);
    const fxs = [18, 19, 20, 21].filter(f => faixas.includes(f));
    const l = fxs.length ? await carregar(fxs[n % fxs.length]) : [];
    return l.length ? l[(n * 7919) % l.length] : null;
  }
  function volteAmanha() {
    const n = window.GambyteSeq ? GambyteSeq.viva() : 0;
    return 'Volte amanhã para um novo puzzle do dia.' + (n ? ` Sequência: ${n} ${n === 1 ? 'dia' : 'dias'} de treino.` : '');
  }
  async function mostrarDia() {
    const meu = ++pedido;
    pendente = null;
    const p = await puzzleDoDia();
    if (meu !== pedido) return;
    if (!p) { voltarDoDia(); return; }
    const g = lerDia(p[0]);
    mostrar(p, g.contado, g.fim, true);
  }
  function voltarDoDia() {
    const g = lerAtual();
    if (g && !g.fim) mostrar(g.p, g.contado); else proximo();
  }

  // A página aparece de uma vez, já com o puzzle e as peças (ver js/pz-cedo.js)
  let revelado = false;
  function revelar() {
    if (revelado) return;
    revelado = true;
    const imgs = [...raiz.querySelectorAll('.pz-tab img')];
    const prontas = imgs.map(i => i.decode ? i.decode().catch(() => {}) : Promise.resolve());   // decodificada = pinta junto
    const fontes = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([Promise.all(prontas.concat(fontes)), new Promise(ok => setTimeout(ok, 1200))]).then(() => {
      requestAnimationFrame(() => {
        document.documentElement.classList.add('pz-montou');
        document.documentElement.classList.remove('pz-montando');
      });
    });
  }

  const cache = {};
  function carregar(fx) {
    if (!cache[fx]) {
      cache[fx] = fetch(`/js/data/puzzles/f${fx}.json`)
        .then(r => (r.ok ? r.json() : []))
        .catch(() => { delete cache[fx]; return []; });
    }
    return cache[fx];
  }

  function placar() {
    el.r.textContent = s.r;
    el.n.textContent = s.n;
    el.seq.textContent = s.seq;
    el.rec.textContent = s.rec;
    radar();
    // quanto cada puzzle mudou o rating: guardado (h[4]) ou, nos antigos, a diferença para o anterior
    const H = s.hist, i0 = Math.max(0, H.length - 12);
    el.hist.innerHTML = H.slice(i0).map((h, j) => {
      const i = i0 + j, d = h[4] != null ? h[4] : i ? h[1] - H[i - 1][1] : H.length < 400 ? h[1] - 800 : null;
      const txt = d == null ? '' : d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0';
      return `<li><button type="button" class="${h[3] ? 'ok' : 'erro'}" data-id="${h[2]}" data-r="${h[1]}" title="${h[3] ? 'Acertou' : 'Errou'} · ${txt} · rating ${h[1]} · abrir de novo" aria-label="${h[3] ? 'Acertou' : 'Errou'}, ${txt}, rating ${h[1]}. Abrir de novo">${txt}</button></li>`;
    }).join('');
  }

  /* Radar dos temas: um rating de desempenho por tema, com os puzzles já
     contados. Desempenho = dificuldade média + 400 × (acertos − erros) / feitos
     (acertou tudo: média + 400; errou tudo: média − 400). Só entra no radar o
     tema com MIN_TEMA puzzles ou mais. */
  const MIN_TEMA = 5;
  function desempenho(v) {
    // shortcut: puzzles de antes de gravar a dificuldade (v[3]) contam com o rating atual, que fica perto deles
    const media = ((v[2] || 0) + (v[1] - (v[3] || 0)) * s.r) / v[1];
    return Math.max(100, Math.round(media + 400 * (2 * v[0] - v[1]) / v[1]));
  }
  function radar() {
    const caixa = $('.pzp-radar');
    if (!caixa) return;
    const nome = t => TEMAS[t] || t;
    const temas = Object.entries(s.temas || {}).filter(([t, v]) => TEMAS[t] && v && v[1] > 0);
    const prontos = temas.filter(([, v]) => v[1] >= MIN_TEMA).map(([t, v]) => [t, desempenho(v), v[1]]);
    const faltam = temas.filter(([, v]) => v[1] < MIN_TEMA).sort((a, b) => b[1][1] - a[1][1])
      .map(([t, v]) => `${MIN_TEMA - v[1]} de ${nome(t)}`);
    const txtFaltam = faltam.length ? `<p class="pzp-rd-falta">Para entrar no radar ${faltam.length > 1 ? 'faltam' : 'falta'} ${faltam.slice(0, 4).join(', ').replace(/, ([^,]*)$/, ' e $1')}${faltam.length > 4 ? ' e outros' : ''}.</p>` : '';
    let frase, svg = '';
    const porNota = prontos.slice().sort((a, b) => b[1] - a[1]), bom = porNota[0], fraco = porNota[porNota.length - 1];
    const temDois = porNota.length >= 2 && bom[1] - fraco[1] >= 50;
    // o resumo do rating de puzzles (antes ficava no plano de treino do DNA)
    const card = (rot, val, cls, sub) => `<li${cls ? ` class="${cls}"` : ''}><span>${rot}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</li>`;
    const lista = s.n ? `<ul class="pzp-rd-lista">${card('Rating', s.r)}${card('Feitos', s.n)}${card('Acerto', Math.round(s.ok / s.n * 100) + '%', '', `${s.ok} de ${s.n}`)}${card('Melhor sequência', s.rec)}`
      + (temDois ? card('Melhor tema', nome(bom[0]), 'bom', `${bom[1]} · ${s.temas[bom[0]][0]} de ${bom[2]} certos`) + card('Para treinar', nome(fraco[0]), 'fraco', `${fraco[1]} · ${s.temas[fraco[0]][0]} de ${fraco[2]} certos`) : '')
      + '</ul>' + (temDois ? `<button type="button" class="pz-bt pzp-rd-treinar" data-tema="${fraco[0]}">Treinar ${nome(fraco[0])}</button>` : '') : '';
    if (prontos.length < 3) {
      frase = s.n ? `O radar aparece com ${MIN_TEMA} puzzles em pelo menos 3 temas.` : `Resolva puzzles e veja aqui em que temas você vai melhor. Cada tema entra com ${MIN_TEMA} puzzles.`;
    } else {
      // ordem fixa (a do menu de temas), para o desenho não mudar de lugar
      const ordem = Object.keys(TEMAS);
      prontos.sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0]));
      frase = bom[1] - fraco[1] < 50 ? 'Você está parecido em todos os temas do radar.'
        : `Você vai melhor em <b>${nome(bom[0])}</b> (${bom[1]}) e pior em <b class="fraco">${nome(fraco[0])}</b> (${fraco[1]}).`;
      // escala: do centro (lo) à borda (hi), em centenas
      const lo = Math.max(0, Math.floor((fraco[1] - 200) / 100) * 100), hi = Math.ceil((bom[1] + 100) / 100) * 100;
      const W = 460, H = 380, cx = W / 2, cy = H / 2 + 4, R = 128, n = prontos.length;
      const ponto = (i, f) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
      const xy = p => p.map(c => c.toFixed(1)).join(',');
      const aneis = [0.25, 0.5, 0.75, 1].map(f => `<polygon points="${prontos.map((_, i) => xy(ponto(i, f))).join(' ')}" class="rd-anel"/>`).join('');
      const raios = prontos.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${xy(ponto(i, 1)).replace(',', '" y2="')}" class="rd-raio"/>`).join('');
      const esc = [0.5, 1].map(f => `<text x="${cx + 4}" y="${(cy - R * f + 12).toFixed(1)}" class="rd-esc">${Math.round(lo + (hi - lo) * f)}</text>`).join('');
      const fr = v => Math.max(0.04, (v - lo) / (hi - lo));
      const forma = prontos.map(([, v], i) => xy(ponto(i, fr(v)))).join(' ');
      const pts = prontos.map(([t, v], i) => { const [x, y] = ponto(i, fr(v)); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" class="rd-pt${t === bom[0] ? ' bom' : t === fraco[0] ? ' fraco' : ''}"/>`; }).join('');
      const rotulos = prontos.map(([t, v, q], i) => {
        const [x, y] = ponto(i, 1.17), anc = Math.abs(x - cx) < 8 ? 'middle' : x > cx ? 'start' : 'end';
        const dy = y < cy - R * 0.8 ? -10 : y > cy + R * 0.8 ? 6 : -2;
        return `<text x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${anc}" class="rd-rot"><tspan>${nome(t)}</tspan><tspan x="${x.toFixed(1)}" dy="1.2em" class="rd-num">${v}</tspan><title>${nome(t)}: ${v} em ${q} puzzles</title></text>`;
      }).join('');
      const desc = prontos.map(([t, v, q]) => `${nome(t)}: ${v} (${q} puzzles)`).join('; ');
      svg = `<svg viewBox="0 0 ${W} ${H}" class="pzp-rd-svg" role="img" aria-label="Radar dos temas. ${desc}.">${aneis}${raios}${esc}<polygon points="${forma}" class="rd-forma"/>${pts}${rotulos}</svg>`;
    }
    caixa.innerHTML = `<div class="pzp-rd-txt"><h2>Seus temas</h2><p class="pzp-rd-frase">${frase}</p>${lista}${txtFaltam}<p class="pzp-rd-nota">Cada número é o rating que você mostra naquele tema, pela dificuldade dos puzzles e pelos acertos.</p></div>${svg}`;
  }

  // alvo um pouco acima do rating, para o jogador subir; faixa vizinha se a dele acabar
  async function escolher() {
    const tema = el.tema.value;
    const alvo = s.r + Math.round(Math.random() * 150 - 50);
    const fx0 = Math.min(faixas[faixas.length - 1], Math.max(faixas[0], Math.floor(alvo / 100)));
    const serve = (p, novos) => (!novos || !s.vistos[p[0]]) && (!tema || p[4].split(' ').includes(tema));
    for (const novos of [true, false]) {
      for (let d = 0; d < 30; d++) {
        for (const fx of d ? [fx0 + d, fx0 - d] : [fx0]) {
          if (!faixas.includes(fx)) continue;
          const c = (await carregar(fx)).filter(p => serve(p, novos));
          if (c.length) return c[Math.floor(Math.random() * c.length)];
        }
      }
      // todos do tema já vistos: libera para repetir os mais antigos
      if (novos) for (const fx of faixas) for (const p of await carregar(fx)) if (serve(p, false)) delete s.vistos[p[0]];
    }
    return null;
  }

  function contar(acertou) {
    if (contado || !atual) return;
    contado = true;
    if (dia) gravarDia({ contado: true });
    else if (ultimoP && !terminado) gravarAtual(ultimoP, { contado: true });
    const d = G.registrar(s, atual, acertou);
    dispatchEvent(new Event('gambyte-puzzles-contou'));   // vai para a conta (puzzles-nuvem.js)
    el.delta.textContent = d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0';
    el.delta.className = 'pzp-delta ' + (d > 0 ? 'sobe' : d < 0 ? 'desce' : '');
    placar();
  }

  // Um puzzle já feito, pelo id: procura nas faixas perto do rating da época.
  async function acharPorId(id, perto) {
    const fx0 = Math.floor(perto / 100);
    const ordem = faixas.slice().sort((a, b) => Math.abs(a - fx0) - Math.abs(b - fx0));
    for (const fx of ordem) { const p = (await carregar(fx)).find(x => x[0] === id); if (p) return p; }
    return null;
  }

  function mostrar(p, jaContado, rever, doDia) {
    const [id, fen, lances, rating, temas] = p;
    ultimoP = p; terminado = false; dia = !!doDia;
    clearTimeout(timerProx);
    const m = lances.split(' ');
    let f = fen;
    for (const u of m) f = G.jogar(f, u);
    const mate = f && G.ehMate(f), n = m.length / 2;
    const meu = fen.split(' ')[1] === 'w' ? 'b' : 'w';
    atual = { i: id, r: rating, t: temas ? temas.split(' ') : [] };
    contado = !!jaContado || !!rever;
    revendo = !!rever; refeito = false;
    s.vistos[id] = 1;
    G.gravarRating(s);
    if (!rever && !dia) gravarAtual(p, { contado });   // revendo: o F5 volta no puzzle da vez, não no revisto

    if (jogo) jogo.parar();
    raiz.querySelector('.pz-tab').innerHTML = G.tabuleiroHTML(fen, meu === 'b');
    const bts = raiz.querySelector('.pz-bts'), novo = bts.cloneNode(false);
    bts.replaceWith(novo);
    raiz.classList.remove('feito', 'vivo', 'perdeu');
    el.linha.textContent = '';
    el.expl.hidden = true;
    el.seguinte.hidden = true;
    el.delta.textContent = '';
    // dificuldade em destaque (estilo inline: o CSS dos puzzles é compartilhado por muitas páginas)
    el.kicker.innerHTML = (dia ? 'Puzzle do dia · ' : revendo ? 'Revendo · ' : '') + `Dificuldade <b style="display:inline-block;margin-left:6px;padding:4px 10px;border-radius:8px;background:rgba(63,214,154,.12);color:#8ff0c4;font:600 18px/1 'JetBrains Mono',monospace;vertical-align:middle">${rating}</b>`;
    el.obj.innerHTML = `<span class="tab-vez pzp-vez"><img src="${G.pecaSrc(meu === 'w' ? 'K' : 'k')}" alt="" width="22" height="22">Você joga de ${meu === 'w' ? 'brancas' : 'pretas'}</span>`;
    if (dia && rever) { el.seguinte.textContent = 'Você já fez o puzzle de hoje. ' + volteAmanha(); el.seguinte.hidden = false; }
    else if (revendo) { el.seguinte.textContent = 'Este puzzle já foi contado: aqui é só para rever.' + (pendente ? ' O Próximo volta para o puzzle que estava aberto.' : ''); el.seguinte.hidden = false; }
    const obj = mate ? `Mate em ${n}.` : n > 1 ? 'Ache a sequência que ganha.' : 'Ache o melhor lance.';
    tt.textContent = atual.t.length ? 'Tema: ' + atual.t.map(t => TEMAS[t] || t).join(', ') : '';

    jogo = new G.Puzzle(raiz, { f: fen, m, o: true, obj }, {
      dica: true,
      rotuloVer: 'Pular',
      erro: revendo ? 'Não é esse lance. Tente de novo.' : 'Não é esse lance. Conta como erro, mas você pode continuar.',
      aoErrar: () => contar(false),
      aoTerminar: ({ acertou, limpo, dica }) => {
        const rever = revendo || refeito; // já contado: só para treinar
        if (acertou && !contado) contar(dica ? 0.5 : true);
        if (acertou && rever) el.msg.textContent = 'Resolvido. Este já tinha sido contado.';
        else if (acertou && dica) el.msg.textContent = 'Resolvido com a dica: vale meio acerto.';
        else if (acertou && !limpo) el.msg.textContent = 'Resolvido, mas conta como erro (só a primeira tentativa vale).';
        else if (!acertou) el.msg.textContent = 'Completo. Esta era a sequência.';
        raiz.classList.toggle('perdeu', !acertou);
        terminado = true;
        if (dia) gravarDia({ contado: true, fim: true });
        else if (!revendo) gravarAtual(p, { contado: true, fim: true });
        const bt = document.createElement('button');
        bt.type = 'button'; bt.className = 'pz-bt pz-bt-prox';
        if (dia) bt.dataset.modo = 'puzzles'; else bt.dataset.acao = 'proximo';   // do dia: segue para os puzzles com rating
        bt.innerHTML = '<span>' + (dia ? 'Mais puzzles' : 'Próximo puzzle') + '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
        raiz.querySelector('.pz-bts .pz-bt-prox')?.remove();
        raiz.querySelector('.pz-bts').prepend(bt);
        // De primeira: segue sozinho. Nos outros casos, a pessoa vê a solução e clica.
        if (dia) { el.seguinte.textContent = volteAmanha(); el.seguinte.hidden = false; }
        else if (limpo && !rever) {
          el.seguinte.textContent = 'Próximo puzzle em instantes…';
          el.seguinte.hidden = false;
          timerProx = setTimeout(proximo, 1600);
        } else el.seguinte.hidden = true;
      },
      aoRecomecar: () => { clearTimeout(timerProx); el.seguinte.hidden = true; raiz.classList.remove('perdeu'); refeito = true; },
    });
    revelar();
  }

  async function proximo() {
    const meu = ++pedido;
    clearTimeout(timerProx);
    el.seguinte.hidden = true;
    // depois de rever um anterior, volta no puzzle que estava aberto (não dá para fugir dele)
    if (pendente) { const x = pendente; pendente = null; mostrar(x.p, x.contado); return; }
    const p = await escolher();
    if (meu !== pedido) return;
    if (p) mostrar(p);
    else { el.msg.textContent = 'Não foi possível carregar os puzzles. Confira a conexão e recarregue a página.'; revelar(); }
  }

  raiz.addEventListener('click', e => { if (e.target.closest('[data-acao="proximo"]')) proximo(); });
  // Abas "Puzzles" e "Do dia" (a troca de aba em si fica em puzzles-posicoes.js)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-modo]');
    if (!b) return;
    if (b.dataset.modo === 'dia' && !dia) mostrarDia();
    else if (b.dataset.modo === 'puzzles' && dia) voltarDoDia();
  });
  // Quadradinho do histórico: abre aquele puzzle de novo, sem mexer no rating.
  el.hist.addEventListener('click', async e => {
    const b = e.target.closest('button[data-id]');
    if (!b) return;
    // puzzle da vez ainda aberto: fica guardado e o Próximo volta nele
    if (atual && !terminado && !revendo && !dia && ultimoP) pendente = { p: ultimoP, contado };
    const meu = ++pedido;
    const p = await acharPorId(b.dataset.id, +b.dataset.r);
    if (meu === pedido && p) mostrar(p, true, true);
  });

  // "Treinar <tema fraco>": escolhe o tema e sobe para o tabuleiro
  $('.pzp-radar')?.addEventListener('click', e => {
    const b = e.target.closest('[data-tema]');
    if (!b) return;
    el.tema.value = b.dataset.tema;
    el.tema.dispatchEvent(new Event('change'));
    raiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // Trocar o tema não pula o puzzle da vez: vale a partir do próximo.
  el.tema.addEventListener('change', () => {
    if (dia) { document.querySelector('.pzp-modos [data-modo="puzzles"]')?.click(); return; }
    if (!atual || terminado) { proximo(); return; }
    el.seguinte.textContent = 'O tema escolhido vale a partir do próximo puzzle.';
    el.seguinte.hidden = false;
  });
  // outra aba resolveu puzzles: o rating mostrado acompanha
  addEventListener('storage', e => { if (e.key === G.chave('gambyte_puzzles')) { s = G.lerRating(); placar(); } });
  // o rating da conta chegou (puzzles-nuvem.js)
  addEventListener('gambyte-puzzles', () => { s = G.lerRating(); placar(); });
  placar();
  // Pré-lance ligado/desligado (o motor lê gambyte_prelance_v1), ao lado do botão de som
  const modos = $('.pzp-modos');
  if (modos) {
    const bp = document.createElement('button');
    bp.type = 'button'; bp.className = 'som-btn pre-btn'; bp.setAttribute('aria-label', 'Pré-lance');
    const pintarPre = () => {
      let on = true;
      try { on = localStorage.getItem('gambyte_prelance_v1') !== '0'; } catch (e) { /* ok */ }
      bp.setAttribute('aria-pressed', String(on));
      bp.title = on ? 'Pré-lance ligado: marque o próximo lance enquanto o adversário joga (clique para desligar)' : 'Pré-lance desligado (clique para ligar)';
      bp.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>' + (on ? '' : '<path d="M4 20 20 4"/>') + '</svg>';
    };
    bp.addEventListener('click', () => {
      try { localStorage.setItem('gambyte_prelance_v1', bp.getAttribute('aria-pressed') === 'true' ? '0' : '1'); } catch (e) { /* ok */ }
      pintarPre();
    });
    pintarPre();
    modos.after(bp);
  }
  // ?tema=garfo (vindo do plano de treino do DNA): já começa no tema
  const temaPedido = new URLSearchParams(location.search).get('tema');
  if (new URLSearchParams(location.search).get('dia') === '1') mostrarDia();
  else if (temaPedido && TEMAS[temaPedido]) {
    el.tema.value = temaPedido;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* ok */ }
    proximo();
  } else {
    // F5: volta no puzzle da vez (se ele não terminou); senão, um novo.
    const guardado = lerAtual();
    if (guardado && !guardado.fim) mostrar(guardado.p, guardado.contado);
    else proximo();
  }

  // Lance digitado (teclado e leitor de tela)
  const fz = document.querySelector('.pz-digitar'), iz = document.getElementById('pz-lance');
  if (fz && iz) {
    iz.addEventListener('input', () => iz.setCustomValidity(''));
    fz.addEventListener('submit', e => {
      e.preventDefault();
      if (!iz.value.trim() || !jogo || !jogo.digitar) return;
      if (jogo.digitar(iz.value)) { iz.value = ''; return; }
      iz.setCustomValidity(`"${iz.value.trim()}" não é um lance possível nesta posição.`);
      iz.reportValidity();
    });
  }
})();
