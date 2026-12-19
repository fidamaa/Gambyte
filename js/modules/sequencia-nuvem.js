/* ==============================================================
   MODULE: sequencia-nuvem.js
   Sequência de dias de treino (GambyteSeq, em menu.js) guardada na conta
   (tabela sequencia_conta no Supabase), igual em qualquer aparelho.
   O menu.js carrega este arquivo só com a pessoa logada, depois da página pronta.
   - Ao abrir: fica o lado com o dia de treino mais recente (empate: o de
     mais dias); o recorde é o maior dos dois. Depois, cada dia novo vai para a conta.
   - Sem internet ou sem a tabela, segue só no aparelho, sem erro.
   Mesmo jeito de js/modules/puzzles-nuvem.js.
   ============================================================== */
(function () {
  const S = window.GambyteSeq;
  if (!S) return;
  const TABELA = 'sequencia_conta';

  function juntar(local, conta) {
    if (!conta || typeof conta.u !== 'string' || typeof conta.n !== 'number') return local;
    // empate fica com a conta: dois aparelhos abertos não ficam se corrigindo sem parar
    const base = conta.u > local.u || (conta.u === local.u && conta.n >= local.n) ? conta : local;
    // puzzle do dia feito: fica o do dia mais recente
    const dia = [conta.dia, local.dia].filter(x => x && typeof x.d === 'string').sort((a, b) => b.d.localeCompare(a.d))[0];
    return Object.assign({ u: base.u, n: base.n, rec: Math.max(local.rec || 0, conta.rec || 0, base.n), esc: base.esc || 0 }, dia ? { dia } : {});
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
    return data && data.session ? [supabaseClient, data.session.user.id] : null;
  }

  let cliente = null, uid = '', enviado = '';
  // o que importa para saber se mudou (o banco devolve as chaves em outra ordem)
  const marca = s => (s ? JSON.stringify([s.u, s.n, s.rec, s.esc || 0, s.dia && s.dia.d, s.dia && s.dia.id]) : '');
  async function enviar() {
    if (!cliente) return;
    const s = S.ler();
    if (marca(s) === enviado || !s.u) return;
    const { error } = await cliente.from(TABELA).upsert({ user_id: uid, estado: s, atualizado_em: new Date().toISOString() });
    if (error) console.warn('[Sequência na conta] não enviou:', error.message);
    else { enviado = marca(s); dispatchEvent(new Event('gambyte-seq-enviado')); }
  }

  async function puxar() {
    try {
      const c = await conectar();
      if (!c) return;
      const { data, error } = await c[0].from(TABELA).select('estado').eq('user_id', c[1]).maybeSingle();
      if (error) { console.warn('[Sequência na conta] não baixou:', error.message); return; }
      [cliente, uid] = c;
      const local = S.ler(), novo = juntar(local, data && data.estado);
      if (data && data.estado) enviado = marca(data.estado);
      if (marca(novo) !== marca(local)) S.gravar(novo);   // gravar avisa 'gambyte-seq', que envia
      else await enviar();
      // feito hoje em outro aparelho: o estado do puzzle do dia (js/pages/puzzles.js) fica como feito aqui também
      if (novo.dia && novo.dia.d === S.dia()) {
        const k = 'gambyte_pz_dia:' + uid;
        let a = null;
        try { a = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { /* ok */ }
        if (!(a && a.fim && a.d === novo.dia.d && a.id === novo.dia.id)) {
          try { localStorage.setItem(k, JSON.stringify({ d: novo.dia.d, id: novo.dia.id, contado: true, fim: true })); } catch (e) { /* ok */ }
          dispatchEvent(new Event('gambyte-pz-dia'));   // ponto do menu, abas, faixa e cartão
        }
      }
    } catch (e) { console.warn('[Sequência na conta]', e && e.message); }
  }
  addEventListener('gambyte-seq', enviar);
  addEventListener('gambyte-outro-aparelho', puxar);   // aviso de outro aparelho (puzzles-nuvem.js)
  puxar();
})();
