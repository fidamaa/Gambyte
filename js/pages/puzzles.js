/* Puzzles (/puzzles): um puzzle atrás do outro, perto do rating do jogador.
   As posições ficam em js/data/puzzles/f<faixa>.json (faixas de 100 pontos,
   geradas por tools/build.mjs). Só a primeira tentativa conta: errar um
   lance ou pular desconta na hora; acertar tudo sem erro soma; resolver com
   a dica vale meio acerto. O rating (Elo) e os puzzles já vistos ficam
   neste aparelho (GambytePuzzle.lerRating) e aparecem no DNA.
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
  let ultimoP = null;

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
    el.hist.innerHTML = s.hist.slice(-12).map(h => `<li><button type="button" class="${h[3] ? 'ok' : 'erro'}" data-id="${h[2]}" data-r="${h[1]}" title="${h[3] ? 'Acertou' : 'Errou'} · rating ${h[1]} · abrir de novo" aria-label="${h[3] ? 'Acertou' : 'Errou'}, rating ${h[1]}. Abrir de novo"></button></li>`).join('');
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
    if (ultimoP && !terminado) gravarAtual(ultimoP, { contado: true });
    const d = G.registrar(s, atual, acertou);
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

  function mostrar(p, jaContado, rever) {
    const [id, fen, lances, rating, temas] = p;
    ultimoP = p; terminado = false;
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
    gravarAtual(p, { contado });

    if (jogo) jogo.parar();
    raiz.querySelector('.pz-tab').innerHTML = G.tabuleiroHTML(fen, meu === 'b');
    const bts = raiz.querySelector('.pz-bts'), novo = bts.cloneNode(false);
    bts.replaceWith(novo);
    raiz.classList.remove('feito', 'vivo', 'perdeu');
    el.linha.textContent = '';
    el.expl.hidden = true;
    el.seguinte.hidden = true;
    el.delta.textContent = '';
    el.kicker.textContent = (revendo ? 'Revendo · ' : '') + `Dificuldade ${rating}`;
    el.obj.innerHTML = `<span class="tab-vez pzp-vez"><img src="${G.pecaSrc(meu === 'w' ? 'K' : 'k')}" alt="" width="22" height="22">Você joga de ${meu === 'w' ? 'brancas' : 'pretas'}</span>`;
    if (revendo) { el.seguinte.textContent = 'Este puzzle já foi contado: aqui é só para rever.'; el.seguinte.hidden = false; }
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
        gravarAtual(p, { contado: true, fim: true });
        const bt = document.createElement('button');
        bt.type = 'button'; bt.className = 'pz-bt pz-bt-prox'; bt.dataset.acao = 'proximo';
        bt.innerHTML = '<span>Próximo puzzle</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
        raiz.querySelector('.pz-bts [data-acao="proximo"]')?.remove();
        raiz.querySelector('.pz-bts').prepend(bt);
        // De primeira: segue sozinho. Nos outros casos, a pessoa vê a solução e clica.
        if (limpo && !rever) {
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
    const p = await escolher();
    if (meu !== pedido) return;
    if (p) mostrar(p);
    else { el.msg.textContent = 'Não foi possível carregar os puzzles. Confira a conexão e recarregue a página.'; revelar(); }
  }

  raiz.addEventListener('click', e => { if (e.target.closest('[data-acao="proximo"]')) proximo(); });
  // Quadradinho do histórico: abre aquele puzzle de novo, sem mexer no rating.
  el.hist.addEventListener('click', async e => {
    const b = e.target.closest('button[data-id]');
    if (!b || (atual && !terminado && !contado)) {
      if (b) { el.seguinte.textContent = 'Termine ou pule o puzzle da vez para rever um anterior.'; el.seguinte.hidden = false; }
      return;
    }
    const meu = ++pedido;
    const p = await acharPorId(b.dataset.id, +b.dataset.r);
    if (meu === pedido && p) mostrar(p, true, true);
  });

  // Trocar o tema não pula o puzzle da vez: vale a partir do próximo.
  el.tema.addEventListener('change', () => {
    if (!atual || terminado) { proximo(); return; }
    el.seguinte.textContent = 'O tema escolhido vale a partir do próximo puzzle.';
    el.seguinte.hidden = false;
  });
  // outra aba resolveu puzzles: o rating mostrado acompanha
  addEventListener('storage', e => { if (e.key === G.chave('gambyte_puzzles')) { s = G.lerRating(); placar(); } });
  placar();
  // ?tema=garfo (vindo do plano de treino do DNA): já começa no tema
  const temaPedido = new URLSearchParams(location.search).get('tema');
  if (temaPedido && TEMAS[temaPedido]) {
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
