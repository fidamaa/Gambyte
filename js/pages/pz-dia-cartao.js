/* Página inicial: cartão "Puzzle do dia" (o HTML fica no index.html). Roda
   logo depois do cartão, sem esperar a página: põe as peças do puzzle de hoje
   no tabuleirinho e a dificuldade, de js/data/pz-dia.js (o mesmo puzzle que
   /puzzles?dia=1 abre). Sem o arquivo ou fora dos 400 dias dele, o cartão
   fica com o texto fixo e o tabuleiro vazio. */
(function () {
  const P = window.PZ_DIA, tab = document.getElementById('pzd-tab'), dif = document.getElementById('pzd-dif');
  const p = P && tab && P.d[Math.floor((Date.now() - 3 * 36e5) / 864e5) - P.ini];
  if (!p) return;
  const NOMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const casas = [];
  for (const ch of p[1].replace(/\//g, '')) {
    if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) casas.push('');
    else casas.push(ch);
  }
  const virado = p[3] === 'b';   // do lado de quem resolve
  let h = '';
  for (let i = 0; i < 64; i++) {
    const c = casas[virado ? 63 - i : i];
    h += `<span>${c ? `<img src="/pieces/${NOMES[c.toLowerCase()]}-${c === c.toUpperCase() ? 'w' : 'b'}.svg" alt="" width="24" height="24" decoding="async">` : ''}</span>`;
  }
  tab.innerHTML = h;
  dif.textContent = `Dificuldade ${p[2]} · ${virado ? 'pretas' : 'brancas'} jogam`;
  // Já feito hoje (neste aparelho ou em outro da conta, ver menu.js): o botão vira "Feito hoje"
  const bt = dif.nextElementSibling;
  function feito() {
    const sd = window.GambyteSeq && GambyteSeq.ler().dia;
    if (bt && sd && sd.d === GambyteSeq.dia() && sd.id === p[0]) { bt.textContent = 'Feito hoje ✓'; bt.classList.add('feito'); }
  }
  feito();
  addEventListener('gambyte-pz-dia', feito);
})();
