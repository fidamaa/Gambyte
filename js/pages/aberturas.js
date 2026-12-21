/* Treino de aberturas (/aberturas).
   As linhas vêm prontas no HTML (#ab-dados, gerado por tools/build.mjs a
   partir de tools/aberturas.mjs). O tabuleiro e a correção são os dos
   puzzles (js/puzzles-motor.js): você joga o seu lado, o adversário
   responde com a teoria. Errou: o lance certo fica marcado e a frase do
   porquê aparece.
   Repetição espaçada por variante, guardada no aparelho (gambyte_aberturas)
   e, logado, na conta (aberturas-nuvem.js): linha inteira sem erro nem
   ajuda, a caixa sobe e ela volta em 1, 3, 7 e 21 dias; errou, volta
   amanhã. Caixa 3 ou mais = dominada. */
(function () {
  const G = window.GambytePuzzle;
  const raiz = document.querySelector('.abp .pz');
  let D = [];
  try { D = JSON.parse(document.getElementById('ab-dados').textContent); } catch (e) { D = []; }
  if (!G || !raiz || !D.length) { document.documentElement.classList.remove('pz-montando'); return; }

  const DIA = 864e5, PRAZO = [0, 1, 3, 7, 21];   // dias até voltar, pela caixa
  const CHAVE = G.chave('gambyte_aberturas');
  function ler() {
    try { const v = JSON.parse(localStorage.getItem(CHAVE) || '{}'); if (v && typeof v === 'object') { v.l = v.l && typeof v.l === 'object' ? v.l : {}; return v; } }
    catch (e) { /* estado ilegível: começa de novo */ }
    return { l: {} };
  }
  let s = ler();
  const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch (e) { /* sem armazenamento */ } };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = sel => raiz.querySelector(sel);
  const el = { kicker: $('.pz-kicker'), obj: $('.pz-obj'), msg: $('.pz-msg'), porque: $('.ab-porque'), expl: $('.pz-expl'), linha: $('.pz-linha'),
    caixa: $('.ab-caixa'), busca: $('.ab-busca input'), lista: $('.ab-lista'), resumo: $('.ab-resumo'), guia: $('.ab-guia') };

  const chaveDe = (a, l) => a.id + '/' + l.id;
  const reg = (a, l) => s.l[chaveDe(a, l)];
  function status(a, l, agora) {
    const r = reg(a, l);
    if (!r) return ['nova', 'Nova'];
    if (r.p <= agora) return ['revisar', 'Revisar hoje'];
    if (r.c >= 3) return ['dominada', 'Dominada'];
    const d = Math.ceil((r.p - agora) / DIA);
    return ['em-dia', d <= 1 ? 'Volta amanhã' : `Volta em ${d} dias`];
  }
  // a que vence primeiro; senão a primeira nova; senão a que volta mais cedo
  function proxima(a) {
    const agora = Date.now();
    const devida = a.linhas.filter(l => reg(a, l) && reg(a, l).p <= agora).sort((x, y) => reg(a, x).p - reg(a, y).p)[0];
    return devida || a.linhas.find(l => !reg(a, l)) || a.linhas.slice().sort((x, y) => reg(a, x).p - reg(a, y).p)[0];
  }
  function registrar(a, l, limpo) {
    const agora = Date.now(), r = reg(a, l) || { c: 0, p: 0 };
    if (!limpo) { r.c = 0; r.p = new Date().setHours(24, 0, 0, 0); }   // volta amanhã
    else if (r.p <= agora) { r.c = Math.min(r.c + 1, 4); r.p = agora + PRAZO[r.c] * DIA; }
    // limpo antes da hora: só treino extra, a agenda não muda
    r.t = agora; r.n = (r.n || 0) + 1;
    s.l[chaveDe(a, l)] = r;
    gravar();
    dispatchEvent(new Event('gambyte-aberturas-contou'));
  }

  let jogo = null, A = null, L = null;
  let proxK = 0, ajudou = false;   // índice do seu próximo lance na linha; viu a sequência
  function pintarLista() {
    const agora = Date.now();
    el.lista.innerHTML = A.linhas.map((l, i) => {
      const [c, t] = status(A, l, agora);
      return `<li><button type="button" data-i="${i}"${l === L ? ' aria-current="true"' : ''}><span>${esc(l.nome)}</span><small class="ab-st ${c}">${t}</small></button></li>`;
    }).join('');
    for (const b of el.caixa.querySelectorAll('[data-ab]')) {
      const a = D.find(x => x.id === b.dataset.ab);
      if (!a) continue;
      const dom = a.linhas.filter(l => (reg(a, l) || {}).c >= 3).length;
      b.setAttribute('aria-pressed', String(a === A));
      b.querySelector('.ab-prog').textContent = `${dom}/${a.linhas.length}`;
      b.querySelector('.ab-prog').title = `${dom} de ${a.linhas.length} variantes dominadas`;
    }
    // a escolhida fica visível dentro da caixa (rola só a caixa, não a página)
    const atual = el.caixa.querySelector('[aria-pressed="true"]');
    if (atual) {
      const c = el.caixa.getBoundingClientRect(), b = atual.getBoundingClientRect();
      if (b.top < c.top + 30 || b.bottom > c.bottom) el.caixa.scrollTop += b.top - c.top - (c.height - b.height) / 2;
    }
    el.resumo.textContent = A.resumo;
    el.guia.hidden = !A.guia;
    if (A.guia) el.guia.querySelector('a').href = '/aprender/' + A.guia;
  }
  function porque(txt, tipo) { el.porque.textContent = txt; el.porque.className = 'ab-porque' + (tipo ? ' ' + tipo : ''); el.porque.hidden = !txt; }
  const num = k => (k % 2 ? `${(k + 1) / 2}... ` : `${k / 2 + 1}. `);

  function iniciar(a, l) {
    A = a; L = l;
    if (s.sel !== a.id) { s.sel = a.id; gravar(); }
    if (jogo) jogo.parar();
    const preto = a.lado === 'b';
    raiz.querySelector('.pz-tab').innerHTML = G.tabuleiroHTML(PGNParser.INITIAL_FEN, preto);
    const bts = $('.pz-bts'), novo = bts.cloneNode(false);
    bts.replaceWith(novo);
    raiz.classList.remove('feito', 'vivo', 'perdeu');
    el.linha.textContent = '';
    el.expl.hidden = true;
    proxK = preto ? 1 : 0; ajudou = false;
    porque('');
    el.kicker.textContent = `${a.nome} · ${l.nome}`;
    el.obj.innerHTML = `<span class="tab-vez pzp-vez"><img src="${G.pecaSrc(preto ? 'k' : 'K')}" alt="" width="22" height="22">Você joga de ${preto ? 'pretas' : 'brancas'}</span>`;
    jogo = new G.Puzzle(raiz, { f: PGNParser.INITIAL_FEN, m: l.m, o: preto, obj: 'Jogue o lance da teoria.' }, {
      dica: true,
      rotuloVer: 'Mostrar a linha',
      inicio: 'As brancas jogam…',
      erro: 'Não é o lance desta linha. Jogue o lance marcado.',
      aoLance: (k, certo) => {
        if (certo) { proxK = k + 2; porque(`${num(k)}${l.san[k]}: ${l.p[k]}`, 'ok'); return; }
        porque(`O lance da teoria é ${num(k)}${l.san[k]}. ${l.p[k]}`, 'erro');
        // casa de saída e de chegada do lance certo (somem no próximo lance)
        for (const sq of [l.m[k].slice(0, 2), l.m[k].slice(2, 4)]) { const c = raiz.querySelector(`.tab [data-sq="${sq}"]`); if (c) c.classList.add('h'); }
      },
      aoTerminar: ({ acertou, limpo }) => {
        const sozinho = acertou && limpo && !ajudou;
        registrar(a, l, sozinho);
        el.msg.textContent = sozinho ? 'Linha completa, sem erro!' : acertou ? 'Linha completa. Como teve erro ou dica, ela volta amanhã.' : 'Esta é a linha inteira. Ela volta amanhã.';
        raiz.classList.toggle('perdeu', !acertou);
        if (raiz.querySelector('[data-acao="proxima"]')) { pintarLista(); return; }   // "Mostrar a linha" de novo depois do fim
        const bt = document.createElement('button');
        bt.type = 'button'; bt.className = 'pz-bt pz-bt-prox'; bt.dataset.acao = 'proxima';
        bt.innerHTML = '<span>Próxima variante</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
        raiz.querySelector('.pz-bts').prepend(bt);
        pintarLista();
      },
      aoRecomecar: () => { porque(''); raiz.classList.remove('perdeu'); proxK = preto ? 1 : 0; ajudou = false; },
    });
    ajuda(l, novo);
    pintarLista();
  }

  // Ajuda: "Próximo lance" (o botão Dica do motor, que já conta como ajuda) marca também a casa de
  // chegada e diz o lance; "Ver a sequência" escreve a linha inteira. Os dois fazem a rodada "com ajuda".
  function ajuda(l, bts) {
    const dica = bts.querySelector('[data-acao="dica"]');
    if (dica) dica.querySelector('span').textContent = 'Próximo lance';
    bts.addEventListener('click', e => {
      if (!e.target.closest('[data-acao="dica"]') || !l.m[proxK] || !raiz.querySelector('.tab .h')) return;
      ajudou = true;
      const c = raiz.querySelector(`.tab [data-sq="${l.m[proxK].slice(2, 4)}"]`);
      if (c) c.classList.add('h');
      porque(`O próximo lance é ${num(proxK)}${l.san[proxK]}. ${l.p[proxK]}`);
    });
    const ver = document.createElement('button');
    ver.type = 'button'; ver.className = 'pz-bt'; ver.dataset.abSeq = '1';
    ver.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg><span>Ver a sequência</span>';
    ver.addEventListener('click', () => {
      ajudou = true;
      porque('');   // a caixa de cima do celular não rola: a linha ocupa o lugar do porquê
      el.linha.textContent = l.san.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + m).join(' ');
      el.expl.hidden = false;
    });
    bts.querySelector('[data-acao="resposta"]').before(ver);
    // some quando a rodada acaba (o motor esconde Dica e Mostrar a linha)
    new MutationObserver(() => { ver.hidden = raiz.classList.contains('feito'); }).observe(raiz, { attributes: true, attributeFilter: ['class'] });
  }

  raiz.addEventListener('click', e => {
    if (e.target.closest('[data-acao="proxima"]')) { iniciar(A, proxima(A)); return; }
    const li = e.target.closest('.ab-lista [data-i]');
    if (li) { iniciar(A, A.linhas[+li.dataset.i]); return; }
    const ab = e.target.closest('.ab-caixa [data-ab]');
    if (ab) { const a = D.find(x => x.id === ab.dataset.ab); if (a && a !== A) { history.replaceState(null, '', '#' + a.id); iniciar(a, proxima(a)); } }
  });
  // Busca na caixa de aberturas: pelo nome, pelo resumo e pelos nomes das variantes, sem acento
  const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  el.busca.addEventListener('input', () => {
    const q = semAcento(el.busca.value.trim());
    for (const ul of el.caixa.querySelectorAll('ul')) {
      let algum = false;
      for (const li of ul.children) { const ok = !q || li.firstChild.dataset.busca.includes(q); li.hidden = !ok; algum = algum || ok; }
      ul.hidden = !algum; ul.previousElementSibling.hidden = !algum;
    }
    el.caixa.querySelector('.ab-nada').hidden = !!el.caixa.querySelector('li:not([hidden])');
  });
  // a conta trouxe outro progresso (aberturas-nuvem.js)
  addEventListener('gambyte-aberturas', () => { s = ler(); pintarLista(); });

  // Lance digitado (teclado e leitor de tela)
  const fz = raiz.querySelector('.pz-digitar'), iz = document.getElementById('pz-lance');
  if (fz && iz) {
    iz.addEventListener('input', () => iz.setCustomValidity(''));
    fz.addEventListener('submit', e => {
      e.preventDefault();
      if (!iz.value.trim() || !jogo) return;
      if (jogo.digitar(iz.value)) { iz.value = ''; return; }
      iz.setCustomValidity(`"${iz.value.trim()}" não é um lance possível nesta posição.`);
      iz.reportValidity();
    });
  }

  // Abre a abertura do endereço (#siciliana) ou a última treinada.
  const pedida = D.find(a => a.id === location.hash.slice(1)) || D.find(a => a.id === s.sel) || D[0];
  iniciar(pedida, proxima(pedida));

  // A página aparece de uma vez, já com as peças pintadas (ver js/pz-cedo.js).
  const prontas = [...raiz.querySelectorAll('.pz-tab img')].map(i => (i.decode ? i.decode().catch(() => {}) : null));
  Promise.race([Promise.all(prontas.concat(document.fonts ? document.fonts.ready : [])), new Promise(ok => setTimeout(ok, 1200))])
    .then(() => requestAnimationFrame(() => {
      document.documentElement.classList.add('pz-montou');
      document.documentElement.classList.remove('pz-montando');
    }));
})();
