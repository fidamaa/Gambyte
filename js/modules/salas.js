/* ==============================================================
   MODULE: salas.js
   O que a sala de aula tem em comum na análise (aula-ao-vivo.js, quem
   ensina) e em /aula (aula.js, quem assiste):
   - Salas.api: as funções do banco (supabase/migrations/0016). Se ele ainda
     não as tem, a resposta vem com { falta: true } e a sala funciona só
     pelo código, como antes, sem lista nem senha.
   - Salas.lobby: a tela com a lista de salas, o código, Entrar e Criar.
   - Salas.faixa: a faixa fixa que mostra em que sala a pessoa está.
   Depende de: supabase-config.js (supabaseClient). CSS: css/salas.css.
   ============================================================== */
window.Salas = (function () {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CADEADO = ic('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>');
  const GENTE = ic('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>');
  const FAZENDO = { partida: 'Partida', puzzle: 'Puzzle', bot: 'Jogo contra o bot' };
  const alunos = n => n === 1 ? '1 aluno' : n + ' alunos';
  const codigoDe = t => { const m = String(t || '').toLowerCase().match(/(?:sala=)?([0-9a-f]{8})(?![0-9a-f])/); return m ? m[1] : ''; };

  // { falta } sem as funções no banco; { erro: 'rede' } sem resposta.
  async function api(nome, params) {
    try {
      const { data, error } = await supabaseClient.rpc(nome, params || {});
      if (error) return error.code === 'PGRST202' ? { falta: true } : { erro: 'rede' };
      return data;
    } catch (e) { return { erro: 'rede' }; }
  }

  const ERROS = {
    conta: 'Para criar uma sala, <a href="/gambyte-login.html">entre na sua conta</a>.',
    pro: 'Criar sala é do <a href="/gambyte-premium">Gambyte Pro</a>. Entrar é de graça, sem conta.',
    nome: 'Escolha um nome de até 40 letras, sem link, e-mail ou telefone.',
    senha: 'A senha precisa ter de 4 a 40 letras ou números.',
    rede: 'Sem conexão agora. Tente de novo.'
  };

  /* aoCriar(sala): a sala foi criada no banco.
     aoAbrirSimples(): banco sem as funções; abre pelo jeito antigo. */
  function lobby(caixa, { aoCriar, aoAbrirSimples }) {
    caixa.classList.add('salas');
    caixa.innerHTML = `
      <form class="salas-cod" autocomplete="off"><label for="salas-codigo">Código da sala ou link</label>
        <div><input id="salas-codigo" type="text" autocapitalize="off" spellcheck="false" placeholder="ex.: 3f9a1c07"><button type="submit" class="btn-board">Entrar</button></div></form>
      <p class="salas-erro" role="alert" hidden></p>
      <button type="button" class="btn-primary salas-criar">Criar sala</button>
      <form class="salas-nova" autocomplete="off" hidden>
        <label for="salas-nome">Nome da sala</label><input id="salas-nome" type="text" maxlength="40" required placeholder="ex.: Finais de torre">
        <label for="salas-senha">Senha (opcional)</label><input id="salas-senha" type="text" maxlength="40" autocapitalize="off" spellcheck="false" placeholder="sem senha">
        <fieldset><legend>Quem encontra a sala</legend>
          <label><input type="radio" name="salas-pub" value="" checked><span>Só quem tem o código ou o link</span></label>
          <label><input type="radio" name="salas-pub" value="1"><span>Todos: ela aparece na lista, com o seu nome</span></label></fieldset>
        <div class="salas-bts"><button type="button" class="btn-secondary">Cancelar</button><button type="submit" class="btn-primary">Criar</button></div></form>
      <section class="salas-abertas" aria-label="Salas abertas" hidden>
        <input class="salas-busca" type="search" aria-label="Buscar sala pelo nome" placeholder="Buscar pelo nome">
        <ul></ul></section>`;
    const q = s => caixa.querySelector(s), nova = q('.salas-nova'), criar = q('.salas-criar'), abertas = q('.salas-abertas');
    let lista = null, falta = false;

    const erro = html => { q('.salas-erro').innerHTML = html || ''; q('.salas-erro').hidden = !html; };
    function desenhar() {
      const t = q('.salas-busca').value.trim().toLowerCase();
      const l = lista.filter(s => !t || (s.nome + ' ' + s.professor).toLowerCase().includes(t));
      q('.salas-busca').hidden = !lista.length;
      q('.salas-abertas ul').innerHTML = l.map(s => `<li><a href="/aula?sala=${esc(s.codigo)}"><span class="salas-n"><strong>${esc(s.nome)}</strong>${s.senha ? `<i title="Pede senha">${CADEADO}<span class="sr-only">pede senha</span></i>` : ''}</span>
        <small>${esc(s.professor)} · ${FAZENDO[s.fazendo] || FAZENDO.partida}</small><span class="salas-q" title="${alunos(+s.pessoas || 0)}">${GENTE}${+s.pessoas || 0}</span></a></li>`).join('')
        || `<li class="salas-vazio">${lista.length ? 'Nenhuma sala com esse nome.' : 'Nenhuma sala aberta agora. Crie a sua ou entre com o código que você recebeu.'}</li>`;
    }
    async function carregar() {
      const r = await api('salas_listar');
      falta = !!(r && r.falta);
      abertas.hidden = falta;
      const faq = document.getElementById('salas-faq');   // em /aula: a ajuda só fala da lista se ela existe
      if (faq) faq.hidden = falta || !Array.isArray(r);
      if (Array.isArray(r)) { lista = r; desenhar(); }
      else if (!falta && !lista) abertas.hidden = true;
    }
    // HTTP simples a cada 20 s, só com a lista à vista (não gasta Realtime).
    const avista = () => !document.hidden && caixa.offsetParent !== null;
    let ultima = 0;
    function vigiar() { if (!falta && avista() && Date.now() - ultima > 18000) { ultima = Date.now(); carregar(); } }
    setInterval(vigiar, 20000);
    document.addEventListener('visibilitychange', vigiar);
    new IntersectionObserver(vigiar).observe(caixa);

    q('.salas-busca').addEventListener('input', desenhar);
    q('.salas-cod').addEventListener('submit', e => {
      e.preventDefault();
      const cod = codigoDe(q('#salas-codigo').value);
      if (!cod) { erro('Código inválido: são 8 letras e números, como 3f9a1c07.'); return; }
      location.href = '/aula?sala=' + cod;
    });
    const abrirForm = sim => { erro(); nova.hidden = !sim; criar.hidden = sim; if (sim) q('#salas-nome').focus({ preventScroll: true }); };
    async function pedirForm() {
      if (lista === null && !falta) await carregar();
      if (falta) aoAbrirSimples(); else abrirForm(true);
    }
    criar.addEventListener('click', pedirForm);
    nova.querySelector('[type=button]').addEventListener('click', () => abrirForm(false));
    nova.addEventListener('submit', async e => {
      e.preventDefault();
      const bt = nova.querySelector('[type=submit]');
      if (bt.disabled) return;
      bt.disabled = true; erro();
      let r = { erro: 'conta' };
      if ((await supabaseClient.auth.getSession()).data.session) {
        r = await api('sala_abrir', { p_nome: q('#salas-nome').value, p_senha: q('#salas-senha').value, p_publica: !!nova.querySelector('[name=salas-pub]:checked').value });
      }
      bt.disabled = false;
      if (r && r.ok) { q('#salas-senha').value = ''; abrirForm(false); aoCriar(r); }
      else erro(ERROS[r && r.erro] || ERROS.rede);
    });
    return { pedirForm, erro, ERROS, carregar: () => { ultima = Date.now(); return carregar(); } };
  }

  // ── Faixa "você está nesta sala" ──────────────────────────────
  // No PC, presa ao pé da janela. Na tela de app do celular, dentro do topo
  // (por cima do título, sem mudar a altura); em /aula, acima da barra do site.
  let el = null;
  function lugar() {
    if (!el) return;
    const topo = document.querySelector('.ta-topo');
    if (el.parentNode !== (topo || document.body)) (topo || document.body).append(el);
    if (topo) el.style.setProperty('--esq', Math.round(topo.firstElementChild.getBoundingClientRect().right + 6) + 'px');
  }
  addEventListener('gambyte:tela', lugar);
  function faixa(d) {
    if (!d) { if (el) el.remove(); el = null; document.body.classList.remove('em-sala'); return; }
    if (!el) {
      el = document.createElement('div');
      el.className = 'sala-faixa';
      el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Sala em que você está');
      el.innerHTML = '<div><strong></strong><span></span></div><button type="button">Sair</button>';
      document.body.classList.add('em-sala');
    }
    const [n, p, b] = [el.querySelector('strong'), el.querySelector('span'), el.querySelector('button')];
    const nome = d.nome || 'Sala de aula', sub = `${d.papel === 'prof' ? 'Você é o professor' : 'Você é aluno'}${d.estado ? ' · ' + d.estado : ''}`;
    if (n.textContent !== nome) n.textContent = nome;
    if (p.textContent !== sub) p.textContent = sub;
    b.onclick = d.sair;
    lugar();
  }

  // Destino de um lance pedido no tabuleiro (o roque vale levando o rei até a torre).
  function destino(fen, de, para) {
    const lista = FreePlay.regras.alvos(fen, de);
    if (lista.includes(para)) return para;
    const st = PGNParser.fenToBoard(fen), p = c => st.board[8 - +c[1]][c.charCodeAt(0) - 97];
    const fila = st.turn === 'w' ? '1' : '8', rei = p(de);
    if ((rei === 'K' || rei === 'k') && de === 'e' + fila && para[1] === fila && p(para) === (rei === 'K' ? 'R' : 'r')) {
      const r = para[0] === 'h' ? 'g' + fila : para[0] === 'a' ? 'c' + fila : null;
      if (r && lista.includes(r)) return r;
    }
    return null;
  }

  return { api, lobby, faixa, alunos, codigoDe, destino };
})();
