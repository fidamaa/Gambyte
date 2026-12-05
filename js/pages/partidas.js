/* ==============================================================
   PAGE: partidas.js — Banco de partidas (/partidas)
   Os dados vêm de banco/, gerado por tools/banco-partidas.mjs:
   meses.json (lista), AAAA-MM.json (índice de um mês) e
   AAAA-MM/N.txt (lances, 500 partidas por arquivo).
   Sem filtro só o mês mais novo é baixado; com filtro, todos os meses.
   Os lances só são baixados ao abrir uma partida.
   ============================================================== */
(() => {
  const $ = id => document.getElementById(id);
  const POR_TELA = 50;
  const RES_TXT = ['1-0', '0-1', '½-½'];
  const RES_PGN = ['1-0', '0-1', '1/2-1/2'];
  const sem = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let lista = null, porArquivo = 500, mostrando = POR_TELA, achadas = [], filtrado = false;
  const meses = new Map(); // mes → Promise<partidas[]>

  function carregarMes(mes) {
    if (!meses.has(mes)) {
      meses.set(mes, fetch(`/banco/${mes}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(ix =>
        ix.p.map((l, i) => ({
          mes, i, b: ix.jogadores[l[0]], p: ix.jogadores[l[1]], r: l[2], eco: l[3], d: l[4],
          eb: l[5], ep: l[6], ev: ix.eventos[l[7]], ab: ix.aberturas[l[8]] || '',
        }))));
      meses.get(mes).catch(() => meses.delete(mes)); // tenta de novo na próxima vez
    }
    return meses.get(mes);
  }

  const filtros = () => ({ jog: sem($('bp-jogador').value.trim()), eco: $('bp-eco').value.trim().toUpperCase(), res: $('bp-res').value, ano: $('bp-ano').value });

  let pedido = 0;
  async function filtrar() {
    const f = filtros(), meu = ++pedido;
    const algum = f.jog || f.eco || f.res || f.ano;
    const alvo = algum ? lista.meses.map(m => m.mes) : [lista.meses[0].mes];
    if (alvo.some(m => !meses.has(m))) $('bp-estado').textContent = 'Carregando as partidas…';
    let todas;
    try { todas = (await Promise.all(alvo.map(carregarMes))).flat(); }
    catch (e) { if (meu === pedido) $('bp-estado').textContent = 'Não consegui carregar o banco. Confira a internet e tente de novo.'; return; }
    if (meu !== pedido) return;
    achadas = todas.filter(g =>
      (!f.jog || sem(g.b).includes(f.jog) || sem(g.p).includes(f.jog)) &&
      (!f.eco || g.eco.startsWith(f.eco)) &&
      (!f.res || g.r === +f.res) &&
      (!f.ano || String(g.d).startsWith(f.ano)));
    if (algum) achadas.sort((a, b) => b.d - a.d);
    mostrando = POR_TELA; filtrado = !!algum;
    desenhar();
  }

  const dataTxt = d => { const s = String(d); return s.length === 8 && +s.slice(4, 6) ? `${s.slice(6, 8)}/${s.slice(4, 6)}/${s.slice(0, 4)}` : s.slice(0, 4); };
  const nomeMes = m => new Date(`${m}-15`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  function desenhar() {
    const algum = filtrado;
    const n = achadas.length.toLocaleString('pt-BR');
    $('bp-estado').textContent = algum
      ? (achadas.length ? `${n} ${achadas.length === 1 ? 'partida encontrada' : 'partidas encontradas'}.` : 'Nenhuma partida com esses filtros.')
      : `${n} partidas de ${nomeMes(lista.meses[0].mes)}. Use um filtro para buscar em todos os ${lista.meses.length} meses.`;
    $('bp-lista').innerHTML = achadas.slice(0, mostrando).map((g, k) => {
      const jog = (nome, elo, venceu, cls, cor) => `<span class="bp-jog ${cls}${venceu ? ' bp-venceu' : ''}"><span class="bp-cor" aria-hidden="true">${cor}</span> ${esc(nome)}<span class="bp-elo">${elo || ''}</span></span>`;
      return `<li><button type="button" data-k="${k}" aria-label="Abrir na análise: ${esc(g.b)} contra ${esc(g.p)}, ${RES_TXT[g.r]}">` +
        `<span class="bp-data">${dataTxt(g.d)}</span>` +
        jog(g.b, g.eb, g.r === 0, 'bp-b', '○') + jog(g.p, g.ep, g.r === 1, 'bp-p', '●') +
        `<span class="bp-res">${RES_TXT[g.r]}</span>` +
        `<span class="bp-ev">${g.eco ? `<span class="bp-eco">${esc(g.eco)}</span>` : ''}${esc(g.ab || g.ev)}${g.ab ? ` · ${esc(g.ev)}` : ''}</span></button></li>`;
    }).join('');
    $('bp-mais').hidden = achadas.length <= mostrando;
  }

  const pedacos = new Map();
  async function abrir(g, botao) {
    botao.setAttribute('aria-busy', 'true');
    try {
      const arq = `/banco/${g.mes}/${Math.floor(g.i / porArquivo)}.txt`;
      if (!pedacos.has(arq)) pedacos.set(arq, fetch(arq).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(t => t.split(/\r?\n/)));
      const linha = (await pedacos.get(arq))[g.i % porArquivo];
      const d = String(g.d);
      const headers = { White: g.b, Black: g.p, Result: RES_PGN[g.r], WhiteElo: g.eb, BlackElo: g.ep, Date: d.length === 8 ? `${d.slice(0, 4)}.${d.slice(4, 6)}.${d.slice(6, 8)}` : '' };
      location.href = await Compartilhar.link({ headers, moves: linha.split(' ') });
    } catch (e) {
      pedacos.clear();
      botao.removeAttribute('aria-busy');
      $('bp-estado').textContent = 'Não consegui abrir essa partida. Tente de novo.';
    }
  }

  let espera = 0;
  const depois = () => { clearTimeout(espera); espera = setTimeout(filtrar, 250); };
  $('bp-filtros').addEventListener('submit', e => { e.preventDefault(); filtrar(); });
  $('bp-jogador').addEventListener('input', depois);
  $('bp-eco').addEventListener('input', depois);
  $('bp-res').addEventListener('change', filtrar);
  $('bp-ano').addEventListener('change', filtrar);
  $('bp-mais').addEventListener('click', () => { mostrando += POR_TELA; desenhar(); });
  $('bp-lista').addEventListener('click', e => {
    const b = e.target.closest('button[data-k]');
    if (b && !b.hasAttribute('aria-busy')) abrir(achadas[+b.dataset.k], b);
  });

  fetch('/banco/meses.json').then(r => r.json()).then(j => {
    lista = j; porArquivo = j.porArquivo || 500;
    const anos = [...new Set(j.meses.map(m => m.mes.slice(0, 4)))];
    $('bp-ano').insertAdjacentHTML('beforeend', anos.map(a => `<option value="${a}">${a}</option>`).join(''));
    filtrar();
  }).catch(() => { $('bp-estado').textContent = 'Não consegui carregar o banco. Confira a internet e recarregue a página.'; });
})();
