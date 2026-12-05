/* Entrar rápido (página de login).
   - Contas que já entraram neste aparelho aparecem em cima do formulário:
     um toque escolhe a conta, e só falta a senha (o navegador costuma
     preencher) ou pedir o link de acesso por e-mail.
   - "Entrar sem senha": manda um link de acesso para o e-mail da conta.
   - "Esqueci minha senha": manda um código, digitado nesta mesma página
     junto da senha nova. Link antigo de senha nova ainda funciona.
   A lista fica só neste navegador (e-mail, nome e foto; nunca a senha).
   Depende de: auth-system.js, gambyte-login-1.js (showErr, showSuc, hideErr,
   showToast, switchTab). */
(function () {
  const $ = id => document.getElementById(id);
  const esc = v => AuthSystem.escapeHTML(v);
  const emailInp = $('login-email'), senhaInp = $('login-password');
  let escolhida = null;

  function iniciais(nome) { return (nome || '?').trim().charAt(0).toUpperCase(); }
  function avatar(c) {
    return c.foto && /^https:\/\//.test(c.foto)
      ? `<img src="${esc(c.foto)}" alt="" referrerpolicy="no-referrer">`
      : esc(iniciais(c.nome || c.email));
  }

  function desenharContas() {
    const caixa = $('contas-salvas'), lista = $('cs-lista');
    const contas = AuthSystem.contasSalvas();
    if (!caixa || !contas.length || escolhida) { if (caixa) caixa.hidden = true; return; }
    lista.innerHTML = contas.map(c => `
      <div class="cs-item">
        <button type="button" class="cs-conta" data-email="${esc(c.email)}">
          <span class="ce-av">${avatar(c)}</span>
          <span class="ce-txt"><b>${esc(c.nome || c.email.split('@')[0])}</b><small>${esc(c.email)}</small></span>
          <span class="cs-seta" aria-hidden="true">›</span>
        </button>
        <button type="button" class="cs-esquecer" data-esquecer="${esc(c.email)}" title="Tirar desta lista" aria-label="Tirar ${esc(c.email)} desta lista">×</button>
      </div>`).join('');
    caixa.hidden = false;
  }

  function escolher(email) {
    const c = AuthSystem.contasSalvas().find(x => x.email === email);
    if (!c) return;
    escolhida = c;
    emailInp.value = c.email;
    $('grupo-email').hidden = true;
    $('ce-av').innerHTML = avatar(c);
    $('ce-nome').textContent = c.nome || c.email.split('@')[0];
    $('ce-email').textContent = c.email;
    $('conta-escolhida').hidden = false;
    $('contas-salvas').hidden = true;
    $('login-sub').textContent = 'Digite a senha, ou entre sem senha com o link no e-mail.';
    hideErr('login-error');
    senhaInp.focus();
  }

  function trocar() {
    escolhida = null;
    emailInp.value = '';
    $('grupo-email').hidden = false;
    $('conta-escolhida').hidden = true;
    $('login-sub').textContent = 'Entre com sua conta para acessar análises completas.';
    desenharContas();
    emailInp.focus();
  }

  $('cs-lista')?.addEventListener('click', e => {
    const x = e.target.closest('[data-esquecer]');
    if (x) { AuthSystem.esquecerConta(x.dataset.esquecer); desenharContas(); return; }
    const b = e.target.closest('[data-email]');
    if (b) escolher(b.dataset.email);
  });
  $('ce-trocar')?.addEventListener('click', trocar);

  function emailAtual() {
    const v = emailInp.value.trim();
    if (!v || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) {
      showErr('login-error', 'Digite o seu e-mail primeiro.');
      $('grupo-email').hidden = false;
      emailInp.focus();
      return '';
    }
    return v;
  }

  async function comBotao(btn, texto, fn) {
    const original = btn.innerHTML;
    btn.disabled = true; btn.textContent = texto;
    try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = original; }
  }

  $('btn-link-acesso')?.addEventListener('click', async e => {
    hideErr('login-error'); $('login-success').classList.remove('visible');
    const email = emailAtual();
    if (!email) return;
    const r = await comBotao(e.currentTarget, 'Enviando…', () => AuthSystem.linkDeAcesso(email));
    if (r.ok) showSuc('login-success', `Mandamos um link de acesso para ${email}. Toque nele para entrar. Pode ser que o e-mail caia na caixa de spam: procure lá também.`);
    else showErr('login-error', r.msg);
  });

  $('btn-esqueci')?.addEventListener('click', async e => {
    hideErr('login-error'); $('login-success').classList.remove('visible');
    const email = emailAtual();
    if (!email) return;
    const r = await comBotao(e.currentTarget, 'Enviando…', () => AuthSystem.esqueciSenha(email));
    if (r.ok) abrirCodigo(email);
    else showErr('login-error', r.msg);
  });

  /* ── Senha nova com o código do e-mail, nesta mesma página ── */
  const KEY_COD = 'gambyte_codigo';   // sobrevive a um recarregar (celular indo ao e-mail)
  let cod = null;   // { email, conferido }

  function mostrarPainel(id) {
    document.querySelectorAll('.form-panel').forEach(p => p.classList.remove('active'));
    $(id).classList.add('active');
  }
  function abrirCodigo(email) {
    cod = { email, conferido: false };
    try { sessionStorage.setItem(KEY_COD, JSON.stringify({ email, em: Date.now() })); } catch (e) { /* ok */ }
    $('cod-sub').textContent = `Mandamos um código para ${email}. Digite o código e escolha a senha nova.`;
    $('cod-email').value = email;
    $('cod-num').value = ''; $('cod-senha').value = '';
    hideErr('cod-error'); $('cod-success').classList.remove('visible');
    $('auth-tabs').style.display = 'none';
    mostrarPainel('form-codigo');
    $('cod-num').focus();
  }
  function esquecerCodigo() {
    cod = null;
    try { sessionStorage.removeItem(KEY_COD); } catch (e) { /* ok */ }
  }

  $('cod-voltar')?.addEventListener('click', () => {
    esquecerCodigo();
    window.recuperandoSenha = false;
    $('auth-tabs').style.display = '';
    switchTab('login');
    $('form-codigo').classList.remove('active');
    $('form-nova-senha').classList.remove('active');
  });

  $('cod-reenviar')?.addEventListener('click', async e => {
    if (!cod) return;
    hideErr('cod-error'); $('cod-success').classList.remove('visible');
    const r = await comBotao(e.currentTarget, 'Enviando…', () => AuthSystem.esqueciSenha(cod.email));
    if (r.ok) showSuc('cod-success', 'Mandamos outro e-mail. Use o código mais novo.');
    else showErr('cod-error', r.msg);
  });

  $('form-codigo-f')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!cod) return;
    hideErr('cod-error'); $('cod-success').classList.remove('visible');
    const num = $('cod-num').value.replace(/\D/g, ''), senha = $('cod-senha').value;
    if (!cod.conferido && num.length < 6) { showErr('cod-error', 'Digite o código que está no e-mail.'); return; }
    if (senha.length < 12) { showErr('cod-error', 'Use uma senha de pelo menos 12 caracteres.'); return; }
    // Ao conferir o código a conta já entra; o formulário continua na tela.
    window.recuperandoSenha = true;
    const r = await comBotao($('btn-codigo'), 'Conferindo…', async () => {
      if (!cod.conferido) {
        const v = await AuthSystem.confirmarCodigo(cod.email, num, 'recovery');
        if (!v.ok) return v;
        cod.conferido = true;   // o código só vale uma vez
      }
      return AuthSystem.novaSenha(senha);
    });
    if (!r.ok) { if (!cod.conferido) window.recuperandoSenha = false; showErr('cod-error', r.msg); return; }
    esquecerCodigo();
    showToast('Senha nova salva. Você já está na sua conta.', 'success');
    setTimeout(() => { location.href = '/'; }, 900);
  });

  // Voltou pelo link de "Esqueci minha senha": formulário da senha nova.
  // window.recuperandoSenha também segura o painel "Minha conta" (gambyte-login-1.js).
  function mostrarNovaSenha() {
    if (cod) return;   // com código, a senha nova já está no mesmo formulário
    window.recuperandoSenha = true;
    setTimeout(() => {
      document.querySelectorAll('.form-panel').forEach(p => p.classList.remove('active'));
      $('form-nova-senha').classList.add('active');
      $('auth-tabs').style.display = 'none';
      $('auth-forms').style.display = '';
      $('logged-in-panel').classList.remove('visible');
      const s = AuthSystem.currentSession();
      if (s) $('nova-email').value = s.email;
      $('nova-senha').focus();
    }, 50);
  }
  supabaseClient.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') mostrarNovaSenha(); });
  // O evento pode ter saído antes deste arquivo carregar: o link traz type=recovery.
  if (/type=recovery/.test(location.hash + location.search)) mostrarNovaSenha();
  // Enquanto cria a senha nova, o painel "Minha conta" não toma a frente.
  AuthSystem.onChange(() => {
    if (!window.recuperandoSenha) return;
    $('auth-tabs').style.display = 'none';
    $('auth-forms').style.display = '';
    $('logged-in-panel').classList.remove('visible');
  });
  $('form-nova-f')?.addEventListener('submit', async e => {
    e.preventDefault();
    hideErr('nova-error');
    const senha = $('nova-senha').value;
    if (senha.length < 12) { showErr('nova-error', 'Use uma senha de pelo menos 12 caracteres.'); return; }
    const r = await comBotao($('btn-nova'), 'Salvando…', () => AuthSystem.novaSenha(senha));
    if (!r.ok) { showErr('nova-error', r.msg); return; }
    window.recuperandoSenha = false;
    showToast('Senha nova salva. Você já está na sua conta.', 'success');
    setTimeout(() => { location.href = '/'; }, 900);
  });

  // Link do e-mail vencido ou já usado.
  if (/error_code=otp_expired/.test(location.hash + location.search)) showErr('login-error', 'Esse link venceu ou já foi usado. Peça outro.');

  // Página recarregada no meio do código (até 30 min): volta para ele.
  try {
    const p = JSON.parse(sessionStorage.getItem(KEY_COD) || 'null');
    if (p && p.email && Date.now() - p.em < 1800000 && !/type=recovery/.test(location.hash)) setTimeout(() => { if (!AuthSystem.currentSession()) abrirCodigo(p.email); }, 600);
  } catch (e) { /* ok */ }

  desenharContas();
})();
