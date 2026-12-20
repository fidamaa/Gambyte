/* Números do site (visitas, uso, online agora), só para a conta de desenvolvedor.
   Quem confere é o banco, em painel_estatisticas. Nada aqui identifica alguém. */
const PainelNumeros = (function () {
  const $ = id => document.getElementById(id);
  const num = v => Number(v || 0).toLocaleString('pt-BR');
  const cria = (tag, cls, texto) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; };
  const dia = (iso, op) => new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', op || { day: 'numeric', month: 'short' });
  const tempo = s => s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
  const MEDIDAS = [['visitantes', 'Visitantes únicos'], ['visitas', 'Visitas'], ['paginas', 'Páginas vistas']];
  const USOS = [['analise', 'Análises feitas'], ['puzzle', 'Puzzles feitos'], ['bot', 'Partidas contra o bot'], ['aula', 'Aulas terminadas'], ['sala', 'Salas de aula abertas']];
  let dias = 7, medida = 'visitantes', dados = null, pedido = 0, iniciado = false;

  // Comparação com o período anterior; sem ele inteiro, não inventa.
  function compara(k) {
    if (!dados.anterior) return 'Sem período anterior para comparar';
    const a = Number(dados.atual[k] || 0), b = Number(dados.anterior[k] || 0);
    if (dias === 1) return `Ontem, no dia inteiro: ${num(b)}`;
    if (!b) return 'Antes: 0';
    const p = Math.round((a - b) / b * 100);
    return `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)}% sobre os ${dias} dias anteriores (${num(b)})`;
  }

  function online() {
    const areas = Object.entries(dados.online).sort((a, b) => b[1] - a[1]);
    const total = areas.reduce((s, a) => s + a[1], 0);
    $('num-online').textContent = num(total);
    $('num-online-t').textContent = total === 1 ? 'pessoa online agora' : 'pessoas online agora';
    const ul = $('num-areas'); ul.textContent = '';
    for (const [a, n] of areas) { const li = cria('li'); li.append(cria('span', '', a), cria('b', '', num(n))); ul.append(li); }
  }

  function cartoes() {
    const cx = $('num-cartoes'); cx.textContent = '';
    for (const [k, nome] of MEDIDAS) {
      const b = cria('button', 'num-cartao'); b.type = 'button'; b.setAttribute('aria-pressed', k === medida);
      b.append(cria('span', 'num-rotulo', nome), cria('strong', '', num(dados.atual[k])));
      // O código do visitante muda todo dia: fora de "Hoje", o total é a soma dos dias.
      if (k === 'visitantes') { b.classList.add('num-unicos'); b.append(cria('em', '', dias === 1 ? 'Cada pessoa conta uma vez hoje' : 'Soma dos únicos de cada dia: quem volta em outro dia conta de novo')); }
      b.append(cria('small', '', compara(k)));
      b.addEventListener('click', () => { medida = k; cartoes(); grafico(); cx.querySelector('[aria-pressed="true"]').focus(); });
      cx.append(b);
    }
    const t = cria('div', 'num-cartao'), v = Number(dados.atual.visitas || 0);
    t.append(cria('span', 'num-rotulo', 'Tempo por visita'), cria('strong', '', v ? tempo(Number(dados.atual.segundos || 0) / v) : '—'), cria('small', '', 'Média, com a página na tela'));
    cx.append(t);
  }

  function grafico() {
    const nome = MEDIDAS.find(m => m[0] === medida)[1];
    const pts = dados.serie.map(([d, t]) => ({ d, t, v: t ? Number(t[medida] || 0) : null }));
    const max = Math.max(1, ...pts.map(p => p.v || 0));
    const teto = [1, 2, 5, 10].map(x => x * 10 ** Math.floor(Math.log10(max))).find(x => x >= max);
    $('num-graf-t').textContent = `${nome} por dia`;
    $('num-teto').textContent = num(teto);
    const g = $('num-barras'); g.textContent = '';
    const dica = $('num-dica'); dica.hidden = true;
    pts.forEach((p, i) => {
      const c = cria('button', 'num-col' + (p.t ? '' : ' vazia')); c.type = 'button';
      const texto = p.t ? `${dia(p.d)}: ${num(p.t.visitantes)} visitantes únicos, ${num(p.t.visitas)} visitas, ${num(p.t.paginas)} páginas` : `${dia(p.d)}: ainda não contava`;
      c.setAttribute('aria-label', texto); c.tabIndex = i === pts.length - 1 ? 0 : -1;
      const b = cria('i'); b.style.height = p.v ? `max(2px, ${p.v / teto * 100}%)` : '0'; c.append(b);
      const mostrar = () => {
        dica.textContent = texto; dica.hidden = false;
        const meio = c.offsetLeft + c.offsetWidth / 2, w = dica.offsetWidth / 2;
        dica.style.left = Math.max(w, Math.min(g.offsetWidth - w, meio)) + 'px';
      };
      c.addEventListener('pointerenter', mostrar); c.addEventListener('focus', mostrar); c.addEventListener('click', mostrar);
      c.addEventListener('blur', () => { dica.hidden = true; });
      c.addEventListener('keydown', e => {
        const al = e.key === 'ArrowLeft' ? c.previousSibling : e.key === 'ArrowRight' ? c.nextSibling : null;
        if (al) { e.preventDefault(); c.tabIndex = -1; al.tabIndex = 0; al.focus(); }
      });
      g.append(c);
    });
    g.onpointerleave = () => { dica.hidden = true; };
    const x = $('num-eixo'); x.textContent = '';
    for (const i of [0, Math.floor((pts.length - 1) / 2), pts.length - 1]) x.append(cria('span', '', i === pts.length - 1 ? 'Hoje' : dia(pts[i].d)));
    const tb = $('num-tabela'); tb.textContent = '';
    for (const p of [...pts].reverse()) if (p.t) {
      const tr = cria('tr'); tr.append(cria('th', '', dia(p.d)), ...MEDIDAS.map(([k]) => cria('td', '', num(p.t[k])))); tr.firstChild.scope = 'row'; tb.append(tr);
    }
  }

  // Lista com barra fina atrás: [nome, número, nota?]
  function lista(id, itens, vazio) {
    const ul = $(id); ul.textContent = '';
    if (!itens.length) { ul.append(cria('li', 'num-vazio', vazio || 'Nada ainda neste período.')); return; }
    const max = Math.max(1, ...itens.map(i => Number(i[1]) || 0));
    for (const [nome, n, nota] of itens) {
      const li = cria('li'), l = cria('div', 'num-linha');
      l.append(cria('span', '', nome), cria('b', '', n == null ? '—' : num(n)));
      const f = cria('i'); f.style.width = (Number(n) || 0) / max * 100 + '%';
      li.append(l, f); if (nota) li.append(cria('small', '', nota));
      ul.append(li);
    }
  }
  const paises = (() => { try { return new Intl.DisplayNames('pt-BR', { type: 'region' }); } catch (e) { return null; } })();
  const pais = c => { try { return /^[A-Z]{2}$/.test(c) && paises ? paises.of(c) : c; } catch (e) { return c; } };
  const pagina = p => p === '/' ? 'Analisar (início)' : p;

  function pintar() {
    online(); cartoes(); grafico();
    const a = dados.atual, f = dados.funil, parte = n => f.contas ? `${Math.round(n / f.contas * 100)}% das contas novas` : '';
    lista('num-funil', [['Visitaram', a.visitantes || 0], ['Criaram conta', f.contas, a.visitantes ? `${(f.contas / a.visitantes * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% dos visitantes` : ''],
      ['Confirmaram o e-mail', f.confirmadas, parte(f.confirmadas)], ['Voltaram outro dia', f.voltaram, f.voltaram == null ? 'Não deu para ler' : parte(f.voltaram)], ['Viraram Pro', f.pro, parte(f.pro)]]);
    lista('num-usos', USOS.map(([k, nome]) => [nome, a[k] || 0, dados.anterior ? compara(k) : '']));
    lista('num-paginas', dados.paginas.map(([c, n]) => [pagina(c), n]));
    lista('num-origem', dados.origem);
    lista('num-aparelho', dados.aparelho);
    lista('num-navegador', dados.navegador);
    lista('num-pais', dados.pais.map(([c, n]) => [pais(c), n]));
    lista('num-erros', dados.erros.map(([c, n]) => [pagina(c), n]), 'Nenhum erro neste período.');
    $('num-robos').textContent = `Robôs barrados, fora das contas: ${num(a.robos)}.` + (a.excesso ? ` Acessos recusados por excesso: ${num(a.excesso)}.` : '');
    $('num-desde').textContent = dados.desde ? `Contando desde ${dia(dados.desde, { day: 'numeric', month: 'long', year: 'numeric' })}. Antes disso não há números.` : 'A contagem ainda não recebeu nenhuma visita.';
  }

  async function carregar() {
    const eu = ++pedido;
    let r = null;
    try { r = await supabaseClient.rpc('painel_estatisticas', { p_dias: dias }); } catch (e) { /* sem rede */ }
    if (eu !== pedido) return;
    const av = $('num-aviso');
    if (!r || r.error || !r.data) {
      // PGRST202: a função ainda não existe no banco.
      av.textContent = r && r.error && r.error.code === 'PGRST202' ? 'As estatísticas ainda não estão ligadas.' : 'Não deu para ler os números agora.';
      av.hidden = false; if (!dados) $('num-corpo').hidden = true;
      return;
    }
    av.hidden = true; dados = r.data; $('num-corpo').hidden = false;
    const foco = document.activeElement;
    if (foco && foco.closest && foco.closest('#num-barras,#num-cartoes')) online(); else pintar();   // não tira o foco de quem está lendo
  }

  function iniciar() {
    $('painel-num').hidden = false;
    if (iniciado) return;
    iniciado = true;
    for (const b of document.querySelectorAll('#num-dias button')) b.addEventListener('click', () => {
      dias = Number(b.dataset.dias);
      for (const o of b.parentNode.children) o.setAttribute('aria-pressed', o === b);
      carregar();
    });
    carregar();
    setInterval(() => { if (!document.hidden && dados) carregar(); }, 60e3);
  }
  return { iniciar };
})();
