/* Página inicial: partidas novas das contas vinculadas (Chess.com/Lichess).
   Com a página pronta, busca as partidas mais recentes e conta as que
   terminaram depois da última visita (gambyte_partidas_visto, por conta).
   Se houver, mostra um aviso pequeno, fixo no canto, que não empurra a página:
   "3 partidas novas no Chess.com · Analisar", que abre a lista na caixa
   "Analisar uma partida" (a mesma busca do index.html?importar=). A primeira
   visita só guarda a marca, sem aviso. O DNA (/dna) analisa as novas sozinho.
   Depende de: auth-system.js, game-import.js */
(function () {
  if (typeof AuthSystem === 'undefined' || typeof GameImport === 'undefined') return;
  const NOME = { chesscom: 'Chess.com', lichess: 'Lichess' };
  let feito = false;

  async function checar(sess) {
    const l = sess.linked || {}, sites = Object.keys(NOME).filter(s => l[s]);
    if (!sites.length) return;
    const K = 'gambyte_partidas_visto:' + (sess.uid || '');
    let visto = 0;
    try { visto = +localStorage.getItem(K) || 0; } catch (e) { return; }
    const novas = {};
    let ultima = 0;
    for (const s of sites) {
      try {
        const lista = s === 'lichess' ? await GameImport.buscarLichess(l[s], 10) : await GameImport.buscarChessCom(l[s], 10, 1);
        for (const j of lista) { ultima = Math.max(ultima, j.quando || 0); if (visto && j.quando > visto) novas[s] = (novas[s] || 0) + 1; }
      } catch (e) { /* sem internet ou site fora: tenta na próxima visita */ }
    }
    if (ultima > visto) try { localStorage.setItem(K, String(ultima)); } catch (e) { /* ok */ }
    const site = Object.keys(novas).sort((a, b) => novas[b] - novas[a])[0];
    if (site) aviso(site, l[site], Object.values(novas).reduce((a, b) => a + b, 0), Object.keys(novas).length > 1);
  }

  function aviso(site, nome, n, varios) {
    const st = document.createElement('style');
    st.textContent = '.pn-aviso{position:fixed;z-index:55;left:20px;bottom:20px;display:flex;align-items:center;gap:10px;max-width:calc(100vw - 40px);padding:8px 8px 8px 14px;border-radius:12px;border:1px solid #2b3a42;background:#111a1de8;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 8px 24px #0006;color:#d6dce8;font:500 14px/1.3 Outfit,system-ui,sans-serif;animation:pn-entra .3s ease-out both}'
      + '.pn-aviso b{color:#3fd69a;font-weight:600}.pn-aviso button{font:inherit;cursor:pointer;border-radius:8px;min-height:36px}'
      + '.pn-ir{padding:0 12px;border:0;background:#3fd69a;color:#04140d;font-weight:600}.pn-ir:hover{filter:brightness(1.07)}'
      + '.pn-x{width:36px;border:0;background:none;color:#7d8a86;font-size:20px;line-height:1}.pn-x:hover{color:#d6dce8}'
      + '.pn-aviso button:focus-visible{outline:2px solid #8ff0c4;outline-offset:2px}'
      + '@keyframes pn-entra{from{opacity:0;transform:translateY(8px)}}'
      + '@media(max-width:900px){.pn-aviso{right:12px;left:12px;bottom:calc(76px + env(safe-area-inset-bottom))}}'
      + '@media(prefers-reduced-motion:reduce){.pn-aviso{animation:none}}';
    document.head.appendChild(st);
    const c = document.createElement('div');
    c.className = 'pn-aviso'; c.setAttribute('role', 'status');
    c.innerHTML = `<span><b>${n >= 10 ? '10+' : n}</b> ${n === 1 ? 'partida nova' : 'partidas novas'}${varios ? '' : ` no ${NOME[site]}`}</span><button type="button" class="pn-ir">Analisar</button><button type="button" class="pn-x" aria-label="Fechar">×</button>`;
    c.addEventListener('click', e => {
      if (e.target.closest('.pn-ir')) {
        GameImport.mostrarAba('importar');
        GameImport.buscarComo(site, nome);
        document.getElementById('trazer')?.scrollIntoView({ block: 'start' });
      }
      if (e.target.closest('button')) c.remove();
    });
    document.body.append(c);
  }

  // Uma vez por página, depois que a conta foi lida e a página terminou de carregar.
  function iniciar() {
    AuthSystem.onChange(sess => {
      if (feito || !AuthSystem.isReady()) return;
      feito = true;
      if (sess && sess.linked && !/[?&]importar=/.test(location.search)) setTimeout(() => checar(sess), 800);
    });
  }
  if (document.readyState === 'complete') iniciar(); else addEventListener('load', iniciar);
})();
