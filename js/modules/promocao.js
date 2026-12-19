/* Escolha da peça na promoção (dama, torre, bispo ou cavalo), igual nos
   tabuleiros do site: análise, Jogar e Puzzles. Abre uma coluna em cima da
   casa da promoção, com a dama na própria casa. Esc ou clique fora cancela
   o lance. Carregado pelo menu.js nas páginas com tabuleiro.
   Uso: Promocao.escolher({ casa, tabuleiro, branca, src }) → Promise<'q'|'r'|'b'|'n'|null>
     casa: retângulo da casa na tela ({left, top, width, height})
     tabuleiro: retângulo do tabuleiro na tela (para saber se a coluna desce ou sobe)
     src: função peça ('Q', 'n'...) → endereço da imagem */
window.Promocao = (function () {
  const PECAS = [['q', 'Dama'], ['r', 'Torre'], ['b', 'Bispo'], ['n', 'Cavalo']];
  let aberto = null;

  function fechar(valor) {
    if (!aberto) return;
    const a = aberto;
    aberto = null;
    a.caixa.remove(); a.fundo.remove();
    removeEventListener('keydown', a.tecla, true);
    removeEventListener('resize', a.rolou);
    a.ok(valor);
  }

  function escolher({ casa, tabuleiro, branca, src }) {
    fechar(null);
    return new Promise(ok => {
      const desce = casa.top + casa.height / 2 < tabuleiro.top + tabuleiro.height / 2;
      const ordem = desce ? PECAS : PECAS.slice().reverse();
      const fundo = document.createElement('div');
      fundo.className = 'promo-fundo';
      const caixa = document.createElement('div');
      caixa.className = 'promo';
      caixa.setAttribute('role', 'dialog');
      caixa.setAttribute('aria-label', 'Promover o peão para');
      // Presa à página (não à tela): se a página rolar, a coluna continua em cima da casa
      caixa.style.cssText = `left:${casa.left + scrollX}px;top:${(desce ? casa.top : casa.top - 3 * casa.height) + scrollY}px;width:${casa.width}px`;
      caixa.innerHTML = ordem.map(([l, nome]) =>
        `<button type="button" class="promo-op" data-peca="${l}" aria-label="${nome}" title="${nome}" style="height:${casa.height}px"><img src="${src(branca ? l.toUpperCase() : l)}" alt="" draggable="false"></button>`).join('');
      // X na ponta da coluna, do lado de fora das quatro peças
      caixa.insertAdjacentHTML(desce ? 'beforeend' : 'afterbegin', '<button type="button" class="promo-x" aria-label="Fechar">×</button>');
      if (!desce) caixa.style.top = casa.top - 3 * casa.height - 44 + scrollY + 'px';
      caixa.addEventListener('click', e => { const b = e.target.closest('[data-peca]'); if (b) fechar(b.dataset.peca); else if (e.target.closest('.promo-x')) fechar(null); });
      fundo.addEventListener('pointerdown', e => { e.preventDefault(); fechar(null); });
      const tecla = e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(null); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          const bs = [...caixa.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
          e.preventDefault();
          bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus();
        }
      };
      const w0 = innerWidth;   // no celular a altura muda quando a barra do navegador some: só a largura conta
      const rolou = () => { if (innerWidth !== w0) fechar(null); };   // o tabuleiro mudou de lugar
      document.body.append(fundo, caixa);
      addEventListener('keydown', tecla, true);
      addEventListener('resize', rolou);
      aberto = { caixa, fundo, tecla, rolou, ok };
      caixa.querySelector('[data-peca="q"]').focus({ preventScroll: true });
    });
  }

  return { escolher, aberto: () => !!aberto };
})();
