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
  // cada quadro responde, nesta ordem: o que está acontecendo, quanto pesa e o que fazer (um botão).
  // Ao lado, uma linha por item; a explicação só ao tocar.
  const alto = () => innerHeight >= 860;
  const resp = (frase, num, botao, abre = '') => `<div class="dq-resp">${abre ? `<button type="button" class="dq-frase" ${abre}>${frase}</button>` : `<p class="dq-frase">${frase}</p>`}<p class="dq-num">${num}</p>${botao}</div>`;
  const acao = (attr, txt) => `<button type="button" class="dq-acao" ${attr}>${txt}</button>`;
  const linhas = l => `<ul class="dq-lista">${l.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const linha = (attr, nome, valor, antes = '') => `<button type="button" ${attr}>${antes}<span>${nome}</span>${valor}</button>`;
  const BOM = { tatica: 'achar golpes', abertura: 'a abertura', meio: 'o meio-jogo', final: 'os finais', resiste: 'posição ruim' };

  function erros({ ps, pf, ctx }) {
    const v = ctx ? pf.vazamentos.slice(1) : [], p = v[0], falta = DNAPlano.MIN - pf.n;
    if (!p) {
      const txt = falta > 0 && ps.length >= DNAPlano.MIN ? 'Aparecem quando o diagnóstico ficar pronto.' : falta > 0 ? `Aparecem com ${DNAPlano.MIN} partidas. ${falta === 1 ? 'Falta 1' : 'Faltam ' + falta}.` : pf.vazamentos.length ? 'Nenhum outro erro se repete.' : 'Nenhum erro seu se repete.';
      quadros.erros.innerHTML = cab('Outros erros') + `<p class="dq-vazio">${txt}</p>`;
      return;
    }
    const botao = (ctx.idsPorK[p.k] || []).length ? `<a class="dq-acao" href="${DNAPlano.linkTreino(p.k)}">Treinar essas posições</a>` : acao(`data-dq-erro="${p.k}"`, 'Como corrigir');
    const l = v.slice(1, alto() ? 5 : 4).map(e => linha(`data-dq-erro="${e.k}"`, esc(e.nome), `<em>${e.jogos} de ${pf.n}</em>`));
    const f = pf.fortes[0];
    if (f && BOM[f.k] && alto()) l.push(linha('data-dq="erros"', 'Vai bem: ' + BOM[f.k], '<b class="dq-selo">Forte</b>'));
    quadros.erros.innerHTML = cab('Outros erros', '<button type="button" class="dq-ver" data-dq="erros">Todos</button>') +
      `<div class="dq-duas">${resp(esc(p.nome), `em ${p.jogos} de ${pf.n} partidas`, botao, `data-dq-erro="${p.k}"`)}${linhas(l)}</div>`;
  }
  function aberturas({ A }) {
    const porJogos = A.lista.slice().sort((a, b) => b.n - a.n), alvo = A.pior || porJogos[0];
    if (!alvo) { quadros.aberturas.innerHTML = cab('Aberturas') + '<p class="dq-vazio">Nenhuma abertura reconhecida ainda.</p>'; return; }
    const attr = a => `data-dq-ab="${a.cor}|${esc(a.nome)}"`;
    const cor = a => `<i class="dq-cor dq-cor-${a.cor}" role="img" aria-label="de ${a.cor === 'w' ? 'brancas' : 'pretas'}"></i>`;
    const mesma = (a, b) => b && a.cor === b.cor && a.nome === b.nome;
    const outras = porJogos.filter(a => !mesma(a, alvo));
    if (A.melhor) outras.sort((a, b) => mesma(b, A.melhor) - mesma(a, A.melhor));
    const l = outras.slice(0, alto() ? 5 : 3).map(a => linha(attr(a), esc(a.nome), `${mesma(a, A.melhor) ? '<b class="dq-selo">Forte</b>' : ''}<em>${Math.round(a.pts * 100)}%</em>`, cor(a)));
    const kicker = A.pior ? 'Sua pior' : 'Ainda é cedo. A mais jogada';
    quadros.aberturas.innerHTML = cab('Aberturas', '<button type="button" class="dq-ver" data-dq="aberturas">Detalhes</button>') +
      `<div class="dq-duas">${resp(`<small>${kicker}</small>${esc(alvo.nome)}`, `${Math.round(alvo.pts * 100)}% dos pontos em ${alvo.n} ${alvo.n === 1 ? 'partida' : 'partidas'}`, acao(attr(alvo), DNAVisao.materialAb(alvo).id ? 'Treinar essa abertura' : 'Ver essas partidas'))}${l.length ? linhas(l) : ''}</div>`;
  }
  // o nível ao longo das partidas, com escala (a mesma conta e a mesma escala de "Sua evolução")
  function grafico(todas) {
    const ps = PlayerDNA.paraNivel(todas), n = ps.length;
    const v = ps.map((p, i) => PlayerDNA.rating(ps.slice(Math.max(0, i - 9), i + 1)).valor).slice(n >= 6 ? 2 : 0);
    if (!v.length) return { frase: 'Ainda é cedo para ver evolução.', num: '', svg: '' };
    const agora = v[v.length - 1], dif = agora - v[0];
    const d = Math.abs(dif);
    const txt = n < 6 ? { frase: 'Ainda é cedo para ver evolução.', num: `Nível ${agora} até agora` }
      : d < 25 ? { frase: 'Seu nível está igual.', num: `${v[0]} no começo, ${agora} agora` }
      : { frase: `Você ${dif > 0 ? 'subiu' : 'caiu'} ${d} pontos.`, num: `De ${v[0]} para ${agora}` };
    if (v.length < 3) return Object.assign(txt, { svg: '<p class="dq-vazio">O gráfico aparece com mais partidas.</p>' });
    let menor = Math.min(...v), maior = Math.max(...v);
    if (maior - menor < 160) { const m = (maior + menor) / 2; menor = m - 80; maior = m + 80; }
    const { lo, hi, marcas } = DNAPagina.escala(menor, maior + 20, [50, 100, 200, 500]);
    const y = n => 100 - (n - lo) / (hi - lo || 1) * 100;
    // poucas marcas: o quadro é baixo
    const passo = Math.ceil(marcas.length / 4), ms = marcas.filter((_, i) => i % passo === 0);
    const pts = v.map((n, i) => `${(i / (v.length - 1) * 100).toFixed(2)},${y(n).toFixed(2)}`).join(' ');
    const mes = p => p.quando && !isNaN(new Date(p.quando)) ? new Date(p.quando).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '') : '';
    return Object.assign(txt, { svg: `<div class="dq-plot" role="img" aria-label="Nível de ${v[0]} a ${agora}, na escala de ${lo} a ${hi}">
      ${ms.map(m => `<span class="dq-esc" style="top:${y(m)}%">${m}</span>`).join('')}
      <div><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ms.map(m => `<line x1="0" x2="100" y1="${y(m)}" y2="${y(m)}" vector-effect="non-scaling-stroke"/>`).join('')}<polyline points="${pts}" vector-effect="non-scaling-stroke"/></svg><i style="top:${y(agora)}%"></i></div>
    </div><p class="dq-datas"><span>${mes(ps[n >= 6 ? 2 : 0])}</span><span>${mes(ps[n - 1])}</span></p>` });
  }
  function evolucao({ ps }) {
    const g = grafico(ps), derrota = ps.slice().reverse().find(p => p.pontos === 0), alvo = derrota || ps[ps.length - 1];
    quadros.evolucao.innerHTML = cab('Evolução', `<button type="button" class="dq-ver" data-dq="evolucao">Partidas</button>`) +
      `<div class="dq-duas">${resp(g.frase, g.num, acao(`data-dq-partida="${alvo.id}"`, derrota ? 'Rever última derrota' : 'Rever última partida'))}<div class="dq-graf" data-dq="evolucao">${g.svg}</div></div>`;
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
