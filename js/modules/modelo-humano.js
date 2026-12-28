/* ==============================================================
   MODULE: modelo-humano.js — o que gente de um nível joga aqui?
   Rede própria (h1, 8 bits) num worker. Nada é baixado antes do primeiro pedido.
   Sem modelo (falha, navegador antigo, demora), as duas funções devolvem null:
   quem chama segue como se ele não existisse.

   pos = { fens, legais, nivel, adversario?, ritmo? }
     fens: a posição atual por último; antes dela, até 7 anteriores da partida, em ordem (melhora a resposta).
     legais: lances legais em UCI. nivel e adversario: 400 a 3000, na escala do Lichess. ritmo: bullet, blitz, rapida ou classica.
   ModeloHumano.lances(pos) → [{ uci, p }] do mais provável ao menos, somando 1
   ModeloHumano.erro(pos)   → chance (0 a 1) de perder 10 pontos ou mais de chance de ganhar no lance
   Teste: tools/teste-modelo-humano.mjs
   ============================================================== */
const ModeloHumano = (() => {
  const LIMITE = 60000;
  let w = null, morto = false, n = 0, ultimo = null;
  const espera = new Map();
  function desiste() {
    morto = true;
    w?.terminate(); w = null;
    for (const f of espera.values()) f(null);
    espera.clear();
  }
  function pedir(pos) {
    if (morto || typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') return Promise.resolve(null);
    const chave = JSON.stringify([pos.fens, pos.legais, pos.nivel, pos.adversario, pos.ritmo]);
    if (ultimo?.chave === chave) return ultimo.r;   // lances e erro da mesma posição: uma conta só
    const r = new Promise(ok => {
      try {
        if (!w) {
          w = new Worker('/js/modules/modelo-humano-worker.js?v=1');
          w.onmessage = ({ data }) => { if (data.falha) return desiste(); espera.get(data.id)?.(data.r); espera.delete(data.id); };
          w.onerror = desiste;
        }
        const id = ++n;
        espera.set(id, ok);
        setTimeout(() => { if (espera.delete(id)) ok(null); }, LIMITE);
        w.postMessage({ id, pos });
      } catch (e) { desiste(); ok(null); }
    });
    ultimo = { chave, r };
    r.then(v => { if (!v && ultimo?.r === r) ultimo = null; });
    return r;
  }
  return {
    lances: async pos => (await pedir(pos))?.lances ?? null,
    erro: async pos => (await pedir(pos))?.erro ?? null
  };
})();
