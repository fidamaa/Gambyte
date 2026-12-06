/* Conta: com sessão guardada no aparelho, a página já abre em "Minha conta"
   (sem mostrar o formulário de entrar antes). Roda no <head>, antes de pintar. */
(function () {
  try {
    if (/type=recovery/.test(location.hash + location.search)) return;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!/^sb-.*-auth-token$/.test(k)) continue;
      const s = JSON.parse(localStorage.getItem(k));
      if (s && (s.user || (s.currentSession && s.currentSession.user))) document.documentElement.classList.add('conta-logada');
      return;
    }
  } catch (e) { /* sem armazenamento: segue o normal */ }
})();
