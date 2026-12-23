
/* AuthSystem vem de js/modules/auth-system.js (Supabase Auth de verdade —
   mesma conta usada no analisador, sem duplicar lógica localStorage). */

/* ── UI Logic ── */
function switchTab(tab) {
  document.getElementById('tab-login-btn').classList.toggle('active', tab==='login');
  document.getElementById('tab-register-btn').classList.toggle('active', tab==='register');
  document.getElementById('form-login').classList.toggle('active', tab==='login');
  document.getElementById('form-register').classList.toggle('active', tab==='register');
}

function togglePw(id, btn) {
  const inp = document.getElementById(id);
  if (inp.type === 'password') { inp.type='text'; btn.textContent='Ocultar'; btn.setAttribute('aria-label','Ocultar senha'); btn.setAttribute('aria-pressed','true'); }
  else                         { inp.type='password'; btn.textContent='Mostrar'; btn.setAttribute('aria-label','Mostrar senha'); btn.setAttribute('aria-pressed','false'); }
}

function checkPwStrength(pw) {
  const fill  = document.getElementById('pw-fill');
  const label = document.getElementById('pw-label');
  if (!pw) { fill.style.width='0%'; label.textContent=''; return; }
  let score = 0;
  if (pw.length >= 6)  score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const levels = [
    { pct:'10%', color:'var(--red)', text:'Fraca' },
    { pct:'30%', color:'var(--red)', text:'Fraca' },
    { pct:'55%', color:'var(--orange, #e09b5b)', text:'Média' },
    { pct:'80%', color:'#c9c45b', text:'Boa' },
    { pct:'100%',color:'var(--green)', text:'Forte' }
  ];
  const l = levels[Math.min(score, 4)];
  fill.style.width = l.pct;
  fill.style.background = l.color;
  label.textContent = l.text;
}

function showErr(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg; el.classList.add('visible');
}
function hideErr(id) { document.getElementById(id).classList.remove('visible'); }
function showSuc(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg; el.classList.add('visible');
}

function showToast(msg, type='info') {
  const c = document.getElementById('toast-area');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(()=>t.remove(), 3500);
}

/* ── Veio do botão "Assinar o Pro" (window.voltaPro, conta-cedo.js) ──
   Com a conta aberta, volta para o pagamento. Quem já é Pro segue o normal. */
let idaPro = null;
function voltarAoPro() {
  return idaPro ||= (async () => {
    // O plano chega logo depois da sessão: espera até 3 s para saber se já é Pro.
    for (let i = 0; i < 30 && !AuthSystem.currentSession()?.planoConhecido; i++) await new Promise(ok => setTimeout(ok, 100));
    try { localStorage.removeItem('gambyte_volta_pro'); } catch (e) { /* sem armazenamento */ }
    if (AuthSystem.isPremium()) { window.voltaPro = false; return false; }
    location.replace('/gambyte-premium?assinar=1');
    return true;
  })();
}
async function depoisDeEntrar(espera) {
  if (window.voltaPro && await voltarAoPro()) return;
  setTimeout(() => { location.href = '/'; }, espera);
}

async function doLogin() {
  hideErr('login-error');
  const email = document.getElementById('login-email').value.trim();
  const pw    = document.getElementById('login-password').value;
  if (!email || !pw) { showErr('login-error','Preencha todos os campos.'); return; }
  const btn = document.getElementById('btn-login');
  btn.disabled = true; btn.innerHTML = CARREGADOR + 'Entrando…';
  const res = await AuthSystem.login(email, pw);
  btn.disabled = false; btn.textContent = 'Entrar na conta';
  if (res.ok) {
    showToast('Login feito.', 'success');
    if (res.demo) return;   // fica na conta, onde estão o aviso e o prazo da demonstração
    depoisDeEntrar(800);
  } else if (/Confirme seu e-mail/.test(res.msg)) {
    // Conta criada mas ainda não confirmada: manda o link de novo.
    const r = await AuthSystem.reenviarCadastro(email);
    abrirCodigo(email, 'signup');
    if (!r.ok) showErr('cod-error', r.msg);
  } else {
    showErr('login-error', res.msg);
  }
}

async function doRegister() {
  hideErr('register-error');
  const name    = document.getElementById('reg-name').value.trim();
  const email   = document.getElementById('reg-email').value.trim();
  const pw      = document.getElementById('reg-password').value;
  const confirm = document.getElementById('reg-confirm').value;
  if (!name || !email || !pw) { showErr('register-error','Preencha todos os campos.'); return; }
  if (pw !== confirm)         { showErr('register-error','As senhas não coincidem.'); return; }
  if (pw.length < 8)          { showErr('register-error','Use uma senha de pelo menos 8 caracteres.'); return; }
  const btn = document.getElementById('btn-register');
  btn.disabled = true; btn.textContent = 'Criando conta…';
  const res = await AuthSystem.register(email, pw, name);
  btn.disabled = false; btn.textContent = 'Criar conta grátis';
  if (res.ok) {
    if (res.needsConfirmation) {
      abrirCodigo(email, 'signup');
    } else {
      showToast('Conta criada com sucesso!', 'success');
      depoisDeEntrar(900);
    }
  } else {
    showErr('register-error', res.msg);
  }
}

async function doLogout() {
  await AuthSystem.logout();
  showToast('Sessão encerrada.', 'info');
  setTimeout(() => location.reload(), 600);
}

// Enter key support
// Entrar: o formulário de verdade (Enter e o botão), para o gerenciador de
// senhas do navegador oferecer salvar e preencher (também no celular).
document.getElementById('form-login-f')?.addEventListener('submit', e => { e.preventDefault(); doLogin(); });
['reg-name','reg-email','reg-password','reg-confirm'].forEach(id => {
  document.getElementById(id)?.addEventListener('keydown', e => { if(e.key==='Enter') doRegister(); });
});

/* ── Init ── */
function renderSession(sess) {
  // Voltou pelo link de senha nova: o formulário fica na tela (login-rapido.js).
  if (window.recuperandoSenha) return;
  if (sess) {
    // Show logged-in panel
    document.getElementById('auth-tabs').style.display  = 'none';
    document.getElementById('auth-forms').style.display = 'none';
    const panel = document.getElementById('logged-in-panel');
    panel.classList.add('visible');
    document.body.classList.add('logado');
    document.documentElement.classList.toggle('conta-demo', sess.demo);
    document.getElementById('li-avatar').disabled = sess.demo;
    const initials = (sess.name||sess.email).charAt(0).toUpperCase();
    const av = document.getElementById('li-avatar');
    const atual = av.querySelector('img');
    if (!sess.foto || !atual || atual.src !== sess.foto) {
      av.textContent = initials; av.classList.remove('com-foto');
      if (sess.foto) { const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.onload = () => { av.textContent = ''; av.appendChild(img); av.classList.add('com-foto'); }; img.src = sess.foto; }
    }
    document.getElementById('av-remover').hidden = !sess.foto;
    document.getElementById('li-selo').hidden = !AuthSystem.isPremium();
    document.getElementById('li-name').textContent   = sess.name || 'Usuário';
    document.getElementById('li-email').textContent  = AuthSystem.mascararEmail(sess.email);
    document.title = 'Minha conta — Gambyte';
    renderPlano(sess);
    // Aparelho do dono: já abre largo, sem a página mudar de tamanho depois.
    try { if (devDe !== sess.uid) document.body.classList.toggle('eh-dev', localStorage.getItem('gambyte_nao_medir') === '1'); } catch (e) { /* sem armazenamento */ }
    carregarDev(sess);
  } else {
    document.body.classList.remove('eh-dev');
    if (AuthSystem.isReady()) document.documentElement.classList.remove('conta-demo');
    document.getElementById('auth-tabs').style.display  = '';
    document.getElementById('auth-forms').style.display = '';
    // Abriu como "logada" (conta-cedo.js) mas o Supabase ainda não respondeu:
    // mostra o que ficou guardado do perfil até a sessão chegar.
    if (document.documentElement.classList.contains('conta-logada') && !AuthSystem.isReady()) { perfilGuardado(); return; }
    document.documentElement.classList.remove('conta-logada');
    document.getElementById('logged-in-panel').classList.remove('visible');
    document.body.classList.remove('logado');
  }
}
function perfilGuardado() {
  let c = null, email = '';
  try {
    c = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null');
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (/^sb-.*-auth-token$/.test(k)) { const s = JSON.parse(localStorage.getItem(k)); email = ((s.user || (s.currentSession && s.currentSession.user)) || {}).email || ''; break; }
    }
  } catch (e) { /* sem armazenamento */ }
  if (!c) return;
  document.body.classList.add('logado');
  const av = document.getElementById('li-avatar');
  if (!av.querySelector('img')) {
    av.textContent = (c.nome || '?').charAt(0).toUpperCase();
    if (/^(https:\/\/|data:image\/)/.test(c.foto || '')) { const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = c.foto; av.textContent = ''; av.appendChild(img); av.classList.add('com-foto'); }
  }
  document.getElementById('av-remover').hidden = !c.foto;
  const selo = document.getElementById('li-selo'); selo.hidden = !c.pro;
  document.getElementById('li-name').textContent = c.nome || 'Minha conta';
  if (email) document.getElementById('li-email').textContent = AuthSystem.mascararEmail(email);
  document.title = 'Minha conta — Gambyte';
}

/* ── Perfil: foto e nome ── */
function notaPerfil(msg, erro) {
  const n = document.getElementById('perfil-nota');
  n.hidden = !msg; n.textContent = msg || ''; n.className = 'plano-nota' + (erro ? ' erro' : '');
}
// Recorta o meio da imagem num quadrado de 128px e comprime em JPEG: a foto
// fica nos metadados da conta, então precisa ser pequena (poucos KB).
function fotoPequena(arquivo) {
  return new Promise((ok, falha) => {
    const url = URL.createObjectURL(arquivo), img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const L = 128, c = document.createElement('canvas'); c.width = c.height = L;
      const lado = Math.min(img.naturalWidth, img.naturalHeight);
      const g = c.getContext('2d');
      g.fillStyle = '#150d10'; g.fillRect(0, 0, L, L);
      g.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, L, L);
      let q = .82, dados = c.toDataURL('image/jpeg', q);
      while (dados.length > 11000 && q > .35) { q -= .1; dados = c.toDataURL('image/jpeg', q); }
      ok(dados);
    };
    img.onerror = () => { URL.revokeObjectURL(url); falha(); };
    img.src = url;
  });
}
(function perfil() {
  const $ = id => document.getElementById(id);
  const arq = $('av-arquivo'), av = $('li-avatar');
  const escolher = () => arq.click();
  av.addEventListener('click', escolher);
  $('av-trocar').addEventListener('click', escolher);
  arq.addEventListener('change', async () => {
    const f = arq.files && arq.files[0];
    arq.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { notaPerfil('Escolha um arquivo de imagem (JPG, PNG ou WebP).', true); return; }
    av.classList.add('enviando'); notaPerfil('Salvando a foto…');
    let dados;
    try { dados = await fotoPequena(f); } catch (e) { av.classList.remove('enviando'); notaPerfil('Não consegui abrir essa imagem. Tente outra.', true); return; }
    const r = await AuthSystem.setFoto(dados);
    av.classList.remove('enviando');
    notaPerfil(r.ok ? '' : r.msg, !r.ok);
    if (r.ok) showToast('Foto atualizada.', 'success');
  });
  $('av-remover').addEventListener('click', async () => {
    notaPerfil('Tirando a foto…');
    const r = await AuthSystem.setFoto('');
    notaPerfil(r.ok ? '' : r.msg, !r.ok);
    if (r.ok) showToast('Foto removida.', 'success');
  });
  const form = $('nome-form'), campo = $('nome-campo');
  $('nome-editar').addEventListener('click', () => {
    const s = AuthSystem.currentSession();
    form.hidden = false; campo.value = (s && s.name && !/•/.test(s.name)) ? s.name : ''; campo.focus();
  });
  $('nome-cancelar').addEventListener('click', () => { form.hidden = true; notaPerfil(''); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const b = form.querySelector('[type=submit]'); b.disabled = true;
    const r = await AuthSystem.setNome(campo.value);
    b.disabled = false;
    if (r.ok) { form.hidden = true; notaPerfil(''); showToast('Nome atualizado.', 'success'); }
    else notaPerfil(r.msg, true);
  });
})();

function init() {
  // onChange já dispara uma vez com o estado atual (mesmo antes do
  // Supabase Auth resolver) e de novo sempre que login/logout/premium
  // mudar — assim o painel não fica preso no estado de quando a página
  // carregou.
  AuthSystem.onChange(renderSession);
  if (!window.voltaPro) return;
  document.querySelector('#form-register .form-sub').textContent = 'Crie a conta e siga para o pagamento do Pro. Já tem conta? Toque em Entrar.';
  document.getElementById('login-sub').textContent = 'Entre e siga para o pagamento do Pro.';
  if (document.documentElement.classList.contains('abre-cadastro')) {
    switchTab('register');
    document.documentElement.classList.remove('abre-cadastro');
  }
  AuthSystem.onChange(sess => { if (sess && window.voltaPro && !window.recuperandoSenha) voltarAoPro(); });
}



/* ── Seu plano: status, próxima cobrança, trocar cartão e cancelar ── */
const ATIVA = ['active', 'trialing', 'past_due'];
function dataLonga(iso) {
  const d = new Date(iso);
  // Ano 9999 = Pro sem fim (conta de desenvolvedor): não há data para mostrar.
  return isNaN(d) || d.getFullYear() >= 9000 ? '' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
}
function botaoPlano(texto, classe, acao) {
  const link = typeof acao === 'string';
  const b = document.createElement(link ? 'a' : 'button');
  b.className = 'plano-btn' + (classe ? ' ' + classe : '');
  b.textContent = texto;
  if (link) b.href = acao;
  else { b.type = 'button'; b.addEventListener('click', () => acao(b)); }
  return b;
}
function portal(fluxo) {
  return async btn => {
    const nota = document.getElementById('plano-nota');
    const original = btn.textContent;
    btn.disabled = true; btn.innerHTML = CARREGADOR + 'Abrindo…';
    const r = await AuthSystem.abrirStripe('portal', fluxo);
    if (!r.ok) {
      btn.disabled = false; btn.textContent = original;
      nota.hidden = false; nota.className = 'plano-nota erro'; nota.textContent = r.msg;
    }
  };
}
function mostrarData(titulo, data) {
  if (!data) return;
  document.getElementById('plano-dados').hidden = false;
  document.getElementById('plano-data-t').textContent = titulo;
  document.getElementById('plano-data').textContent = data;
}
function renderPlano(sess) {
  const selo = document.getElementById('plano-selo');
  if (!selo) return;
  const status = document.getElementById('plano-status');
  const acoes = document.getElementById('plano-acoes');
  const nota = document.getElementById('plano-nota');
  acoes.textContent = '';
  nota.hidden = true; nota.className = 'plano-nota';
  document.getElementById('plano-dados').hidden = true;
  const valor = document.getElementById('plano-valor');   // só para quem paga no cartão
  valor.hidden = !sess.assinaturaCartao;
  selo.className = 'plano-selo';
  const st = sess.assinaturaCartao;
  const data = sess.expiresAt ? dataLonga(sess.expiresAt) : '';

  if (sess.demo) {
    if (!sess.planoConhecido) return;
    selo.textContent = sess.premium ? 'Pro ativo' : 'Prazo terminado';
    selo.classList.add(sess.premium ? 'pro' : 'alerta');
    status.textContent = sess.premium ? 'Demonstração do Gambyte Pro: sem cobrança e sem cartão.'
      : 'O prazo desta demonstração terminou e o Pro foi desligado. Para continuar, crie a sua conta grátis.';
    if (sess.premium) mostrarData('Pro até', data);
    else acoes.append(botaoPlano('Criar a minha conta', 'principal', async () => { await AuthSystem.logout(); switchTab('register'); }));
  } else if ((sess.premium || st === 'past_due') && st && ATIVA.includes(st) && !sess.cancelada) {
    const pendente = st === 'past_due';
    selo.textContent = pendente ? 'Pagamento pendente' : 'Pro ativo';
    selo.classList.add(pendente ? 'alerta' : 'pro');
    status.textContent = pendente
      ? (sess.premium ? 'A última cobrança não passou. Troque o cartão para manter o Pro.' : 'A última cobrança não passou e o Pro está pausado. Troque o cartão para voltar.')
      : 'Assinatura mensal no cartão. Renova sozinha até você cancelar.';
    if (!pendente) mostrarData('Próxima cobrança', sess.pagoAte ? dataLonga(sess.pagoAte) : data);
    else if (sess.premium) mostrarData('Pro até', data);
    acoes.append(
      botaoPlano('Trocar cartão', pendente ? 'principal' : '', portal('cartao')),
      botaoPlano('Faturas', '', portal()),
      botaoPlano('Cancelar assinatura', 'sair', portal('cancelar')));
    nota.hidden = false;
    const pagoAte = sess.pagoAte ? dataLonga(sess.pagoAte) : data;
    nota.textContent = (sess.presenteAte ? `Você também ganhou o Pro até ${dataLonga(sess.presenteAte)}. A assinatura continua sendo cobrada. ` : '')
      + `Se cancelar, o Pro continua até ${(sess.presenteAte ? data : pagoAte) || 'o fim do mês pago'} e nada mais é cobrado. O pagamento é feito no Stripe; o Gambyte não vê os dados do cartão.`;
  } else if (sess.premium && dev) {
    selo.textContent = 'Pro ativo';
    selo.classList.add('pro');
    status.textContent = 'Conta de desenvolvedor: Pro sem data de fim e sem cobrança.';
  } else if (sess.presenteAte && sess.expiresAt === sess.presenteAte) {
    selo.textContent = 'Pro ativo';
    selo.classList.add('pro');
    status.textContent = 'Você ganhou o Pro: sem cobrança e sem cartão.';
    valor.hidden = true;
    mostrarData('Pro até', data);
    if (st) acoes.append(botaoPlano('Faturas antigas', '', portal()));
  } else if (sess.premium && st) {
    selo.textContent = 'Cancelada';
    status.textContent = 'O Pro continua até o fim do mês pago, sem novas cobranças. Mudou de ideia? Reative e nada muda.';
    mostrarData('Pro até', data);
    acoes.append(ATIVA.includes(st)
      ? botaoPlano('Reativar assinatura', 'principal', portal())
      : botaoPlano('Assinar de novo', 'principal', 'gambyte-premium'), botaoPlano('Faturas', '', portal()));
  } else if (sess.premium) {
    selo.textContent = 'Pro ativo';
    selo.classList.add('pro');
    status.textContent = 'Acesso liberado sem cobrança automática.';
    mostrarData('Pro até', data);
  } else {
    selo.textContent = 'Grátis';
    status.textContent = 'Análise completa até a profundidade 16, com anúncios. O Pro vai até 22, comenta cada lance e tira os anúncios.';
    acoes.append(botaoPlano('Conhecer o Pro · R$ 9,90/mês', 'principal', 'gambyte-premium'));
    if (st) acoes.append(botaoPlano('Faturas antigas', '', portal()));
  }
}

/* ── Desenvolvedor: selo e totais do site. O banco decide quem é (painel_dev). ── */
let dev = null, devDe = null;
async function carregarDev(sess) {
  if (devDe === sess.uid) return;
  devDe = sess.uid;
  let data = null;
  try { ({ data } = await supabaseClient.rpc('painel_dev')); } catch (e) { /* sem rede ou sem a função */ }
  if (devDe !== sess.uid) return;
  if (!data) { document.body.classList.remove('eh-dev'); return; }
  dev = data;
  document.getElementById('li-dev').hidden = false;
  const n = v => Number(v || 0).toLocaleString('pt-BR');
  const itens = [
    ['Contas', n(dev.contas), `${n(dev.contas_hoje)} hoje · ${n(dev.contas_7d)} em 7 dias`],
    ['Pro pagos', n(dev.pro), `${n(dev.assinaturas)} assinatura(s) no cartão`],
    ['Pro de presente', n(dev.presentes), 'no prazo, com as demonstrações'],
    ['Partidas guardadas', n(dev.partidas), `${n(dev.partidas_7d)} em 7 dias`],
    ['Contas com puzzles', n(dev.com_puzzles), 'progresso salvo'],
    ['Feedbacks', n(dev.feedbacks), `${n(dev.feedbacks_7d)} em 7 dias`]
  ];
  const caixa = document.getElementById('painel-dev-dados');
  caixa.textContent = '';
  for (const [titulo, valor, nota] of itens) {
    const d = document.createElement('div');
    for (const [tag, texto] of [['dt', titulo], ['dd', valor], ['dd', nota]]) {
      const e = document.createElement(tag); e.textContent = texto; d.append(e);
    }
    d.lastChild.className = 'dev-nota';
    caixa.append(d);
  }
  document.getElementById('painel-dev').hidden = false;
  document.body.classList.add('eh-dev');
  try { localStorage.setItem('gambyte_nao_medir', '1'); } catch (e) { /* sem armazenamento */ }   // medir.js: este aparelho é do dono
  PainelNumeros.iniciar();
  PainelPresentes.iniciar();
  PainelDemo.iniciar();
  renderPlano(AuthSystem.currentSession() || sess);
}

// Voltou do portal do Stripe: confere a assinatura e avisa.
(function voltouDoPortal() {
  const q = new URLSearchParams(location.search).get('plano');
  if (!q) return;
  history.replaceState(null, '', location.pathname + location.hash);
  showToast(q === 'cancelado' ? 'Assinatura cancelada. O Pro continua até o fim do mês pago.' : 'Cartão atualizado.', 'success');
  let n = 0;
  const conferir = () => {
    if (!AuthSystem.isReady() || !AuthSystem.currentSession()) { if (++n < 20) setTimeout(conferir, 1000); return; }
    AuthSystem.sincronizarStripe();
  };
  conferir();
})();

/* ── Apagar a conta ── */
(function apagarConta() {
  const $ = id => document.getElementById(id);
  const caixa = $('apagar-caixa'), inp = $('apagar-email'), btn = $('btn-apagar');
  if (!caixa) return;
  const conta = () => (AuthSystem.currentSession() || {}).email || '';
  // O e-mail da conta não aparece na tela: quem apaga tem que saber qual é.
  // Quem confere é o servidor; aqui só pede algo com cara de e-mail.
  const confere = () => { btn.disabled = !conta() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(inp.value.trim()); };
  $('btn-apagar-abrir').addEventListener('click', () => {
    caixa.hidden = false; $('btn-apagar-abrir').hidden = true;
    inp.value = ''; hideErr('apagar-error'); confere(); inp.focus();
  });
  $('btn-apagar-cancelar').addEventListener('click', () => { caixa.hidden = true; $('btn-apagar-abrir').hidden = false; });
  inp.addEventListener('input', confere);
  btn.addEventListener('click', async () => {
    hideErr('apagar-error');
    btn.disabled = true; btn.textContent = 'Apagando…';
    const r = await AuthSystem.apagarConta(inp.value.trim());
    btn.textContent = 'Apagar conta para sempre';
    if (!r.ok) { showErr('apagar-error', r.msg); confere(); return; }
    showToast('Conta apagada.', 'success');
    setTimeout(() => { location.href = '/'; }, 1200);
  });
})();

// Link direto para #plano: rola até o plano assim que a conta carrega.
if (location.hash === '#plano') {
  let rolou = false;
  AuthSystem.onChange(sess => {
    if (rolou || !sess || !AuthSystem.isReady()) return;
    rolou = true;
    setTimeout(() => document.getElementById('plano')?.scrollIntoView({ block: 'start' }), 80);
  });
}

// Roda já (o script fica no fim da página): não espera outros arquivos, como o menu.
init();
