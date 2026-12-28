/* Biblioteca no computador (css/biblioteca-pc.css): o # do endereço diz a área aberta e o assunto; os botões passam as páginas da lista.
   Carregado no fim da página sem defer: a área certa já está escolhida quando a tela aparece. No celular quem cuida é biblioteca.js. */
(function () {
  const bb = document.querySelector('main.bb'), $ = s => bb.querySelector(s), $$ = s => [...bb.querySelectorAll(s)];
  const pag = $('.bb-pag'), [ant, prox] = pag.querySelectorAll('button'), campo = $('.bb-busca input');
  const lista = () => (bb.classList.contains('buscando') ? $('.bb-temas') : bb.dataset.area === 'aulas' ? $('.bb-aulas') : $('.bb-tema.on>ul'));
  const pc = matchMedia(document.querySelector('link[href*="biblioteca-pc.css"]').media);
  let n = 0;
  // Os guias enchem a coluna de cima para baixo e seguem para o lado: uma página é uma largura da lista.
  function pagina(vai) {
    $$('.bb-temas,.bb-tema>ul,.bb-aulas').forEach(l => (l.style.width = ''));
    if (!pc.matches) return;
    const l = lista(), larg = l ? Math.floor(l.getBoundingClientRect().width) + 12 : 0;   // 12 = espaço entre as colunas
    if (!l || larg < 13) return;
    l.style.width = larg - 12 + 'px';   // largura inteira: a rolagem arredonda e cortava a borda da última coluna
    const itens = [...l.querySelectorAll('.bb-item,.bb-aula')].filter(a => a.offsetParent);
    l.classList.remove('folga');
    const total = itens.length ? Math.ceil((l.scrollWidth - 2) / larg) : 1;
    n = Math.min(Math.max(vai, 0), total - 1);
    if (total > 1) { l.style.setProperty('--ult', total * Math.round(larg / (itens[0].offsetWidth + 12)) + 1); l.classList.add('folga'); }
    l.scrollLeft = n * larg;
    const r = l.getBoundingClientRect();
    itens.forEach(a => { const x = a.getBoundingClientRect(); a.tabIndex = x.left >= r.left - 2 && x.right <= r.right + 2 ? 0 : -1; });
    pag.classList.toggle('uma', total < 2);
    pag.querySelector('span').textContent = `${n + 1} de ${total}`;
    ant.disabled = !n; prox.disabled = n === total - 1;
    if (n !== ((history.state || {}).bbPag || 0) && !bb.classList.contains('buscando')) history.replaceState({ ...history.state, bbPag: n }, '');
  }
  function area() {
    for (const e of [$('.bb-volta'), $('.bb-op'), $('.bb-assuntos-pc'), pag, $('.bb-pe')]) e.hidden = !pc.matches;
    if (!pc.matches) return;
    const el = document.getElementById(location.hash.slice(1));
    const tema = el && el.matches('.bb-tema') ? el : null;
    const qual = tema || (el && (el.id === 'artigos' || el.id === 'todos')) ? 'artigos' : el && el.closest('.bb-trilha') ? 'trilha' : el && (el.id === 'aulas' || el.id === 'sobre') ? el.id : '';
    if (qual) bb.dataset.area = qual; else delete bb.dataset.area;
    const on = tema || $('.bb-tema');
    $$('.bb-tema').forEach(t => t.classList.toggle('on', t === on));
    $$('.bb-assuntos-pc a').forEach(a => (a.hash === '#' + on.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    pagina((history.state || {}).bbPag || 0);
  }
  const limpar = () => { if (campo.value) { campo.value = ''; campo.dispatchEvent(new Event('input')); } };
  ant.addEventListener('click', () => pagina(n - 1));
  prox.addEventListener('click', () => pagina(n + 1));
  $('.bb-volta').addEventListener('click', e => { if (campo.value) { e.preventDefault(); limpar(); } });   // da busca, volta para onde estava
  addEventListener('hashchange', () => { if (pc.matches) limpar(); area(); });
  pc.addEventListener('change', area);
  campo.addEventListener('input', () => requestAnimationFrame(() => pagina(0)));
  addEventListener('resize', () => pagina(n));
  area();
  bb.classList.add('pronto');
})();
