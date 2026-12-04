/* Puzzles (/puzzles): um puzzle atrás do outro, perto do rating do jogador.
   As posições ficam em js/data/puzzles/f<faixa>.json (faixas de 100 pontos,
   geradas por tools/build.mjs). Errar um lance ou ver a solução conta como
   erro; o rating (Elo) e os puzzles já vistos ficam neste aparelho
   (GambytePuzzle.lerRating) e aparecem no DNA. */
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
    prox: $('.pzp-prox'), tema: $('.pzp-tema'), n: $('.pzp-n'), seq: $('.pzp-seq'), rec: $('.pzp-rec'), hist: $('.pzp-hist'),
  };
  const tt = document.createElement('p');
  tt.className = 'pzp-tt';
  el.expl.append(tt);

  let s = G.lerRating();
  let atual = null, contado = false, jogo = null, pedido = 0;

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
    el.hist.innerHTML = s.hist.slice(-12).map(h => `<li class="${h[3] ? 'ok' : 'erro'}" title="${h[3] ? 'Acertou' : 'Errou'} · rating ${h[1]}"></li>`).join('');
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
    const d = G.registrar(s, atual, acertou);
    el.delta.textContent = d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0';
    el.delta.className = 'pzp-delta ' + (d > 0 ? 'sobe' : d < 0 ? 'desce' : '');
    placar();
  }

  function mostrar(p) {
    const [id, fen, lances, rating, temas] = p;
    const m = lances.split(' ');
    let f = fen;
    for (const u of m) f = G.jogar(f, u);
    const mate = f && G.ehMate(f), n = m.length / 2;
    const meu = fen.split(' ')[1] === 'w' ? 'b' : 'w';
    atual = { i: id, r: rating, t: temas ? temas.split(' ') : [] };
    contado = false;
    s.vistos[id] = 1;
    G.gravarRating(s);

    if (jogo) jogo.parar();
    raiz.querySelector('.pz-tab').innerHTML = G.tabuleiroHTML(fen, meu === 'b');
    const bts = raiz.querySelector('.pz-bts'), novo = bts.cloneNode(false);
    bts.replaceWith(novo);
    raiz.classList.remove('feito', 'vivo');
    el.linha.textContent = '';
    el.expl.hidden = true;
    el.prox.hidden = true;
    el.delta.textContent = '';
    el.kicker.textContent = `Dificuldade ${rating}`;
    el.obj.innerHTML = `<span class="tab-vez ${meu === 'w' ? 'vb' : 'vp'}">Você joga de ${meu === 'w' ? 'brancas' : 'pretas'}</span>`;
    const obj = mate ? `Mate em ${n}.` : n > 1 ? 'Ache a sequência que ganha.' : 'Ache o melhor lance.';
    tt.textContent = atual.t.length ? 'Tema: ' + atual.t.map(t => TEMAS[t] || t).join(', ') : '';

    jogo = new G.Puzzle(raiz, { f: fen, m, o: true, obj }, {
      erro: 'Não é esse lance. Este puzzle conta como erro, mas você pode continuar.',
      aoErrar: () => contar(false),
      aoTerminar: ({ acertou }) => {
        if (acertou && !contado) contar(true);
        else if (acertou) el.msg.textContent = 'Resolvido, mas conta como erro.';
        el.prox.hidden = false;
        el.prox.focus({ preventScroll: true });
      },
    });
  }

  async function proximo() {
    const meu = ++pedido;
    el.prox.hidden = true;
    const p = await escolher();
    if (meu !== pedido) return;
    if (p) mostrar(p);
    else el.msg.textContent = 'Não foi possível carregar os puzzles. Confira a conexão e recarregue a página.';
  }

  el.prox.addEventListener('click', proximo);
  el.tema.addEventListener('change', proximo);
  // outra aba resolveu puzzles: o rating mostrado acompanha
  addEventListener('storage', e => { if (e.key === 'gambyte_puzzles') { s = G.lerRating(); placar(); } });
  placar();
  proximo();
})();
