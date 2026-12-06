/* ==============================================================
   MODULE: auth-ui.js
   Renderiza o cabeçalho (login/premium) e toasts.
   Depende de: auth-system.js, insights-ui.js
   ============================================================== */
const AuthUI = (() => {
  function showToast(msg, type='info') {
    const c = document.getElementById('toast-container');
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  function renderHeader() {
    // O canto da conta na barra é do menu.js (igual em todas as páginas); aqui
    // só o resto (Análise Profunda, áreas Pro, anúncios).
    const area = document.createElement('div');
    const sess = AuthSystem.currentSession();
    if (sess) {
      const initials = (sess.name || sess.email).charAt(0).toUpperCase();
      area.innerHTML = `
        ${!sess.premium ? `<button class="btn-premium-header so-logo" data-auth-action="premium" aria-label="Gambyte Pro" title="Gambyte Pro"></button>` : ''}
        <a class="user-avatar-btn" href="gambyte-login.html" title="Perfil">
          <div class="user-avatar">${sess.foto ? `<img src="${AuthSystem.escapeHTML(sess.foto)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">` : AuthSystem.escapeHTML(initials)}</div>
          <span class="user-name-display">${AuthSystem.escapeHTML(sess.name || sess.email.split('@')[0])}</span>
          ${sess.premium ? '<span class="user-premium-badge"><img src="/logo-pro.svg?v=3" alt="Gambyte Pro" title="Gambyte Pro" width="20" height="20"></span>' : ''}
        </a>
      `;
    } else {
      area.innerHTML = `
        <button class="btn-login-header" data-auth-action="login">Entrar</button>
        <button class="btn-premium-header so-logo" data-auth-action="premium" aria-label="Gambyte Pro" title="Gambyte Pro"></button>
      `;
    }
    // Update pro toggle
    const proToggle = document.getElementById('pro-deep-toggle');
    if (proToggle) {
      // Análise Profunda é automática para quem é Pro (sem botão).
      proToggle.disabled = !AuthSystem.isPremium();
      proToggle.checked = AuthSystem.isPremium();
    }
    // Update premium gates in insights
    InsightsUI.updatePremiumGates();

    // Assinantes Pro não veem anúncios — a página de vendas promete isso
    // explicitamente ("Sem anúncios"), então precisa cumprir de verdade.
    document.querySelectorAll('.ad-slot').forEach(el => {
      el.style.display = AuthSystem.isPremium() ? 'none' : '';
    });
  }

  function handleProToggleClick(e) {
    if (!AuthSystem.isPremium()) {
      e.preventDefault();
      showToast('A Análise Profunda (profundidade 22) faz parte do Gambyte Pro.', 'error');
      openPremiumPage();
    }
  }

  function openPremiumPage() {
    window.open('gambyte-premium.html', '_blank');
  }

  function init() {
    document.addEventListener("click", event => { const button = event.target.closest("[data-auth-action]"); if (!button) return; if (button.dataset.authAction === "premium") openPremiumPage(); else window.location.href = "gambyte-login.html"; });
    renderHeader();
    // Re-renderiza sempre que o login/logout ou o status premium mudar
    // (login em outra aba, liberação do Pro registrada no perfil, etc.)
    AuthSystem.onChange(() => renderHeader());
  }

  return { init, renderHeader, handleProToggleClick, openPremiumPage, showToast };
})();
