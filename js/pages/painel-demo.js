/* Painel do desenvolvedor: contas de demonstração. O navegador só pede; quem
   confere o dono, cria, sorteia a senha e apaga é a função contas-demo. A senha
   aparece uma vez e some ao fechar a caixa: não é guardada em lugar nenhum. */
const PainelDemo = (function () {
  const $ = id => document.getElementById(id);
  const dia = iso => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const curto = iso => new Date(iso).toLocaleDateString('pt-BR');

  function nota(msg, erro) {
    const n = $('demo-nota');
    n.hidden = !msg; n.textContent = msg || ''; n.className = 'plano-nota' + (erro ? ' erro' : '');
  }

  async function pedir(corpo) {
    try {
      const { data, error } = await supabaseClient.functions.invoke('contas-demo', { body: corpo });
      if (!error && data && !data.error) return data;
      let msg = data && data.error;
      try { const j = error && error.context && await error.context.json(); if (j && j.error) msg = j.error; } catch (e) { /* sem corpo */ }
      return { error: msg || 'Não consegui agora. Tente de novo.' };
    } catch (e) { return { error: 'Não consegui agora. Confira a internet e tente de novo.' }; }
  }

  function mostrarAcesso(c) {
    $('demo-pronto').hidden = !c;
    $('demo-texto').value = !c ? '' : [
      `Acesso de demonstração do Gambyte Pro para ${c.nome}`, '',
      'Entre em: https://gambyte.com.br/gambyte-login',
      `E-mail: ${c.email}`, `Senha: ${c.senha}`, '',
      ...(Date.parse(c.ate) > Date.now() ? [`Vale até ${dia(c.ate)}.`] : []),
      'Mais de uma pessoa pode usar ao mesmo tempo. As partidas e o progresso de cada uma ficam só no aparelho dela.',
    ].join('\n');
    if (c) { $('demo-texto').focus({ preventScroll: true }); $('demo-pronto').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  }

  async function criar(e) {
    e.preventDefault();
    const nome = $('demo-nome').value.trim(), btn = $('demo-criar');
    if (nome.length < 2) return nota('Escreva para quem é a conta.', true);
    btn.disabled = true; btn.textContent = 'Criando…'; nota(''); mostrarAcesso(null);
    const r = await pedir({ acao: 'criar', nome, dias: Number($('demo-dias').value) });
    btn.disabled = false; btn.textContent = 'Criar conta';
    if (r.error) return nota(r.error, true);
    $('demo-nome').value = '';
    mostrarAcesso(r);
    listar();
  }

  async function senha(c) {
    if (!confirm(`Gerar outra senha para ${c.nome}? A atual para de funcionar e quem estiver usando terá que entrar de novo.`)) return;
    nota(''); mostrarAcesso(null);
    const r = await pedir({ acao: 'senha', id: c.id });
    if (r.error) return nota(r.error, true);
    mostrarAcesso({ ...c, senha: r.senha });
  }

  async function apagar(c) {
    if (!confirm(`Apagar a conta de ${c.nome}? O acesso acaba e não dá para desfazer.`)) return;
    mostrarAcesso(null);
    const r = await pedir({ acao: 'apagar', id: c.id });
    nota(r.error || `Conta de ${c.nome} apagada.`, !!r.error);
    listar();
  }

  async function copiar() {
    const t = $('demo-texto');
    try { await navigator.clipboard.writeText(t.value); $('demo-copiar').textContent = 'Copiado'; }
    catch (e) { t.focus(); t.select(); $('demo-copiar').textContent = 'Texto selecionado: copie'; }
    setTimeout(() => { $('demo-copiar').textContent = 'Copiar para o e-mail'; }, 2500);
  }

  async function listar() {
    const r = await pedir({ acao: 'listar' }), ul = $('demo-lista');
    if (r.error) return nota('Não consegui carregar a lista de contas de demonstração.', true);
    ul.textContent = '';
    for (const c of r.contas || []) {
      const li = document.createElement('li'), texto = document.createElement('div');
      const nome = document.createElement('strong'), login = document.createElement('span'), info = document.createElement('span');
      nome.textContent = c.nome;
      login.textContent = c.email;
      info.textContent = `Criada em ${curto(c.criada)} · ` + (Date.parse(c.ate) > Date.now() ? `vence em ${curto(c.ate)}` : 'prazo terminado')
        + ` · ${c.acesso ? 'último acesso em ' + curto(c.acesso) : 'ainda não entrou'}`;
      texto.append(nome, login, document.createElement('br'), info); li.append(texto);
      for (const [rotulo, acao] of [['Nova senha', senha], ['Apagar', apagar]]) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'link-mini'; b.textContent = rotulo; b.setAttribute('aria-label', `${rotulo}: ${c.nome}`);
        b.addEventListener('click', async () => { b.disabled = true; await acao(c); b.disabled = false; });
        li.append(b);
      }
      ul.append(li);
    }
  }

  let ligado = false;
  function iniciar() {
    if (!ligado) {
      ligado = true;
      $('demo-form').addEventListener('submit', criar);
      $('demo-copiar').addEventListener('click', copiar);
      $('demo-fechar').addEventListener('click', () => mostrarAcesso(null));
    }
    $('painel-demo').hidden = false;
    listar();
  }
  return { iniciar };
})();
