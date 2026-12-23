/* Conta: com sessão guardada no aparelho, a página já abre em "Minha conta"
   (sem mostrar o formulário de entrar antes). Roda no <head>, antes de pintar. */
(function () {
  // Veio do botão "Assinar o Pro" (?volta=pro): depois de entrar, volta ao
  // pagamento. É só um sim ou não: o destino é fixo, nunca um endereço da URL.
  // O link do e-mail pode abrir em outra aba sem o ?volta=pro; por isso o
  // pedido fica guardado por 24 h e só vale para quem chega por esse link.
  try {
    const K = 'gambyte_volta_pro', peloEmail = /[#&](access_token|error_code)=/.test(location.hash);
    window.voltaPro = new URLSearchParams(location.search).get('volta') === 'pro'
      || (peloEmail && Number(localStorage.getItem(K)) > Date.now());
    if (window.voltaPro) localStorage.setItem(K, Date.now() + 864e5);
    else localStorage.removeItem(K);
    // Sem conta neste aparelho: abre em "Cadastrar".
    if (window.voltaPro && !peloEmail && JSON.parse(localStorage.getItem('gambyte_contas_v1') || '[]').length === 0)
      document.documentElement.classList.add('abre-cadastro');
  } catch (e) { /* sem armazenamento: segue o normal */ }
  try {
    if (/type=recovery/.test(location.hash + location.search)) return;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!/^sb-.*-auth-token$/.test(k)) continue;
      const s = JSON.parse(localStorage.getItem(k));
      const u = s && (s.user || (s.currentSession && s.currentSession.user));
      if (u) document.documentElement.classList.add('conta-logada');
      if (u && u.app_metadata && u.app_metadata.demo) document.documentElement.classList.add('conta-demo');
      return;
    }
  } catch (e) { /* sem armazenamento: segue o normal */ }
})();
