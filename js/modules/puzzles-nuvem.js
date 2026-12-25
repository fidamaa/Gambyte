/* ==============================================================
   MODULE: puzzles-nuvem.js
   Rating dos puzzles guardado na conta (tabela puzzles_conta no Supabase),
   para ser o mesmo em qualquer aparelho em que a pessoa entrar.

   - Só com a pessoa logada. O cliente do Supabase carrega depois que a
     página aparece (não atrasa o puzzle).
   - Ao abrir: junta o que está na conta com o deste aparelho. Fica o lado
     com mais puzzles feitos (empate: o do puzzle mais recente); os puzzles
     já vistos somam os dois (vale a data mais nova, até MAX_VISTOS).
     Depois, cada puzzle contado vai para a conta.
   - O puzzle da vez (gambyte_pz_atual {p, v, contado, fim}) vai junto, em
     estado.atual: os outros aparelhos abertos passam para ele. v é um número
     que sobe a cada mudança (não depende do relógio do aparelho).
   - Também vão (estado.pref, gambyte_pz_pref) o tema escolhido {v, tema} e os
     puzzles em que a dica foi usada {ajuda}: dica num aparelho vale no outro.
   - Tempo real: canal "pz:<uid>" do Realtime, só com o aviso "mudou" (cada
     um relê a própria linha). Se o aviso se perder, sincroniza ao voltar para
     a aba ou quando a internet volta.
   - Só grava se a linha não mudou desde a leitura: quem chega primeiro vale,
     e o mesmo puzzle não conta rating duas vezes.
   - Sem internet ou sem a tabela, tudo segue só no aparelho, sem erro.
   Depende de: puzzles-motor.js (GambytePuzzle) e js/pages/puzzles.js,
   que avisa "gambyte-puzzles-contou" e "gambyte-pz-mudou" e ouve
   "gambyte-puzzles" (rating) e "gambyte-pz-atual" (puzzle da vez).
   ============================================================== */
(function () {
  const G = window.GambytePuzzle;
  const uid = G && G.chave('').slice(1);
  if (!uid) return;
  const TABELA = 'puzzles_conta';
  const MAX_VISTOS = 4000;   // a linha da conta tem limite de 200 KB; são 200 dias a 20 por dia

  const feitos = s => (s && s.n) || 0;
  const quando = s => { const h = s && s.hist; return h && h.length ? h[h.length - 1][0] : 0; };
  // vistos: { id: dia } (ver puzzles-acervo.js); ficam os mais recentes
  function juntarVistos(a, b) {
    const v = Object.assign({}, a);
    for (const id in b) v[id] = Math.max(v[id] || 0, b[id]);
    const ids = Object.keys(v);
    if (ids.length > MAX_VISTOS) ids.sort((x, y) => v[x] - v[y]).slice(0, -MAX_VISTOS).forEach(id => delete v[id]);
    return v;
  }
  function juntar(local, conta) {
    if (!conta || typeof conta !== 'object') return Object.assign({}, local, { vistos: juntarVistos(local.vistos) });
    const ult = (local.hist || []).slice(-1)[0];
    // o meu último já está na conta (outro aparelho contou primeiro): vale o da conta
    const jaNaConta = !!ult && (conta.hist || []).slice(-30).some(h => h[2] === ult[2]);
    const base = feitos(conta) > feitos(local) || (feitos(conta) === feitos(local) && (jaNaConta || quando(conta) > quando(local))) ? conta : local;
    // puzzle da vez: o de número maior; empate, o da conta
    const a = local.atual, b = conta.atual;
    const atual = b && (!a || (b.v || 0) >= (a.v || 0)) ? b : a;
    // tema: o de número maior (empate, o da conta); dicas usadas: somam
    const c = local.pref || {}, d = conta.pref || {}, t = (d.v || 0) >= (c.v || 0) ? d : c;
    const ajuda = [...new Set([...(d.ajuda || []), ...(c.ajuda || [])])].slice(-20);
    const pref = local.pref || conta.pref ? { v: t.v || 0, tema: t.tema || '', ajuda } : null;
    return Object.assign({}, base, { vistos: juntarVistos(conta.vistos, local.vistos) }, atual ? { atual } : {}, pref ? { pref } : {});
  }
  // o que importa para saber se mudou (o banco devolve as chaves em outra ordem)
  const marca = s => (s ? JSON.stringify([feitos(s), quando(s), s.r, Object.keys(s.vistos || {}).length]) : '');
  const marcaAtual = a => (a && a.p ? JSON.stringify([a.v || 0, a.p[0], !!a.contado, !!a.fim]) : '');

  const marcaPref = p => (p ? JSON.stringify([p.v || 0, p.tema || '', [...(p.ajuda || [])].sort()]) : '');
  const tudo = s => (s ? marca(s) + marcaAtual(s.atual) + marcaPref(s.pref) : '');

  const CHAVE_ATUAL = G.chave('gambyte_pz_atual'), CHAVE_PREF = G.chave('gambyte_pz_pref');
  function guardado(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lerLocal() {
    const atual = guardado(CHAVE_ATUAL), pref = guardado(CHAVE_PREF);
    return Object.assign(G.lerRating(), atual && atual.p ? { atual } : {}, pref ? { pref } : {});
  }
  function aplicar(novo, local) {
    const rating = Object.assign({}, novo);
    delete rating.atual;
    delete rating.pref;
    if (marca(novo) !== marca(local)) { G.gravarRating(rating); dispatchEvent(new Event('gambyte-puzzles')); }
    if (marcaPref(novo.pref) !== marcaPref(local.pref)) {
      try { localStorage.setItem(CHAVE_PREF, JSON.stringify(novo.pref)); } catch (e) { /* ok */ }
      dispatchEvent(new Event('gambyte-pz-pref'));
    }
    if (marcaAtual(novo.atual) !== marcaAtual(local.atual)) {
      try { localStorage.setItem(CHAVE_ATUAL, JSON.stringify(novo.atual)); } catch (e) { /* ok */ }
      dispatchEvent(new Event('gambyte-pz-atual'));
    }
  }

  const script = src => new Promise((ok, erro) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = erro;
    document.head.appendChild(s);
  });
  async function conectar() {
    if (typeof supabaseClient === 'undefined') {
      if (typeof supabase === 'undefined') await script('/js/vendor/supabase-2.118.0.js');
      await script('/js/modules/supabase-config.js');
    }
    const { data } = await supabaseClient.auth.getSession();
    return data && data.session && data.session.user.id === uid ? supabaseClient : null;
  }

  let cliente = null, canal = null, timer = 0, vindo = 0, fila = Promise.resolve();
  const avisar = () => { if (canal) canal.send({ type: 'broadcast', event: 'mudou', payload: {} }); };

  // lê a conta, junta e grava; um de cada vez
  const sincronizar = () => (fila = fila.then(rodar).catch(e => console.warn('[Puzzles na conta]', e && e.message)));
  async function rodar() {
    clearTimeout(timer); timer = 0;
    if (!cliente) return;
    for (let t = 0; t < 4; t++) {
      const { data, error } = await cliente.from(TABELA).select('estado,atualizado_em').eq('user_id', uid).maybeSingle();
      if (error) { console.warn('[Puzzles na conta] não baixou:', error.message); return; }
      const conta = data && data.estado, local = lerLocal(), novo = juntar(local, conta);
      aplicar(novo, local);
      if (conta && tudo(novo) === tudo(conta)) return;
      const linha = { user_id: uid, estado: novo, atualizado_em: new Date().toISOString() };
      // só grava por cima do que acabou de ler; se outro aparelho gravou no meio, lê de novo
      const r = data
        ? await cliente.from(TABELA).update(linha).eq('user_id', uid).eq('atualizado_em', data.atualizado_em).select('user_id')
        : await cliente.from(TABELA).insert(linha).select('user_id');
      if (!r.error && r.data && r.data.length) { avisar(); return; }
      if (r.error && r.error.code !== '23505') { console.warn('[Puzzles na conta] não enviou:', r.error.message); return; }
    }
    // quatro recusas seguidas não são dois aparelhos disputando: grava direto para não perder o resultado
    const { error } = await cliente.from(TABELA).upsert({ user_id: uid, estado: lerLocal(), atualizado_em: new Date().toISOString() });
    if (error) console.warn('[Puzzles na conta] não enviou:', error.message);
    else { console.warn('[Puzzles na conta] gravação condicional recusada; gravei direto'); avisar(); }
  }
  const agendar = () => { clearTimeout(timer); timer = setTimeout(sincronizar, 250); };
  // o outro aparelho mudou, ou posso ter perdido um aviso
  function conferir() {
    if (vindo) return;
    vindo = setTimeout(() => { vindo = 0; sincronizar(); dispatchEvent(new Event('gambyte-outro-aparelho')); }, 200);
  }

  addEventListener('gambyte-puzzles-contou', agendar);
  addEventListener('gambyte-pz-mudou', agendar);
  addEventListener('gambyte-seq-enviado', avisar);   // puzzle do dia e sequência (sequencia-nuvem.js)
  addEventListener('online', conferir);
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') conferir();
    else if (timer) sincronizar();
  });

  (async () => {
    try {
      cliente = await conectar();
      if (cliente) {
        await sincronizar();
        canal = cliente.channel('pz:' + uid, { config: { broadcast: { self: false } } })
          .on('broadcast', { event: 'mudou' }, conferir);
        canal.subscribe(st => { if (st === 'SUBSCRIBED') conferir(); });
      }
    } catch (e) { console.warn('[Puzzles na conta]', e && e.message); }
    dispatchEvent(new Event('gambyte-puzzles-nuvem'));   // puzzles.js espera isto para escolher o 1º puzzle
  })();
})();
