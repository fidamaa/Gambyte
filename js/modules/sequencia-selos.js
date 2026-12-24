/* ==============================================================
   MODULE: sequencia-selos.js
   Selos por marcos de dias seguidos: painel do foguinho, aviso ao ganhar e
   a lista no perfil (#selos-perfil). O selo sai do recorde da sequência
   (rec, em GambyteSeq, menu.js), que nunca diminui: ganho, fica para sempre.
   Carregado pelo menu.js só quando precisa (clique ou selo novo) e, no
   perfil, direto no HTML.
   ============================================================== */
(function () {
  const S = window.GambyteSeq;
  if (!S || window.SeloSeq) return;
  // [dias, nome, peça do site ou sigla do título]
  const MARCOS = [[3, 'Peão', 'pawn'], [7, 'Cavalo', 'knight'], [14, 'Bispo', 'bishop'], [30, 'Torre', 'rook'], [60, 'Dama', 'queen'], [90, 'Rei', 'king'],
    [180, 'Mestre FIDE', 'FM'], [270, 'Mestre Internacional', 'IM'], [365, 'Grande Mestre', 'GM'], [730, 'Lenda', '']];
  const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ESCUDO = '<path d="M12 3 5 6v5c0 5 3 8.5 7 10 4-1.5 7-5 7-10V6z"/>';
  const icone = x => x.length > 2 ? `<img src="/pieces/${x}-w.svg" alt="" width="34" height="34">`
    : svg('<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z"/>' + (x ? `<text x="12" y="15.2" text-anchor="middle" font-size="8" font-weight="700" font-family="Outfit,sans-serif" fill="currentColor" stroke="none">${x}</text>` : '<path d="m12 7.5 1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z"/>'));
  const dias = n => `${n} ${n === 1 ? 'dia' : 'dias'}`;

  function itens(soGanhos) {
    const s = S.ler(), n = S.viva(), rec = s.rec || 0;
    return MARCOS.filter(([d]) => !soGanhos || rec >= d).map(([d, nome, x]) => {
      const ok = rec >= d;
      return `<li class="sq-selo${ok ? ' ok' : ''}">${icone(x)}<b>${nome}</b><small>${ok ? dias(d) : `faltam ${dias(d - n)}`}</small></li>`;
    }).join('');
  }

  document.head.insertAdjacentHTML('beforeend', `<style id="sq-css">
.sq-painel{box-sizing:border-box;width:min(520px,calc(100% - 24px));max-height:min(680px,calc(100dvh - 24px));margin:auto;padding:18px;border:1px solid rgba(246,195,189,.28);border-radius:16px;background:#180f13;color:#f1ecee;font-family:'Outfit',system-ui,sans-serif;overflow:auto}
.sq-painel::backdrop{background:rgba(9,4,5,.72)}
.sq-topo{display:flex;align-items:center;gap:14px}.sq-topo b{font:600 34px/1 'Outfit',sans-serif;color:#f6c3bd}.sq-topo p{margin:0;flex:1;font-size:14.5px;color:#bcb0b4}
.sq-x{width:36px;height:36px;border:0;border-radius:9px;background:none;color:#a09297;font-size:22px;line-height:1;cursor:pointer}.sq-x:hover{background:rgba(255,255,255,.06);color:#f1ecee}
.sq-escudos{display:flex;align-items:center;gap:6px;margin:14px 0 4px;font-size:14px}.sq-escudos svg{width:22px;height:22px;color:#5e5256}.sq-escudos svg.ok{color:#e0637f;fill:#e0637f4d}
.sq-nota{margin:0 0 14px;font-size:13px;line-height:1.45;color:#a09297}
.sq-lista{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:0;padding:0;list-style:none}
.sq-lista .sq-selo{display:flex;flex-direction:column;align-items:center;gap:4px;margin:0;padding:10px 4px;border:1px solid #2f2327;border-radius:12px;text-align:center;font-size:12px;line-height:1.25;color:#85777c}
.sq-selo img,.sq-selo svg{width:34px;height:34px;opacity:.25}.sq-selo b{font-weight:600}.sq-selo small{font-size:11px}
.sq-lista .sq-selo.ok{border-color:rgba(224,99,127,.55);background:rgba(224,99,127,.12);color:#f1ecee}.sq-selo.ok img,.sq-selo.ok svg{opacity:1;color:#f28aa2}.sq-selo.ok small{color:#f6c3bd}
.sq-ir{display:block;margin-top:14px;padding:12px;border-radius:10px;background:var(--marca,#a52a4c);color:#fff1ea!important;font-weight:600;font-size:14.5px;text-align:center;text-decoration:none!important}
.sq-painel button:focus-visible,.sq-ir:focus-visible,.sq-aviso:focus-visible{outline:2px solid #fecac4;outline-offset:2px}
.sq-aviso{position:fixed;z-index:1300;left:0;right:0;top:calc(70px + env(safe-area-inset-top));margin:0 auto;width:max-content;max-width:calc(100% - 24px);display:flex;align-items:center;gap:12px;padding:10px 16px 10px 12px;border:1px solid rgba(246,195,189,.45);border-radius:14px;background:#180f13;box-shadow:0 14px 40px rgba(0,0,0,.55);color:#f1ecee;font:500 14.5px/1.3 'Outfit',system-ui,sans-serif;text-align:left;cursor:pointer;animation:sq-entra .35s cubic-bezier(.2,.8,.2,1)}
.sq-aviso img,.sq-aviso svg{width:36px;height:36px;color:#f6c3bd}.sq-aviso small{display:block;font-size:12.5px;color:#a09297}
.sq-perfil{margin:0 0 16px}.sq-perfil h2{margin:0 0 10px;font:600 18px/1.3 'Outfit',sans-serif}.sq-perfil .sq-nota{margin:0}
@keyframes sq-entra{from{opacity:0;transform:translateY(-12px)}}
@media(max-width:760px){.sq-painel{width:calc(100% - 20px);max-height:calc(100dvh - 20px);padding:12px;touch-action:none}.sq-x{width:44px;height:44px;margin:-4px}.sq-topo b{font-size:28px}
.sq-escudos{margin:6px 0 2px}.sq-nota{margin:0 0 10px;font-size:13.5px}.sq-lista{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.sq-lista .sq-selo{gap:2px;padding:7px 2px;font-size:13px;line-height:1.15;min-width:0;hyphens:auto;overflow-wrap:anywhere}.sq-selo img,.sq-selo svg{width:28px;height:28px}.sq-selo small{font-size:12px}.sq-ir{margin-top:10px}}
@media(max-width:760px) and (max-height:500px){.sq-lista{grid-template-columns:repeat(5,1fr)}.sq-nota{display:none}.sq-lista .sq-selo{padding:4px 2px}.sq-lista :is(img,svg){width:24px;height:24px}.sq-painel{padding:8px 12px;max-height:calc(100dvh - 8px)}.sq-ir{margin-top:6px;padding:10px}}
@media(prefers-reduced-motion:reduce){.sq-aviso{animation:none}}
</style>`);

  let painel = null;
  function abrir() {
    if (!painel) {
      painel = document.createElement('dialog');
      painel.className = 'sq-painel';
      painel.setAttribute('aria-label', 'Sequência e selos');
      painel.addEventListener('click', e => { if (e.target === painel || e.target.closest('.sq-x')) painel.close(); });
      document.body.append(painel);
    }
    const n = S.viva(), esc = S.escudos();
    painel.innerHTML = `<div class="sq-topo"><b>${n}</b><p>${n === 1 ? 'dia seguido' : 'dias seguidos'} de treino</p><button type="button" class="sq-x" aria-label="Fechar">×</button></div>
      <p class="sq-escudos">${[0, 1].map(i => svg(ESCUDO).replace('<svg ', `<svg class="${i < esc ? 'ok' : ''}" `)).join('')}<span>${esc} ${esc === 1 ? 'escudo guardado' : 'escudos guardados'}</span></p>
      <p class="sq-nota">A cada 7 dias seguidos você ganha 1 escudo (até 2). Se pular um dia, ele é gasto sozinho e a sequência continua.</p>
      <ul class="sq-lista">${itens(false)}</ul>
      <a class="sq-ir" href="/puzzles?dia=1">Puzzle do dia</a>`;
    if (!painel.open) painel.showModal();
  }

  // Aviso curto quando o recorde passa de um marco (fica o maior)
  function ganhou(antes, depois) {
    const m = MARCOS.filter(([d]) => d > antes && d <= depois).pop();
    if (!m) return;
    document.querySelector('.sq-aviso')?.remove();
    const c = document.createElement('button');
    c.type = 'button'; c.className = 'sq-aviso'; c.setAttribute('role', 'status');
    c.innerHTML = `${icone(m[2])}<span>Selo ganho: <b>${m[1]}</b><small>${dias(m[0])} seguidos de treino</small></span>`;
    c.addEventListener('click', () => { c.remove(); abrir(); });
    document.body.append(c);
    setTimeout(() => c.remove(), 6000);
  }

  // Perfil: só os selos ganhos
  function perfil() {
    const box = document.getElementById('selos-perfil');
    if (!box) return;
    const l = itens(true);
    box.innerHTML = `<h2>Seus selos</h2>${l ? `<ul class="sq-lista">${l}</ul>` : '<p class="sq-nota">Treine 3 dias seguidos para ganhar o primeiro selo, o Peão.</p>'}`;
  }
  perfil();
  addEventListener('gambyte-seq', perfil);

  window.SeloSeq = { abrir, ganhou, MARCOS };
})();
