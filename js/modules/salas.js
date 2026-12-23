/* ==============================================================
   MODULE: salas.js
   O que a sala de aula tem em comum na análise (aula-ao-vivo.js, quem
   ensina) e em /aula (aula.js, quem assiste):
   - Salas.api: as funções do banco (supabase/migrations/0016). Se ele ainda
     não as tem, a resposta vem com { falta: true } e a sala funciona só
     pelo código, como antes, sem lista nem senha.
   - Salas.lobby: a tela com a lista de salas, o código, Entrar e Criar.
   - Salas.topo e Salas.gente: o topo da aula (sala, de quem é a vez, Sair) e
     a lista de quem está nela. A tela de aula é html.em-aula (css/salas.css).
   Depende de: supabase-config.js (supabaseClient). CSS: css/salas.css.
   ============================================================== */
window.Salas = (function () {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const ic = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CADEADO = ic('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>');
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
    conta: 'Para dar aula, <a href="/gambyte-login.html">entre na sua conta</a>.',
    pro: 'Dar aula é do <a href="/gambyte-premium">Gambyte Pro</a>. Entrar é de graça, sem conta.',
    nome: 'Escolha um nome de até 40 letras, sem link, e-mail ou telefone.',
    senha: 'A senha precisa ter de 4 a 40 letras ou números.',
    rede: 'Sem conexão agora. Tente de novo.'
  };

  // Nome digitado por alguém e visto pelos outros: sem invisíveis nem letra que
  // vira o texto, sem link. Vai para a tela só por textContent.
  const nomeLimpo = t => {
    const n = String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30);
    return /:\/\/|www\.|\.(com|net|org|br|gg|io|me|ly)\b/i.test(n) ? '' : n;
  };

  /* aoCriar(sala): a sala foi criada no banco.
     aoAbrirSimples(): banco sem as funções; abre pelo jeito antigo. */
  function lobby(caixa, { aoCriar, aoAbrirSimples }) {
    caixa.classList.add('salas');
    caixa.innerHTML = `
      <div class="salas-ver">
        <h2>Entrar numa aula</h2>
        <form class="salas-cod" autocomplete="off"><label for="salas-codigo">Código ou link que o professor mandou</label>
          <div><input id="salas-codigo" type="text" autocapitalize="off" spellcheck="false" placeholder="ex.: 3f9a1c07"><button type="submit" class="btn-board">Entrar</button></div>
          <p class="salas-erro" id="salas-erro-cod" role="alert" hidden></p></form>
        <section class="salas-abertas" aria-labelledby="salas-ab" hidden>
          <h3 id="salas-ab">Aulas abertas agora</h3>
          <input class="salas-busca" type="search" aria-label="Buscar aula pelo nome" placeholder="Buscar pelo nome" hidden>
          <ul></ul></section>
      </div>
      <div class="salas-dar">
        <h2>Dar uma aula</h2>
        <div class="salas-pro" hidden><p></p><a class="btn-primary"></a></div>
        <form class="salas-nova" autocomplete="off">
          <label for="salas-nome">Nome da aula</label><input id="salas-nome" type="text" maxlength="40" required placeholder="ex.: Finais de torre">
          <details><summary>Senha e quem pode achar</summary>
            <fieldset><legend>Quem encontra a aula</legend>
              <label><input type="radio" name="salas-pub" value="" checked><span>Só quem tem o código ou o link</span></label>
              <label><input type="radio" name="salas-pub" value="1"><span>Todos: ela aparece na lista, com o seu nome</span></label></fieldset>
            <label for="salas-senha">Senha (opcional)</label><input id="salas-senha" type="text" maxlength="40" autocapitalize="off" spellcheck="false" placeholder="sem senha"></details>
          <p class="salas-erro" id="salas-erro-dar" role="alert" hidden></p>
          <button type="submit" class="btn-primary">Começar a aula</button></form>
      </div>`;
    const q = s => caixa.querySelector(s), nova = q('.salas-nova'), abertas = q('.salas-abertas');
    let lista = null, falta = false;

    const mostrarErro = (el, html) => { el.innerHTML = html || ''; el.hidden = !html; };
    const erro = html => mostrarErro(q('#salas-erro-dar'), html);

    // Dar aula é do Pro: avisa antes de a pessoa preencher. Quem decide é o banco.
    function conta(sessao) {
      let c = null;
      try { c = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null'); } catch (e) { /* sem armazenamento */ }
      const pode = c ? c.pro !== false : !!sessao, p = q('.salas-pro');
      p.hidden = pode; nova.hidden = !pode;
      p.firstChild.textContent = c ? 'Dar aula é do Gambyte Pro. Entrar numa aula é sempre de graça.' : 'Para dar aula, entre na sua conta. É um recurso do Gambyte Pro; assistir é de graça e sem conta.';
      p.lastChild.textContent = c ? 'Conhecer o Pro' : 'Entrar na conta';
      p.lastChild.href = c ? '/gambyte-premium' : '/gambyte-login.html';
      const n = nomeLimpo((c && c.nome) || (sessao && sessao.user && sessao.user.user_metadata && sessao.user.user_metadata.name)).split(' ')[0], campo = q('#salas-nome');
      if (!campo.value || campo.value === 'Aula de xadrez') campo.value = n ? 'Aula de ' + n : 'Aula de xadrez';
    }
    conta(null);
    supabaseClient.auth.getSession().then(r => conta(r.data.session), () => {});
    if (typeof AuthSystem !== 'undefined') AuthSystem.onChange(() => conta(AuthSystem.currentSession()));

    function desenhar() {
      const t = q('.salas-busca').value.trim().toLowerCase();
      const l = lista.filter(s => !t || (s.nome + ' ' + s.professor).toLowerCase().includes(t));
      q('.salas-busca').hidden = lista.length < 6;
      q('.salas-abertas ul').innerHTML = l.map(s => `<li><a href="/aula?sala=${esc(s.codigo)}"><span class="salas-n"><strong>${esc(s.nome)}</strong>${s.senha ? `<i title="Pede senha">${CADEADO}<span class="sr-only">pede senha</span></i>` : ''}</span>
        <small>${esc(s.professor)} · ${FAZENDO[s.fazendo] || FAZENDO.partida}</small><span class="salas-q">${+s.pessoas ? alunos(+s.pessoas) : 'começando'}</span></a></li>`).join('')
        || `<li class="salas-vazio">${lista.length ? 'Nenhuma aula com esse nome.' : 'Nenhuma aula aberta para todos neste momento. Quando um professor abrir uma, ela aparece aqui sozinha. <a href="/aprender/">Treinar na Biblioteca enquanto isso</a>'}</li>`;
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
      if (!cod) { mostrarErro(q('#salas-erro-cod'), 'Código inválido: são 8 letras e números, como 3f9a1c07.'); return; }
      location.href = '/aula?sala=' + cod;
    });
    const pedirForm = () => { erro(); q('#salas-nome').focus({ preventScroll: true }); };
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
      if (r && r.falta) { aoAbrirSimples(); return; }
      if (r && r.ok) { q('#salas-senha').value = ''; aoCriar(r); }
      else { if (r && r.erro === 'senha') nova.querySelector('details').open = true; erro(ERROS[r && r.erro] || ERROS.rede); }
    });
    return { pedirForm, erro, ERROS, carregar: () => { ultima = Date.now(); return carregar(); } };
  }

  // ── A tela de aula ────────────────────────────────────────────
  // Topo: sala, quantos são, de quem é a vez de mexer e Sair. O mesmo para
  // quem ensina e para quem assiste. d.vez: { txt, tom, bt: [texto, função] }
  let el = null;
  const por = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  function topo(d) {
    if (!d) { if (el) el.remove(); el = null; return; }
    if (!el) {
      el = document.createElement('header');
      el.className = 'sl-topo';
      el.innerHTML = '<img src="/logo.png?v=7" alt="Gambyte" width="30" height="30"><div class="sl-sala"><strong></strong><span></span></div><div class="sl-vez" role="status" aria-live="polite"><span></span><button type="button" hidden></button></div><div class="sl-bts"><button type="button" class="sl-convidar" hidden>Convidar</button><button type="button" class="sl-sair"></button></div>';
      document.body.append(el);
    }
    const q = s => el.querySelector(s), vez = d.vez || { txt: '' };
    por(q('strong'), d.nome || 'Sala de aula'); por(q('.sl-sala span'), d.estado || '');
    por(q('.sl-vez span'), vez.txt); q('.sl-vez').dataset.tom = vez.tom || '';
    const b = q('.sl-vez button');
    b.hidden = !vez.bt; if (vez.bt) { por(b, vez.bt[0]); b.onclick = vez.bt[1]; }
    q('.sl-convidar').hidden = !d.convidar; q('.sl-convidar').onclick = d.convidar || null;
    por(q('.sl-sair'), d.convidar ? 'Encerrar' : 'Sair'); q('.sl-sair').onclick = d.sair;
  }
  // Lista de pessoas. itens: { id, nome, sub, tom ('certo', 'vez'), bt: [texto, função] }.
  // Só troca o que mudou: o botão em que a pessoa está não some do teclado.
  function gente(ul, itens) {
    const tem = new Map([...ul.children].map(li => [li.dataset.id, li]));
    itens.forEach((x, i) => {
      let li = tem.get(x.id);
      tem.delete(x.id);
      if (!li) {
        li = document.createElement('li'); li.dataset.id = x.id;
        li.innerHTML = '<i aria-hidden="true"></i><span><b></b><small></small></span><button type="button" hidden></button>';
      }
      if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
      const [ini, meio, b] = li.children;
      por(ini, x.ini || ([...x.nome][0] || '?').toUpperCase()); por(meio.firstChild, x.nome); por(meio.lastChild, x.sub || '');
      li.className = x.tom || '';
      b.hidden = !x.bt; if (x.bt) { por(b, x.bt[0]); b.setAttribute('aria-label', x.bt[0] + ': ' + x.nome); b.onclick = x.bt[1]; }
    });
    for (const li of tem.values()) li.remove();
  }
  // Presença do canal → { id: nome }. nomes: { id: nome }, que só quem ensina
  // consegue abrir (cofre); sem nome vira "Aluno 1", "Aluno 2"…
  function presentes(st, nomes) {
    const out = {};
    let n = 0;
    for (const k of Object.keys(st).filter(k => k !== 'prof').sort()) out[k] = (nomes && nomes[k]) || 'Aluno ' + (++n);
    return out;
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

  // ── Quem é quem na mesa ───────────────────────────────────────
  // O canal da mesa é aberto a todos os alunos, e os ids aparecem na presença:
  // sem assinatura, um aluno mandaria lance com o id de quem tem a vez. O id é
  // tirado da chave pública; quem ensina só aceita o que ela assinou.
  const ALG = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' };
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
  const deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const bytes = t => new TextEncoder().encode(t);
  const idDa = async chave => 'v' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', deB64(chave)))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
  // { id, chave, assinar(texto) }; vale para esta aba, inclusive no F5.
  async function identidade() {
    const K = 'gambyte_aula_chave';
    let par = null;
    try {
      const g = JSON.parse(sessionStorage.getItem(K) || 'null');
      if (g) par = { privada: await crypto.subtle.importKey('jwk', g.jwk, ALG, false, ['sign']), chave: g.chave };
    } catch (e) { /* guardado estragado: faz outra */ }
    if (!par) {
      const k = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
      par = { privada: k.privateKey, chave: b64(await crypto.subtle.exportKey('raw', k.publicKey)) };
      try { sessionStorage.setItem(K, JSON.stringify({ jwk: await crypto.subtle.exportKey('jwk', k.privateKey), chave: par.chave })); } catch (e) { /* sem armazenamento */ }
    }
    return { id: await idDa(par.chave), chave: par.chave, assinar: async t => b64(await crypto.subtle.sign(ALG, par.privada, bytes(t))) };
  }
  // presencas: tudo o que está no canal com aquele id (alguém pode ter entrado com o id de outro).
  async function assinou(presencas, id, texto, ass) {
    for (const p of (presencas || []).slice(0, 5)) {
      try {
        if (typeof p.chave !== 'string' || p.chave.length > 100 || await idDa(p.chave) !== id) continue;
        const k = await crypto.subtle.importKey('raw', deB64(p.chave), ALG, false, ['verify']);
        if (await crypto.subtle.verify(ALG, k, deB64(String(ass).slice(0, 100)), bytes(texto))) return true;
      } catch (e) { /* chave ou assinatura malfeita */ }
    }
    return false;
  }

  // ── Nome do aluno: só quem ensina lê ──────────────────────────
  // A presença vai para todos os aparelhos da sala, então o nome vai cifrado com
  // a chave pública de quem ensina. Ela chega no quadro, que o banco só deixa o
  // dono da sala transmitir (na presença, um aluno poderia pôr a dele no lugar).
  const TROCA = { name: 'ECDH', namedCurve: 'P-256' };
  const chaveAes = (privada, publica, uso) => crypto.subtle.deriveKey({ name: 'ECDH', public: publica }, privada, { name: 'AES-GCM', length: 256 }, false, [uso]);
  const publicaDe = b => crypto.subtle.importKey('raw', b, TROCA, false, []);
  // { chave, abrir(cifrado) }; guardado nesta aba: no F5 ninguém precisa mandar o nome de novo.
  async function cofre() {
    const K = 'gambyte_aula_cofre';
    let c = null;
    try {
      const g = JSON.parse(sessionStorage.getItem(K) || 'null');
      if (g) c = { privada: await crypto.subtle.importKey('jwk', g.jwk, TROCA, false, ['deriveKey']), chave: g.chave };
    } catch (e) { /* guardado estragado: faz outro */ }
    if (!c) {
      const k = await crypto.subtle.generateKey(TROCA, true, ['deriveKey']);
      c = { privada: k.privateKey, chave: b64(await crypto.subtle.exportKey('raw', k.publicKey)) };
      try { sessionStorage.setItem(K, JSON.stringify({ jwk: await crypto.subtle.exportKey('jwk', k.privateKey), chave: c.chave })); } catch (e) { /* sem armazenamento */ }
    }
    return { chave: c.chave, abrir: async t => {
      const b = deB64(t), k = await chaveAes(c.privada, await publicaDe(b.slice(0, 65)), 'decrypt');
      return nomeLimpo(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(65, 77) }, k, b.slice(77))).replace(/\0+$/, ''));
    } };
  }
  // Sempre do mesmo tamanho, para o comprimento não contar nada do nome.
  async function cifrar(chave, nome) {
    const par = await crypto.subtle.generateKey(TROCA, true, ['deriveKey']), iv = crypto.getRandomValues(new Uint8Array(12)), txt = new Uint8Array(128);
    txt.set(bytes(nome).slice(0, 128));
    const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chaveAes(par.privateKey, await publicaDe(deB64(chave)), 'encrypt'), txt);
    return b64(new Uint8Array([...new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), ...iv, ...new Uint8Array(c)]));
  }

  return { identidade, assinou, cofre, cifrar, api, lobby, topo, gente, presentes, nomeLimpo, alunos, codigoDe, destino };
})();
