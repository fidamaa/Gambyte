/* Entrar rápido (página de login).
   - Contas que já entraram neste aparelho aparecem em cima do formulário:
     um toque escolhe a conta, e só falta a senha (o navegador costuma
     preencher) ou pedir o link de acesso por e-mail.
   - "Entrar sem senha", confirmação de cadastro e "Esqueci minha senha":
     chega um código por e-mail, digitado nesta mesma página. Link que vier
     no e-mail continua funcionando.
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
    return c.foto && /^(https:\/\/|data:image\/)/.test(c.foto)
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
          <span class="ce-txt"><b>${esc(AuthSystem.nomeVisivel(c.nome, c.email))}</b><small>${esc(AuthSystem.mascararEmail(c.email))}</small></span>
          <span class="cs-seta" aria-hidden="true">›</span>
        </button>
        <button type="button" class="cs-esquecer" data-esquecer="${esc(c.email)}" title="Tirar desta lista" aria-label="Tirar ${esc(AuthSystem.mascararEmail(c.email))} desta lista">×</button>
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
    $('ce-nome').textContent = AuthSystem.nomeVisivel(c.nome, c.email);
    $('ce-email').textContent = AuthSystem.mascararEmail(c.email);
    $('conta-escolhida').hidden = false;
    $('contas-salvas').hidden = true;
    $('login-sub').textContent = 'Digite a senha, ou entre sem senha com um código por e-mail.';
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
    btn.disabled = true; btn.innerHTML = CARREGADOR + texto;
    try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = original; }
  }

  $('btn-link-acesso')?.addEventListener('click', async e => {
    hideErr('login-error'); $('login-success').classList.remove('visible');
    const email = emailAtual();
    if (!email) return;
    const r = await comBotao(e.currentTarget, 'Enviando…', () => AuthSystem.linkDeAcesso(email));
    if (r.ok) abrirCodigo(email, 'email');
    else showErr('login-error', r.msg);
  });

  $('btn-esqueci')?.addEventListener('click', async e => {
    hideErr('login-error'); $('login-success').classList.remove('visible');
    const email = emailAtual();
    if (!email) return;
    const r = await comBotao(e.currentTarget, 'Enviando…', () => AuthSystem.esqueciSenha(email));
    if (r.ok) abrirCodigo(email, 'recovery');
    else showErr('login-error', r.msg);
  });

  /* ── Código do e-mail, digitado nesta mesma página ── */
  const KEY_COD = 'gambyte_codigo';   // só para limpar o que versões antigas guardaram
  let cod = null;   // { email, tipo, conferido }
  // tipo = o do verifyOtp: 'recovery' (senha nova), 'email' (entrar) ou 'signup' (cadastro)
  const TELAS = {
    recovery: { titulo: 'Crie uma senha nova', botao: 'Salvar senha nova', reenviar: 'esqueciSenha',
      sub: e => `Mandamos um código para ${e}. Digite o código e escolha a senha nova.` },
    // Enquanto o modelo no Supabase for o de link, o e-mail não traz código:
    // tirar a frase do link depois que os modelos mudarem.
    email: { titulo: 'Digite o código do e-mail', botao: 'Entrar', reenviar: 'linkDeAcesso',
      sub: e => `Mandamos um e-mail para ${e}. Se ele vier só com um link, toque no link.` },
    signup: { titulo: 'Confirme seu cadastro', botao: 'Confirmar cadastro', reenviar: 'reenviarCadastro',
      sub: e => `Mandamos um e-mail para ${e}. Se ele vier só com um link, toque no link. Já tinha conta? Volte e entre com a senha.` },
  };
  // Depois de entrar: volta para a página do site de onde a pessoa veio.
  function voltarDeOnde() {
    let volta = '/';
    try {
      const u = new URL(document.referrer);
      if (u.origin === location.origin && !/gambyte-login/.test(u.pathname)) volta = u.href;
    } catch (e) { /* veio de fora ou digitou o endereço */ }
    location.href = volta;
  }

  function mostrarPainel(id) {
    document.querySelectorAll('.form-panel').forEach(p => p.classList.remove('active'));
    $(id).classList.add('active');
  }
  function abrirCodigo(email, tipo) {
    const t = TELAS[tipo];
    cod = { email, tipo, conferido: false };
    $('cod-titulo').textContent = t.titulo;
    $('cod-sub').textContent = t.sub(email);
    $('btn-codigo').textContent = t.botao;
    $('cod-grupo-senha').hidden = tipo !== 'recovery';
    $('cod-email').value = email;
    $('cod-num').value = ''; $('cod-senha').value = '';
    hideErr('cod-error'); $('cod-success').classList.remove('visible');
    $('auth-tabs').style.display = 'none';
    document.body.classList.add('vendo-codigo');
    mostrarPainel('form-codigo');
    scrollTo(0, 0);
    $('cod-num').focus({ preventScroll: true });
  }
  window.abrirCodigo = abrirCodigo;   // o cadastro (gambyte-login-1.js) usa a mesma tela
  function esquecerCodigo() {
    cod = null;
    document.body.classList.remove('vendo-codigo');
  }
  // Entrou pelo link em outra aba: o cabeçalho da página volta.
  AuthSystem.onChange(s => { if (s && !window.recuperandoSenha) document.body.classList.remove('vendo-codigo'); });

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
    const { email, tipo } = cod;
    const r = await comBotao(e.currentTarget, 'Enviando…', () => AuthSystem[TELAS[tipo].reenviar](email));
    if (r.ok) { $('cod-num').value = ''; showSuc('cod-success', 'Mandamos outro e-mail. Use o código mais novo.'); }
    else showErr('cod-error', r.msg);
  });

  $('form-codigo-f')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!cod) return;
    hideErr('cod-error'); $('cod-success').classList.remove('visible');
    const num = $('cod-num').value.replace(/\D/g, ''), senha = $('cod-senha').value;
    if (!cod.conferido && num.length < 6) { showErr('cod-error', 'Digite o código que está no e-mail.'); return; }
    if (cod.tipo !== 'recovery') {
      const r = await comBotao($('btn-codigo'), 'Conferindo…', () => AuthSystem.confirmarCodigo(cod.email, num, cod.tipo));
      if (!r.ok) { showErr('cod-error', r.msg); return; }
      cod = null;
      showToast('Pronto. Você já está na sua conta.', 'success');
      setTimeout(voltarDeOnde, 900);
      return;
    }
    if (senha.length < 8) { showErr('cod-error', 'Use uma senha de pelo menos 8 caracteres.'); return; }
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
    document.documentElement.classList.remove('conta-logada');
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
    if (senha.length < 8) { showErr('nova-error', 'Use uma senha de pelo menos 8 caracteres.'); return; }
    const r = await comBotao($('btn-nova'), 'Salvando…', () => AuthSystem.novaSenha(senha));
    if (!r.ok) { showErr('nova-error', r.msg); return; }
    window.recuperandoSenha = false;
    showToast('Senha nova salva. Você já está na sua conta.', 'success');
    setTimeout(() => { location.href = '/'; }, 900);
  });

  // Link do e-mail vencido ou já usado.
  if (/error_code=otp_expired/.test(location.hash + location.search)) showErr('login-error', 'Esse link venceu ou já foi usado. Peça outro.');

  // Restos da versão que reabria esta tela sozinha.
  try { sessionStorage.removeItem(KEY_COD); } catch (e) { /* ok */ }

  desenharContas();
})();
