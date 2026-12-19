/* Aula ao vivo (/aprender/xadrez-em-5-minutos e /aprender/aula-*): o tabuleiro joga cada etapa
   sozinho e para no fim; a pessoa passa para a próxima quando entender.
   As etapas vêm prontas do build em #av-dados (tools/aula-basica.mjs); aqui só
   se mostra quadro a quadro, com o tabuleiro de js/puzzles-motor.js. */
(function () {
  const G = window.GambytePuzzle, raiz = document.querySelector('.av .pz');
  const AULAS = JSON.parse(document.getElementById('av-dados').textContent);
  const ETAPAS = AULAS.flatMap((a, i) => a.e.map((e, j) => ({ ...e, aula: i, j })));
  const UMA = AULAS.length === 1, CHAVE = 'gambyte_aula_v1' + (UMA ? ':' + AULAS[0].id : ''), ANTES = 1300, ENTRE = 1150, DESLIZE = 520;
  const $ = s => raiz.querySelector(s);
  const bt = { ant: $('[data-av="ant"]'), rever: $('[data-av="rever"]'), prox: $('[data-av="prox"]'), jogar: $('.av-bts a') };
  const IC = { rever: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>', pausar: '<path d="M9 5v14M15 5v14"/>', seguir: '<path d="M7 5v14l11-7z"/>' };

  $('.pz-tab').innerHTML = G.tabuleiroHTML(ETAPAS[0].q[0].f, false);
  const tab = $('.tab');
  tab.setAttribute('role', 'img');
  const cel = [];
  for (const c of tab.children) cel[(8 - c.dataset.sq[1]) * 8 + 'abcdefgh'.indexOf(c.dataset.sq[0])] = c;
  const camada = document.createElement('div');
  tab.append(camada);

  let i = 0, k = 0, casas = [], timer = 0, pausado = false, repetindo = false;
  const quadros = () => ETAPAS[i].q;

  // Voz gravada da etapa, quando existe; tem botão próprio, separado do som das peças. Antes do
  // primeiro toque o navegador pode barrar: aí o botão do meio vira "Ouvir".
  const voz = new Audio();
  const TEM_VOZ = ETAPAS.some(e => e.v), CHAVE_VOZ = 'gambyte_narracao_v1';
  let barrada = false, narra = true;
  try { narra = localStorage.getItem(CHAVE_VOZ) !== '0'; } catch (e) { /* sem armazenamento */ }
  function falar() {
    voz.pause();
    barrada = false;
    if (!ETAPAS[i].v || !narra || abertura) return;
    voz.src = ETAPAS[i].v;
    const n = i;
    voz.play().catch(e => { if (e.name === 'NotAllowedError' && n === i) { barrada = true; botaoDoMeio(); } });
  }
  const btVoz = document.createElement('button');
  function narrar(sim) {
    narra = sim;
    try { localStorage.setItem(CHAVE_VOZ, sim ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
    btVoz.setAttribute('aria-pressed', sim);
    btVoz.title = sim ? 'Narração ligada (clique para desligar)' : 'Narração desligada (clique para ligar)';
  }
  // Antes de começar: avisa que há narração e deixa escolher. O toque aqui também libera o som no navegador.
  let abertura = null;
  if (TEM_VOZ) {
    btVoz.type = 'button'; btVoz.className = 'som-btn'; btVoz.setAttribute('aria-label', 'Narração');
    btVoz.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v4"/></svg>';
    narrar(narra);
    btVoz.addEventListener('click', () => { narrar(!narra); if (narra) falar(); else voz.pause(); botaoDoMeio(); });
    $('.av-som').append(btVoz);
    abertura = document.createElement('div');
    abertura.className = 'av-inicio';
    abertura.setAttribute('role', 'group');
    abertura.setAttribute('aria-label', 'Antes de começar');
    abertura.innerHTML = `<div><strong>Esta aula tem narração</strong><p>Quer ouvir a explicação em voz? Dá para mudar depois ${matchMedia('(max-width: 760px)').matches ? 'nos três pontinhos' : 'no botão do microfone'}.</p>
      <button type="button" data-voz="1"${narra ? ' class="av-sim"' : ''}>Começar com voz</button><button type="button" data-voz="0"${narra ? '' : ' class="av-sim"'}>Começar sem voz</button></div>`;
    abertura.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-voz]');
      if (!b) return;
      narrar(b.dataset.voz === '1');
      abertura.remove(); abertura = null;
      ir(i);
      bt.prox.focus({ preventScroll: true });
    });
    $('.pz-tab').append(abertura);
  }

  function quadro(n, lance) {
    k = n;
    const q = quadros()[k], antes = casas;
    casas = G.casasDe(q.f);
    const imgs = G.pintar(cel, casas);
    if (lance) G.animar(cel, antes, casas, imgs, DESLIZE);
    cel.forEach(c => {
      for (const cls of ['u', 'm', 'x']) c.classList.toggle(cls, !!q[cls] && q[cls].includes(c.dataset.sq));
    });
    camada.innerHTML = q.a || '';
    if (lance && q.s && !repetindo && window.Sons) Sons.tocar(q.s);
  }
  function botaoDoMeio() {
    const fim = k === quadros().length - 1, e = barrada ? ['seguir', 'Ouvir'] : fim ? ['rever', 'Ver de novo'] : pausado ? ['seguir', 'Continuar'] : ['pausar', 'Pausar'];
    bt.ant.disabled = !i || !!abertura; bt.prox.disabled = !!abertura;
    bt.rever.disabled = !!abertura || quadros().length < 2 && !(narra && ETAPAS[i].v);
    bt.rever.querySelector('svg').innerHTML = IC[e[0]];
    bt.rever.querySelector('span').textContent = e[1];
  }
  function agendar(ms) {
    clearTimeout(timer);
    if (!pausado && !abertura && k < quadros().length - 1) timer = setTimeout(() => { quadro(k + 1, true); agendar(ENTRE); }, ms);
    botaoDoMeio();
  }
  function ir(n) {
    i = Math.max(0, Math.min(ETAPAS.length - 1, n));
    pausado = repetindo = false;
    const e = ETAPAS[i], a = AULAS[e.aula], ultima = i === ETAPAS.length - 1;
    $('.av-k').textContent = UMA ? `Passo ${e.j + 1} de ${a.e.length}` : `Aula ${e.aula + 1} de ${AULAS.length} · ${a.n}`;
    $('.av-t').innerHTML = e.t;
    tab.setAttribute('aria-label', `Tabuleiro da aula: ${a.n}`);
    $('.av-passos').innerHTML = a.e.map((_, j) => `<i${j <= e.j ? ' class="on"' : ''}></i>`).join('');
    if (!UMA) raiz.querySelectorAll('.av-lista button').forEach((b, j) => { if (j === e.aula) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    bt.prox.hidden = ultima; bt.jogar.hidden = !ultima;
    const depois = $('.av-depois');
    if (depois) depois.hidden = !ultima;
    // terminou: da próxima vez, começa do começo
    try { localStorage.setItem(CHAVE, ultima ? 0 : i); } catch (er) { /* sem armazenamento */ }
    quadro(0);
    falar();
    agendar(ANTES);
  }

  bt.ant.addEventListener('click', () => ir(i - 1));
  bt.prox.addEventListener('click', () => ir(i + 1));
  bt.rever.addEventListener('click', () => {
    if (barrada) { ir(i); return; }
    if (k === quadros().length - 1) { pausado = false; repetindo = true; quadro(0); falar(); agendar(600); return; }
    pausado = !pausado;
    if (pausado) voz.pause(); else if (ETAPAS[i].v && narra && !voz.ended) voz.play().catch(() => {});
    agendar(250);
  });
  raiz.addEventListener('click', e => {
    const b = e.target.closest('[data-aula]');
    if (b) ir(ETAPAS.findIndex(x => x.aula === +b.dataset.aula));
  });
  // toque no tabuleiro também passa
  tab.addEventListener('click', () => ir(i + 1));
  document.addEventListener('keydown', e => {
    if (abertura || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || e.target.closest('input,textarea,select')) return;
    if (e.key === 'ArrowRight') ir(i + 1);
    else if (e.key === 'ArrowLeft') ir(i - 1);
    else return;
    e.preventDefault();
  });

  let guardado = 0;
  try { guardado = +localStorage.getItem(CHAVE) || 0; } catch (e) { /* sem armazenamento */ }
  ir(guardado);
  // A página aparece de uma vez, já com as peças pintadas (ver js/pz-cedo.js).
  const prontas = [...tab.querySelectorAll('img')].map(x => x.decode().catch(() => {}));
  Promise.race([Promise.all([...prontas, document.fonts.ready]), new Promise(ok => setTimeout(ok, 1200))])
    .then(() => requestAnimationFrame(() => { document.documentElement.classList.add('pz-montou'); document.documentElement.classList.remove('pz-montando'); }));
})();
