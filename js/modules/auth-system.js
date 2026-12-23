/* ==============================================================
   MODULE: auth-system.js
   Autenticação real (Supabase Auth) + status Premium (Postgres/RLS).

   Antes disso era tudo localStorage: senha em btoa() (reversível numa
   linha) e "premium" era só um campo que qualquer um podia virar true
   pelo DevTools. Agora a conta é uma conta de verdade, e "premium" só
   muda quando o Stripe confirma a assinatura (ver supabase/functions/
   stripe-webhook e stripe-sincronizar) — o cliente não tem permissão de
   escrever esse campo (ver supabase/migrations/0001_init.sql, RLS).

   Depende de: supabase-config.js (já deve ter criado `supabaseClient`
               antes deste arquivo carregar).
   ============================================================== */
const AuthSystem = (() => {
  let _session   = null;   // { uid, email, name, premium } | null
  let _ready     = false;  // já resolveu o estado inicial de auth?
  const _listeners = [];
  let _premiumChannel = null;
  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  }
  function activePremium(profile) {
    return !!(profile?.premium && profile.proximo_vencimento && Date.parse(profile.proximo_vencimento) > Date.now());
  }

  // Conta de demonstração (marca que só o servidor escreve): várias pessoas usam a
  // mesma. O usuário de xadrez fica no aparelho, para uma não ver o da outra.
  const _ehDemo = user => !!(user && user.app_metadata && user.app_metadata.demo);
  const KEY_DEMO = 'gambyte_demo_linked';
  const _dominioDemo = email => /@demo\.gambyte\.com\.br$/i.test(String(email || '').trim());
  const SEM_EMAIL = { ok: false, msg: 'Conta de demonstração não recebe e-mail. Peça outra senha a quem passou o acesso.' };

  function _linkedFrom(user) {
    let md = (user && user.user_metadata) || {};
    if (_ehDemo(user)) { try { md = JSON.parse(localStorage.getItem(KEY_DEMO) || '{}') || {}; } catch (e) { md = {}; } }
    const limpa = v => (typeof v === 'string' && /^[A-Za-z0-9_-]{2,30}$/.test(v)) ? v : '';
    return { chesscom: limpa(md.chesscom), lichess: limpa(md.lichess) };
  }

  function _notify() {
    _lembrarPerfil();
    for (const cb of _listeners) { try { cb(_session); } catch (e) { console.error(e); } }
  }

  // E-mail pela metade na tela: só as 3 primeiras letras antes do @ (quem
  // está no aparelho não descobre o e-mail inteiro da conta).
  function mascararEmail(email) {
    const [loc, dom] = String(email || '').split('@');
    if (!loc) return '';
    return loc.slice(0, loc.length > 3 ? 3 : 1) + '•••' + (dom ? '@' + dom : '');
  }
  // Nome para mostrar: o nome da conta ou, sem nome, o começo do e-mail.
  function nomeVisivel(nome, email) {
    const loc = String(email || '').split('@')[0];
    if (nome && nome !== loc) return nome;
    return mascararEmail(loc) || 'Minha conta';
  }

  // Guarda nome e Pro da sessão para o cabeçalho das outras páginas
  // (menu.js mostra o perfil sem precisar carregar o login inteiro).
  function _lembrarPerfil() {
    if (!_ready) return;
    // Plano ainda não carregou: não grava "grátis" por cima do que já se sabia.
    if (_session && !_session.planoConhecido) return;
    try {
      if (_session) localStorage.setItem('gambyte_perfil', JSON.stringify({
        nome: nomeVisivel(_session.name, _session.email),
        pro: isPremium(),
        foto: _session.foto || '',
        linked: _session.linked || {},
      }));
      else { localStorage.removeItem('gambyte_perfil'); localStorage.removeItem(KEY_PLANO); }
    } catch (e) { /* sem armazenamento */ }
    if (_session && _session.email) lembrarConta(_session);
  }

  // Contas que já entraram neste aparelho (para "entrar rápido" no login).
  // Fica só neste navegador: e-mail, nome e foto. Nunca a senha.
  const KEY_CONTAS = 'gambyte_contas_v1';
  function contasSalvas() {
    try { const l = JSON.parse(localStorage.getItem(KEY_CONTAS) || '[]'); return Array.isArray(l) ? l.filter(c => c && typeof c.email === 'string') : []; }
    catch (e) { return []; }
  }
  function lembrarConta(s) {
    try {
      const email = s.email.trim().toLowerCase();
      const resto = contasSalvas().filter(c => c.email !== email);
      resto.unshift({ email, nome: nomeVisivel(s.name, email), foto: s.foto || '', em: Date.now() });
      localStorage.setItem(KEY_CONTAS, JSON.stringify(resto.slice(0, 4)));
    } catch (e) { /* sem armazenamento */ }
  }
  function esquecerConta(email) {
    try { localStorage.setItem(KEY_CONTAS, JSON.stringify(contasSalvas().filter(c => c.email !== email))); } catch (e) { /* ok */ }
  }

  const _voltar = () => location.origin + '/gambyte-login';
  // Conta criada para assinar o Pro: o link do e-mail leva o pedido junto e
  // funciona em outro aparelho. Se o Supabase não aceitar esse endereço, ele
  // usa o padrão do projeto, como sempre foi.
  const _voltarCadastro = () => window.voltaPro ? { emailRedirectTo: _voltar() + '?volta=pro' } : {};
  // Link de acesso por e-mail (entra sem senha). Só para contas que já existem.
  async function linkDeAcesso(email) {
    if (_dominioDemo(email)) return SEM_EMAIL;
    try {
      const { error } = await supabaseClient.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: _voltar() } });
      if (error) return { ok: false, msg: /signups not allowed|not found|user not/i.test(error.message || '') ? 'Não há conta com esse e-mail. Crie uma na aba Cadastrar.' : _friendlyError(error) };
      return { ok: true };
    } catch (err) { return { ok: false, msg: _friendlyError(err) }; }
  }
  async function esqueciSenha(email) {
    if (_dominioDemo(email)) return SEM_EMAIL;
    try {
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: _voltar() });
      if (error) return { ok: false, msg: _friendlyError(error) };
      return { ok: true };
    } catch (err) { return { ok: false, msg: _friendlyError(err) }; }
  }
  // Código que chega no e-mail ({{ .Token }}): confirma na própria página,
  // sem abrir outra aba. tipo: 'recovery', 'signup' ou 'email' (entrar).
  async function confirmarCodigo(email, codigo, tipo) {
    try {
      const { error } = await supabaseClient.auth.verifyOtp({ email, token: codigo, type: tipo });
      if (error) return { ok: false, msg: _friendlyError(error) };
      return { ok: true };
    } catch (err) { return { ok: false, msg: _friendlyError(err) }; }
  }
  async function reenviarCadastro(email) {
    try {
      const { error } = await supabaseClient.auth.resend({ type: 'signup', email, options: _voltarCadastro() });
      if (error) return { ok: false, msg: _friendlyError(error) };
      return { ok: true };
    } catch (err) { return { ok: false, msg: _friendlyError(err) }; }
  }
  async function novaSenha(senha) {
    try {
      const { error } = await supabaseClient.auth.updateUser({ password: senha });
      if (error) return { ok: false, msg: _friendlyError(error) };
      return { ok: true };
    } catch (err) { return { ok: false, msg: _friendlyError(err) }; }
  }

  // Chama cb toda vez que login/logout ou o status premium mudar. Chama
  // também imediatamente com o estado atual (mesmo que ainda seja
  // "carregando" — cheque isReady() se precisar distinguir isso).
  function onChange(cb) {
    _listeners.push(cb);
    cb(_session);
    return () => { const i = _listeners.indexOf(cb); if (i >= 0) _listeners.splice(i, 1); };
  }

  function isReady() { return _ready; }

  // Último plano lido do servidor. Sem isso, cada F5 (ou renovação do login)
  // começava como "grátis" e virava Pro depois, piscando na tela. O servidor
  // continua mandando: a resposta dele substitui isto assim que chega.
  const KEY_PLANO = 'gambyte_plano_v1';
  function _planoDe(p) {
    // Pro pago e Pro de presente são separados no banco; vale o que acabar mais tarde.
    const pago = activePremium(p), presente = Date.parse(p.presente_ate) > Date.now();
    const vale = presente && !(pago && Date.parse(p.proximo_vencimento) >= Date.parse(p.presente_ate));
    return { premium: pago || presente, expiresAt: vale ? p.presente_ate : p.proximo_vencimento,
             pagoAte: pago ? p.proximo_vencimento : null, presenteAte: presente ? p.presente_ate : null,
             assinaturaCartao: p.stripe_status || null, cancelada: !!p.cancelado_em };
  }
  function _guardarPlano(uid, p) {
    try { localStorage.setItem(KEY_PLANO, JSON.stringify({ uid, ..._planoDe(p) })); } catch (e) { /* ok */ }
  }
  function _planoLembrado(uid) {
    // A sessão que já está na memória vale mais que o guardado.
    if (_session && _session.uid === uid && _session.planoConhecido) {
      const { premium, expiresAt, pagoAte, presenteAte, assinaturaCartao, cancelada, name } = _session;
      return { premium, expiresAt, pagoAte, presenteAte, assinaturaCartao, cancelada, name, planoConhecido: true };
    }
    try {
      const c = JSON.parse(localStorage.getItem(KEY_PLANO) || 'null');
      if (!c || c.uid !== uid) return null;
      return { premium: activePremium({ premium: c.premium, proximo_vencimento: c.expiresAt }), expiresAt: c.expiresAt,
               pagoAte: c.pagoAte, presenteAte: c.presenteAte,
               assinaturaCartao: c.assinaturaCartao, cancelada: !!c.cancelada, planoConhecido: true };
    } catch (e) { return null; }
  }

  async function _loadProfile(uid) {
    const { data, error } = await supabaseClient
      .from('profiles').select('*').eq('id', uid).single();
    // Demonstração apagada pelo dono: sai na hora, sem esperar o login vencer.
    if (error && error.code === 'PGRST116' && _session && _session.uid === uid && _session.demo) { await logout(); return; }
    if (error) { console.error('[AuthSystem] Erro ao carregar perfil:', error); return; }
    if (_session && _session.uid === uid && data) {
      Object.assign(_session, _planoDe(data), { planoConhecido: true });
      _guardarPlano(uid, data);
      if (data.name) _session.name = data.name;
      _notify();
    }
  }

  function _watchPremium(uid) {
    if (_premiumChannel) { supabaseClient.removeChannel(_premiumChannel); _premiumChannel = null; }
    _premiumChannel = supabaseClient
      .channel(`profile-${uid}`)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` },
        (payload) => {
          if (_session && _session.uid === uid) {
            Object.assign(_session, _planoDe(payload.new), { planoConhecido: true });
            _guardarPlano(uid, payload.new);
            if (payload.new.name) _session.name = payload.new.name;
            _notify();
          }
        })
      .subscribe();
  }

  async function _applySession(session) {
    if (_premiumChannel) { supabaseClient.removeChannel(_premiumChannel); _premiumChannel = null; }
    const user = session && session.user;
    if (user) {
      const lembrado = _planoLembrado(user.id);
      _session = {
        uid:     user.id,
        email:   user.email,
        name:    nomeVisivel(user.user_metadata && user.user_metadata.name, user.email),
        premium: false, // vem do último plano lido e é conferido no servidor
        // Usuários de xadrez vinculados pelo próprio usuário (só leitura de
        // partidas públicas). Ficam nos metadados da conta no Supabase Auth.
        linked:  _linkedFrom(user),
        demo:    _ehDemo(user),
      };
      if (lembrado) Object.assign(_session, lembrado);
      _notify();
      _fotoDe(user).then(f => { if (_session && _session.uid === user.id && (_session.foto || '') !== f) { _session.foto = f; _notify(); } });
      await _loadProfile(user.id);
      _watchPremium(user.id);
    } else {
      _session = null;
      _notify();
    }
  }

  // Foto do perfil: a do provedor de login, se houver; senão, a do Gravatar
  // ligada ao e-mail (o Gravatar recebe só o hash SHA-256 do e-mail). Sem
  // foto cadastrada, fica a inicial do nome.
  // Foto escolhida na página da conta (pequena, guardada nos metadados) vem
  // antes de tudo; '-' quer dizer "sem foto" (nem a do provedor, nem Gravatar).
  const FOTO_DADOS = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;
  async function _fotoDe(user) {
    const md = user.user_metadata || {};
    if (md.foto === '-') return '';
    if (typeof md.foto === 'string' && FOTO_DADOS.test(md.foto)) return md.foto;
    const direta = md.avatar_url || md.picture;
    if (typeof direta === 'string' && /^https:\/\//.test(direta)) return direta;
    if (!user.email || !(window.crypto && crypto.subtle)) return '';
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user.email.trim().toLowerCase()));
      const hex = [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
      const url = `https://gravatar.com/avatar/${hex}?s=160&d=404`;
      return await new Promise(ok => {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.onload = () => ok(url); img.onerror = () => ok('');
        setTimeout(() => ok(''), 8000);
        img.src = url;
      });
    } catch (e) { return ''; }
  }

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    // Supabase recomenda não aguardar outras chamadas Auth dentro deste callback.
    setTimeout(() => _applySession(session).finally(() => { _ready = true; _notify(); }), 0);
  });

  function _friendlyError(err) {
    const msg = (err && err.message) || '';
    // O código do erro vem antes do texto: o texto do Supabase pode mudar.
    const COD = {
      same_password: 'Essa é a sua senha antiga. Escolha uma senha diferente.',
      weak_password: 'Use uma senha de pelo menos 8 caracteres.',
      otp_expired: 'Código errado ou vencido. Confira ou peça outro.',
      email_not_confirmed: 'Confirme seu e-mail antes de entrar.',
      over_email_send_rate_limit: 'Espere um minuto antes de pedir outro e-mail.',
    };
    if (err && COD[err.code]) return COD[err.code];
    if (/different from the old|same.?password/i.test(msg)) return COD.same_password;
    const map = [
      [/already registered/i,      'Email já cadastrado. Tente fazer login.'],
      [/database error saving new user/i, 'Esse e-mail teve uma conta apagada nos últimos 7 dias. Espere esse prazo ou use outro e-mail.'],
      [/invalid login credentials/i,'Email ou senha incorretos.'],
      [/invalid email/i,            'Email inválido.'],
      [/password should be at least|weak password/i, 'Use uma senha de pelo menos 8 caracteres.'],
      [/email not confirmed/i, 'Confirme seu e-mail antes de entrar.'],
      [/token has expired|otp_expired|invalid.*(otp|token)/i, 'Código errado ou vencido. Confira ou peça outro.'],
      [/only request this (once|after)/i, 'Espere um minuto antes de pedir outro e-mail.'],
      [/rate limit/i,               'Muitas tentativas. Tente novamente em alguns minutos.'],
      [/network/i,                  'Falha de conexão. Verifique sua internet.'],
    ];
    for (const [re, friendly] of map) if (re.test(msg)) return friendly;
    return msg ? ('Erro: ' + msg) : 'Erro desconhecido.';
  }

  async function register(email, password, name) {
    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email, password,
        options: { data: { name: name || '' }, ..._voltarCadastro() },
      });
      if (error) return { ok: false, msg: _friendlyError(error) };
      // O perfil em public.profiles é criado pelo trigger handle_new_user
      // (Postgres) — não escrevemos nada na tabela aqui de propósito.
      return { ok: true, needsConfirmation: !data.session };
    } catch (err) {
      return { ok: false, msg: _friendlyError(err) };
    }
  }

  async function login(email, password) {
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) return { ok: false, msg: _friendlyError(error) };
      return { ok: true, demo: _ehDemo(data && data.user) };
    } catch (err) {
      return { ok: false, msg: _friendlyError(err) };
    }
  }

  // Na demonstração, sair fecha só este aparelho: outras pessoas usam a mesma conta.
  function logout() {
    if (!_session || !_session.demo) return supabaseClient.auth.signOut();
    try { localStorage.removeItem(KEY_DEMO); } catch (e) { /* ok */ }
    return supabaseClient.auth.signOut({ scope: 'local' });
  }

  /** Salva os usuários de Chess.com/Lichess vinculados à conta. Vazio remove. */
  async function setLinkedAccounts({ chesscom, lichess }) {
    if (!_session) return { ok: false, msg: 'Entre na sua conta primeiro.' };
    const data = {};
    if (chesscom !== undefined) data.chesscom = chesscom || '';
    if (lichess !== undefined) data.lichess = lichess || '';
    if (_session.demo) {
      _session.linked = { ..._session.linked, ...data };
      try { localStorage.setItem(KEY_DEMO, JSON.stringify(_session.linked)); } catch (e) { /* ok */ }
      _notify();
      return { ok: true };
    }
    try {
      const { data: res, error } = await supabaseClient.auth.updateUser({ data });
      if (error) return { ok: false, msg: _friendlyError(error) };
      if (_session && res && res.user) { _session.linked = _linkedFrom(res.user); _notify(); }
      return { ok: true };
    } catch (err) {
      return { ok: false, msg: _friendlyError(err) };
    }
  }

  /** Troca a foto da conta: uma imagem pequena em data URL, ou '' para tirar. */
  async function setFoto(dataUrl) {
    if (!_session) return { ok: false, msg: 'Entre na sua conta primeiro.' };
    if (dataUrl && (!FOTO_DADOS.test(dataUrl) || dataUrl.length > 12000)) return { ok: false, msg: 'Essa imagem não deu certo. Tente outra.' };
    try {
      const { data: res, error } = await supabaseClient.auth.updateUser({ data: { foto: dataUrl || '-' } });
      if (error) return { ok: false, msg: _friendlyError(error) };
      if (_session) { _session.foto = res && res.user ? await _fotoDe(res.user) : (dataUrl || ''); _notify(); }
      return { ok: true };
    } catch (err) { return { ok: false, msg: _friendlyError(err) }; }
  }

  /** Troca o nome mostrado na conta (perfil e metadados). */
  async function setNome(nome) {
    if (!_session) return { ok: false, msg: 'Entre na sua conta primeiro.' };
    nome = String(nome || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    if (nome.length < 2) return { ok: false, msg: 'Escreva um nome com pelo menos 2 letras.' };
    try {
      const { error } = await supabaseClient.from('profiles').update({ name: nome }).eq('id', _session.uid);
      if (error) return { ok: false, msg: _friendlyError(error) };
      await supabaseClient.auth.updateUser({ data: { name: nome } });
      if (_session) { _session.name = nome; _notify(); }
      return { ok: true };
    } catch (err) { return { ok: false, msg: _friendlyError(err) }; }
  }

  function currentSession() { return _session; }
  function isPremium() { return !!(_session && activePremium({ premium: _session.premium, proximo_vencimento: _session.expiresAt })); }

  // ── Pagamento — chama as Edge Functions, nunca ativa premium local ──

  // Assinatura por cartão (Stripe): abre o pagamento ou o portal de gestão.
  // fluxo (só no portal): 'cancelar' ou 'cartao' abre direto nessa tela.
  async function abrirStripe(qual, fluxo) {
    const { data, error } = await supabaseClient.functions.invoke(qual === 'portal' ? 'stripe-portal' : 'stripe-checkout', { body: fluxo ? { fluxo } : {} });
    if (error || !data || !data.url) {
      let msg = 'Não consegui abrir o pagamento agora. Tente de novo em instantes.';
      try { const j = error && error.context && await error.context.json(); if (j && j.error) msg = j.error; } catch (e) { /* sem corpo */ }
      if (data && data.error) msg = data.error;
      return { ok: false, msg };
    }
    window.location.href = data.url;
    return { ok: true };
  }

  // Apaga a conta de quem está logado (Edge Function apagar-conta). A
  // pessoa digita o e-mail da conta para confirmar.
  async function apagarConta(confirmar) {
    if (!_session) return { ok: false, msg: 'Entre na sua conta primeiro.' };
    try {
      const { data, error } = await supabaseClient.functions.invoke('apagar-conta', { body: { confirmar } });
      if (error || !data || !data.ok) {
        let msg = 'Não consegui apagar a conta agora. Tente de novo em instantes.', codigo = '';
        try { const j = error && error.context && await error.context.json(); if (j && j.error) { msg = j.error; codigo = j.codigo || ''; } } catch (e) { /* sem corpo */ }
        if (data && data.error) msg = data.error;
        return { ok: false, msg, codigo };
      }
      // A conta já não existe: limpa tudo dela neste aparelho.
      const email = _session.email;
      try { await supabaseClient.auth.signOut({ scope: 'local' }); } catch (e) { /* ok */ }
      try { localStorage.removeItem('gambyte_perfil'); localStorage.removeItem(KEY_PLANO); } catch (e) { /* ok */ }
      esquecerConta(email);
      return { ok: true };
    } catch (err) { return { ok: false, msg: _friendlyError(err) }; }
  }

  // Ao voltar do pagamento: confere a assinatura direto no Stripe (segunda
  // via do webhook) e recarrega o perfil.
  async function sincronizarStripe() {
    if (!_session) return null;
    try {
      const { data } = await supabaseClient.functions.invoke('stripe-sincronizar', { body: {} });
      await _loadProfile(_session.uid);
      return data || null;
    } catch (e) { return null; }
  }

  return {
    register, login, logout, currentSession, isPremium, setLinkedAccounts, setFoto, setNome,
    contasSalvas, esquecerConta, linkDeAcesso, esqueciSenha, confirmarCodigo, reenviarCadastro, novaSenha,
    onChange, isReady, escapeHTML, abrirStripe, sincronizarStripe, apagarConta, mascararEmail, nomeVisivel,
  };
})();
