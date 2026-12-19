/* Painel do desenvolvedor: dar o Pro a alguém por um prazo. Só aparece para
   quem o banco reconhece (painel_dev); cada ação é conferida de novo lá
   (dev_achar, dev_dar_pro, dev_tirar_pro, dev_presentes). */
const PainelPresentes = (function () {
  const $ = id => document.getElementById(id);
  const dia = iso => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  let achada = null;   // conta escolhida, à espera de confirmação

  function nota(msg, erro) {
    const n = $('dar-nota-msg');
    n.hidden = !msg; n.textContent = msg || ''; n.className = 'plano-nota' + (erro ? ' erro' : '');
  }

  // Até quando vale o prazo escolhido (null = falta a data).
  function fim() {
    const p = $('dar-prazo').value;
    if (p === 'data') return $('dar-data').value ? new Date($('dar-data').value + 'T23:59:59-03:00') : null;
    const d = new Date();
    if (p === 'mes') d.setMonth(d.getMonth() + 1); else d.setDate(d.getDate() + Number(p));
    return d;
  }

  function resumo() {
    $('dar-data').hidden = $('dar-prazo').value !== 'data';
    if (!achada) return;
    const ate = fim(), ok = !!ate && ate > new Date();
    $('dar-conta').textContent = `${achada.nome || 'Sem nome'} · ${achada.email} · conta criada em ${dia(achada.criada)}`;
    $('dar-resumo').textContent = !ok ? 'Escolha uma data daqui para a frente.'
      : `Vai ter o Pro até ${dia(ate)}.` + (achada.presente_ate && Date.parse(achada.presente_ate) > Date.now() ? ` Substitui o presente atual (até ${dia(achada.presente_ate)}).` : '')
        + (achada.assinante ? ' Atenção: esta pessoa assina o Pro e continua sendo cobrada.' : '');
    $('dar-confirmar').disabled = !ok;
  }

  function escolher(conta, anotacao) {
    achada = conta;
    $('dar-achado').hidden = !conta;
    $('dar-anotacao').value = anotacao || '';
    nota('');
    resumo();
  }

  async function procurar(e) {
    e.preventDefault();
    const quem = $('dar-quem').value.trim();
    if (!quem) return;
    escolher(null);
    const { data, error } = await supabaseClient.rpc('dev_achar', { p_quem: quem });
    if (error || !data) return nota('Não consegui procurar agora.', true);
    if (data.erro === 'nao_achei') return nota('Não achei essa conta. A pessoa precisa se cadastrar primeiro (e confirmar o e-mail).', true);
    if (data.erro === 'varias') return nota('Mais de uma conta usa esse nome. Procure pelo e-mail.', true);
    escolher(data);
  }

  async function dar() {
    const ate = fim();
    if (!achada || !ate) return;
    $('dar-confirmar').disabled = true;
    const { error } = await supabaseClient.rpc('dev_dar_pro', { p_uid: achada.id, p_ate: ate.toISOString(), p_nota: $('dar-anotacao').value.trim() });
    if (error) { $('dar-confirmar').disabled = false; return nota('Não consegui dar o Pro. Tente de novo.', true); }
    escolher(null);
    $('dar-quem').value = '';
    nota(`Pro dado até ${dia(ate)}.`);
    listar();
  }

  async function tirar(c) {
    if (!confirm(`Tirar o Pro de presente de ${c.nome || c.email}?` + (c.assinante ? ' A assinatura paga continua como está.' : ''))) return;
    const { error } = await supabaseClient.rpc('dev_tirar_pro', { p_uid: c.id });
    nota(error ? 'Não consegui tirar. Tente de novo.' : 'Presente tirado.', !!error);
    listar();
  }

  async function listar() {
    const { data } = await supabaseClient.rpc('dev_presentes');
    const ul = $('dev-lista');
    ul.textContent = '';
    for (const c of data || []) {
      const li = document.createElement('li'), texto = document.createElement('div');
      const nome = document.createElement('strong'), info = document.createElement('span');
      nome.textContent = `${c.nome || 'Sem nome'} · ${c.email}`;
      info.textContent = (Date.parse(c.ate) > Date.now() ? `até ${dia(c.ate)}` : `venceu em ${dia(c.ate)}`)
        + (c.nota ? ` · ${c.nota}` : '') + (c.assinante ? ' · assinante (cobrado)' : '');
      texto.append(nome, info); li.append(texto);
      for (const [rotulo, acao] of [['Mudar prazo', () => { escolher(c, c.nota); $('dar-achado').scrollIntoView({ behavior: 'smooth', block: 'center' }); }], ['Tirar', () => tirar(c)]]) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'link-mini'; b.textContent = rotulo; b.addEventListener('click', acao);
        li.append(b);
      }
      ul.append(li);
    }
  }

  let ligado = false;
  function iniciar() {
    if (!ligado) {
      ligado = true;
      $('dar-form').addEventListener('submit', procurar);
      for (const id of ['dar-prazo', 'dar-data']) $(id).addEventListener('input', resumo);
      $('dar-confirmar').addEventListener('click', dar);
      $('dar-cancelar').addEventListener('click', () => escolher(null));
      $('dar-data').min = new Date().toLocaleDateString('en-CA');
    }
    listar();
  }
  return { iniciar };
})();
