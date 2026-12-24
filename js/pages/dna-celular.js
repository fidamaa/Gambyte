/* DNA no celular: uma tela só. Ficam à vista quem você é, os números e o pior problema;
   cada seção, o treino de hoje e a teia abrem numa folha por cima (GambyteFolha, menu.js).
   Dentro das seções, os blocos são caixas que abrem ao toque. O CSS está em css/dna-hub.css.
   No computador só o aviso do DNA de exemplo recolhe. Roda antes dos outros scripts do DNA,
   com a página ainda oculta. */
(function () {
  const CAIXAS = [
    ['#dna-exemplo>div:first-child', 'Este é um DNA de exemplo'],
    ['.dna-evo-bloco', 'Sua evolução'], ['.dna-rating-bloco', 'Seu nível'],
    ['[aria-labelledby="h-comp-tit"]', 'Comparar períodos'], ['#dna-estilo', 'Seu estilo'], ['.dna-erros-bloco', 'Erros por partida'], ['#sec-partidas', 'Partidas analisadas'],
  ];
  const mq = matchMedia('(max-width: 760px)');
  const $ = s => document.querySelector(s);
  const abrir = (cx, sim) => { cx.classList.toggle('aberta', sim); cx.firstChild.setAttribute('aria-expanded', sim); };
  function montar() {
    CAIXAS.forEach(([sel, nome], i) => {
      if ((i ? !mq.matches : mq.matches) || document.getElementById('cx-' + i)) return;
      const el = $(sel);
      if (!el) return;
      const cx = document.createElement('div');
      cx.className = 'cx';
      cx.innerHTML = `<button type="button" class="cx-bt" aria-controls="cx-${i}"><span>${nome}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="cx-dentro" id="cx-${i}"></div>`;
      el.replaceWith(cx);
      cx.lastChild.append(el);
      abrir(cx, false);
    });
  }

  /* ── As folhas ── */
  const svg = d => `<svg class="tj-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONE = {
    teia: '<path d="M12 2.5 20.5 7.5v9L12 21.5l-8.5-5v-9z"/><path d="M12 7.5l4.3 2.5v4.9L12 17.4 7.7 14.9V10z"/>',
    erros: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
    aberturas: '<path d="M12 6.5C10 5 7 4.5 3 5v14c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5v14"/>',
    evolucao: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    metodo: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  };
  const CAVALO = '<span class="carregador"><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><i></i></span>';
  const CURTO = { erros: 'Erros', aberturas: 'Aberturas', evolucao: 'Evolução' };
  const secoes = [...document.querySelectorAll('.dna-sec')], folhas = {};
  let treino, teia, exemplo, contas;
  function montarFolhas() {
    if (!mq.matches || folhas.erros) return;
    for (const s of secoes) {
      const k = s.dataset.sec, cab = s.firstElementChild;
      const d = folhas[k] = GambyteFolha(cab.querySelector('h2').textContent, cab.querySelector('.sec-res'), s.querySelector('.sec-dentro'));
      cab.insertAdjacentHTML('afterbegin', svg(ICONE[k]));
      if (CURTO[k]) { const h = cab.querySelector('h2'); h.setAttribute('aria-label', h.textContent); h.textContent = CURTO[k]; }
      s.append(d);
      d.addEventListener('close', () => { if (document.body.dataset.hub === k) DNAHub.mostrar(''); });
    }
    folhas.metodo.lastChild.append($('body>.info-footer'));   // embaixo da tela não há mais página
    const visao = $('#sec-visao'), el = $('#dna-teia');
    teia = GambyteFolha('Seu jogo inteiro', el);
    for (const f of [teia, folhas.evolucao]) f.lastChild.insertAdjacentHTML('beforeend', '<button type="button" class="dna-btn dna-btn-sec dna-ver-metodo">Como o DNA é calculado</button>');
    treino = GambyteFolha('Treino de hoje');
    treino.classList.add('dna-treino-hoje');
    visao.insertAdjacentHTML('beforeend', `<button type="button" class="dna-tj" data-folha="teia" aria-haspopup="dialog">${svg(ICONE.teia)}Jogo todo</button>`);
    visao.append(teia, treino);
    exemplo = GambyteFolha('DNA de exemplo', $('#dna-exemplo>div:first-child'), $('#dex-sair'));
    $('#dna-exemplo').prepend(Object.assign(document.createElement('button'), { type: 'button', className: 'dna-ex-sobre', innerHTML: `<span>DNA de exemplo</span>${svg(ICONE.metodo)}` }));
    $('#dna-exemplo').append(exemplo);
    $('#dex-sair').addEventListener('click', () => exemplo.close());
    // Contas vinculadas: à vista, uma linha de altura fixa; o texto inteiro e a escolha da conta, na folha.
    contas = GambyteFolha('Suas partidas', $('#dc-status'), $('.dc-topo'));
    $('#dna-contas').innerHTML = `<div class="dc-linha"><button type="button" class="dc-abre" aria-haspopup="dialog"><i class="dc-sinal" aria-hidden="true">${CAVALO}</i><span role="status"></span><em></em>${svg(ICONE.metodo)}</button><button type="button" class="dc-continuar" hidden>Continuar</button><i class="dc-feito" aria-hidden="true"></i></div>`;
    $('#dna-contas').append(contas);
    $('#sec-aberturas .sec-dentro').insertAdjacentHTML('afterbegin', '<ol class="dg dna-ab-pior"></ol>');
  }
  window.DNACelular = {
    // a linha das contas (js/pages/dna-contas.js): só o conteúdo muda, a altura nunca
    andamento(a) {
      if (!contas) return;
      const l = $('.dc-linha'), t = l.querySelector('[role=status]');
      for (const k of ['girando', 'certo', 'erro']) l.classList.toggle(k, a[k]);
      if (t.textContent !== a.texto) t.textContent = a.texto;
      l.querySelector('.dc-continuar').hidden = !a.falta;
      l.querySelector('.dc-feito').style.transform = `scaleX(${a.feito})`;
    },
    fonte(nome) { if (contas) $('.dc-linha em').textContent = nome; },
    vale: () => mq.matches && !!folhas.erros,
    // a seção aberta manda (js/pages/dna-hub.js); aqui a folha dela só acompanha
    abrir(qual) {
      for (const k in folhas) {
        const d = folhas[k];
        if (k === qual && !d.open) { [treino, teia, exemplo, contas].forEach(x => x.open && x.close()); if (mq.matches) d.showModal(); }
        else if (k !== qual && d.open) d.close();
      }
    },
    // o cartão do pior problema acabou de ser escrito: o treino vai para a folha dele, e a pior abertura, para a das aberturas
    treino() {
      if (!this.vale()) return;
      const um = $('#dna-prioridades .dg-1'), outra = $('#dna-prioridades .dg-i:not(.dg-1,.dg-falta)');
      if (um) {
        treino.lastChild.replaceChildren(um.querySelector('.dg-oq'), um.querySelector('.vg-dose'));
        um.querySelector('.dg-ac').insertAdjacentHTML('afterbegin', '<button type="button" class="dna-btn" data-folha="treino" aria-haspopup="dialog">Treino de hoje</button>');
      }
      $('.dna-ab-pior').replaceChildren(...(outra ? [outra] : []));
    },
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('.cx-bt');
    if (b) abrir(b.parentElement, !b.parentElement.classList.contains('aberta'));
    const f = e.target.closest('[data-folha]');
    if (f) ({ teia, treino })[f.dataset.folha].showModal();
    if (e.target.closest('.dna-ex-sobre')) exemplo.showModal();
    if (e.target.closest('.dc-abre')) contas.showModal();
    if (e.target.closest('.dc-linha .dc-continuar')) DNASync.sincronizar();
    if (e.target.closest('.dna-ver-metodo')) DNAHub.ir('metodo');
    // nome da teia ou abertura da lista: a folha vai até a parte que explica
    const ver = e.target.closest('#dna-radar [data-k]') ? '#dna-radar-info' : e.target.closest('#ex-aberturas button') ? '.ex-palco' : '';
    if (ver && mq.matches) $(ver).dispatchEvent(new Event('folha:ver', { bubbles: true }));
  });
  // shortcut: quem alarga a janela depois de abrir no celular continua com as folhas até recarregar
  mq.addEventListener('change', () => { montarFolhas(); montar(); });
  montarFolhas();
  montar();
})();
