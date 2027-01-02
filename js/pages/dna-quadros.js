/* DNA no computador (1000px ou mais): quatro quadros numa tela só.
   Em cima, o quadro unido (pior problema e teia) e os erros;
   embaixo, as aberturas e a evolução. O conteúdo inteiro de cada seção abre numa
   janela por cima, sem a página crescer. Só move o que já existe (e devolve se a
   janela ficar estreita); o CSS está em css/dna-quadros.css. */
window.DNAQuadros = (() => {
  const mq = matchMedia('(min-width: 1000px)');
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TITULO = { erros: 'Seus erros', aberturas: 'Suas aberturas', evolucao: 'Evolução e partidas', metodo: 'Como o DNA é calculado' };
  const janelas = {}, quadros = {};
  let montado = false, voltas = [], ultimo = null, pe = null, botaoPartidas = null, espera = 0, medida = null;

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
    // os três números moram em cima dos erros
    mover($('.vg-numeros'), quadros.erros);
    criar('div', 'dq-miolo', '', quadros.erros);
    // nível, evolução e comparação são os mesmos cartões de "Partidas", movidos para o quadro
    for (const sel of ['.dna-rating-bloco', '.dna-evo-bloco', 'section[aria-labelledby="h-comp-tit"]']) mover($(sel), quadros.evolucao);
    botaoPartidas = criar('button', 'dq-ver dq-partidas', 'Partidas', $('.dna-rating-bloco'));
    botaoPartidas.type = 'button';
    botaoPartidas.dataset.dq = 'evolucao';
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
    botaoPartidas.remove();
    $('#dna-radar').setAttribute('viewBox', '0 0 460 350');
    document.body.classList.remove('dq');
  }

  const cab = (txt, extra = '') => `<div class="dq-cab"><h2>${txt}</h2>${extra}</div>`;
  // cada quadro responde, nesta ordem: o que está acontecendo, quanto pesa e o que fazer (um botão).
  // Ao lado, uma linha por item; a explicação só ao tocar.
  const alto = () => innerHeight >= 860;
  const resp = (frase, num, botao) => `<div class="dq-resp"><p class="dq-frase">${frase}</p><p class="dq-num">${num}</p>${botao}</div>`;
  const acao = (attr, txt) => `<button type="button" class="dq-acao" ${attr}>${txt}</button>`;
  const linhas = l => `<ul class="dq-lista">${l.map(x => `<li>${x}</li>`).join('')}</ul>`;
  const linha = (attr, nome, valor, antes = '') => `<button type="button" ${attr}>${antes}<span>${nome}</span>${valor}</button>`;
  const BOM = { tatica: 'achar golpes', abertura: 'a abertura', meio: 'o meio-jogo', final: 'os finais', resiste: 'posição ruim' };

  // o que vai bem fica sempre à vista: sem um ponto forte, a linha continua lá
  function vaiBem(pf) {
    const f = DNAPlano.fortes(pf)[0];
    return f && BOM[f.k] ? linha('data-dq="erros"', `<b class="dq-bem">Vai bem: ${BOM[f.k]}</b>`, '') : linha('data-dq="erros"', 'O que já vai bem', '');
  }
  function erros({ ps, pf, ctx }) {
    const caixa = quadros.erros.querySelector('.dq-miolo');
    const v = ctx ? pf.vazamentos.slice(1) : [], p = v[0], falta = DNAPlano.MIN - pf.n;
    if (!p) {
      const txt = falta > 0 && ps.length >= DNAPlano.MIN ? 'Aparecem quando o diagnóstico ficar pronto.' : falta > 0 ? `Aparecem com ${DNAPlano.MIN} partidas. ${falta === 1 ? 'Falta 1' : 'Faltam ' + falta}.` : pf.vazamentos.length ? 'Nenhum outro erro se repete.' : 'Nenhum erro seu se repete.';
      caixa.innerHTML = cab('Outros erros') + `<p class="dq-vazio">${txt}</p>` + (ctx ? linhas([vaiBem(pf)]) : '');
      return;
    }
    const botao = (ctx.idsPorK[p.k] || []).length ? `<a class="dq-acao" href="${DNAPlano.linkTreino(p.k)}">Treinar</a>` : acao(`data-dq-erro="${p.k}"`, 'Como corrigir');
    // o primeiro com a conta inteira e o treino; os outros só com o número
    const l = [linha(`data-dq-erro="${p.k}"`, `${esc(p.nome)}<small>em ${p.jogos} de ${pf.n}</small>`, '') + botao,
      ...v.slice(1, innerHeight >= 900 ? 5 : 4).map(e => linha(`data-dq-erro="${e.k}" title="em ${e.jogos} de ${pf.n} partidas"`, esc(e.nome), `<em>${e.jogos}</em>`)), vaiBem(pf)];
    caixa.innerHTML = cab('Outros erros', '<button type="button" class="dq-ver" data-dq="erros">Todos</button>') +
      linhas(l).replace('dq-lista', 'dq-lista dq-todo');
  }
  function aberturas({ A }) {
    const porJogos = A.lista.slice().sort((a, b) => b.n - a.n), alvo = A.pior || porJogos[0];
    if (!alvo) { quadros.aberturas.innerHTML = cab('Aberturas') + '<p class="dq-vazio">Nenhuma abertura reconhecida ainda.</p>'; return; }
    const attr = a => `data-dq-ab="${a.cor}|${esc(a.nome)}"`;
    const cor = a => `<i class="dq-cor dq-cor-${a.cor}" role="img" aria-label="de ${a.cor === 'w' ? 'brancas' : 'pretas'}"></i>`;
    const mesma = (a, b) => b && a.cor === b.cor && a.nome === b.nome;
    const outras = porJogos.filter(a => !mesma(a, alvo));
    if (A.melhor) outras.sort((a, b) => mesma(b, A.melhor) - mesma(a, A.melhor));
    const l = outras.slice(0, 8).map(a => linha(attr(a), esc(a.nome.replace(/^Defesa /, '')), `${mesma(a, A.melhor) ? '<b class="dq-selo">Forte</b>' : ''}<em>${Math.round(a.pts * 100)}%</em>`, cor(a)));
    const kicker = A.pior ? 'Sua pior' : 'Ainda é cedo. A mais jogada';
    quadros.aberturas.innerHTML = cab('Aberturas', '<button type="button" class="dq-ver" data-dq="aberturas">Detalhes</button>') +
      `${resp(`<small>${kicker}</small>${esc(alvo.nome)}`, `<span title="em ${alvo.n} ${alvo.n === 1 ? 'partida' : 'partidas'}">${Math.round(alvo.pts * 100)}% dos pontos</span>`, acao(attr(alvo), DNAVisao.materialAb(alvo).id ? 'Treinar' : 'Ver partidas'))}${l.length ? linhas(l).replace('dq-lista', 'dq-lista dq-chips') : ''}`;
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
    erros(x); aberturas(x);
    // os gráficos medem a largura: desenham já dentro do quadro
    DNAPagina.render(); DNAHub.renderNivel();
    medida?.disconnect();
    medida = medida || new ResizeObserver(l => l.forEach(e => inteiros(e.target)));
    document.querySelectorAll('.dq-chips,.dq-todo').forEach(ul => medida.observe(ul));
  }
  document.addEventListener('click', e => {
    if (!montado) return;
    const rr = e.target.closest('.dq-evolucao .rr');
    if (rr) return ritmo(rr);
    const b = e.target.closest('[data-dq],[data-dq-erro],[data-dq-ab]');
    if (!b) return;
    const d = b.dataset;
    if (d.dqErro) DNAPlano.abrir(d.dqErro);
    else if (d.dqAb) abrirAbertura(d.dqAb[0], d.dqAb.slice(2));
    else if (d.dq === 'erros') DNAPlano.abrir('');
    else DNAHub.ir(d.dq);
  });
  document.addEventListener('keydown', e => {
    const rr = montado && (e.key === 'Enter' || e.key === ' ') && e.target.closest('.dq-evolucao .rr');
    if (rr) { e.preventDefault(); ritmo(rr); }
  });
  mq.addEventListener('change', () => render(ultimo));
  addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => montado && render(ultimo), 160); });

  // só linhas inteiras: o que não cabe fica em "Detalhes" ou "Todos" (nos erros, a última, o que vai bem, sempre fica)
  function inteiros(ul) {
    const li = [...ul.children];
    li.forEach(x => { x.style.display = ''; });
    for (let i = li.length - (ul.matches('.dq-todo') ? 2 : 1); i >= 0 && ul.scrollHeight > ul.clientHeight + 1; i--) li[i].style.display = 'none';
  }

  // a comparação e os números inteiros (faixa, vitórias e derrotas) ficam na janela "Partidas"
  function completo(d) {
    let c = d.querySelector('.dq-completo');
    if (!c) { c = document.createElement('div'); c.className = 'dq-completo'; d.querySelector('#sec-partidas').before(c); }
    c.innerHTML = `<div class="vg-numeros">${$('.dq-erros .vg-numeros').innerHTML}</div><section><h2 aria-level="3">Comparar períodos</h2><p class="dna-sub">${$('#h-comp-sub').innerHTML}</p><div class="h-comp">${$('#h-comp').innerHTML}</div></section>`;
  }

  // tocar num ritmo em "Seu nível" mostra a evolução dele
  function ritmo(rr) {
    if ($('[data-serie="acc"]').getAttribute('aria-pressed') === 'true') $('[data-serie="nivel"]').click();
    $(`[data-hrit="${rr.dataset.g}"]`).click();
    quadros.evolucao.querySelectorAll('.rr').forEach(x => x.setAttribute('aria-pressed', x.dataset.g === rr.dataset.g));
  }

  return {
    render,
    vale: () => montado,
    // a seção aberta manda (js/pages/dna-hub.js); aqui a janela dela só acompanha
    abrir(qual) {
      for (const k in janelas) {
        const d = janelas[k];
        if (montado && k === qual) { if (!d.open) { if (k === 'evolucao') completo(d); d.showModal(); d.querySelector('.sec-dentro').scrollTop = 0; } }   // abre sempre do começo: o primeiro erro não fica escondido
        else if (d.open) d.close();
      }
    },
  };
})();
