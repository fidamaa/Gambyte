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

  const campo = document.querySelector('.bb-busca input');
  if (!campo) return;
  const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const temas = [...document.querySelectorAll('.bb-tema')];
  const vazio = document.querySelector('.bb-vazio');
  campo.addEventListener('input', () => {
    const q = semAcento(campo.value.trim()).split(/\s+/).filter(Boolean);
    let algum = false;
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
