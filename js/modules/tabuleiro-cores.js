/* Cores do tabuleiro de análise.
   Um botãozinho embaixo da barra de avaliação abre um quadrinho com
   algumas cores de tabuleiro. A escolha fica guardada no aparelho e vale
   também no tabuleiro do Jogar contra o bot. Também escolhe o estilo das
   peças e o som delas (Sons.escolher, js/modules/sons.js).
   Depende de: board-ui.js (BoardUI.setCores). */
(function () {
  const KEY = 'gambyte_tabuleiro_v1';
  const TEMAS = [
    { id: 'vinho',     nome: 'Vinho',     claro: '#f1e6df', escuro: '#9a6d6c' },
    { id: 'esmeralda', nome: 'Esmeralda', claro: '#e4e9e3', escuro: '#6f8c80' },
    { id: 'classico',  nome: 'Clássico',  claro: '#f0d9b5', escuro: '#b58863' },
    { id: 'azul',      nome: 'Azul',      claro: '#dee3e6', escuro: '#7d96a8' },
    { id: 'oliva',     nome: 'Oliva',     claro: '#ecebd4', escuro: '#86a06a' },
    { id: 'lavanda',   nome: 'Lavanda',   claro: '#ece6f3', escuro: '#9282b0' },
    { id: 'grafite',   nome: 'Grafite',   claro: '#c9ced3', escuro: '#5f6b75' },
  ];
  // Estilos de peças (arquivos em /pieces/<id>/; créditos em /licencas).
  // Olinda, Brasília e Facetada são desenhos do Gambyte; Madeira é a Merida com
  // textura de madeira. Todos saem de tools/pecas.mjs.
  const PECAS = [
    { id: 'classica',  nome: 'Clássica' },
    { id: 'merida',    nome: 'Merida' },
    { id: 'olinda',    nome: 'Olinda' },
    { id: 'madeira-merida', nome: 'Madeira' },
    { id: 'brasilia',  nome: 'Brasília' },
    { id: 'facetada',  nome: 'Facetada' },
  ];
  const KEY_PECAS = 'gambyte_pecas_v1';
  const lerPecas = () => { try { const v = localStorage.getItem(KEY_PECAS); return PECAS.some(p => p.id === v) ? v : 'classica'; } catch (e) { return 'classica'; } };
  const dirPecas = id => id === 'classica' ? '/pieces/' : `/pieces/${id}/`;
  const ler = () => { try { return localStorage.getItem(KEY) || 'vinho'; } catch (e) { return 'vinho'; } };
  const tema = id => TEMAS.find(t => t.id === id) || TEMAS[0];

  function aplicar(id) {
    const t = tema(id);
    try { if (typeof BoardUI !== 'undefined' && BoardUI.setCores) BoardUI.setCores(t.claro, t.escuro); } catch (e) { /* tabuleiro ainda não existe */ }
  }
  aplicar(ler());

  const barra = document.getElementById('eval-bar-wrapper');
  if (!barra) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tab-cores-btn';
  btn.setAttribute('aria-label', 'Aparência do tabuleiro');
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.title = 'Aparência do tabuleiro';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1 0 1.6-.8 1.6-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15" cy="7.8" r="1"/></svg>';
  const ferr = document.getElementById('tab-ferr');
  if (ferr) ferr.prepend(btn); else barra.appendChild(btn);

  let pop = null;
  const amostra = t => `<span class="tc-mini" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => `<i style="background:${k % 2 ? t.escuro : t.claro}"></i>`).join('')}</span>`;
  function fechar() { if (pop) pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  function abrir() {
    if (!pop) {
      pop = document.createElement('div');
      pop.className = 'tab-cores-pop';
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', 'Aparência do tabuleiro');
      document.body.appendChild(pop);
      pop.addEventListener('click', e => {
        const aba = e.target.closest('[data-aba].tc-tit');
        if (aba) { pop.dataset.aba = aba.dataset.aba; return; }
        const bs = e.target.closest('[data-som]');
        if (bs) {
          if (window.Sons && Sons.escolher) Sons.escolher(bs.dataset.som);
          pop.querySelectorAll('[data-som]').forEach(x => x.setAttribute('aria-pressed', x === bs ? 'true' : 'false'));
          return;
        }
        const bp = e.target.closest('[data-pecas]');
        if (bp) {
          try { localStorage.setItem(KEY_PECAS, bp.dataset.pecas); } catch (er) { /* sem armazenamento */ }
          if (typeof BoardUI !== 'undefined' && BoardUI.setPecas) BoardUI.setPecas(bp.dataset.pecas);
          pop.querySelectorAll('[data-pecas]').forEach(x => x.setAttribute('aria-pressed', x === bp ? 'true' : 'false'));
          return;
        }
        const b = e.target.closest('[data-tema]');
        if (!b) return;
        try { localStorage.setItem(KEY, b.dataset.tema); } catch (er) { /* sem armazenamento */ }
        aplicar(b.dataset.tema);
        pop.querySelectorAll('[data-tema]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      });
    }
    const atual = ler(), t = tema(atual), pecasAtual = lerPecas();
    // na tela de celular os títulos são abas, uma parte por vez (css/tela-app.css)
    const emAbas = document.documentElement.matches('.ta-on:not(.em-aula)'), tit = (i, nome, curto) => emAbas ? `<button type="button" class="tc-tit" data-aba="${i}">${curto}</button>` : `<p class="tc-tit${i ? ' tc-tit2' : ''}">${nome}</p>`;
    pop.dataset.aba = 0;
    pop.innerHTML = tit(0, 'Cor do tabuleiro', 'Tabuleiro') + '<div class="tc-grade">' +
      TEMAS.map(t => `<button type="button" data-tema="${t.id}" aria-pressed="${t.id === atual}">${amostra(t)}<span>${t.nome}</span></button>`).join('') + '</div>' +
      tit(1, 'Peças', 'Peças') + '<div class="tc-grade tc-pecas">' +
      PECAS.map(p => `<button type="button" data-pecas="${p.id}" aria-pressed="${p.id === pecasAtual}"><span class="tc-pc" aria-hidden="true"><i style="background:${t.claro}"><img src="${dirPecas(p.id)}knight-w.svg" alt="" width="26" height="26"></i><i style="background:${t.escuro}"><img src="${dirPecas(p.id)}queen-b.svg" alt="" width="26" height="26"></i></span><span>${p.nome}</span></button>`).join('') + '</div>' +
      // Som das peças (js/modules/sons.js); vale no site todo, como as peças.
      (window.Sons && Sons.CONJUNTOS ? tit(2, 'Som das peças', 'Som') + '<div class="tc-grade tc-sons">' +
        Sons.CONJUNTOS.map(c => `<button type="button" data-som="${c.id}" aria-pressed="${c.id === Sons.estilo()}"><span>${c.nome}</span></button>`).join('') + '</div>' : '');
    window.GambyteTopo?.(pop, 'Aparência', () => { fechar(); btn.focus(); });
    pop.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    const r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    const x = Math.max(8, Math.min(document.documentElement.clientWidth - w - 8, r.left));
    const cima = r.top > h + 12;
    pop.style.left = x + scrollX + 'px';
    pop.style.top = Math.max(8, Math.min(innerHeight - h - 8, cima ? r.top - h - 8 : r.bottom + 8)) + scrollY + 'px';   // inteira na tela
  }
  btn.addEventListener('click', e => { e.stopPropagation(); if (pop && !pop.hidden) fechar(); else abrir(); });
  document.addEventListener('click', e => { if (pop && !pop.hidden && !e.target.closest('.tab-cores-pop, .tab-cores-btn')) fechar(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pop && !pop.hidden) { fechar(); btn.focus(); } });
  addEventListener('resize', fechar);

  // Popup das setas do motor (Melhor lance / Alternativas), na mesma coluna
  const cfg = document.getElementById('btn-config-tab'), cfgPop = document.getElementById('config-tab-pop');
  if (cfg && cfgPop) {
    const fecharCfg = () => { cfgPop.hidden = true; cfg.setAttribute('aria-expanded', 'false'); };
    cfg.addEventListener('click', e => { e.stopPropagation(); const abrirCfg = cfgPop.hidden; fechar(); cfgPop.hidden = !abrirCfg; cfg.setAttribute('aria-expanded', String(abrirCfg)); });
    // Em captura: os botões param a propagação, então um popup fecha quando outro abre.
    document.addEventListener('click', e => {
      if (!cfgPop.hidden && !e.target.closest('#config-tab-wrap')) fecharCfg();
      const pm = document.getElementById('pgn-menu');
      if (pm && !pm.hidden && !e.target.closest('#pgn-menu-wrap')) pm.hidden = true;
      if (pop && !pop.hidden && !e.target.closest('.tab-cores-pop, .tab-cores-btn:not(#btn-flip):not(#btn-config-tab):not(#btn-export-pgn)')) fechar();
    }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cfgPop.hidden) { fecharCfg(); cfg.focus(); } });
    window.GambyteTopo?.(cfgPop, 'Setas do motor', () => { fecharCfg(); cfg.focus(); });
    cfgPop.querySelector(':scope > .tc-tit')?.remove();   // o título passou para o cabeçalho
    const pm = document.getElementById('pgn-menu');
    if (pm) window.GambyteTopo?.(pm, 'Compartilhar', () => { pm.hidden = true; document.getElementById('btn-export-pgn')?.focus(); });
  }
})();
