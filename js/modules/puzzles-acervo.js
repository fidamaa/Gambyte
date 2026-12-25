/* ==============================================================
   MODULE: puzzles-acervo.js
   O acervo do treino (/puzzles) e a escolha do próximo puzzle.

   - Cada faixa de 100 pontos tem a parte 0 (js/data/puzzles/f18.json, a do
     Puzzle do dia) e outras (js/data/puzzles-mais/18-1.json...), com ~140
     puzzles e 16 KB cada. O aparelho segue na mesma parte até ela acabar;
     só então baixa outra.
   - O id diz em que parte o puzzle está (parteDe): é assim que um do
     histórico abre de novo.
   - s.vistos[id] = dia em que o puzzle apareceu (dias desde 1970, em UTC-3).
     O 1 de antes das datas vale o dia do histórico ou, sem ele, hoje.
   Teste: node tools/teste-puzzles-acervo.js
   ============================================================== */
function PuzzlesAcervo({ f: faixas, p: partes }) {
  const VOLTA = 120;   // dias até um puzzle já feito poder voltar
  const TENTA = 7;     // partes que olha em cada faixa antes de abrir a distância (quem já fez quase tudo não baixa o acervo inteiro)
  const CHAVE = 'gambyte_pz_partes';
  const cache = {};
  let caiu = false;    // sem internet: segue só com o que já baixou
  let parte = {};      // em que parte de cada faixa este aparelho está
  try { parte = JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { /* sem armazenamento */ }

  const dia = ms => Math.floor((ms - 3 * 36e5) / 864e5), hoje = () => dia(Date.now());
  const quantas = fx => partes[faixas.indexOf(fx)];
  // igual a parte_de() de tools/selecionar-puzzles.py
  const parteDe = (id, n) => 1 + [...id].reduce((h, c) => (h * 131 + c.charCodeAt(0)) >>> 0, 0) % n;
  const porPerto = r => faixas.slice().sort((a, b) => Math.abs(a * 100 + 50 - r) - Math.abs(b * 100 + 50 - r));
  const nome = (fx, k) => (k ? `puzzles-mais/${fx}-${k}` : `puzzles/f${fx}`);

  function carregar(fx, k = 0) {
    const n = nome(fx, k);
    if (!cache[n]) {
      cache[n] = fetch(`/js/data/${n}.json`)
        .then(r => (r.ok ? r.json() : []))
        .catch(() => { delete cache[n]; caiu = true; return []; });
    }
    return cache[n];
  }

  function datar(s) {
    const h = {};
    for (const x of s.hist) h[x[2]] = dia(x[0]);
    for (const id in s.vistos) if (s.vistos[id] === 1) s.vistos[id] = h[id] || hoje();
    return s;
  }

  /* Sorteia um alvo perto do rating (até 50 para cada lado, quase sempre bem
     menos) e pega o puzzle novo mais próximo dele. Se faltar, abre de 50 em
     50; de 100 em diante, depois dos novos, vale um feito há mais de VOLTA dias. */
  async function escolher(s, tema) {
    datar(s);
    caiu = false;
    const alvo = s.r + (Math.random() + Math.random() - 1) * 50, longe = r => Math.abs(r - alvo);
    const ordem = porPerto(alvo);
    for (let raio = 50; raio <= 3000; raio += 50) {
      const lo = s.r - raio, hi = s.r + raio;
      for (const volta of raio > 50 ? [false, true] : [false]) for (const fx of ordem) {
        if (fx * 100 > hi || fx * 100 + 99 < lo) continue;
        const n = quantas(fx) + 1, k0 = (parte[fx] || 0) % n, ate = Math.min(n, TENTA);
        for (let i = 0; i < ate; i++) {
          const k = (k0 + i) % n;
          if (caiu && !cache[nome(fx, k)]) continue;
          if (i === 2) for (let j = i; j < ate; j++) carregar(fx, (k0 + j) % n);   // duas sem nada: baixa o resto junto, não uma por uma
          const serve = (await carregar(fx, k)).filter(p => p[3] >= lo && p[3] <= hi && (!tema || p[4].split(' ').includes(tema))
            && (volta ? hoje() - s.vistos[p[0]] > VOLTA : !s.vistos[p[0]]));
          if (!serve.length) continue;
          if (k !== k0) {
            parte[fx] = k;
            try { localStorage.setItem(CHAVE, JSON.stringify(parte)); } catch (e) { /* sem armazenamento */ }
          }
          return serve.reduce((a, b) => (longe(b[3]) < longe(a[3]) ? b : a));
        }
      }
    }
    return null;
  }

  // Um puzzle já feito, pelo id: procura nas faixas perto do rating da época.
  async function achar(id, perto) {
    for (const fx of porPerto(perto)) {
      const p = (await Promise.all([carregar(fx), carregar(fx, parteDe(id, quantas(fx)))])).flat().find(x => x[0] === id);
      if (p) return p;
    }
    return null;
  }

  return { carregar, escolher, achar, datar, hoje };
}
