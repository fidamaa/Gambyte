/* O normal de cada faixa: quantas vezes por partida cada erro acontece.
   13.440 partidas do Lichess (blitz e rápida), separadas pelo próprio código do DNA
   (_prints/treino/prioridade.json, 2026-12-28), e 1.708 do Chess.com, com o motor do
   site (_prints/referencia/scripts/7-normal-dna.js, alisadas por uma parábola). Cada
   rating só vale na escala do seu site: a pessoa é comparada com a tabela de onde
   joga mais. Sem partidas bastantes, vale o que todo nível mostrou nos dois: peça
   sem defesa é o que mais pesa. */
const DNANormal = (() => {
  const CAUSAS = ['pecas', 'troca', 'golpe', 'rei', 'perdido', 'abrigo', 'conversao', 'abertura', 'plano', 'tecnica'];
  // Chess.com: cada linha é o nível do meio, 100 pontos para cada lado (400 = 300 a 499)
  const VEZES_CC = [
    [1.58, 0.41, 0.90, 0.47, 1.24, 0.19, 0.63, 1.29, 0.77, 0.34],
    [1.52, 0.40, 0.84, 0.44, 1.21, 0.21, 0.66, 1.24, 0.89, 0.41],
    [1.45, 0.38, 0.78, 0.41, 1.18, 0.22, 0.67, 1.18, 1.00, 0.47],
    [1.38, 0.36, 0.73, 0.38, 1.14, 0.23, 0.67, 1.11, 1.10, 0.52],
    [1.30, 0.34, 0.68, 0.35, 1.10, 0.23, 0.67, 1.04, 1.19, 0.56],
    [1.23, 0.32, 0.64, 0.33, 1.05, 0.24, 0.65, 0.95, 1.26, 0.60],
    [1.15, 0.29, 0.59, 0.30, 1.00, 0.24, 0.62, 0.86, 1.32, 0.63],
    [1.06, 0.27, 0.55, 0.28, 0.94, 0.24, 0.59, 0.76, 1.37, 0.66],
    [0.98, 0.25, 0.52, 0.26, 0.87, 0.23, 0.54, 0.64, 1.40, 0.68],
    [0.89, 0.23, 0.48, 0.24, 0.81, 0.22, 0.48, 0.52, 1.42, 0.69],
    [0.80, 0.21, 0.45, 0.21, 0.73, 0.21, 0.42, 0.39, 1.43, 0.69]];
  const FAIXAS_CC = VEZES_CC.map((_, i) => 300 + 200 * i);
  const FAIXAS = [400, 600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600];
  const VEZES = [
    [2.32, 0.58, 0.67, 0.60, 1.37, 0.10, 0.46, 1.27, 0.46, 0.09],
    [1.92, 0.48, 0.79, 0.53, 1.24, 0.16, 0.47, 1.10, 0.54, 0.16],
    [1.54, 0.37, 0.71, 0.51, 1.12, 0.17, 0.52, 1.02, 0.77, 0.24],
    [1.37, 0.42, 0.71, 0.46, 1.07, 0.21, 0.55, 1.00, 0.89, 0.33],
    [1.23, 0.37, 0.64, 0.39, 0.99, 0.23, 0.53, 0.84, 1.08, 0.37],
    [1.20, 0.32, 0.54, 0.38, 0.85, 0.22, 0.55, 0.82, 1.18, 0.49],
    [1.12, 0.30, 0.58, 0.34, 0.91, 0.22, 0.57, 0.73, 1.26, 0.50],
    [0.99, 0.28, 0.53, 0.31, 0.84, 0.28, 0.55, 0.63, 1.46, 0.58],
    [0.95, 0.25, 0.48, 0.29, 0.78, 0.23, 0.48, 0.53, 1.31, 0.63],
    [0.89, 0.23, 0.41, 0.25, 0.70, 0.23, 0.44, 0.32, 1.35, 0.65],
    [0.76, 0.20, 0.38, 0.26, 0.65, 0.22, 0.41, 0.25, 1.29, 0.73],
    [0.74, 0.16, 0.35, 0.26, 0.57, 0.18, 0.38, 0.21, 1.26, 0.80]];
  // só as causas que se repetem na mesma pessoa; as outras, com poucas partidas, são sorte
  const REPETE = ['pecas', 'golpe', 'conversao', 'abertura', 'plano', 'tecnica'];
  const MIN = 20;

  // blitz e rápida do site, com o rating da pessoa no PGN
  const doSite = (ps, site) => ps.filter(p => {
    const [base, inc] = String(p.ritmo || '').split('+').map(Number), seg = base + 40 * (inc || 0);
    return p[site] && p.eu && p.eu.elo > 0 && seg >= 180 && seg < 1500;
  });

  // { seu, normal } a cada 10 partidas, só quando a pessoa passa do normal além do acaso
  function compara(ps, perfil, k) {
    const i = CAUSAS.indexOf(k);
    if (!REPETE.includes(k)) return null;
    const li = doSite(ps, 'lichess'), cc = doSite(ps, 'chesscom'), chess = cc.length > li.length;
    const l = chess ? cc : li, faixas = chess ? FAIXAS_CC : FAIXAS, vezes = chess ? VEZES_CC : VEZES;
    if (l.length < MIN) return null;
    const pf = perfil(l), v = pf.vazamentos.find(x => x.k === k);
    if (!v || pf.n < MIN) return null;
    const elo = l.map(p => p.eu.elo).sort((a, b) => a - b)[l.length >> 1];
    let f = 0;
    while (f < faixas.length - 1 && elo >= faixas[f + 1]) f++;
    const normal = vezes[f][i], seu = v.porPartida;
    // folga de dois desvios, com o dobro da variação de uma contagem simples
    if (seu < normal * 1.2 || seu - normal < 2 * Math.sqrt(2 * Math.max(seu, normal) / pf.n)) return null;
    const r = { seu: Math.round(seu * 10), normal: Math.round(normal * 10) };
    return r.seu > r.normal ? r : null;
  }
  return { compara };
})();
if (typeof module !== 'undefined') module.exports = DNANormal;
