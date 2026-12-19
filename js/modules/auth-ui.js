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
    // O canto da conta na barra é do menu.js; aqui, só a Análise Profunda,
    // as áreas Pro e os anúncios.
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
    window.location.href = 'gambyte-premium.html';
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
