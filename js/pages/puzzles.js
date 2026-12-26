/* Puzzles (/puzzles): um puzzle atrás do outro, perto do rating do jogador.
   O acervo e a escolha ficam em js/modules/puzzles-acervo.js: o próximo é
   sempre um novo a até 50 pontos do rating, e um já feito só volta depois
   de meses. Só a primeira tentativa conta: errar um
   lance ou pular desconta na hora; acertar tudo sem erro soma; resolver com
   a dica vale meio acerto. O rating (Elo) e os puzzles já vistos ficam
   no aparelho (GambytePuzzle.lerRating) e, logado, também na conta (puzzles-nuvem.js), e aparecem em "Seus temas": no computador, a teia ao lado do tabuleiro (puzzles-teia.js).
   - O puzzle da vez fica guardado (gambyte_pz_atual): o F5 volta nele, e um
     erro já contado continua contando (não dá para fugir de um puzzle).
   - Pular mostra o resto da sequência no tabuleiro, lance a lance.
   - Resolvido de primeira: vai sozinho para o próximo. Nos outros casos,
     espera o botão "Próximo puzzle", para dar tempo de ver a solução.
   - Os quadradinhos do histórico abrem o puzzle de novo, só para rever. */
(function () {
  const G = window.GambytePuzzle;
  const raiz = document.querySelector('.pzp-pz');
  if (!G || !raiz) return;
  let acervo;
  try { acervo = PuzzlesAcervo(JSON.parse(document.getElementById('pz-faixas').textContent)); } catch (e) { return; }

  const TEMAS = PuzzlesRadar.TEMAS;
  const $ = sel => document.querySelector(sel);
  const el = {
    r: $('.pzp-r'), delta: $('.pzp-delta'), kicker: raiz.querySelector('.pz-kicker'), obj: raiz.querySelector('.pz-obj'),
    msg: raiz.querySelector('.pz-msg'), expl: raiz.querySelector('.pz-expl'), linha: raiz.querySelector('.pz-linha'),
    seguinte: $('.pzp-seguinte'), tema: $('.pzp-tema'), n: $('.pzp-n'), seq: $('.pzp-seq'), rec: $('.pzp-rec'), hist: $('.pzp-hist'),
  };
  const tt = document.createElement('p');
  tt.className = 'pzp-tt';
  el.expl.append(tt);

  let s = G.lerRating();
  let atual = null, contado = false, jogo = null, pedido = 0, terminado = false, timerProx = 0, revendo = false, refeito = false;

  // Puzzle da vez, para o F5 voltar nele
  const CHAVE_ATUAL = G.chave('gambyte_pz_atual');
  function lerAtual() {
    try { const a = JSON.parse(localStorage.getItem(CHAVE_ATUAL) || 'null'); return a && Array.isArray(a.p) && a.p.length >= 5 ? a : null; }
    catch (e) { return null; }
  }
  let atualV = 0;   // número do puzzle da vez que está na tela (sobe a cada mudança)
  function gravarAtual(p, extra) {
    const g = lerAtual();
    if (g && g.p[0] === p[0] && !!g.contado === !!extra.contado && !!g.fim === !!extra.fim) { atualV = g.v || 0; return; }
    atualV = ((g && g.v) || 0) + 1;
    try { localStorage.setItem(CHAVE_ATUAL, JSON.stringify(Object.assign({ p, v: atualV }, extra))); } catch (e) { /* sem armazenamento */ }
    dispatchEvent(new Event('gambyte-pz-mudou'));   // vai para a conta (puzzles-nuvem.js)
  }
  // Tema escolhido e puzzles com dica usada: valem em todos os aparelhos da conta
  const CHAVE_PREF = G.chave('gambyte_pz_pref');
  function lerPref() {
    try { return Object.assign({ v: 0, tema: '', ajuda: [] }, JSON.parse(localStorage.getItem(CHAVE_PREF) || 'null')); }
    catch (e) { return { v: 0, tema: '', ajuda: [] }; }
  }
  function gravarPref(p) {
    try { localStorage.setItem(CHAVE_PREF, JSON.stringify(p)); } catch (e) { /* sem armazenamento */ }
    dispatchEvent(new Event('gambyte-pz-mudou'));
  }
  const usouDica = id => lerPref().ajuda.includes(id);
  let ultimoP = null, pendente = null;   // pendente: puzzle da vez deixado aberto para rever um anterior

  /* Puzzle do dia: o mesmo para todo mundo, troca à meia-noite de Brasília.
     Sai da data (dias desde 1970 em UTC-3): faixa 1800 a 2199 (mais difícil que os
     normais: é para parar e pensar) e posição fixa na lista. Fica à parte do
     puzzle da vez (gambyte_pz_dia {d, id, contado, fim}); outro id no mesmo dia
     (a faixa mudou) começa do zero, e a sequência do dia já contada fica. */
  const CHAVE_DIA = G.chave('gambyte_pz_dia');
  const hojeBR = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
  let dia = false;
  function lerDia(id) {
    try { const a = JSON.parse(localStorage.getItem(CHAVE_DIA) || 'null'); return a && a.d === hojeBR() && a.id === id ? a : {}; } catch (e) { return {}; }
  }
  function gravarDia(extra) {
    try { localStorage.setItem(CHAVE_DIA, JSON.stringify(Object.assign(lerDia(ultimoP[0]), extra, { d: hojeBR(), id: ultimoP[0] }))); } catch (e) { /* sem armazenamento */ }
    if (extra.fim) { if (window.GambyteSeq) GambyteSeq.marcarDia(ultimoP[0]); dispatchEvent(new Event('gambyte-pz-dia')); }   // abas e pontinho do menu (menu.js, puzzles-posicoes.js)
  }
  async function puzzleDoDia() {
    const n = acervo.hoje(), l = await acervo.carregar([18, 19, 20, 21][n % 4]);
    return l.length ? l[(n * 7919) % l.length] : null;
  }
  function volteAmanha() {
    const n = window.GambyteSeq ? GambyteSeq.viva() : 0;
    return 'Volte amanhã para um novo puzzle do dia.' + (n ? ` Sequência: ${n} ${n === 1 ? 'dia' : 'dias'} de treino.` : '');
  }
  async function mostrarDia() {
    const meu = ++pedido;
    pendente = null;
    const p = await puzzleDoDia();
    if (meu !== pedido) return;
    if (!p) { voltarDoDia(); return; }
    const g = lerDia(p[0]);
    mostrar(p, g.contado, g.fim, true);
  }
  function voltarDoDia() {
    const g = lerAtual();
    if (g && !g.fim) mostrar(g.p, g.contado); else proximo();
  }

  // A página aparece de uma vez, já com o puzzle e as peças (ver js/pz-cedo.js)
  let revelado = false;
  function revelar() {
    if (revelado) return;
    revelado = true;
    const imgs = [...raiz.querySelectorAll('.pz-tab img')];
    const prontas = imgs.map(i => i.decode ? i.decode().catch(() => {}) : Promise.resolve());   // decodificada = pinta junto
    const fontes = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([Promise.all(prontas.concat(fontes)), new Promise(ok => setTimeout(ok, 1200))]).then(() => {
      requestAnimationFrame(() => {
        document.documentElement.classList.add('pz-montou');
        document.documentElement.classList.remove('pz-montando');
      });
    });
  }

  function placar() {
    el.r.textContent = s.r;
    el.n.textContent = s.n;
    el.seq.textContent = s.seq;
    el.rec.textContent = s.rec;
    radar();
    // quanto cada puzzle mudou o rating: guardado (h[4]) ou, nos antigos, a diferença para o anterior
    const H = s.hist, i0 = Math.max(0, H.length - 12);
    el.hist.innerHTML = H.slice(i0).map((h, j) => {
      const i = i0 + j, d = h[4] != null ? h[4] : i ? h[1] - H[i - 1][1] : H.length < 400 ? h[1] - 800 : null;
      const txt = d == null ? '' : d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0';
      return `<li><button type="button" class="${h[3] ? 'ok' : 'erro'}" data-id="${h[2]}" data-r="${h[1]}" title="${h[3] ? 'Acertou' : 'Errou'} · ${txt} · rating ${h[1]} · abrir de novo" aria-label="${h[3] ? 'Acertou' : 'Errou'}, ${txt}, rating ${h[1]}. Abrir de novo">${txt}</button></li>`;
    }).join('');
  }

  // Seus temas: na tela única do computador (css/puzzles.css), a teia que se mexe a cada puzzle;
  // no celular e na janela baixa, o radar de js/modules/puzzles-radar.js (o DNA usa o mesmo)
  const pc = matchMedia('(min-width:900px) and (min-height:560px)');
  let teia = null, mudou = null;   // mudou: o quanto o último puzzle contado mexeu em cada tema dele
  function radar() {
    const caixa = $('.pzp-radar');
    if (caixa && pc.matches) (teia = teia || PuzzlesTeia(caixa)).pintar(s, el.tema.value, mudou);
    else if (caixa) { teia = null; caixa.innerHTML = PuzzlesRadar.html(s); }
    temas();
  }
  pc.addEventListener('change', radar);
  // Caixa Temas do celular: o rating em cada botão, e o tema da vez no botão que abre a caixa
  function temas() {
    if (teia) teia.marcar(el.tema.value);
    document.querySelectorAll('.pzp-tema~.pzt-lista button').forEach(b => {
      const n = PuzzlesRadar.nota(s, b.dataset.v);
      (b.querySelector('small') || b.appendChild(document.createElement('small'))).textContent = n;
    });
    const at = document.querySelector('.ta-atalho[data-abre="temas"]');
    if (at) { at.lastChild.textContent = TEMAS[el.tema.value] || 'Temas'; at.classList.toggle('ativo', !!el.tema.value); }
  }
  addEventListener('gambyte:tela', temas);

  function contar(acertou) {
    if (contado || !atual) return;
    contado = true;
    // contado em outro aparelho (ou aba) enquanto este estava aberto: não vale duas vezes
    s = G.lerRating();
    if (s.hist.slice(-30).some(h => h[2] === atual.i)) { avisar('Já contou no outro aparelho.'); placar(); return; }
    if (dia) gravarDia({ contado: true });
    else if (ultimoP && !terminado) gravarAtual(ultimoP, { contado: true });
    const antes = atual.t.map(t => PuzzlesRadar.exata(s, t));
    const d = G.registrar(s, atual, acertou);
    mudou = {};
    atual.t.forEach((t, i) => { const txt = PuzzlesRadar.ganho(antes[i], PuzzlesRadar.exata(s, t)); mudou[t] = { txt, ok: /\d/.test(txt) ? txt[0] === '+' : acertou === true }; });
    dizerTemas(mudou);
    dispatchEvent(new Event('gambyte-puzzles-contou'));   // vai para a conta (puzzles-nuvem.js)
    el.delta.textContent = d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0';
    el.delta.className = 'pzp-delta ' + (d > 0 ? 'sobe' : d < 0 ? 'desce' : '');
    placar();
  }

  // "Tema: Cravada +2": o tema só aparece no fim, com a solução
  function dizerTemas(ganhos) {
    tt.textContent = atual.t.length ? 'Tema: ' + atual.t.map(t => `${TEMAS[t] || t} ${((ganhos[t] || {}).txt || '').replace('entrou', '')}`.trim()).join(', ') : '';
  }

  function avisar(t) { el.seguinte.textContent = t; el.seguinte.hidden = false; }
  function botaoProximo(noDia) {
    const bt = document.createElement('button');
    bt.type = 'button'; bt.className = 'pz-bt pz-bt-prox';
    if (noDia) bt.dataset.modo = 'puzzles'; else bt.dataset.acao = 'proximo';   // do dia: segue para os puzzles com rating
    bt.innerHTML = '<span>' + (noDia ? 'Mais puzzles' : 'Próximo puzzle') + '</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
    raiz.querySelector('.pz-bts .pz-bt-prox')?.remove();
    raiz.querySelector('.pz-bts').prepend(bt);
  }

  // doOutro: o puzzle veio de outro aparelho ou aba; só mostra, sem gravar de volta
  function mostrar(p, jaContado, rever, doDia, doOutro) {
    const [id, fen, lances, rating, temas] = p;
    s = G.lerRating();
    ultimoP = p; terminado = false; fimFora = false; dia = !!doDia;
    clearTimeout(timerProx);
    const m = lances.split(' ');
    let f = fen;
    for (const u of m) f = G.jogar(f, u);
    const mate = f && G.ehMate(f), n = m.length / 2;
    const meu = fen.split(' ')[1] === 'w' ? 'b' : 'w';
    atual = { i: id, r: rating, t: temas ? temas.split(' ') : [] };
    contado = !!jaContado || !!rever;
    revendo = !!rever; refeito = false;
    acervo.datar(s).vistos[id] = acervo.hoje();
    G.gravarRating(s);
    if (!rever && !dia && !doOutro) gravarAtual(p, { contado });   // revendo: o F5 volta no puzzle da vez, não no revisto

    if (jogo) jogo.parar();
    raiz.querySelector('.pz-tab').innerHTML = G.tabuleiroHTML(fen, meu === 'b');
    const bts = raiz.querySelector('.pz-bts'), novo = bts.cloneNode(false);
    bts.replaceWith(novo);
    raiz.classList.remove('feito', 'vivo', 'perdeu');
    el.linha.textContent = '';
    el.expl.hidden = true;
    el.seguinte.hidden = true;
    el.delta.textContent = '';
    // dificuldade em destaque (estilo inline: o CSS dos puzzles é compartilhado por muitas páginas)
    el.kicker.innerHTML = (dia ? '<span class="pzp-modo">Puzzle do dia<i> · </i></span>' : revendo ? '<span class="pzp-modo">Revendo<i> · </i></span>' : '') + `<span class="pzp-dif">Dificuldade</span> <b style="display:inline-block;margin-left:6px;padding:4px 10px;border-radius:8px;background:rgba(246,195,189,.12);color:#fecac4;font:600 18px/1 'JetBrains Mono',monospace;vertical-align:middle">${rating}</b>`;
    el.obj.innerHTML = `<span class="tab-vez pzp-vez"><img src="${G.pecaSrc(meu === 'w' ? 'K' : 'k')}" alt="" width="22" height="22">Você joga de ${meu === 'w' ? 'brancas' : 'pretas'}</span>`;
    if (dia && rever) { el.seguinte.textContent = 'Você já fez o puzzle de hoje. ' + volteAmanha(); el.seguinte.hidden = false; }
    else if (revendo) { el.seguinte.textContent = 'Este puzzle já foi contado: aqui é só para rever.' + (pendente ? ' O Próximo volta para o puzzle que estava aberto.' : ''); el.seguinte.hidden = false; }
    const obj = mate ? `Mate em ${n}.` : n > 1 ? 'Ache a sequência que ganha.' : 'Ache o melhor lance.';
    dizerTemas({});

    jogo = new G.Puzzle(raiz, { f: fen, m, o: true, obj }, {
      dica: true,
      rotuloVer: 'Pular',
      erro: revendo ? 'Não é esse lance. Tente de novo.' : 'Não é esse lance. Conta como erro, mas você pode continuar.',
      aoErrar: () => contar(false),
      aoTerminar: ({ acertou, limpo, dica: aqui }) => {
        const dica = aqui || usouDica(id);   // dica em outro aparelho também vale meio acerto
        const rever = revendo || refeito; // já contado: só para treinar
        if (acertou && !contado) contar(dica ? 0.5 : true);
        if (acertou && rever) el.msg.textContent = 'Resolvido. Este já tinha sido contado.';
        else if (acertou && dica) el.msg.textContent = 'Resolvido com a dica: vale meio acerto.';
        else if (acertou && !limpo) el.msg.textContent = 'Resolvido, mas conta como erro.';
        else if (!acertou) el.msg.textContent = 'Completo. Esta era a sequência.';
        raiz.classList.toggle('perdeu', !acertou);
        terminado = true;
        if (dia) gravarDia({ contado: true, fim: true });
        else if (!revendo) gravarAtual(p, { contado: true, fim: true });
        botaoProximo(dia);
        // De primeira: segue sozinho. Nos outros casos, a pessoa vê a solução e clica.
        if (dia) { el.seguinte.textContent = volteAmanha(); el.seguinte.hidden = false; }
        else if (limpo && !rever) {
          el.seguinte.textContent = 'Próximo puzzle em instantes…';
          el.seguinte.hidden = false;
          timerProx = setTimeout(proximo, 1600);
        } else el.seguinte.hidden = true;
      },
      aoRecomecar: () => { clearTimeout(timerProx); el.seguinte.hidden = true; raiz.classList.remove('perdeu'); refeito = true; },
    });
    if (!contado && usouDica(id)) avisar(AVISO_DICA);
    revelar();
  }
  const AVISO_DICA = 'Dica já usada neste puzzle: vale meio acerto.';

  async function proximo() {
    const meu = ++pedido;
    clearTimeout(timerProx);
    el.seguinte.hidden = true;
    // depois de rever um anterior, volta no puzzle que estava aberto (não dá para fugir dele)
    if (pendente) { const x = pendente; pendente = null; mostrar(x.p, x.contado); return; }
    const p = await acervo.escolher(s, el.tema.value);
    if (meu !== pedido) return;
    if (p) mostrar(p);
    else { el.msg.textContent = 'Não foi possível carregar os puzzles. Confira a conexão e recarregue a página.'; revelar(); }
  }

  // O puzzle da vez mudou em outro aparelho (puzzles-nuvem.js) ou em outra aba
  let fimFora = false;   // o puzzle da tela terminou em outro aparelho, não aqui
  function mudouFora() {
    const g = lerAtual();
    // número igual com puzzle diferente: os dois sortearam juntos e o da conta venceu
    if (!g || !atual || (g.v || 0) < atualV || ((g.v || 0) === atualV && g.p[0] === atual.i)) return;
    // revendo um antigo: não tira da tela, o Próximo é que volta no novo
    if (revendo) { pendente = g.fim ? null : { p: g.p, contado: g.contado }; return; }
    if (dia) return;   // a aba "Do dia" tem o seu; ao voltar, o da vez é este
    const empate = (g.v || 0) === atualV;   // os dois sortearam juntos: ninguém resolveu nada
    atualV = g.v || 0;
    const mesmo = g.p[0] === atual.i, meio = !empate && (!terminado || fimFora);
    if (mesmo && !g.fim) { if (g.contado && !contado) { contado = true; avisar('Já contou no outro aparelho.'); } return; }
    if (mesmo && !meio) return;
    pendente = null;
    mostrar(g.p, g.contado, false, false, true);
    if (g.fim) { terminado = true; botaoProximo(); }
    fimFora = !!g.fim;
    avisar(g.fim || meio ? 'Resolvido no outro aparelho.' : 'Seguindo o outro aparelho.');   // a tela trocou sozinha: diz por quê
  }
  function diaFeitoFora() {
    if (!dia || terminado || !ultimoP || !lerDia(ultimoP[0]).fim) return;
    mostrar(ultimoP, true, true, true);
    terminado = true; botaoProximo(true);
    avisar('Resolvido no outro aparelho.');
  }
  // Tema trocado ou dica usada em outro aparelho (ou aba)
  let temaDeFora = false;
  function prefFora() {
    const p = lerPref();
    if (p.tema !== el.tema.value && [...el.tema.options].some(o => o.value === p.tema)) {
      temaDeFora = true;
      el.tema.value = p.tema;
      el.tema.dispatchEvent(new Event('change'));
      temaDeFora = false;
    }
    if (atual && !contado && !terminado && !dia && usouDica(atual.i)) avisar(AVISO_DICA);
  }
  addEventListener('gambyte-pz-pref', prefFora);
  // o clique no botão Dica chega aqui depois do motor: só conta se a dica apareceu
  raiz.addEventListener('click', e => {
    if (!e.target.closest('[data-acao="dica"]') || !atual || raiz.querySelector('.pz-dica')?.hidden) return;
    const p = lerPref();
    if (!p.ajuda.includes(atual.i)) { p.ajuda = p.ajuda.concat(atual.i).slice(-20); gravarPref(p); }
  });
  addEventListener('gambyte-pz-atual', mudouFora);
  addEventListener('gambyte-pz-dia', diaFeitoFora);
  addEventListener('storage', e => { if (e.key === CHAVE_ATUAL) mudouFora(); else if (e.key === CHAVE_DIA) diaFeitoFora(); else if (e.key === CHAVE_PREF) prefFora(); });

  raiz.addEventListener('click', e => { if (e.target.closest('[data-acao="proximo"]')) proximo(); });
  // Abas "Puzzles" e "Do dia" (a troca de aba em si fica em puzzles-posicoes.js)
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-modo]');
    if (!b) return;
    if (b.dataset.modo === 'dia' && !dia) mostrarDia();
    else if (b.dataset.modo === 'puzzles' && dia) voltarDoDia();
  });
  // Quadradinho do histórico: abre aquele puzzle de novo, sem mexer no rating.
  el.hist.addEventListener('click', async e => {
    const b = e.target.closest('button[data-id]');
    if (!b) return;
    // puzzle da vez ainda aberto: fica guardado e o Próximo volta nele
    if (atual && !terminado && !revendo && !dia && ultimoP) pendente = { p: ultimoP, contado };
    const meu = ++pedido;
    const p = await acervo.achar(b.dataset.id, +b.dataset.r);
    if (meu === pedido && p) mostrar(p, true, true);
  });

  // Nome na teia ou "Treinar <tema fraco>": escolhe o tema (na página que rola, sobe para o tabuleiro)
  $('.pzp-radar')?.addEventListener('click', e => {
    const b = e.target.closest('[data-tema]');
    if (!b) return;
    el.tema.value = b.dataset.tema;
    el.tema.dispatchEvent(new Event('change'));
    if (!teia) raiz.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // Computador: o texto da página abre por cima, no link "Sobre esta página", e volta para o lugar ao fechar
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-sobre]')) return;
    const d = document.createElement('dialog'), sobre = $('.ap-sobre'), marca = document.createComment('');
    d.className = 'pzp-sobre';
    d.setAttribute('aria-label', 'Sobre esta página');
    d.innerHTML = '<div class="pzp-sobre-topo"><strong>Sobre esta página</strong><button type="button" class="nav-gaveta-fechar" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>';
    sobre.before(marca);
    d.append(sobre, $('.ap-cta'));
    d.addEventListener('click', ev => { if (ev.target === d || ev.target.closest('.nav-gaveta-fechar,a[href^="#"]')) d.close(); });
    d.addEventListener('close', () => { marca.replaceWith(...d.querySelectorAll('.ap-sobre,.ap-cta')); d.remove(); });
    $('.pzp').append(d);
    d.showModal();
  });

  // Tema e Foco numa lista com rolagem, igual à abertura do Jogar. O select
  // continua lá (escondido) e é quem manda: a lista só muda o valor e avisa.
  // O <label> vira <div>: com label, tocar no espaço vazio abria o select escondido.
  function lista(sel) {
    if (sel.dataset.lista) return;
    sel.dataset.lista = '1';
    let caixa = sel.closest('.pzt-sel');
    if (caixa.tagName === 'LABEL') {
      const d = document.createElement('div');
      d.className = caixa.className;
      d.append(...caixa.childNodes);
      caixa.replaceWith(d);
      caixa = d;
    }
    sel.hidden = true;
    const nome = (caixa.querySelector('span') || {}).textContent || 'Tema';
    const g = document.createElement('div');
    g.className = 'pzt-lista';
    g.setAttribute('role', 'radiogroup');
    g.setAttribute('aria-label', nome);
    g.innerHTML = [...sel.options].map(o => `<button type="button" role="radio" data-v="${o.value}">${o.value ? o.textContent : 'Todos'}</button>`).join('');
    const marcar = () => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === sel.value)));
    g.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.dataset.v === sel.value) return;
      sel.value = b.dataset.v;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      marcar();
    });
    sel.addEventListener('change', marcar);
    sel.after(g);
    marcar();
  }
  document.querySelectorAll('.pzt-sel select').forEach(lista);
  // o Foco de Suas posições é montado depois (puzzles-posicoes.js)
  new MutationObserver(() => document.querySelectorAll('.pzt-sel select:not([data-lista])').forEach(lista))
    .observe(document.querySelector('.pzp') || document.body, { childList: true, subtree: true });

  // Trocar o tema não pula o puzzle da vez: vale a partir do próximo.
  el.tema.addEventListener('change', () => {
    temas();
    if (temaDeFora) return;   // veio de outro aparelho: quem sorteia o próximo é ele
    const p = lerPref();
    if (p.tema !== el.tema.value) gravarPref(Object.assign(p, { v: p.v + 1, tema: el.tema.value }));
    if (dia) { document.querySelector('.pzp-modos [data-modo="puzzles"]')?.click(); return; }
    if (!atual || terminado || document.documentElement.classList.contains('ta-on')) { proximo(); return; }   // na tela de app, o tema vale já
    el.seguinte.textContent = 'O tema escolhido vale a partir do próximo puzzle.';
    el.seguinte.hidden = false;
  });
  // outra aba resolveu puzzles: o rating mostrado acompanha
  addEventListener('storage', e => { if (e.key === G.chave('gambyte_puzzles')) { s = G.lerRating(); placar(); } });
  // o rating da conta chegou (puzzles-nuvem.js)
  addEventListener('gambyte-puzzles', () => { s = G.lerRating(); placar(); });
  placar();
  // Pré-lance ligado/desligado (o motor lê gambyte_prelance_v1), ao lado do botão de som
  const modos = $('.pzp-modos');
  if (modos) {
    const bp = document.createElement('button');
    bp.type = 'button'; bp.className = 'som-btn pre-btn'; bp.setAttribute('aria-label', 'Pré-lance');
    const pintarPre = () => {
      let on = true;
      try { on = localStorage.getItem('gambyte_prelance_v1') !== '0'; } catch (e) { /* ok */ }
      bp.setAttribute('aria-pressed', String(on));
      bp.title = on ? 'Pré-lance ligado: marque o próximo lance enquanto o adversário joga (clique para desligar)' : 'Pré-lance desligado (clique para ligar)';
      bp.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>' + (on ? '' : '<path d="M4 20 20 4"/>') + '</svg>';
    };
    bp.addEventListener('click', () => {
      try { localStorage.setItem('gambyte_prelance_v1', bp.getAttribute('aria-pressed') === 'true' ? '0' : '1'); } catch (e) { /* ok */ }
      pintarPre();
    });
    pintarPre();
    modos.after(bp);
  }
  // ?tema=garfo (vindo do plano de treino do DNA): já começa no tema
  const temaPedido = new URLSearchParams(location.search).get('tema');
  // Logado: o 1º puzzle sai do rating da conta (puzzles-nuvem.js), não do 800 de um
  // aparelho novo. Espera a conta até 2,5 s; a página continua escondida (pz-cedo.js).
  const esperarConta = () => (G.chave('') ? new Promise(ok => { addEventListener('gambyte-puzzles-nuvem', ok, { once: true }); setTimeout(ok, 4000); }) : Promise.resolve());
  if (new URLSearchParams(location.search).get('dia') === '1') mostrarDia();
  else esperarConta().then(() => {
    s = G.lerRating(); placar();
    prefFora();   // o tema guardado na conta
    if (temaPedido && TEMAS[temaPedido]) {
      el.tema.value = temaPedido;
      gravarPref(Object.assign(lerPref(), { v: lerPref().v + 1, tema: temaPedido }));
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* ok */ }
      proximo();
      return;
    }
    // F5 ou outro aparelho: o puzzle da vez é o da conta (se não terminou). Só um guardado antigo (sem v), não contado e longe do rating, dá lugar a outro.
    const guardado = lerAtual();
    if (guardado && !guardado.fim && (guardado.v || guardado.contado || Math.abs(guardado.p[3] - s.r) <= 400)) mostrar(guardado.p, guardado.contado);
    else proximo();
  });

  // Lance digitado (teclado e leitor de tela)
  const fz = document.querySelector('.pz-digitar'), iz = document.getElementById('pz-lance');
  if (fz && iz) {
    iz.addEventListener('input', () => iz.setCustomValidity(''));
    fz.addEventListener('submit', e => {
      e.preventDefault();
      if (!iz.value.trim() || !jogo || !jogo.digitar) return;
      if (jogo.digitar(iz.value)) { iz.value = ''; return; }
      iz.setCustomValidity(`"${iz.value.trim()}" não é um lance possível nesta posição.`);
      iz.reportValidity();
    });
  }
})();
