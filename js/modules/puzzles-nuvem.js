/* ==============================================================
   MODULE: puzzles-nuvem.js
   Rating dos puzzles guardado na conta (tabela puzzles_conta no Supabase),
   para ser o mesmo em qualquer aparelho em que a pessoa entrar.

   - Só com a pessoa logada. O cliente do Supabase carrega depois que a
     página aparece (não atrasa o puzzle).
   - Ao abrir: junta o que está na conta com o deste aparelho. Fica o lado
     com mais puzzles feitos (empate: o do puzzle mais recente); os puzzles
     já vistos somam os dois. Depois, cada puzzle contado vai para a conta.
   - Sem internet ou sem a tabela, tudo segue só no aparelho, sem erro.
   Depende de: puzzles-motor.js (GambytePuzzle) e js/pages/puzzles.js,
   que avisa "gambyte-puzzles-contou" e relê o rating em "gambyte-puzzles".
   ============================================================== */
(function () {
  const G = window.GambytePuzzle;
  const uid = G && G.chave('').slice(1);
  if (!uid) return;
  const TABELA = 'puzzles_conta';

  const feitos = s => (s && s.n) || 0;
  const quando = s => { const h = s && s.hist; return h && h.length ? h[h.length - 1][0] : 0; };
  function juntar(local, conta) {
    if (!conta || typeof conta !== 'object') return local;
    const base = feitos(conta) > feitos(local) || (feitos(conta) === feitos(local) && quando(conta) > quando(local)) ? conta : local;
    return Object.assign({}, base, { vistos: Object.assign({}, conta.vistos, local.vistos) });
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
    const s = G.lerRating(), txt = JSON.stringify(s);
    if (txt === enviado) return;
    const { error } = await cliente.from(TABELA).upsert({ user_id: uid, estado: s, atualizado_em: new Date().toISOString() });
    if (error) console.warn('[Puzzles na conta] não enviou:', error.message);
    else enviado = txt;
  }

  async function sincronizar() {
    try {
      const c = await conectar();
      if (!c) return;
      const { data, error } = await c.from(TABELA).select('estado').eq('user_id', uid).maybeSingle();
      if (error) { console.warn('[Puzzles na conta] não baixou:', error.message); return; }
      const local = G.lerRating(), novo = juntar(local, data && data.estado);
      if (novo !== local) { G.gravarRating(novo); dispatchEvent(new Event('gambyte-puzzles')); }
      cliente = c;
      await enviar();
    } catch (e) { console.warn('[Puzzles na conta]', e && e.message); }
    dispatchEvent(new Event('gambyte-puzzles-nuvem'));   // puzzles.js espera isto para escolher o 1º puzzle
  }

  addEventListener('gambyte-puzzles-contou', () => { clearTimeout(timer); timer = setTimeout(enviar, 1500); });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && timer) enviar(); });
  sincronizar();   // logado, a página espera o rating da conta antes do 1º puzzle
})();
