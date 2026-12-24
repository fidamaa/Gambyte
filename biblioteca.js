/* Biblioteca (/aprender/): marca os guias lidos, leva cada nível ao próximo
   guia não lido e filtra a lista pela busca. O que foi lido vem do mesmo
   lugar que os artigos gravam (aprender.js, chave gambyte_aprender). */
(function () {
  let lidos = {};
  try { lidos = (JSON.parse(localStorage.getItem('gambyte_aprender') || '{}') || {}).lidos || {}; } catch (e) { /* sem armazenamento */ }
  const lido = s => !!lidos[s];

  document.querySelectorAll('.bb-item[data-slug], .bb-card[data-slug]').forEach(a => a.classList.toggle('lido', lido(a.dataset.slug)));
  document.querySelectorAll('.bb-porta[data-guias]').forEach(p => {
    const guias = p.dataset.guias.split(' '), n = guias.filter(lido).length;
    if (!n) return;
    const prox = guias.find(s => !lido(s));
    p.querySelector('small').textContent = `${n} de ${guias.length} lidos`;
    if (prox) { p.href = '/aprender/' + prox; p.querySelector('.bb-porta-ir').textContent = 'Continuar'; }
    else { p.classList.add('completo'); p.querySelector('.bb-porta-ir').textContent = 'Rever'; }
  });

  // Primeira visita: pergunta se a pessoa já jogou. Quem já leu algum guia não vê.
  const pop = document.querySelector('.bb-pop');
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

  const campo = document.querySelector('.bb-busca input');
  if (!campo) return;
  const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const temas = [...document.querySelectorAll('.bb-tema')];
  const vazio = document.querySelector('.bb-vazio');
  const antes = document.querySelectorAll('.bb-treino, .bb-trilha, #aulas, .bb-artigos, [aria-labelledby="dest-t"]');
  campo.addEventListener('input', () => {
    const q = semAcento(campo.value.trim()).split(/\s+/).filter(Boolean);
    let algum = false;
    antes.forEach(e => { e.style.display = q.length ? 'none' : ''; });
    temas.forEach(t => {
      let n = 0;
      t.querySelectorAll('li').forEach(li => { const ok = q.every(p => semAcento(li.textContent).includes(p)); li.hidden = !ok; if (ok) n++; });
      t.hidden = !n;
      if (n) algum = true;
    });
    vazio.hidden = algum;
  });
  // Enter leva aos resultados
  campo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('todos').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
})();
