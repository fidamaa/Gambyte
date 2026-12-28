/* O normal de cada faixa: quantas vezes por partida cada erro acontece.
   13.440 partidas do Lichess (blitz e rápida), separadas pelo próprio código do DNA
   (_prints/treino/prioridade.json, 2026-12-28). A escala é a do Lichess: só dá para
   comparar quem tem o rating de lá no PGN. Para os outros, vale o que todo nível
   mostrou: peça sem defesa é o que mais pesa em todas as faixas. */
const DNANormal = (() => {
  const CAUSAS = ['pecas', 'troca', 'golpe', 'rei', 'perdido', 'abrigo', 'conversao', 'abertura', 'plano', 'tecnica'];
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

  // blitz e rápida do Lichess, com o rating da pessoa no PGN
  const doLichess = ps => ps.filter(p => {
    const [base, inc] = String(p.ritmo || '').split('+').map(Number), seg = base + 40 * (inc || 0);
    return p.lichess && p.eu && p.eu.elo > 0 && seg >= 180 && seg < 1500;
  });

  // { seu, normal } a cada 10 partidas, só quando a pessoa passa do normal além do acaso
  function compara(ps, perfil, k) {
    const i = CAUSAS.indexOf(k), l = REPETE.includes(k) ? doLichess(ps) : [];
    if (i < 0 || l.length < MIN) return null;
    const pf = perfil(l), v = pf.vazamentos.find(x => x.k === k);
    if (!v || pf.n < MIN) return null;
    const elo = l.map(p => p.eu.elo).sort((a, b) => a - b)[l.length >> 1];
    let f = 0;
    while (f < FAIXAS.length - 1 && elo >= FAIXAS[f + 1]) f++;
    const normal = VEZES[f][i], seu = v.porPartida;
    // folga de dois desvios, com o dobro da variação de uma contagem simples
    if (seu < normal * 1.2 || seu - normal < 2 * Math.sqrt(2 * Math.max(seu, normal) / pf.n)) return null;
    const r = { seu: Math.round(seu * 10), normal: Math.round(normal * 10) };
    return r.seu > r.normal ? r : null;
  }
  return { compara };
})();
if (typeof module !== 'undefined') module.exports = DNANormal;
