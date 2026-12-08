/* ==============================================================
   MODULE: aberturas-nuvem.js
   Progresso do Treino de aberturas guardado na conta (tabela
   aberturas_conta no Supabase), igual ao puzzles-nuvem.js.

   - Só com a pessoa logada; o cliente do Supabase carrega depois que a
     página aparece.
   - Ao abrir: junta a conta com o aparelho variante por variante; fica a
     de treino mais recente (campo t). Depois, cada linha terminada vai
     para a conta.
   - Sem internet ou sem a tabela, tudo segue só no aparelho, sem erro.
   Depende de: puzzles-motor.js (GambytePuzzle.chave) e
   js/pages/aberturas.js, que avisa "gambyte-aberturas-contou" e relê o
   aparelho em "gambyte-aberturas".
   ============================================================== */
(function () {
  const G = window.GambytePuzzle;
  const uid = G && G.chave('').slice(1);
  if (!uid) return;
  const TABELA = 'aberturas_conta', CHAVE = G.chave('gambyte_aberturas');
  const ler = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };

  function juntar(local, conta) {
    if (!conta || typeof conta !== 'object' || !conta.l) return local;
    const l = Object.assign({}, local.l);
    for (const [k, r] of Object.entries(conta.l)) if (r && (!l[k] || (r.t || 0) > (l[k].t || 0))) l[k] = r;
    return Object.assign({}, conta, local, { l });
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

  let cliente = null, enviado = '', timer = 0;
  async function enviar() {
    clearTimeout(timer); timer = 0;
    if (!cliente) return;
    const s = ler(), txt = JSON.stringify(s);
    if (txt === enviado) return;
    const { error } = await cliente.from(TABELA).upsert({ user_id: uid, estado: s, atualizado_em: new Date().toISOString() });
    if (error) console.warn('[Aberturas na conta] não enviou:', error.message);
    else enviado = txt;
  }

  async function sincronizar() {
    try {
      const c = await conectar();
      if (!c) return;
      const { data, error } = await c.from(TABELA).select('estado').eq('user_id', uid).maybeSingle();
      if (error) { console.warn('[Aberturas na conta] não baixou:', error.message); return; }
      const local = ler(), novo = juntar(local, data && data.estado);
      if (JSON.stringify(novo) !== JSON.stringify(local)) {
        try { localStorage.setItem(CHAVE, JSON.stringify(novo)); } catch (e) { /* sem armazenamento */ }
        dispatchEvent(new Event('gambyte-aberturas'));
      }
      cliente = c;
      await enviar();
    } catch (e) { console.warn('[Aberturas na conta]', e && e.message); }
  }

  addEventListener('gambyte-aberturas-contou', () => { clearTimeout(timer); timer = setTimeout(enviar, 1500); });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) enviar(); });
  setTimeout(sincronizar, 600);
})();
