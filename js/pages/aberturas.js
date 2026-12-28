/* Treino de aberturas (/aberturas).
   Os dados vêm prontos no HTML (#ab-dados, gerado por tools/build.mjs): cada
   abertura é uma árvore de lances (n) e a lista de variantes (linhas e
   desvios), que são caminhos dela até uma folha.
   - Entrada: a posição da abertura escolhida, com Aprender e Praticar.
   - Aprender: aula lance a lance, com setas; para onde o adversário (ou você)
     pode escolher e segue pelo lance tocado.
   - Praticar: o tabuleiro e a correção dos puzzles (js/puzzles-motor.js). A
     variante da rodada é sorteada: pesam mais as respostas comuns, as que
     vencem hoje e as que a pessoa errou.
   Repetição espaçada por variante, guardada no aparelho (gambyte_aberturas,
   chave abertura/variante) e, logado, na conta (aberturas-nuvem.js): linha
   inteira sem erro nem ajuda, a caixa sobe e ela volta em 1, 3, 7 e 21 dias;
   errou, volta amanhã. Caixa 3 ou mais = dominada. */
(function () {
  const G = window.GambytePuzzle;
  const raiz = document.querySelector('.abp .pz');
  let D = [];
  try { D = JSON.parse(document.getElementById('ab-dados').textContent); } catch (e) { D = []; }
  if (!G || !raiz || !D.length) { document.documentElement.classList.remove('pz-montando'); return; }

  /* ── Progresso ──────────────────────────────────────────────────── */
  const DIA = 864e5, PRAZO = [0, 1, 3, 7, 21];   // dias até voltar, pela caixa
  const CHAVE = G.chave('gambyte_aberturas');
  function ler() {
    try { const v = JSON.parse(localStorage.getItem(CHAVE) || '{}'); if (v && typeof v === 'object') { v.l = v.l && typeof v.l === 'object' ? v.l : {}; return v; } }
    catch (e) { /* estado ilegível: começa de novo */ }
    return { l: {} };
  }
  let s = ler();
  const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch (e) { /* sem armazenamento */ } };
  const reg = (a, l) => s.l[a.id + '/' + l.id];
  function status(a, l, agora) {
    const r = reg(a, l);
    if (!r) return ['nova', 'Nova'];
    if (r.p <= agora) return ['revisar', 'Revisar hoje'];
    if (r.c >= 3) return ['dominada', 'Dominada'];
    const d = Math.ceil((r.p - agora) / DIA);
    return ['em-dia', d <= 1 ? 'Volta amanhã' : `Volta em ${d} dias`];
  }
  function registrar(a, l, limpo) {
    const agora = Date.now(), r = reg(a, l) || { c: 0, p: 0 };
    if (!limpo) { r.c = 0; r.p = new Date().setHours(24, 0, 0, 0); }   // volta amanhã
    else if (r.p <= agora) { r.c = Math.min(r.c + 1, 4); r.p = agora + PRAZO[r.c] * DIA; }
    // limpo antes da hora: só treino extra, a agenda não muda
    r.t = agora; r.n = (r.n || 0) + 1;
    s.l[a.id + '/' + l.id] = r;
    gravar();
    dispatchEvent(new Event('gambyte-aberturas-contou'));
  }
  const dominadas = a => todas(a).filter(l => (reg(a, l) || {}).c >= 3).length;

  /* ── Árvore ─────────────────────────────────────────────────────── */
  const INICIO = PGNParser.INITIAL_FEN;
  const todas = a => a.linhas.concat(a.desvios);
  /* nó: { pai, san, uci, txt, setas, q, erro, galho, k, meu, filhos, folha (a variante que termina aqui) } */
  function arvore(a) {
    if (a.raiz) return a.raiz;
    a.raiz = { k: 0, filhos: [] };
    const nos = [];
    for (const [pai, san, uci, txt, setas, q, erro, galho] of a.n) {
      const p = pai < 0 ? a.raiz : nos[pai];
      const n = { pai: p, san, uci, txt, setas, q, erro, galho, k: p.k + 1, meu: (p.k % 2 === 0) === (a.lado === 'w'), filhos: [] };
      p.filhos.push(n); nos.push(n);
    }
    for (const n of nos) n.filhos.sort((x, y) => x.erro - y.erro || (y.q || 0) - (x.q || 0));
    for (const l of todas(a)) nos[l.f].folha = l;
    return a.raiz;
  }
  const folhaDe = (a, l) => { const ver = n => (n.folha === l ? n : n.filhos.reduce((r, f) => r || ver(f), null)); return ver(arvore(a)); };
  const caminho = n => { const c = []; for (; n.pai; n = n.pai) c.unshift(n); return c; };
  const fenDe = n => (n.fen = n.fen || (n.pai ? G.jogar(fenDe(n.pai), n.uci) : INICIO));
  const folhas = n => (n.folha ? [n.folha] : n.filhos.flatMap(folhas));
  const num = n => (n.k % 2 ? `${(n.k + 1) / 2}. ` : `${n.k / 2}...`) + n.san;
  const minuscula = t => (/^[A-ZÀ-Ú][a-zà-ú]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

  // Sorteio da rodada: chance da resposta em cada bifurcação dele × o quanto a variante precisa de treino.
  function sortear(a, fora, meio) {
    const agora = Date.now(), pesos = [];
    (function andar(n, chance) {
      if (n.folha) {
        const r = reg(a, n.folha), st = status(a, n.folha, agora)[0];
        pesos.push([n.folha, n.folha === fora ? 0 : chance * (st === 'revisar' ? 6 : r && !r.c ? 4 : !r ? 2 : st === 'dominada' ? .3 : .6)]);
        return;
      }
      const dele = !n.filhos[0].meu, ps = n.filhos.map(f => (dele ? Math.max(f.q > 0 ? f.q : f.q < 0 ? 40 : 0, 8) : 1)), t = ps.reduce((x, y) => x + y, 0);
      n.filhos.forEach((f, i) => andar(f, chance * ps[i] / t));
    })(meio || arvore(a), 1);
    let x = Math.random() * pesos.reduce((t, p) => t + p[1], 0);
    for (const [l, p] of pesos) if ((x -= p) < 0) return l;
    return pesos[0][0];
  }

  /* ── Peças da tela ──────────────────────────────────────────────── */
  const $ = sel => raiz.querySelector(sel);
  const el = { kicker: $('.pz-kicker'), obj: $('.pz-obj'), msg: $('.pz-msg'), texto: $('.ab-porque'), expl: $('.pz-expl'), linha: $('.pz-linha'), digitar: $('.pz-digitar'),
    barra: $('.ab-barra'), sel: $('.ab-sel'), vert: $('.ab-vert'), mapa: $('.ab-mapa'), guia: $('.ab-guia') };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const IC = {
    aula: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    treino: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5-5.5 3.5z"/>',
    mapa: '<circle cx="5" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 12h3c4 0 3-7 7-7M10 12c4 0 3 7 7 7"/>',
    inicio: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>', antes: '<path d="m15 18-6-6 6-6"/>', depois: '<path d="m9 18 6-6-6-6"/>', ramo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  };
  const botao = (acao, nome, icone, principal) => `<button type="button" class="pz-bt${principal ? ' pz-bt-prox' : ''}" data-ab-acao="${acao}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[icone]}</svg><span>${nome}</span></button>`;
  const bts = () => $('.pz-bts');
  function botoes(html) { const b = bts(), novo = b.cloneNode(false); novo.className = 'pz-bts'; novo.innerHTML = html; b.replaceWith(novo); }
  function texto(html, tipo) { el.texto.innerHTML = html; el.texto.className = 'ab-porque' + (tipo ? ' ' + tipo : ''); el.texto.hidden = !html; }
  const msg = t => { el.msg.textContent = t; el.msg.className = 'pz-msg'; };

  let A = null, L = null, jogo = null;   // abertura, variante marcada no mapa (ou null), rodada em andamento
  let modo = 'entrada', timer = 0;
  const parar = () => { clearTimeout(timer); if (jogo) jogo.parar(); jogo = null; };

  /* Tabuleiro da entrada e da aula (o do Praticar é o do motor) */
  let cel = [], casas = [];
  function tabuleiro(fen) {
    $('.pz-tab').innerHTML = G.tabuleiroHTML(fen, A.lado === 'b');
    cel = [];
    $('.tab').querySelectorAll('[data-sq]').forEach(c => { cel['abcdefgh'.indexOf(c.dataset.sq[0]) + (8 - c.dataset.sq[1]) * 8] = c; });
    casas = G.casasDe(fen);
    raiz.classList.remove('feito', 'vivo', 'perdeu', 'treme');
  }
  function mostrar(n, animado) {
    const antes = casas, fen = fenDe(n);
    casas = G.casasDe(fen);
    const imgs = G.pintar(cel, casas);
    if (animado) G.animar(cel, antes, casas, imgs, 300);
    cel.forEach(c => c.classList.toggle('u', !!n.uci && (c.dataset.sq === n.uci.slice(0, 2) || c.dataset.sq === n.uci.slice(2, 4))));
    if (animado && window.Sons) try { Sons.tocar(/#/.test(n.san) ? 'mate' : /\+/.test(n.san) ? 'xeque' : /x/.test(n.san) ? 'captura' : 'lance'); } catch (e) { /* sem som */ }
  }
  // Setas das frases: as mesmas medidas dos diagramas da Biblioteca (setas() em tools/build.mjs)
  function setas(n) {
    const velha = $('.tab-setas');
    if (velha) velha.remove();
    if (!n || !n.setas) return;
    const xy = q => { const x = 'abcdefgh'.indexOf(q[0]), y = 8 - q[1]; return A.lado === 'b' ? [7.5 - x, 7.5 - y] : [x + .5, y + .5]; };
    $('.tab').insertAdjacentHTML('beforeend', `<svg class="tab-setas${n.meu ? '' : ' dele'}" viewBox="0 0 8 8" aria-hidden="true">${n.setas.split(' ').map(t => {
      const p = [xy(t.slice(0, 2))], [x2, y2] = xy(t.slice(2)), dx = x2 - p[0][0], dy = y2 - p[0][1];
      if (Math.abs(dx * dy) === 2) p.push(Math.abs(dx) === 2 ? [x2, p[0][1]] : [p[0][0], y2]);
      const [px, py] = p[p.length - 1], len = Math.hypot(x2 - px, y2 - py), ux = (x2 - px) / len, uy = (y2 - py) / len, bx = x2 - ux * .32, by = y2 - uy * .32;
      return `<g><polyline points="${p.concat([[bx, by]]).map(q => q.join()).join(' ')}"/><polygon points="${x2 - ux * .02},${y2 - uy * .02} ${bx - uy * .24},${by + ux * .24} ${bx + uy * .24},${by - ux * .24}"/></g>`;
    }).join('')}</svg>`);
  }

  /* ── Entrada ────────────────────────────────────────────────────── */
  const quem = a => `Você joga de ${a.lado === 'w' ? 'brancas' : 'pretas'}`;
  function entrada(a, l) {
    parar();
    A = a; L = l || null; modo = 'entrada';
    if (s.sel !== a.id) { s.sel = a.id; gravar(); }
    const total = todas(a).length, hoje = todas(a).filter(x => status(a, x, Date.now())[0] === 'revisar').length;
    if (L) { const n = folhaDe(a, L); tabuleiro(fenDe(n)); mostrar(n); }
    else tabuleiro(a.mini + ' w - - 0 1');
    el.kicker.textContent = `${quem(a)} · ${dominadas(a)} de ${total} dominadas`;
    msg('');
    el.obj.textContent = '';
    el.expl.hidden = true;
    texto(L ? `<b>${esc(L.nome)}</b> ${status(a, L, Date.now())[1]}. ${a.desvios.includes(L) ? 'Aqui o adversário erra: veja como castigar.' : 'Aprenda a vertente lance a lance ou jogue-a direto.'}`
      : `<b>${esc(a.nome)}</b> ${esc(a.resumo)}${hoje ? ` <em>${hoje > 1 ? `${hoje} vertentes vencem` : '1 vertente vence'} hoje.</em>` : ''}`);
    botoes(botao('aprender', 'Aprender', 'aula', !L) + botao('praticar', 'Praticar', 'treino', !!L) + botao('mapa', 'Vertentes', 'mapa'));
    pintarBarra(); pintarMapa(); estado();
  }

  /* ── Aprender ───────────────────────────────────────────────────── */
  let pilha = [], rota = null;   // paradas já vistas; rota = nós da variante marcada (sem parar nas bifurcações)
  const filhos = n => (rota ? n.filhos.filter(f => rota.includes(f)) : n.filhos);
  function aprender() {
    parar();
    modo = 'aprender';
    rota = L ? caminho(folhaDe(A, L)) : null;
    pilha = [arvore(A)];
    tabuleiro(INICIO);
    msg(''); el.obj.textContent = ''; el.expl.hidden = true;
    if (bifurca(pilha[0])) { setas(null); parada(); } else avancar();   // a Réti começa por Cf3 ou por e4
  }
  // Próxima parada: o lance dele sem comentário passa direto para a sua resposta.
  function avancar(escolhido) {
    clearTimeout(timer);
    const n = pilha[pilha.length - 1], fs = filhos(n);
    const f = escolhido || (fs.length === 1 ? fs[0] : null);
    if (!f) return;
    // clicou antes de a resposta sair: acerta o tabuleiro primeiro
    mostrar(n); setas(null);
    const g = filhos(f);
    if (!f.meu && !f.txt && g.length === 1) {
      pilha.push(g[0]);
      mostrar(f, true);
      timer = setTimeout(() => { mostrar(g[0], true); setas(g[0]); }, 520);
    } else {
      pilha.push(f);
      mostrar(f, true); setas(f);
    }
    parada();
  }
  function voltar() {
    clearTimeout(timer);
    if (pilha.length < (bifurca(pilha[0]) ? 2 : 3)) { entrada(A, L); return; }
    pilha.pop();
    const n = pilha[pilha.length - 1];
    mostrar(n, true); setas(n);
    parada();
  }
  const bifurca = n => filhos(n).length > 1;
  function parada() {
    const n = pilha[pilha.length - 1], fs = filhos(n), antes = pilha[pilha.length - 2];
    const veio = n.meu && n.pai !== antes && n.pai.pai ? num(n.pai) + ' ' : '';
    let t = n.meu ? `<b>${veio}${n.k % 2 || !veio ? num(n) : n.san}</b> ${esc(n.txt)}` : `<b>Ele joga ${num(n)}</b> ${esc(n.txt)}`;
    if (!n.pai) t = '<b>Posição inicial</b> Esta abertura tem mais de um começo.';
    if (n.meu && veio && !(n.k % 2)) t = `<b>${num(n.pai)} ${n.san}</b> ${esc(n.txt)}`;
    if (fs.length > 1) t += fs[0].meu ? ' <strong>Qual caminho você quer seguir?</strong>' : ` <strong>O que ele jogou?</strong>${fs.some(f => f.q > 0) ? ' <small>% nas partidas de mestres</small>' : ''}`;
    if (n.folha) t += ` <strong>Fim da vertente: ${esc(n.folha.nome)}.</strong>`;
    texto(t, n.erro ? 'erro' : '');
    const vs = folhas(n);
    el.kicker.textContent = vs.length === 1 ? `${A.nome} · ${vs[0].nome}` : `${A.nome} · ${vs.length} vertentes à frente`;
    if (fs.length > 1) opcoes(fs);
    else if (n.folha) botoes(botao('inicio', 'Início', 'inicio') + (pilha.slice(0, -1).some(bifurca) ? botao('outra', 'Outra resposta', 'ramo') : botao('voltar', 'Voltar', 'antes')) + botao('praticar-esta', 'Praticar esta', 'treino', true));
    else botoes(botao('inicio', 'Início', 'inicio') + botao('voltar', 'Voltar', 'antes') + botao('avancar', n.meu ? 'Próximo' : 'O que você faz', 'depois', true));
    estado();
  }
  // As respostas dele (ou os seus caminhos): no celular, lance e número; no computador, também a ideia.
  function opcoes(fs) {
    botoes(`<button type="button" class="pz-bt ab-op ab-op-volta" data-ab-acao="voltar" aria-label="Voltar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC.antes}</svg></button>`
      + (fs.length < 5 ? `<button type="button" class="pz-bt ab-op ab-op-volta" data-ab-acao="inicio" aria-label="Início"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC.inicio}</svg></button>` : '')
      + fs.map((f, i) => {
        const sub = f.meu ? f.galho || folhas(f)[0].nome : f.erro ? 'erro' : f.q > 0 ? f.q + '%' : f.q < 0 ? 'mais comum' : f.q === 0 ? '<1%' : 'mais raro';
        return `<button type="button" class="pz-bt ab-op${f.erro ? ' ab-op-erro' : f.meu ? ' ab-op-meu' : ''}" data-ab-op="${i}"><b>${f.san}</b><small>${esc(sub)}</small><span>${esc(f.txt)}</span></button>`;
      }).join(''));
    bts().classList.add('ab-ops');
    bts().dataset.n = fs.length;
  }
  function outra() {
    clearTimeout(timer);
    pilha.pop();
    while (!bifurca(pilha[pilha.length - 1])) pilha.pop();
    const n = pilha[pilha.length - 1];
    mostrar(n, true); setas(n);
    parada();
  }

  /* ── Praticar ───────────────────────────────────────────────────── */
  let ultima = null;
  function praticar(l) {
    parar();
    modo = 'praticar';
    const preto = A.lado === 'b', a = A;
    let linha = l || sortear(a, ultima), nos = caminho(folhaDe(a, linha)), errou = false, ajudou = false, prox = preto ? 1 : 0;
    ultima = linha;
    tabuleiro(INICIO);
    botoes('');
    el.linha.textContent = '';
    el.expl.hidden = true;
    texto('');
    const rotulo = () => { el.kicker.textContent = l ? `${a.nome} · ${l.nome}` : `${a.nome} · ${quem(a).toLowerCase()}`; };
    rotulo();
    el.obj.innerHTML = `<span class="tab-vez pzp-vez"><img src="${G.pecaSrc(preto ? 'k' : 'K')}" alt="" width="22" height="22">${quem(a)}</span>`;
    // a sequência jogada fica escrita durante a rodada
    const seq = ate => { el.expl.hidden = false; el.linha.textContent = nos.slice(0, ate).map(n => (n.k % 2 ? num(n) : n.san)).join(' '); };
    if (preto) seq(1);
    const esta = jogo = new G.Puzzle(raiz, { f: INICIO, m: nos.map(n => n.uci), o: preto, obj: 'Jogue como na aula.' }, {
      dica: true,
      rotuloVer: 'Mostrar a linha',
      inicio: 'As brancas jogam…',
      erro: 'Não é o lance desta abertura. Jogue o lance marcado.',
      // outro caminho do repertório também vale: a rodada segue por ele
      desvio: (uci, k) => {
        const f = !l && (k ? nos[k - 1] : arvore(a)).filhos.find(x => x.uci === uci);
        if (!f) return null;
        linha = ultima = sortear(a, null, f);
        nos = caminho(folhaDe(a, linha));
        return nos.map(n => n.uci);
      },
      aoLance: (k, certo) => {
        const n = nos[k];
        if (!certo) {
          errou = true;
          texto(`<b>O lance é ${num(n)}</b> ${esc(n.txt)}`, 'erro');
          for (const sq of [n.uci.slice(0, 2), n.uci.slice(2, 4)]) { const c = raiz.querySelector(`.tab [data-sq="${sq}"]`); if (c) c.classList.add('h'); }
          return;
        }
        prox = k + 2;
        seq(k + 1);
        setTimeout(() => { if (jogo === esta) seq(k + 2); }, 620);
        texto(`<b>${num(n)}</b> ${esc(n.txt)}`, 'ok');
        const dele = nos[k + 1];
        if (dele) timer = setTimeout(() => { if (jogo === esta && dele.pai.filhos.length > 1) msg(`${dele.erro ? 'Ele errou' : 'Ele respondeu'}: ${num(dele)}. E agora?`); }, 620);
      },
      aoTerminar: ({ acertou, limpo, dica }) => {
        const sozinho = acertou && limpo && !ajudou && !errou && !dica;
        registrar(a, linha, sozinho);
        el.expl.hidden = true;
        el.kicker.textContent = `${a.nome} · ${linha.nome}`;
        msg(sozinho ? 'Vertente completa, sem erro!' : acertou ? 'Completa. Teve erro ou dica: volta amanhã.' : 'Esta é a linha inteira. Ela volta amanhã.');
        texto(`<b>${esc(linha.nome)}</b> ${caminho(folhaDe(a, linha)).map(n => (n.k % 2 ? num(n) : n.san)).join(' ')}`);
        raiz.classList.toggle('perdeu', !acertou);
        if (!raiz.querySelector('[data-ab-acao="proxima"]')) bts().insertAdjacentHTML('beforeend', botao('proxima', 'Próxima', 'depois', true));
        pintarMapa(); pintarBarra();
      },
      aoRecomecar: () => { texto(''); raiz.classList.remove('perdeu'); prox = preto ? 1 : 0; ajudou = errou = false; rotulo(); const p = raiz.querySelector('[data-ab-acao="proxima"]'); if (p) p.remove(); },
    });
    bts().insertAdjacentHTML('afterbegin', botao('inicio', 'Início', 'inicio'));
    bts().addEventListener('click', e => {
      const n = nos[prox];
      if (!e.target.closest('[data-acao="dica"]') || !n || !raiz.querySelector('.tab .h')) return;
      ajudou = true;
      const c = raiz.querySelector(`.tab [data-sq="${n.uci.slice(2, 4)}"]`);
      if (c) c.classList.add('h');
      texto(`<b>Jogue ${num(n)}</b> ${esc(n.txt)}`);
      msg('');
    });
    estado();
  }

  /* ── Mapa das vertentes ─────────────────────────────────────────── */
  function pintarMapa() {
    const agora = Date.now(), total = todas(A).length;
    const folha = (n, de) => {
      const [c, t] = status(A, n.folha, agora), k = caminho(n).find(x => x.pai === de);
      return `<li><button type="button" class="ab-folha" data-v="${n.folha.id}"${n.folha === L ? ' aria-current="true"' : ''}><i class="${c}"></i><span><b>${num(k)}</b> ${esc(n.folha.nome)}${n.erro || A.desvios.includes(n.folha) ? ' <em>erro dele</em>' : ''}</span><small class="ab-st ${c}">${t}</small></button></li>`;
    };
    const descer = n => { while (n.filhos.length === 1) n = n.filhos[0]; return n; };
    // um grupo por bifurcação: as escolhas que levam até ela e, embaixo, as vertentes que saem dali
    const grupos = (n, escolhas) => {
      const fins = n.filhos.map(f => [f, descer(f)]), aqui = fins.filter(([, fim]) => fim.folha);
      const daqui = aqui.length ? `<li>${escolhas.length ? `<p class="ab-galho">${escolhas.map(num).join(' <i>›</i> ')}</p>` : ''}<ul>${aqui.map(([, fim]) => folha(fim, n)).join('')}</ul></li>` : '';
      const adiante = fins.filter(([, fim]) => !fim.folha).map(([f, fim]) => grupos(fim, escolhas.concat(f)));
      return (fins[0][1].folha ? daqui + adiante.join('') : adiante.shift() + daqui + adiante.join(''));   // a resposta mais comum primeiro
    };
    const topo = descer(arvore(A));
    el.mapa.innerHTML = `<ul>${topo.folha ? folha(topo, arvore(A)) : grupos(topo, [])}</ul>`;
    $v('.ab-vert-n').textContent = `${dominadas(A)} de ${total} dominadas`;
    el.guia.hidden = !A.guia;
    if (A.guia) el.guia.querySelector('a').href = '/aprender/' + A.guia;
  }
  const $v = sel => el.vert.querySelector(sel);

  /* ── Escolha da abertura ────────────────────────────────────────── */
  const cartoes = [...el.sel.querySelectorAll('[data-ab]')];
  let folhaSel = null, folhaMapa = null;
  const pecas = {};
  const carregar = Promise.all([...'prnbqkPRNBQK'].map(p => new Promise(ok => { const i = pecas[p] = new Image(); i.onload = i.onerror = ok; i.src = G.pecaSrc(p); })));
  function miniatura(cv, a) {
    carregar.then(() => {
      const x = cv.getContext('2d'), t = cv.width / 8, est = getComputedStyle(document.documentElement);
      G.casasDe(a.mini).forEach((p, i) => {
        const k = a.lado === 'b' ? 63 - i : i, c = k & 7, r = k >> 3;
        x.fillStyle = est.getPropertyValue((c + r) % 2 ? '--tab-cd' : '--tab-cl') || ((c + r) % 2 ? '#9a6d6c' : '#f1e6df');
        x.fillRect(c * t, r * t, t, t);
        if (p && pecas[p].naturalWidth) x.drawImage(pecas[p], c * t, r * t, t, t);
      });
    });
  }
  function pintarBarra() {
    const b = el.barra.querySelector('b');
    if (b.textContent !== A.nome || !el.barra.dataset.ab) { b.textContent = A.nome; el.barra.dataset.ab = A.id; miniatura(el.barra.querySelector('canvas'), A); }
    for (const c of cartoes) {
      const a = D.find(x => x.id === c.dataset.ab), n = dominadas(a), t = todas(a).length;
      c.setAttribute('aria-pressed', String(a === A));
      c.querySelector('.ab-prog').textContent = n ? `${n} de ${t} dominadas` : `${t} vertentes`;
    }
  }
  const busca = el.sel.querySelector('input'), semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let lado = 'w';
  function filtrar() {
    const q = semAcento(busca.value.trim());
    for (const c of cartoes) c.parentNode.hidden = !!q && !c.dataset.busca.includes(q);
    for (const u of el.sel.querySelectorAll('.ab-cartoes')) u.hidden = q ? !u.querySelector('li:not([hidden])') : u.dataset.lado !== lado;
    for (const b of el.sel.querySelectorAll('[data-lado][aria-pressed]')) b.setAttribute('aria-pressed', String(b.dataset.lado === lado));
    el.sel.querySelector('.ab-lados').hidden = !!q;
    el.sel.querySelector('.ab-nada').hidden = !!el.sel.querySelector('.ab-cartoes:not([hidden])');
  }
  function abrirSel() { busca.value = ''; lado = A.lado; filtrar(); folhaSel.showModal(); }
  busca.addEventListener('input', filtrar);
  el.sel.addEventListener('click', e => {
    const l = e.target.closest('.ab-lados [data-lado]'), c = e.target.closest('[data-ab]');
    if (l) { lado = l.dataset.lado; filtrar(); }
    if (!c) return;
    const endereco = () => history.replaceState(history.state, '', '#' + c.dataset.ab);
    // a caixa aberta é um passo do histórico (menu.js): o endereço só troca depois de ele ser desfeito
    if (history.state?.gbJanela) addEventListener('gambyte:voltou', endereco, { once: true }); else endereco();
    folhaSel.close();
    entrada(D.find(x => x.id === c.dataset.ab));
  });

  /* ── Celular: a barra e as caixas ficam na tela de app (js/tela-app.js) ── */
  const pe = document.createComment('');
  el.vert.before(pe);
  const casaBarra = document.createComment('');
  el.barra.before(casaBarra);
  function encaixar() {
    const ta = $('.ta');
    if (ta) {
      ta.querySelector('.ta-acoes').before(el.barra);
      ta.classList.toggle('ab-baixa', innerHeight - innerWidth < 300);
      folhaMapa.querySelector('.ta-folha-corpo').append(el.vert);
      // as caixas "Escolher a abertura" e "Variantes" do ⋯ ficaram vazias: o botão da tela faz isso
      ta.querySelectorAll('.ta-opcoes .ta-cx').forEach(c => { c.parentNode.hidden = !c.childElementCount; });
    } else { casaBarra.after(el.barra); pe.after(el.vert); folhaMapa.close(); }
  }
  function estado() { raiz.dataset.modo = modo; el.digitar.hidden = modo !== 'praticar'; }

  raiz.addEventListener('click', e => {
    const op = e.target.closest('[data-ab-op]');
    if (op) { avancar(filhos(pilha[pilha.length - 1])[+op.dataset.abOp]); return; }
    if (e.target.closest('.ab-abrir')) { abrirSel(); return; }
    const b = e.target.closest('[data-ab-acao]');
    if (!b) return;
    ({ aprender, praticar: () => praticar(L), mapa: () => folhaMapa.showModal(), inicio: () => entrada(A), voltar, avancar: () => avancar(), outra,
      'praticar-esta': () => praticar(pilha[pilha.length - 1].folha), proxima: () => praticar() })[b.dataset.abAcao]();
  });
  el.mapa.addEventListener('click', e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    if (folhaMapa.open) folhaMapa.close();
    entrada(A, todas(A).find(l => l.id === b.dataset.v));
  });
  document.addEventListener('keydown', e => {
    if (modo !== 'aprender' || e.target.closest('input,dialog') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); if (!bifurca(pilha[pilha.length - 1])) avancar(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); voltar(); }
  });
  // a conta trouxe outro progresso (aberturas-nuvem.js)
  addEventListener('gambyte-aberturas', () => { s = ler(); if (modo === 'entrada') entrada(A, L); else { pintarBarra(); pintarMapa(); } });

  // Lance digitado (teclado e leitor de tela)
  const iz = document.getElementById('pz-lance');
  iz.addEventListener('input', () => iz.setCustomValidity(''));
  el.digitar.addEventListener('submit', e => {
    e.preventDefault();
    if (!iz.value.trim() || !jogo) return;
    if (jogo.digitar(iz.value)) { iz.value = ''; return; }
    iz.setCustomValidity(`"${iz.value.trim()}" não é um lance possível nesta posição.`);
    iz.reportValidity();
  });

  folhaSel = GambyteFolha('Escolha a abertura', el.sel);
  folhaSel.classList.add('ab-folha-sel');
  folhaMapa = GambyteFolha('Vertentes');
  document.body.append(folhaSel, folhaMapa);
  for (const c of cartoes) miniatura(c.querySelector('canvas'), D.find(x => x.id === c.dataset.ab));

  // Abre a abertura do endereço (#siciliana) ou a última treinada.
  entrada(D.find(a => a.id === location.hash.slice(1)) || D.find(a => a.id === s.sel) || D[0]);
  encaixar();
  // vindo do DNA (/aberturas?treinar=1#siciliana): já começa jogando
  const pedido = new URLSearchParams(location.search);
  if (pedido.has('treinar')) {
    if (innerWidth > 760) el.barra.insertAdjacentHTML('beforebegin', '<a class="ab-volta" href="/dna">‹ Voltar ao seu DNA</a>');
    praticar();
  }
  addEventListener('gambyte:tela', encaixar);
  addEventListener('hashchange', () => { const a = D.find(x => x.id === location.hash.slice(1)); if (a && a !== A) entrada(a); });

  // A página aparece de uma vez, já com as peças pintadas (ver js/pz-cedo.js).
  const prontas = [...raiz.querySelectorAll('.pz-tab img')].map(i => (i.decode ? i.decode().catch(() => {}) : null));
  Promise.race([Promise.all(prontas.concat(carregar, document.fonts ? document.fonts.ready : [])), new Promise(ok => setTimeout(ok, 1200))])
    .then(() => requestAnimationFrame(() => {
      document.documentElement.classList.add('pz-montou');
      document.documentElement.classList.remove('pz-montando');
    }));
})();
