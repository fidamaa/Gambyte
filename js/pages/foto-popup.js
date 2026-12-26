/* Pop-up do botão "Foto" da barra de cima.
   - Fica preso ao botão, por cima de tudo (inclusive do menu).
   - "Tirar foto" só no celular; no computador, só escolher a imagem.
   - Avisa quantas fotos a pessoa pode usar e, se já usou, avisa e trava.
   O limite de verdade é o do servidor (foto-gratis), e a foto só conta
   quando a pessoa confirma o tabuleiro no editor. Aqui se guarda, no
   aparelho, que ela já foi usada, para avisar na hora do clique. */
(function () {
  const $ = id => document.getElementById(id);
  const KEY = 'gambyte_foto_usada_v1';
  const btn = $('hero-foto');
  const toque = () => matchMedia('(hover: none) and (pointer: coarse)').matches;
  const hoje = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);   // dia de Brasília, como o servidor
  const sessao = () => { try { return typeof AuthSystem !== 'undefined' ? AuthSystem.currentSession() : null; } catch (e) { return null; } };
  const ehPro = () => { try { return typeof AuthSystem !== 'undefined' && AuthSystem.isPremium(); } catch (e) { return false; } };
  const ler = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };

  // Chamado quando o servidor gasta (na confirmação) ou recusa a foto.
  function marcarUsada() {
    const s = sessao(), v = ler();
    if (s && s.uid) v[s.uid] = hoje(); else v.semConta = true;
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ }
  }
  function estado() {
    if (ehPro()) return { ok: true, texto: 'Gambyte Pro: fotos à vontade.' };
    const s = sessao(), v = ler();
    if (s) {
      return v[s.uid] === hoje()
        ? { ok: false, texto: 'Você atingiu o máximo de hoje: sua foto do dia já foi usada. Volte amanhã.', link: ['gambyte-premium', 'No Pro é à vontade'] }
        : { ok: true, texto: 'Com a sua conta: 1 foto por dia, contada quando você confirma o tabuleiro. No Pro é à vontade.' };
    }
    return v.semConta
      ? { ok: false, texto: 'Você já usou a sua foto sem conta, que vale uma única vez.', link: ['gambyte-login.html', 'Criar conta grátis (1 por dia)'] }
      : { ok: true, texto: 'Sem conta, vale uma única vez (só conta quando você confirma o tabuleiro). Com conta grátis, 1 por dia.' };
  }
  window.FotoLimite = { marcarUsada, estado };

  if (!btn) return;
  let pop = null;
  const CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  const IMG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5L5 20"/></svg>';

  const aberto = () => !!pop && !pop.hidden;
  function fechar() {
    if (pop) pop.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }
  function montar() {
    pop = document.createElement('div');
    pop.className = 'foto-pop';
    pop.id = 'foto-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Foto do tabuleiro');
    pop.hidden = true;
    document.body.appendChild(pop);
    pop.addEventListener('click', e => { if (e.target.closest('[data-foto]')) setTimeout(fechar, 0); });
  }
  function posicionar() {
    const r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vao = 10;
    // no computador a busca fica logo abaixo do menu: a caixinha não pode cobrir ele
    const menu = matchMedia('(min-width:900px)').matches ? document.querySelector('.info-nav')?.getBoundingClientRect().bottom || 0 : 0;
    const acima = r.top - menu >= h + vao + 4;
    const centro = r.left + r.width / 2;
    const x = Math.max(8, Math.min(document.documentElement.clientWidth - w - 8, centro - w / 2));
    pop.style.left = x + scrollX + 'px';
    pop.style.top = (acima ? r.top - h - vao : r.bottom + vao) + scrollY + 'px';
    pop.style.setProperty('--seta', Math.max(14, Math.min(w - 14, centro - x)) + 'px');
    pop.classList.toggle('abaixo', !acima);
  }
  function abrir() {
    if (!pop) montar();
    const e = estado();
    const dis = e.ok ? '' : ' disabled';
    pop.innerHTML = '<div class="fp-botoes">' +
      (toque() ? `<button type="button" class="fp-btn fp-principal" data-foto="camera"${dis}>${CAM}Tirar foto</button>` : '') +
      `<button type="button" class="fp-btn${toque() ? '' : ' fp-principal'}" data-foto="galeria"${dis}>${IMG}Escolher foto</button></div>` +
      `<p class="fp-aviso${e.ok ? '' : ' fp-limite'}" role="status">${e.texto}${e.link ? ` <a href="${e.link[0]}">${e.link[1]}</a>` : ''}</p>`;
    window.GambyteTopo?.(pop, 'Foto do tabuleiro', () => { fechar(); btn.focus(); });
    pop.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    posicionar();
  }

  btn.addEventListener('click', e => { e.preventDefault(); if (aberto()) fechar(); else abrir(); });
  document.addEventListener('click', e => { if (aberto() && !e.target.closest('#foto-pop, #hero-foto')) fechar(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && aberto()) { fechar(); btn.focus(); } });
  addEventListener('resize', () => { if (aberto()) posicionar(); });
})();
