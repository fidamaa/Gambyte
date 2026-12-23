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
      const { data, error } = await supabaseClient.functions.invoke('contas-demo', { body: corpo, signal: AbortSignal.timeout(30000) });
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

  async function copiar(t, btn) {
    const rotulo = btn.dataset.rotulo ||= btn.textContent;
    let ok = true;
    try { await navigator.clipboard.writeText(t.value); btn.textContent = 'Copiado'; }
    catch (e) { ok = false; t.focus(); t.select(); btn.textContent = 'Texto selecionado: copie'; }
    setTimeout(() => { btn.textContent = rotulo; }, 2500);
    return ok;
  }

  /* ── Várias de uma vez: um nome por linha, uma conta por pedido ── */
  let rodando = false, copiado = true, prontas = [], tentadas = new Set();   // tentadas: nomes que falharam nesta visita
  const chave = nome => nome.toLowerCase();
  const sairSemCopiar = e => { e.preventDefault(); e.returnValue = ''; };
  function vigiar() {   // o navegador pergunta antes de sair com senha não copiada
    removeEventListener('beforeunload', sairSemCopiar);
    if (rodando || !copiado) addEventListener('beforeunload', sairSemCopiar);
  }
  function notaLote(msg, erro) {
    const n = $('lote-nota');
    n.hidden = !msg; n.textContent = msg || ''; n.className = 'plano-nota' + (erro ? ' erro' : '');
  }
  function mostrarLote() {
    $('lote-pronto').hidden = !prontas.length;
    $('lote-texto').value = prontas.join('\n');
  }

  async function criarVarias(e) {
    e.preventDefault();
    if (rodando) return;
    // O ponto e vírgula separa os campos do texto final: no nome, vira vírgula.
    const vistos = new Set(), nomes = $('lote-nomes').value.split('\n').map(l => l.replace(/;/g, ',').trim().replace(/\s+/g, ' '))
      .filter(l => l && !vistos.has(chave(l)) && vistos.add(chave(l)));
    if (!nomes.length) return notaLote('Cole um nome por linha.', true);
    const tortos = nomes.filter(n => n.length < 2 || n.length > 40);
    if (tortos.length) return notaLote(`Cada nome precisa ter de 2 a 40 letras. Corrija: ${tortos.join(' · ')}`, true);

    const btn = $('lote-criar'), campos = [$('lote-nomes'), $('lote-dias'), btn];
    const soltar = () => { rodando = false; vigiar(); campos.forEach(c => { c.disabled = false; }); };
    rodando = true; vigiar(); campos.forEach(c => { c.disabled = true; });
    notaLote('Conferindo as contas que já existem…');
    const antes = await pedir({ acao: 'listar' });
    if (antes.error) { soltar(); return notaLote('Não consegui conferir as contas que já existem. Nada foi criado agora. Tente de novo.', true); }
    const existe = new Map((antes.contas || []).map(c => [chave(c.nome), c]));
    // Já existia antes: não mexe. Se falhou aqui e mesmo assim existe, o pedido chegou e
    // só a resposta se perdeu: em vez de criar outra, gera uma senha para a mesma conta.
    const puladas = nomes.filter(n => existe.has(chave(n)) && !tentadas.has(chave(n)));
    const fila = nomes.filter(n => !puladas.includes(n));
    const ativas = (antes.contas || []).filter(c => Date.parse(c.ate) > Date.now()).length;
    const novas = fila.filter(n => !existe.has(chave(n))).length;
    if (ativas + novas > 30) {
      soltar();
      return notaLote(`O limite é de 30 contas ativas. Você tem ${ativas}, então cabem mais ${Math.max(0, 30 - ativas)}, e a lista tem ${novas}. Nada foi criado agora.`, true);
    }

    const dias = Number($('lote-dias').value), falhas = [];
    for (const [i, nome] of fila.entries()) {
      notaLote(`Criando ${i + 1} de ${fila.length}: ${nome}…`);
      const c = existe.get(chave(nome));
      const r = await pedir(c ? { acao: 'senha', id: c.id } : { acao: 'criar', nome, dias });
      if (r.error) { falhas.push(nome); tentadas.add(chave(nome)); if (falhas.length === 1) falhas.motivo = r.error; continue; }
      const { email, ate } = c || r;
      tentadas.delete(chave(nome));
      prontas.push([nome, email, r.senha, new Date(ate).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })].join(';'));
      copiado = false; vigiar(); mostrarLote();
    }
    soltar();
    $('lote-nomes').value = falhas.join('\n');   // fica no campo só o que falta
    btn.textContent = falhas.length ? 'Tentar de novo as que faltam' : 'Criar todas';
    notaLote([
      !prontas.length ? '' : prontas.length === 1 ? '1 conta pronta para copiar.' : `${prontas.length} contas prontas para copiar.`,
      puladas.length ? `Já existiam e não mudei: ${puladas.join(' · ')}. Para outra senha, use “Nova senha” na lista.` : '',
      falhas.length ? `Faltou criar: ${falhas.join(' · ')}. Motivo: ${falhas.motivo}` : '',
    ].filter(Boolean).join(' '), !!falhas.length);
    listar();
  }

  async function copiarLote() {
    if (await copiar($('lote-texto'), $('lote-copiar'))) { copiado = true; vigiar(); }
  }
  function fecharLote() {
    if (!copiado && !confirm('Você ainda não copiou as senhas. Fechar mesmo assim? Elas não aparecem de novo.')) return;
    prontas = []; copiado = true; vigiar(); mostrarLote();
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
      $('demo-copiar').addEventListener('click', () => copiar($('demo-texto'), $('demo-copiar')));
      $('lote-form').addEventListener('submit', criarVarias);
      $('lote-copiar').addEventListener('click', copiarLote);
      $('lote-fechar').addEventListener('click', fecharLote);
      // Copiou à mão o texto inteiro: também vale.
      $('lote-texto').addEventListener('copy', e => { const t = e.target; if (t.selectionEnd - t.selectionStart === t.value.length) { copiado = true; vigiar(); } });
      $('demo-fechar').addEventListener('click', () => mostrarAcesso(null));
    }
    $('painel-demo').hidden = false;
    listar();
  }
  return { iniciar };
})();
