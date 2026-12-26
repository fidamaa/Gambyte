/* Teia dos temas no computador (/puzzles, css/puzzles.css): os temas ficam sempre no mesmo lugar e o nome de
   cada um é o botão que treina só ele (o clique é tratado em js/pages/puzzles.js). A conta é a do radar
   (puzzles-radar.js): o tema com menos de MIN puzzles mostra quantos já tem, sem nota.
   pintar(s, tema, mudou): mudou = {tema: texto do ganho} do puzzle que acabou de contar; o tema se mexe uma vez
   e o ganho fica à vista até o próximo. Só transform e opacity se movem; a forma nova surge por cima da velha. */
window.PuzzlesTeia = function (caixa) {
  const { TEMAS, MIN, exata } = PuzzlesRadar, nomes = Object.keys(TEMAS), calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const dir = nomes.map((_, i) => { const a = 2 * Math.PI * i / nomes.length; return [Math.sin(a), -Math.cos(a)]; });
  const pontos = f => dir.map(([x, y]) => `${(x * f).toFixed(1)},${(y * f).toFixed(1)}`).join(' ');
  caixa.innerHTML = `<div class="teia"><svg viewBox="-100 -100 200 200" aria-hidden="true">${[25, 50, 75, 100].map(f => `<polygon class="t-anel" points="${pontos(f)}"/>`).join('')}${dir.map(([x, y]) => `<line class="t-raio" x2="${(x * 100).toFixed(1)}" y2="${(y * 100).toFixed(1)}"/>`).join('')}<polygon class="t-forma"/><polygon class="t-forma"/>${nomes.map(() => '<circle class="t-pt" r="3.4"/>').join('')}</svg>
    <p class="teia-vazia">Cada tema entra aqui com ${MIN} puzzles.</p>
    <div class="teia-tit"><h2>Seus temas</h2><p>Clique num nome para treinar só ele.</p></div>
    <div role="group" aria-label="Tema dos próximos puzzles"><button type="button" class="teia-todos" data-tema="">Todos os temas</button>${nomes.map((t, i) => {
      const [x, y] = dir[i];
      return `<button type="button" class="teia-t ${x > 0.01 ? 'dir' : x < -0.01 ? 'esq' : 'cima'}" data-tema="${t}" style="--x:${x.toFixed(3)};--y:${y.toFixed(3)}"><span>${TEMAS[t]}</span> <b></b><em hidden></em></button>`;
    }).join('')}</div></div>`;
  const svg = caixa.querySelector('svg'), [velha, forma] = svg.querySelectorAll('.t-forma'), pts = [...svg.querySelectorAll('.t-pt')];
  const bts = nomes.map(t => caixa.querySelector(`.teia-t[data-tema="${t}"]`)), vazia = caixa.querySelector('.teia-vazia');
  let feito = null;

  // Uma volta só: a linha do tema acende, uma onda sai do ponto e o ganho sobe ao lado do nome.
  function mexer(i, onde, cls) {
    const [x, y] = dir[i], novo = (tag, at) => { const e = document.createElementNS(svg.namespaceURI, tag); for (const k in at) e.setAttribute(k, at[k]); svg.append(e); return e; };
    const linha = novo('line', { class: 't-eixo ' + cls, x2: x * 100, y2: y * 100 }), onda = novo('circle', { class: 't-onda ' + cls, r: 5 });
    linha.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 1300, easing: 'ease-out', fill: 'both' }).onfinish = () => linha.remove();
    onda.animate([{ transform: `${onde} scale(1)`, opacity: 1 }, { transform: `${onde} scale(5)`, opacity: 0 }], { duration: 900, delay: 200, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }).onfinish = () => onda.remove();
    bts[i].firstChild.animate([{ transform: 'none' }, { transform: 'scale(1.14)', offset: 0.35 }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
    bts[i].lastChild.animate([{ transform: 'translateY(12px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 160, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' });
  }

  function pintar(s, tema, mudou) {
    const v = nomes.map(t => (s.temas || {})[t] || [0, 0]), nota = nomes.map(t => exata(s, t)), com = nota.filter(n => n != null);
    const alto = Math.max(...com), baixo = Math.min(...com), dois = com.length > 1 && Math.round(alto) - Math.round(baixo) >= 50;
    // do centro (lo) à borda (hi), em centenas, como no radar
    const lo = Math.max(0, Math.floor((baixo - 200) / 100) * 100), hi = Math.ceil((alto + 100) / 100) * 100;
    const novos = mudou && mudou !== feito && !calmo.matches ? mudou : {};
    feito = mudou;
    vazia.hidden = com.length > 0;
    const lugar = nota.map((n, i) => { const f = n == null ? 0 : 100 * Math.max(0.04, (n - lo) / (hi - lo)); return [dir[i][0] * f, dir[i][1] * f]; });
    const linha = lugar.filter((_, i) => nota[i] != null).map(p => p.map(c => c.toFixed(1)).join(',')).join(' ');
    if (linha !== forma.getAttribute('points')) {
      const antes = forma.getAttribute('points');
      forma.setAttribute('points', linha);
      if (antes && !calmo.matches) {
        velha.setAttribute('points', antes);
        velha.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
        forma.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600 });
      }
    }
    nomes.forEach((t, i) => {
      const n = nota[i], onde = `translate(${lugar[i].map(c => c.toFixed(1) + 'px').join(',')})`, g = mudou && mudou[t], bt = bts[i], em = bt.lastChild;
      const lado = dois && n === alto ? ' bom' : dois && n === baixo ? ' fraco' : '';
      pts[i].style.transform = onde;
      pts[i].setAttribute('class', 't-pt' + (n == null ? ' fora' : lado));
      bt.querySelector('b').textContent = n != null ? Math.round(n) : v[i][1] ? `${v[i][1]} de ${MIN}` : '';
      bt.classList.toggle('bom', lado === ' bom'); bt.classList.toggle('fraco', lado === ' fraco'); bt.classList.toggle('fora', n == null);
      bt.title = v[i][1] ? `${v[i][0]} de ${v[i][1]} certos` + (lado === ' bom' ? ' · seu melhor tema' : lado === ' fraco' ? ' · seu tema mais fraco' : '') : '';
      em.hidden = !g || !g.txt; em.textContent = g ? g.txt : ''; em.className = g && g.ok ? 'ok' : '';
      if (novos[t]) mexer(i, onde, g.ok ? 'ok' : '');
    });
    marcar(tema);
  }
  const marcar = tema => caixa.querySelectorAll('[data-tema]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tema === tema)));
  return { pintar, marcar };
};
