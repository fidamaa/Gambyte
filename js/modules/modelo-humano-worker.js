/* Worker de modelo-humano.js: posição → entrada da rede → chance de cada lance e de erro.
   A entrada é a do treino (E:/GambyteIA/complexidade/humano.py, entrada e contexto): 8 tabuleiros vistos por quem joga,
   último lance, roques, en passant; nível dos dois, ritmo e relógio (aqui, sempre "não sei"). */
const H = 8, ENT = H * 14 + 5, RITMO = { bullet: 0, blitz: 1, rapida: 2, classica: 3 };
const casa = s => s.charCodeAt(0) - 97 + 8 * (56 - s.charCodeAt(1));
function tabuleiro(fen) {   // 0 vazia, 1 a 6 brancas (PNBRQK), 7 a 12 pretas
  const b = new Uint8Array(64);
  let i = 0;
  for (const c of fen.split(' ')[0]) { if (c === '/') continue; if (c >= '1' && c <= '8') i += +c; else b[i++] = '.PNBRQKpnbrqk'.indexOf(c); }
  return b;
}
function ultimoLance(a, b, brancas) {   // casas de saída e chegada de quem acabou de jogar; no roque, as do rei
  const dele = p => p > 0 && (p < 7) === brancas, rei = brancas ? 6 : 12;
  let de = -1, para = -1;
  for (let i = 0; i < 64; i++) {
    if (a[i] === b[i]) continue;
    if (dele(a[i]) && !dele(b[i]) && (de < 0 || a[i] === rei)) de = i;
    if (dele(b[i]) && (para < 0 || b[i] === rei)) para = i;
  }
  return de < 0 || para < 0 ? null : [de, para];
}
function entrada({ fens, nivel, adversario = nivel, ritmo = 'rapida' }) {
  fens = fens.slice(-H);
  const x = new Float32Array(64 * ENT), c = new Float32Array(48), [, vez, roques, ep] = fens.at(-1).split(' '), preta = vez === 'b', v = preta ? 56 : 0;
  const tabs = fens.map(tabuleiro).reverse();
  for (let k = 0; k < H; k++) for (let i = 0; i < 64; i++) {
    let p = 13;
    if (tabs[k]) { p = tabs[k][i ^ v]; if (preta && p) p = p > 6 ? p - 6 : p + 6; }
    x[i * ENT + k * 14 + p] = 1;
  }
  for (const [l, i] of [['K', 63], ['Q', 56], ['k', 7], ['q', 0]]) if (roques.includes(l)) x[(i ^ v) * ENT + H * 14 + 2] = 1;
  const u = tabs[1] && ultimoLance(tabs[1], tabs[0], preta);
  let passou = ep && ep !== '-' ? casa(ep) : -1;
  if (u) {
    x[(u[0] ^ v) * ENT + H * 14] = 1; x[(u[1] ^ v) * ENT + H * 14 + 1] = 1;
    passou = Math.abs(u[0] - u[1]) === 16 && tabs[0][u[1]] % 6 === 1 ? (u[0] + u[1]) / 2 : -1;
  }
  if (passou >= 0) x[(passou ^ v) * ENT + H * 14 + 3] = 1;
  [nivel, adversario].forEach((r, j) => { const k = (Math.min(3000, Math.max(400, r)) - 400) / 200, i = Math.min(12, Math.floor(k)); c[j * 15 + i] = 1 - (k - i); c[j * 15 + i + 1] = k - i; });
  c[30 + (RITMO[ritmo] ?? 2)] = 1; c[34 + 13] = 1;
  return { x, c, v };
}
function saida(lance, erro, legais, v) {
  // shortcut: a rede não separa a peça da promoção; a dama leva tudo. Rever se um dia importar.
  const l = legais.map(uci => ({ uci, z: uci[4] && uci[4] !== 'q' ? -Infinity : lance[(casa(uci) ^ v) * 64 + (casa(uci.slice(2)) ^ v)] }));
  const m = Math.max(...l.map(o => o.z)), s = l.reduce((a, o) => a + Math.exp(o.z - m), 0);
  return { lances: l.map(o => ({ uci: o.uci, p: Math.exp(o.z - m) / s })).sort((a, b) => b.p - a.p), erro: erro[3] + erro[4] + erro[5] };
}
let sessao = null;
async function abre() {
  importScripts('/js/vendor/ort/ort.wasm.min.js');
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = '/js/vendor/ort/';
  return ort.InferenceSession.create('/modelos-ia/lances-h1.onnx', { executionProviders: ['wasm'] });
}
let fila = Promise.resolve();   // um de cada vez: a sessão não aceita duas contas juntas
onmessage = ({ data: { id, pos } }) => {
  fila = fila.then(async () => {
    let S;
    try { S = await (sessao ||= abre()); } catch (e) { postMessage({ falha: String(e) }); return; }
    try {
      const { x, c, v } = entrada(pos), r = await S.run({ x: new ort.Tensor('float32', x, [1, 64, ENT]), c: new ort.Tensor('float32', c, [1, 48]) }, ['lance', 'erro']);
      postMessage({ id, r: saida(r.lance.data, r.erro.data, pos.legais, v) });
    } catch (e) { postMessage({ id, r: null }); }
  });
};
