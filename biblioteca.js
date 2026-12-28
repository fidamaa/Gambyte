/* Biblioteca (/aprender/): marca os guias lidos, leva cada nível ao próximo
   guia não lido e filtra a lista pela busca. O que foi lido vem do mesmo
   lugar que os artigos gravam (aprender.js, chave gambyte_aprender).
   No celular a página é uma tela só: cada parte abre numa caixa (GambyteFolha, menu.js). */
(function () {
  let lidos = {};
  try { lidos = (JSON.parse(localStorage.getItem('gambyte_aprender') || '{}') || {}).lidos || {}; } catch (e) { /* sem armazenamento */ }
  const lido = s => !!lidos[s];
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

  $$('.bb-item[data-slug], .bb-card[data-slug]').forEach(a => a.classList.toggle('lido', lido(a.dataset.slug)));
  $$('.bb-porta[data-guias]').forEach(p => {
    const guias = p.dataset.guias.split(' '), n = guias.filter(lido).length;
    if (!n) return;
    const prox = guias.find(s => !lido(s));
    p.querySelector('small').textContent = `${n} de ${guias.length} lidos`;
    if (prox) { p.href = '/aprender/' + prox; p.querySelector('.bb-porta-ir').textContent = 'Continuar'; }
    else { p.classList.add('completo'); p.querySelector('.bb-porta-ir').textContent = 'Rever'; }
  });

  /* ── Celular: as caixas ── */
  const mq = matchMedia('(max-width: 760px)');
  // mostra partes da página numa folha (soltas ou num item que abre: [nome, ...peças]) e, ao fechar, devolve cada uma ao seu lugar
  function folha(titulo, ...partes) {
    const volta = partes.flat().filter(e => e.nodeType).map(e => { const m = document.createComment(''); e.replaceWith(m); return () => m.replaceWith(e); });
    const d = GambyteFolha(titulo, ...partes.map(p => {
      if (!Array.isArray(p)) return p;
      const i = document.createElement('details');
      i.append(document.createElement('summary'), ...p.slice(1));
      i.firstChild.textContent = p[0];
      return i;
    }));
    d.classList.add('bb-folha');
    d.addEventListener('close', () => { volta.forEach(f => f()); d.remove(); });
    $('main.bb').append(d);
    d.showModal();
  }
  // um nível: o que ele traz, o próximo guia e a trilha inteira, na ordem
  function nivel(p) {
    const ir = document.createElement('a'), ol = document.createElement('ol'), guia = s => $(`.bb-item[data-slug="${s}"]`);
    ir.className = 'btn-ap btn-ap-solid';
    ir.href = p.href;
    ir.textContent = p.querySelector('.bb-porta-ir').textContent + ': ' + guia(p.pathname.split('/').pop()).querySelector('.bb-item-t').textContent;
    ol.append(...p.dataset.guias.split(' ').map(s => guia(s).parentElement.cloneNode(true)));
    folha(p.querySelector('strong').textContent, p.querySelector('p').cloneNode(true), ir, ol);
  }
  function abrir(qual) {
    if (!mq.matches || $('dialog[open]')) return false;
    const el = document.getElementById(qual);
    if (qual === 'aulas') folha('Aulas rápidas', el);
    else if (qual === 'mais') folha('Mais da Biblioteca', ...[['Para ler agora', '[aria-labelledby="dest-t"]'], ['Também na Biblioteca', '[aria-labelledby="tb-t"]'],
      ['Do estudo para a prática', '.bb>.ap-cta'], ['Sobre os guias', '.bb-sub, .bb-trilha>.bb-h2p, .bb-sobre'], ['Sobre o Gambyte', 'body>.info-footer']].map(([nome, sel]) => [nome, ...$$(sel)]));
    else if (el && el.matches('.bb-tema')) folha(el.querySelector('h3').firstChild.textContent, el);
    else if (el && el.matches('.bb-porta[data-guias]')) nivel(el);
    else return false;
    return true;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-caixa]'), p = e.target.closest('.bb-porta[data-guias]');
    if (b) abrir(b.dataset.caixa);
    else if (p && !e.ctrlKey && !e.metaKey && abrir(p.id)) e.preventDefault();
  });
  const peloEndereco = () => abrir(location.hash.slice(1));
  addEventListener('hashchange', peloEndereco);
  peloEndereco();

  // Primeira visita: pergunta se a pessoa já jogou. Quem já leu algum guia não vê.
  const pop = $('.bb-pop');
  let perguntou = true;
  try { perguntou = !!localStorage.getItem('gambyte_bib_pergunta'); } catch (e) { /* sem armazenamento: não pergunta */ }
  if (pop && pop.showModal && !perguntou && !Object.keys(lidos).length && !location.hash) {
    try { localStorage.setItem('gambyte_bib_pergunta', '1'); } catch (e) { /* idem */ }
    pop.showModal();
    pop.addEventListener('click', e => {
      const r = pop.getBoundingClientRect(); // clique fora da caixa fecha
      if (e.target === pop && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) { pop.close(); return; }
      const b = e.target.closest('button[data-resp]');
      if (b) pop.close();
    });
  }

  const campo = $('.bb-busca input');
  if (!campo) return;
  const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const temas = $$('.bb-tema');
  const vazio = $('.bb-vazio');
  const antes = $$('.bb-treino, .bb-trilha, .bb-caixas, #aulas, .bb-artigos, [aria-labelledby="dest-t"]');
  campo.addEventListener('input', () => {
    const q = semAcento(campo.value.trim()).split(/\s+/).filter(Boolean);
    let algum = false;
    antes.forEach(e => { e.style.display = q.length ? 'none' : ''; });
    $('main.bb').classList.toggle('buscando', !!q.length);   // celular: a lista toma o lugar dos botões
    temas.forEach(t => {
      let n = 0;
      t.querySelectorAll('li').forEach(li => { const ok = q.every(p => semAcento(li.textContent).includes(p)); li.hidden = !ok; if (ok) n++; });
      t.hidden = !n;
      if (n) algum = true;
    });
    vazio.hidden = algum;
  });
  // Enter leva aos resultados
  campo.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (mq.matches || getComputedStyle(document.documentElement).overflowY === 'hidden') campo.blur();   // guarda o teclado: a lista já está logo abaixo (no computador, tela parada)
    else document.getElementById('todos').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
})();
