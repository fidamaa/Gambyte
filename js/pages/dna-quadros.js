/* DNA no computador (1000px ou mais): quatro quadros numa tela só.
   Em cima, o quadro unido (pior problema, teia e treino de hoje) e os erros;
   embaixo, as aberturas e a evolução. O conteúdo inteiro de cada seção abre numa
   janela por cima, sem a página crescer. Só move o que já existe (e devolve se a
   janela ficar estreita); o CSS está em css/dna-quadros.css. */
window.DNAQuadros = (() => {
  const mq = matchMedia('(min-width: 1000px)');
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TITULO = { erros: 'Seus erros', aberturas: 'Suas aberturas', evolucao: 'Evolução e partidas', metodo: 'Como o DNA é calculado' };
  const janelas = {}, quadros = {};
  let montado = false, voltas = [], ultimo = null, pe = null;

  function mover(el, destino) { const marca = document.createComment(''); el.before(marca); voltas.push([marca, el]); destino.append(el); }
  function criar(tag, classe, html, pai) { const e = document.createElement(tag); e.className = classe; e.innerHTML = html; pai.append(e); return e; }

  function montar() {
    if (montado) return;
    montado = true;
    document.body.classList.add('dq');
    $('#dna-radar').setAttribute('viewBox', '0 8 460 324');   // sem a folga de cima e de baixo, os nomes ficam maiores
    mover($('.vg-topo'), $('main.dna'));
    pe = criar('div', 'dq-pe', '<nav aria-label="Informações"><a href="#metodo">Como o DNA é calculado</a><a href="sobre">Sobre</a><a href="privacidade">Privacidade</a><a href="termos">Termos</a><a href="contato">Contato</a></nav>', $('main.dna'));
    mover($('#dna-contas'), pe);
    for (const k of ['erros', 'aberturas', 'evolucao']) quadros[k] = criar('section', 'dq-q dq-' + k, '', $('#dna-corpo'));
    for (const s of document.querySelectorAll('.dna-sec')) {
      const k = s.dataset.sec;
      let d = janelas[k];
      if (!d) {
        d = janelas[k] = criar('dialog', 'dq-janela', `<div class="dq-cab"><h2>${TITULO[k]}</h2>${k === 'erros' ? '<button type="button" class="dq-ver dq-todos" data-dq="erros">Todos os erros</button>' : ''}<button type="button" class="dq-x" aria-label="Fechar">×</button></div>`, s);
        d.setAttribute('aria-label', TITULO[k]);
        d.addEventListener('click', e => { if (e.target === d || e.target.closest('.dq-x')) d.close(); });
        d.addEventListener('close', () => { if (montado && document.body.dataset.hub === k) { DNAHub.mostrar(''); DNAHub.estado({}, ''); } });
      }
      mover(s.querySelector('.sec-dentro'), d);
    }
    // pedido antes de os quadros existirem (link para /dna#erros, F5): abre agora
    if (document.body.dataset.hub) DNAHub.mostrar(document.body.dataset.hub);
  }
  function desmontar() {
    if (!montado) return;
    montado = false;
    Object.values(janelas).forEach(d => d.open && d.close());
    voltas.forEach(([marca, el]) => { marca.replaceWith(el); });
    voltas = [];
    Object.values(quadros).forEach(q => q.remove());
    pe.remove();
    $('#dna-radar').setAttribute('viewBox', '0 0 460 350');
    document.body.classList.remove('dq');
  }

  const cab = (txt, extra = '') => `<div class="dq-cab"><h2>${txt}</h2>${extra}</div>`;
  const umaCasa = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  function erros({ ps, pf, ctx }) {
    const v = ctx ? pf.vazamentos.slice(0, 6) : [], falta = DNAPlano.MIN - pf.n;
    const lista = v.length ? `<ol class="dq-lista">${v.map((e, i) => `<li><button type="button" data-dq-erro="${e.k}"><b class="dq-n">${i + 1}</b><span>${esc(e.nome)}<small>em ${e.jogos} de ${pf.n} · ${umaCasa(e.porPartida)} por partida ${DNAPlano.tendTxt(e)}</small></span><i style="--w:${Math.max(4, Math.round(e.parte / v[0].parte * 100))}%"></i></button></li>`).join('')}</ol>`
      : `<p class="dq-vazio">${falta > 0 && ps.length >= DNAPlano.MIN ? 'Aparecem quando o diagnóstico das suas partidas ficar pronto.' : falta > 0 ? `Aparecem com ${DNAPlano.MIN} partidas analisadas. ${falta === 1 ? 'Falta 1' : 'Faltam ' + falta}.` : 'Nenhum tipo de erro seu se repete.'}</p>`;
    // o que na janela fica depois da lista, em uma linha cada
    const q = v.length && DNAVisao.momento(pf), f = v.length && pf.fortes[0];
    const notas = (q && q.texto ? `<p><b>Quando:</b> ${umaCasa(q.vezes)}x mais erros ${esc(q.texto)}.</p>` : '') + (f ? `<p><b class="dq-bom">Vai bem:</b> ${esc(f.texto)}</p>` : '');
    quadros.erros.innerHTML = cab('Seus erros') + lista + (notas ? `<div class="dq-notas">${notas}</div>` : '');
  }
  function aberturas({ ps, A }) {
    // por cor, as mais jogadas; a pior e a melhor entram mesmo que sejam menos jogadas
    const e = (a, b) => b && a.cor === b.cor && a.nome === b.nome;
    const col = (cor, titulo) => {
      const todas = A.lista.filter(a => a.cor === cor), marcadas = [A.pior, A.melhor].filter(a => a && a.cor === cor);
      const l = marcadas.concat(todas.filter(a => !marcadas.some(m => e(a, m)))).slice(0, innerHeight >= 900 ? 4 : 3);
      return `<div><h3><i class="dq-cor dq-cor-${cor}"></i>${titulo}</h3>${l.length ? `<ul class="dq-lista">${l.map(a => `<li><button type="button" data-dq-ab="${cor}|${esc(a.nome)}"><span>${esc(a.nome)}<small>${e(a, A.pior) ? '<b class="dq-mau">sua pior</b> · ' : e(a, A.melhor) ? '<b class="dq-bom">sua melhor</b> · ' : ''}${a.n} ${a.n === 1 ? 'partida' : 'partidas'}</small></span><em><b>${Math.round(a.pts * 100)}%</b></em></button></li>`).join('')}</ul>` : '<p class="dq-vazio">Nenhuma reconhecida ainda.</p>'}</div>`;
    };
    const teoria = DNAHub.teoria(ps);
    quadros.aberturas.innerHTML = cab('Suas aberturas <span class="dq-sub">toque para treinar · % de pontos</span>', A.lista.length ? '<button type="button" class="dq-ver" data-dq="aberturas">Nas suas partidas</button>' : '') + `<div class="dq-cores">${col('w', 'De brancas')}${col('b', 'De pretas')}</div>` + (teoria ? `<div class="dq-notas"><p>${esc(teoria)}</p></div>` : '');
  }
  // o nível ao longo das partidas, com escala (a mesma conta e a mesma escala de "Sua evolução")
  function grafico(todas) {
    const ps = PlayerDNA.paraNivel(todas), n = ps.length;
    const v = ps.map((p, i) => PlayerDNA.rating(ps.slice(Math.max(0, i - 9), i + 1)).valor).slice(n >= 6 ? 2 : 0);
    if (!v.length) return '';
    const agora = v[v.length - 1], dif = agora - v[0];
    const rumo = n < 6 ? 'até agora' : Math.abs(dif) < 25 ? `o mesmo do começo (${v[0]})` : `${dif > 0 ? 'subiu' : 'caiu'} ${Math.abs(dif)}: era ${v[0]}`;
    const topo = `<p class="dq-agora"><b>${agora}</b> <span>nível agora, ${rumo}</span></p>`;
    if (v.length < 3) return topo + '<p class="dq-vazio">O gráfico aparece com mais partidas.</p>';
    let menor = Math.min(...v), maior = Math.max(...v);
    if (maior - menor < 160) { const m = (maior + menor) / 2; menor = m - 80; maior = m + 80; }
    const { lo, hi, marcas } = DNAPagina.escala(menor, maior + 20, [50, 100, 200, 500]);
    const y = n => 100 - (n - lo) / (hi - lo || 1) * 100;
    // poucas marcas: o quadro é baixo
    const passo = Math.ceil(marcas.length / 4), ms = marcas.filter((_, i) => i % passo === 0);
    const pts = v.map((n, i) => `${(i / (v.length - 1) * 100).toFixed(2)},${y(n).toFixed(2)}`).join(' ');
    const mes = p => p.quando && !isNaN(new Date(p.quando)) ? new Date(p.quando).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '') : '';
    return topo + `<div class="dq-plot" role="img" aria-label="Nível de ${v[0]} a ${agora}, na escala de ${lo} a ${hi}">
      ${ms.map(m => `<span class="dq-esc" style="top:${y(m)}%">${m}</span>`).join('')}
      <div><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ms.map(m => `<line x1="0" x2="100" y1="${y(m)}" y2="${y(m)}" vector-effect="non-scaling-stroke"/>`).join('')}<polyline points="${pts}" vector-effect="non-scaling-stroke"/></svg><i style="top:${y(agora)}%"></i></div>
    </div><p class="dq-datas"><span>${mes(ps[n >= 6 ? 2 : 0])}</span><span>${mes(ps[n - 1])}</span></p>`;
  }
  function evolucao({ ps }) {
    const ult = ps.slice(-3).reverse();
    quadros.evolucao.innerHTML = cab('Evolução e partidas') + `<div class="dq-graf" data-dq="evolucao">${grafico(ps)}</div><ul class="dq-lista">${ult.map(p => {
      const d = new Date(p.quando), r = p.pontos === 1 ? ['v', 'V'] : p.pontos === 0 ? ['d', 'D'] : p.pontos === .5 ? ['e', 'E'] : ['s', '–'];
      return `<li><button type="button" data-dq-partida="${p.id}"><i class="dq-res dq-res-${r[0]}">${r[1]}</i><span>${esc(p.adv.nome)}<small>${isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small></span><em>${PlayerDNA.fmtPct(p.eu.acc)}</em></button></li>`;
    }).join('')}<li class="dq-todas"><button type="button" data-dq="evolucao">${ps.length === 1 ? 'Gráfico e partida' : `Todas as ${ps.length} partidas`}</button></li></ul>`;
  }

  // abertura com linhas no treinador: vai direto para o tabuleiro; sem elas, mostra as partidas da pessoa
  function abrirAbertura(cor, nome) {
    const M = DNAVisao.materialAb({ cor, nome });
    if (M.id) location.assign('/aberturas?treinar=1#' + M.id);
    else DNAHub.verAbertura(cor, nome);
  }

  // chamado por DNAVisao a cada vez que o alto da página é escrito
  function render(x) {
    ultimo = x;
    if (!(mq.matches && x && x.pf && x.ps.length)) return desmontar();
    montar();
    erros(x); aberturas(x); evolucao(x);
  }
  document.addEventListener('click', e => {
    if (!montado) return;
    const b = e.target.closest('[data-dq],[data-dq-erro],[data-dq-ab],[data-dq-partida]');
    if (!b) return;
    const d = b.dataset;
    if (d.dqErro) DNAPlano.abrir(d.dqErro);
    else if (d.dqAb) abrirAbertura(d.dqAb[0], d.dqAb.slice(2));
    else if (d.dqPartida) DNAHub.verPartida(d.dqPartida);
    else if (d.dq === 'erros') DNAPlano.abrir('');
    else DNAHub.ir(d.dq);
  });
  mq.addEventListener('change', () => render(ultimo));

  return {
    render,
    vale: () => montado,
    // a seção aberta manda (js/pages/dna-hub.js); aqui a janela dela só acompanha
    abrir(qual) {
      for (const k in janelas) {
        const d = janelas[k];
        if (montado && k === qual) { if (!d.open) d.showModal(); }
        else if (d.open) d.close();
      }
    },
  };
})();
