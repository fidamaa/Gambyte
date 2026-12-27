/* Puzzles › Suas posições: as posições em que a pessoa errou nas próprias
   partidas viram exercício (o plano de treino do DNA, js/modules/dna-treino.js).
   Quando havia um lance claro, ela procura esse lance; quando o erro deixou
   algo para o adversário, ela joga por ele. Repetição espaçada: acertou de
   primeira, a posição volta em 1, 3, 7 e 21 dias; errou, volta amanhã.
   Grátis: 3 posições novas por dia; Pro: 10. DNA de exemplo (&exemplo=1):
   não grava nada.
   /puzzles?posicoes=1&ponto=<k> abre aqui com o foco no ponto do plano.
   As partidas são as mesmas do DNA: a página /dna guarda quais contas
   valem (gambyte_treino_ctx_v1). */
(function () {
  const G = window.GambytePuzzle;
  const box = document.getElementById('pzp-pos');
  const palco = document.querySelector('.pzp-palco');
  const botoes = document.querySelectorAll('[data-modo]');
  if (!G || !box || !palco) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dec = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  const dataCurta = ts => new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const MIN = 5, NOVAS_GRATIS = 3, NOVAS_PRO = 10;
  const q = new URLSearchParams(location.search);
  const exemplo = q.get('exemplo') === '1';
  let pf = null, puzzle = null, atual = null, montado = false, focoEx = q.get('ponto') || null;
  const feitosEx = new Set(), foraEx = new Set();

  // Pro: o mesmo que o menu do site usa (sessão do Supabase + perfil guardado)
  function pro() {
    if (exemplo) return true;
    try {
      let sessao = null;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/^sb-.*-auth-token$/.test(k)) { sessao = JSON.parse(localStorage.getItem(k)); break; }
      }
      const user = sessao && (sessao.user || (sessao.currentSession && sessao.currentSession.user));
      const c = JSON.parse(localStorage.getItem('gambyte_perfil') || 'null');
      return !!(user && c && c.pro);
    } catch (e) { return false; }
  }
  // As mesmas partidas do DNA: só as das contas vinculadas, quando há
  function contexto() {
    if (exemplo) { PlayerDNA.usarExemplo(window.DNA_EXEMPLO || [], 'Bot 1200'); return; }
    try {
      const c = JSON.parse(localStorage.getItem('gambyte_treino_ctx_v1') || 'null');
      // como no DNA: sem conta vinculada, não há partidas
      PlayerDNA.exigirConta(true);
      if (c && Array.isArray(c.sites) && c.sites.length) {
        const cs = {};
        c.sites.forEach((k, i) => { if (c.nomes && c.nomes[i]) cs[k] = c.nomes[i]; });
        PlayerDNA.usarContas(cs, c.sites.length > 1 ? 'ambos' : c.sites[0]);
      }
    } catch (e) { /* sem armazenamento */ }
  }
  const partidas = () => { try { return PlayerDNA.partidasDe(PlayerDNA.meusNomes()); } catch (e) { return []; } };
  const focoK = () => exemplo ? focoEx : ((DNATreino.foco(pf) || {}).k || null);

  function hoje() {
    const f = DNATreino.fila(pf, focoK());
    const feitos = exemplo ? feitosEx.size : DNATreino.feitosHoje();
    const limite = pro() ? NOVAS_PRO : NOVAS_GRATIS;
    const resta = Math.max(0, limite - feitos);
    // no exemplo nada fica guardado: as posições do foco vêm primeiro, como as novas na conta
    const k = focoK(), doFoco = d => DNATreino.chaveVaz(d.t[0], d.t[1]) === k;
    const lista = (exemplo ? f.todas.filter(d => !feitosEx.has(d.id)).sort((a, b) => doFoco(b) - doFoco(a)) : f.vencidas.concat(f.novas)).slice(0, resta);
    return { lista, feitos, limite, total: f.todas.length, todas: f.todas };
  }
  // Evolução do ponto em foco desde que o treino dele começou (só com 5+ partidas de cada lado)
  function progTxt() {
    if (exemplo) return '';
    const foco = DNATreino.foco(pf);
    const prog = foco && DNATreino.progresso(pf, foco);
    const vf = foco && pf.vazamentos.find(v => v.k === foco.k);
    if (!prog || !vf) return '';
    const nome = `<b>${esc(vf.nome.toLowerCase())}</b>`, desde = dataCurta(foco.desde);
    if (prog.nDepois < 5 || prog.antes == null || prog.nAntes < 5) return `Treinando ${nome} desde ${desde}. A comparação aparece depois de 5 partidas novas (${prog.nDepois} até agora).`;
    const num = `${dec(prog.antes)} por partida nas ${prog.nAntes} partidas antes, ${dec(prog.depois)} nas ${prog.nDepois} depois`;
    if (prog.sinal < 0) return `Desde ${desde}, ${nome} <b>caiu</b>: ${num}.`;
    if (prog.sinal > 0) return `Desde ${desde}, ${nome} apareceu <b>mais</b>: ${num}.`;
    return `Desde ${desde}, treinando ${nome}: ${num}. Ainda não dá para dizer que mudou.`;
  }
  // Placar como o dos puzzles: quantas faltam hoje, dias seguidos e revisões certas
  function placarHTML(h) {
    const e = exemplo ? { seq: 0, rev: 0, revOk: 0 } : DNATreino.estado(pf);
    return `<span><b>${h.lista.length}</b> ${h.lista.length === 1 ? 'falta' : 'faltam'}</span><span><b>${e.seq}</b> ${e.seq === 1 ? 'dia seguido' : 'dias seguidos'}</span><span><b>${e.rev ? e.revOk + '/' + e.rev : '–'}</b> revisões certas</span>`;
  }
  function estadoTxt() {
    if (exemplo) return '';
    const e = DNATreino.estado(pf);
    return [e.seq >= 2 ? `<b>${e.seq} dias seguidos</b> treinando` : '', e.rev ? `nas que voltaram, ${e.revOk} de ${e.rev} certas de primeira` : ''].filter(Boolean).join(' · ');
  }
  // Pontos do plano que têm posições; sem o Pro, só o nº 1 escolhe o foco
  function pontosHTML(h) {
    const com = new Set(h.todas.map(d => DNATreino.chaveVaz(d.t[0], d.t[1])));
    const livre = pro(), k0 = focoK();
    const ops = pf.vazamentos.slice(0, 6).map((v, i) => com.has(v.k)
      ? `<option value="${v.k}"${v.k === k0 ? ' selected' : ''}${!livre && i > 0 ? ' disabled' : ''}>${i + 1}. ${esc(v.nome)}${!livre && i > 0 ? ' (Pro)' : ''}</option>` : '').join('');
    return `<label class="pzt-sel"><span>Foco</span><select class="pp-ponto"><option value=""${k0 ? '' : ' selected'}>Todos os pontos</option>${ops}</select></label>`;
  }
  const LINKS = (document.querySelector('.pzp-links') || {}).outerHTML || '';   // "Sobre esta página" (computador)
  const linkDNA = exemplo ? '/dna?exemplo#plano' : '/dna#plano';

  function vazio(html) {
    if (window.TelaApp) TelaApp.desligar();
    // no computador o tabuleiro continua no lugar, parado (css/puzzles.css)
    box.innerHTML = `<div class="pp-parado" aria-hidden="true">${G.tabuleiroHTML(PGNParser.INITIAL_FEN, false)}</div><div class="pp-vazio"><h1>Suas posições</h1>${html}${LINKS}</div>`;
    if (window.TelaApp) TelaApp.atualizar();
  }

  function render() {
    montado = true;
    if (typeof DNATreino === 'undefined' || typeof PlayerDNA === 'undefined') { vazio('<p>Não foi possível carregar o treino. Recarregue a página.</p>'); return; }
    contexto();
    pf = DNATreino.perfil(partidas(), exemplo ? { descartados: foraEx } : undefined);
    if (pf.n < MIN) {
      vazio(`<p>Aqui, os lances em que você errou nas suas partidas viram exercício. Eles saem do plano de treino do <a href="/dna">seu DNA</a>, que aparece com ${MIN} partidas analisadas${pf.n ? ` (agora são ${pf.n})` : ''}.</p><p><a class="btn-ap btn-ap-solid" href="/">Analisar uma partida</a> <button type="button" class="btn-ap" data-modo="puzzles">Ir para os puzzles</button></p>`);
      return;
    }
    proxima();
  }

  function contar(id, acertou) { if (exemplo) feitosEx.add(id); else { DNATreino.responder(id, acertou); dispatchEvent(new Event('gambyte-treinou')); rotulos(); } }   // treinou: conta o dia na sequência (menu.js)

  function proxima() {
    if (puzzle && puzzle.parar) puzzle.parar();
    if (window.TelaApp) TelaApp.desligar();   // o HTML daqui vai ser refeito
    const h = hoje();
    const est = estadoTxt(), prog = progTxt();   // est: só na tela de "treino feito"
    const rodape = `<div class="pzp-pe">${pontosHTML(h)}<p class="pzp-placar">${placarHTML(h)}</p></div>
      ${prog ? `<p class="pp-nota">${prog}</p>` : ''}
      <p class="pp-nota">Acertou de primeira, a posição volta em 1, 3, 7 e 21 dias; errou, volta amanhã. <a href="${linkDNA}">Ver o plano no DNA</a></p>${LINKS}`;
    if (!h.total) {
      vazio(`<p>Ainda não há posições para treinar: elas surgem dos erros em que havia um lance claramente melhor. Cada partida nova analisada pode trazer posições.</p><p><a class="btn-ap btn-ap-solid" href="/">Analisar uma partida</a> <button type="button" class="btn-ap" data-modo="puzzles">Ir para os puzzles</button></p>`);
      return;
    }
    if (!h.lista.length) {
      const e = exemplo ? null : DNATreino.estado(pf);
      const novasAmanha = e ? Math.min(e.novas, pro() ? NOVAS_PRO : NOVAS_GRATIS) : 0;
      const amanha = e && (e.voltam || novasAmanha)
        ? ` Amanhã: ${[e.voltam ? (e.voltam === 1 ? '1 posição volta para revisão' : e.voltam + ' posições voltam para revisão') : '', novasAmanha ? (novasAmanha === 1 ? '1 nova' : novasAmanha + ' novas') : ''].filter(Boolean).join(' e ')}.` : '';
      vazio(`<p>${h.feitos ? '<b>Treino de hoje feito.</b>' : 'Nada para hoje.'}${amanha} As posições voltam no dia certo para fixar.${pro() ? '' : ` Sem o Pro são ${NOVAS_GRATIS} por dia; com o <a href="/gambyte-premium">Pro</a>, ${NOVAS_PRO}.`}</p>
        <p><button type="button" class="btn-ap btn-ap-solid" data-modo="puzzles">Continuar nos puzzles</button></p>${est ? `<p class="pp-nota">${est}</p>` : ''}${prog ? `<p class="pp-nota">${prog}</p>` : ''}`);
      return;
    }
    atual = h.lista[0];
    const d = atual.pz, vez = d.f.split(' ')[1];
    // o tabuleiro fica do seu lado, como na partida (a posição é antes do seu lance);
    // no "adv" o seu lance é jogado sozinho e você move as peças do adversário
    const cor = c => c === 'w' ? 'brancas' : 'pretas';
    const lado = d.tipo === 'adv'
      ? `<span class="tab-vez ${vez === 'w' ? 'vp' : 'vb'}">Você joga pelo adversário (${cor(vez === 'w' ? 'b' : 'w')})</span>`
      : `<span class="tab-vez ${vez === 'w' ? 'vb' : 'vp'}">Você joga de ${cor(vez)}</span>`;
    const nome = (DNATreino.CAT[DNATreino.chaveVaz(atual.t[0], atual.t[1])] || {}).nome || '';
    box.innerHTML = `<div class="pz pzp-pz"><div class="pz-tab">${G.tabuleiroHTML(d.f, vez === 'b')}</div><div class="pz-lado">
      <div class="pzp-topo"><div><h1>Suas posições</h1><p class="pzp-sub">Os lances que você podia ter feito melhor.</p></div>
        <div class="pzp-rating"><span>Hoje</span><b class="pp-hoje">${h.feitos} de ${Math.min(h.limite, h.feitos + h.lista.length) || h.limite}</b></div></div>
      <p class="pz-kicker">${atual.adv ? 'Da sua partida contra ' + esc(atual.adv) : 'De uma partida sua'} · ${esc(nome)}</p>
      <p class="pz-obj">${lado}</p>
      <p class="pz-msg" role="status" aria-live="polite"></p>
      <p class="pz-dica" hidden><strong>Dica:</strong> a peça marcada é a que se mexe.</p>
      <div class="pz-expl" hidden><strong>Solução:</strong> <span class="lances pz-linha"></span><p class="pp-expl"></p></div>
      <div class="pz-bts"></div>
      ${rodape}</div></div>`;
    const raiz = box.firstElementChild;
    const id = atual.id;
    let primeira = true;
    PuzzlesBarra(raiz, () => puzzle);
    puzzle = new G.Puzzle(raiz, d, {
      dica: true,
      inicio: d.inicio,
      // "o que ele ganha?": qualquer captura da mesma peça vale
      aceitar: d.alvo ? (uci, k) => k === 1 && uci.slice(2, 4) === d.alvo : null,
      erro: d.tipo === 'adv' ? 'Não foi esse. Olhe o que o seu lance deixou atacado ou sem defesa.' : 'Não foi esse. Pense no que mudou depois do lance do adversário.',
      aoErrar() { if (primeira) { primeira = false; contar(id, false); } },
      aoTerminar(r) {
        if (primeira) { primeira = false; contar(id, r.acertou && r.limpo); }
        const ex = raiz.querySelector('.pp-expl');
        ex.textContent = 'Na partida: ' + DNATreino.explicar(atual) + ' ';
        const nao = document.createElement('button');
        nao.type = 'button'; nao.className = 'pp-nao'; nao.dataset.nao = id; nao.textContent = 'Não foi isso';
        nao.title = 'Tira este lance do treino e da conta do DNA';
        ex.appendChild(nao);
        const bt = document.createElement('button');
        bt.type = 'button'; bt.className = 'pz-bt pz-bt-prox'; bt.dataset.acao = 'pp-proxima';
        bt.innerHTML = '<span>Próxima posição</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';
        const pq = document.createElement('button');
        pq.type = 'button'; pq.className = 'pz-bt pp-porque'; pq.dataset.acao = 'pp-porque';
        pq.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7"/><path d="M12 17h.01"/></svg>Por quê?';
        raiz.querySelector('.pz-bts').prepend(bt, pq);
        const hh = hoje(), pl = raiz.querySelector('.pzp-placar'), hj = raiz.querySelector('.pp-hoje');
        if (pl) pl.innerHTML = placarHTML(hh);
        if (hj) hj.textContent = `${hh.feitos} de ${Math.min(hh.limite, hh.feitos + hh.lista.length) || hh.limite}`;
      },
    });
    if (window.TelaApp) TelaApp.atualizar();
  }

  box.addEventListener('click', e => {
    if (e.target.closest('[data-acao="pp-proxima"]')) { proxima(); return; }
    if (e.target.closest('[data-acao="pp-porque"]')) {
      const d = document.createElement('dialog');
      d.className = 'pp-porque-cx';
      d.setAttribute('aria-label', 'Por quê?');
      d.innerHTML = `<p>${box.querySelector('.pp-expl').innerHTML}</p><button type="button" class="btn-ap btn-ap-solid">Fechar</button>`;
      d.addEventListener('click', ev => { if (ev.target === d || ev.target.closest('.btn-ap, [data-nao]')) d.close(); });
      d.addEventListener('close', () => d.remove());
      box.append(d);
      d.showModal();
      return;
    }
    const n = e.target.closest('[data-nao]');
    if (n) { if (exemplo) foraEx.add(n.dataset.nao); else DNATreino.descartar(n.dataset.nao); render(); }
  });
  box.addEventListener('change', e => {
    const s = e.target.closest('.pp-ponto');
    if (!s) return;
    if (exemplo) focoEx = s.value || null; else if (s.value) DNATreino.definirFoco(s.value);
    proxima();
  });

  // Troca entre os puzzles com rating e as suas posições
  function modo(m, gravar) {
    const pos = m === 'posicoes';
    palco.hidden = pos; box.hidden = !pos;
    palco.classList.toggle('no-dia', m === 'dia');
    if (window.TelaApp) TelaApp.atualizar();
    document.querySelectorAll('[data-modo]').forEach(b => { if (b.closest('.pzp-modos')) b.setAttribute('aria-pressed', String(b.dataset.modo === m)); });
    if (gravar) {
      const u = new URL(location.href);
      if (pos) u.searchParams.set('posicoes', '1'); else { u.searchParams.delete('posicoes'); u.searchParams.delete('ponto'); }
      if (m === 'dia') u.searchParams.set('dia', '1'); else u.searchParams.delete('dia');
      try { history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { /* ok */ }
    }
    if (pos && !montado) iniciar();
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-modo]'); if (b) modo(b.dataset.modo, true); });

  function iniciar() {
    montado = true;
    // vindo de um ponto do plano: ele vira o foco do treino
    const ponto = q.get('ponto');
    const seguir = () => {
      if (ponto && !exemplo && typeof DNATreino !== 'undefined') {
        try { contexto(); pf = DNATreino.perfil(partidas()); if (pf.vazamentos.some(v => v.k === ponto)) DNATreino.definirFoco(ponto); } catch (e) { /* segue */ }
      }
      render();
    };
    if (exemplo && !window.DNA_EXEMPLO) {
      const s = document.createElement('script');
      s.src = '/js/data/dna-exemplo.js?v=3';
      s.onload = s.onerror = seguir;
      document.head.appendChild(s);
    } else seguir();
  }

  modo(q.get('posicoes') === '1' ? 'posicoes' : q.get('dia') === '1' ? 'dia' : 'puzzles', false);

  // Estilo da faixa compacta (.ppa): o aviso de posições e a faixa do puzzle do dia
  function cssPpa() {
    if (document.getElementById('ppa-css')) return;
    document.head.insertAdjacentHTML('beforeend', `<style id="ppa-css">
.ppa,body.info-page[data-site]>.ppa{position:fixed;right:20px;bottom:16px;z-index:1200;display:flex;align-items:center;gap:14px;width:min(440px,calc(100% - 24px));padding:12px 12px 12px 14px;border:1px solid rgba(246,195,189,.28);border-radius:14px;background:#180f13;box-shadow:0 14px 40px rgba(0,0,0,.55);font-family:'Outfit',system-ui,sans-serif;animation:ppa-entra .35s cubic-bezier(.2,.8,.2,1)}
@keyframes ppa-entra{from{opacity:0;transform:translateY(12px)}}
.ppa-n{flex:none;display:grid;place-items:center;width:42px;height:42px;border-radius:11px;background:rgba(246,195,189,.12);color:#fecac4;font:600 18px/1 'JetBrains Mono',monospace}
.ppa-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.ppa-txt b{font-weight:500;font-size:14.5px;line-height:1.3;color:#f1ecee}
.ppa-txt small{font-size:12.5px;line-height:1.3;color:#a09297}
.ppa-ir{flex:none;padding:9px 14px;border:0;border-radius:10px;background:var(--marca,#a52a4c);color:#fff1ea;font:600 13.5px/1 'Outfit',sans-serif;cursor:pointer}
.ppa-ir:hover{background:#b93558}
.ppa-x{flex:none;display:grid;place-items:center;width:30px;height:30px;margin-left:-6px;border:0;border-radius:8px;background:none;color:#918589;cursor:pointer}
.ppa-x:hover{background:rgba(255,255,255,.06);color:#f1ecee}
.ppa button:focus-visible{outline:2px solid #fecac4;outline-offset:2px}
@media(max-width:700px){.ppa,body.info-page[data-site]>.ppa{left:12px;right:12px;width:auto;bottom:calc(84px + env(safe-area-inset-bottom))}}
@media(prefers-reduced-motion:reduce){.ppa{animation:none}}
.ppa.pzd-faixa,body.info-page[data-site]>.ppa.pzd-faixa{position:static;width:auto;max-width:none;margin:0 0 12px;box-shadow:none;animation:none}
@media(max-width:760px){body.info-page[data-site]>.ppa.pzd-faixa{position:fixed;inset:0 48px auto 0;height:calc(44px + env(safe-area-inset-top));margin:0;gap:9px;padding:env(safe-area-inset-top) 0 0 12px;border:0;border-radius:0;background:#1f1519;box-shadow:none;animation:pzd-desce .25s ease-out}
@keyframes pzd-desce{from{transform:translateY(-100%)}}@keyframes pzd-sobe{to{transform:translateY(-100%)}}
html.pz-montando body>.ppa.pzd-faixa{opacity:0}html.pg-saindo body.info-page[data-site]>.ppa.pzd-faixa{animation:pzd-sobe .15s ease-in forwards}
body.info-page[data-site]>.pzd-faixa .ppa-x{width:40px;height:44px}.pzd-faixa .ppa-txt{min-width:0;white-space:nowrap}.pzd-faixa .ppa-txt small{overflow:hidden;text-overflow:ellipsis}
body.info-page[data-site]>.pzd-faixa .ppa-n{display:none}.pzd-faixa .ppa-txt{gap:0}.pzd-faixa .ppa-txt b{font-size:13.5px}.pzd-faixa .ppa-txt small{font-size:11.5px}.pzd-faixa .ppa-ir{padding:8px 12px}}
</style>`);
  }

  /* Abas com informação: "Do dia · 1862" (ponto verde até fazer, ✓ depois) e
     "Suas posições · 12" (as de hoje). Montadas antes de a página aparecer
     (pz-cedo.js esconde até o 1º puzzle): o F5 não troca texto nem a largura.
     O puzzle do dia vem de js/data/pz-dia.js (o mesmo que puzzles.js escolhe). */
  const hojeBR = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
  function pzDia() { const P = window.PZ_DIA; return P ? P.d[Math.floor((Date.now() - 3 * 36e5) / 864e5) - P.ini] || null : null; }
  function diaFeito(id) {
    try { const a = JSON.parse(localStorage.getItem(G.chave('gambyte_pz_dia')) || 'null'); return !!(a && a.fim && a.d === hojeBR() && a.id === id); } catch (e) { return false; }
  }
  function nPosicoes() {
    if (exemplo || typeof DNATreino === 'undefined' || typeof PlayerDNA === 'undefined') return 0;
    try { contexto(); pf = DNATreino.perfil(partidas()); return pf.n < MIN ? 0 : hoje().lista.length; } catch (e) { return 0; }
  }
  document.head.insertAdjacentHTML('beforeend', '<style>.pzm-n{font-variant-numeric:tabular-nums;color:#a09297}.pzp-modos button[aria-pressed="true"] .pzm-n{color:#ccc0c4}'
    + '.pzm-st{display:inline-block;width:10px;margin-left:5px;font-size:11px;font-style:normal;color:#a09297;text-align:center}'
    + '.pzm-st:not(.feito)::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#f6c3bd;vertical-align:2px}</style>');
  function rotulos() {
    const bd = document.querySelector('.pzp-modos [data-modo="dia"]'), bp = document.querySelector('.pzp-modos [data-modo="posicoes"]');
    const p = pzDia();
    if (bd && p) {
      const f = diaFeito(p[0]);
      bd.innerHTML = `Do dia<span class="pzm-n"> · ${p[2]}</span><i class="pzm-st${f ? ' feito' : ''}" aria-hidden="true">${f ? '✓' : ''}</i>`;
      bd.title = `Puzzle do dia, dificuldade ${p[2]}: ${f ? 'feito hoje' : 'ainda não feito hoje'}`;
    }
    if (bp) {
      const n = nPosicoes();
      bp.innerHTML = `Suas posições${n ? `<span class="pzm-n"> · ${n}</span>` : ''}`;
      bp.title = n ? `${n === 1 ? '1 posição' : n + ' posições'} das suas partidas para refazer hoje` : '';
    }
  }
  rotulos();

  // Faixa da primeira visita, acima do tabuleiro (no celular, na barra de cima,
  // como o convite do app: não cobre o enunciado). Uma vez só: fechou, resolveu ou já fez, não volta.
  const FAIXA = 'gambyte_pzd_faixa_v1';
  // tela única do computador (css/puzzles.css): dentro do painel, sem empurrar nem cobrir o tabuleiro
  const noPainel = () => matchMedia('(min-width:900px) and (min-height:560px)').matches && palco.querySelector('.pz-lado');
  function marcarFaixa() { try { localStorage.setItem(FAIXA, '1'); } catch (e) { /* ok */ } document.querySelector('.pzd-faixa')?.remove(); }
  function faixa() {
    const p = pzDia();
    try { if (localStorage.getItem(FAIXA)) return; } catch (e) { return; }
    if (!p || exemplo || q.get('posicoes') === '1') return;
    if (q.get('dia') === '1' || diaFeito(p[0])) { marcarFaixa(); return; }
    cssPpa();
    const c = document.createElement('div');
    c.className = 'ppa pzd-faixa'; c.setAttribute('role', 'region'); c.setAttribute('aria-label', 'Puzzle do dia');
    c.innerHTML = `<span class="ppa-n" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></span>
      <p class="ppa-txt" style="margin:0"><b>Puzzle do dia</b><small>Todo mundo resolve o mesmo · ${p[2]}</small></p>
      <button type="button" class="ppa-ir" data-modo="dia">Resolver</button>
      <button type="button" class="ppa-x" aria-label="Fechar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
    c.addEventListener('click', e => { if (e.target.closest('.ppa-x,[data-modo]')) marcarFaixa(); });
    if (matchMedia('(max-width: 760px)').matches) document.body.append(c); else (noPainel() || palco).prepend(c);
  }
  faixa();
  addEventListener('gambyte-pz-dia', () => { rotulos(); if (document.querySelector('.pzd-faixa')) marcarFaixa(); });

  // Aviso nos puzzles: há posições das suas partidas para refazer hoje.
  // Uma vez por dia (fechou ou abriu, só volta amanhã); depois da página pronta.
  const AVISO = 'gambyte_pp_aviso_v1', dia = new Date().toDateString();
  function aviso() {
    if (exemplo || !palco.isConnected || !box.hidden || document.querySelector('.pzd-faixa') || typeof DNATreino === 'undefined' || typeof PlayerDNA === 'undefined') return;
    try { if (localStorage.getItem(AVISO) === dia) return; } catch (e) { return; }
    let n = 0, total = 0;
    try { contexto(); pf = DNATreino.perfil(partidas()); if (pf.n < MIN) return; const h = hoje(); n = h.lista.length; total = h.total; } catch (e) { return; }
    if (!n) return;
    cssPpa();
    const c = document.createElement('div');
    c.className = 'ppa'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-labelledby', 'pp-aviso-tit');
    c.innerHTML = `<span class="ppa-n" aria-hidden="true">${n}</span>
      <p class="ppa-txt" id="pp-aviso-tit" style="margin:0"><b>${n === 1 ? 'Posição das suas partidas' : 'Posições das suas partidas'} para refazer hoje</b><small>Lances em que você errou${total > n ? ` · ${total} no total` : ''}</small></p>
      <button type="button" class="ppa-ir" data-modo="posicoes">Refazer</button>
      <button type="button" class="ppa-x pp-aviso-fechar" aria-label="Agora não"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>`;
    const fechar = () => { try { localStorage.setItem(AVISO, dia); } catch (e) { /* ok */ } c.remove(); removeEventListener('keydown', esc1); };
    const esc1 = e => { if (e.key === 'Escape') fechar(); };
    c.addEventListener('click', e => { if (e.target.closest('.pp-aviso-fechar,[data-modo]')) fechar(); });
    addEventListener('keydown', esc1);
    (noPainel() || document.body).append(c);
  }
  if (document.readyState === 'complete') setTimeout(aviso, 1200); else addEventListener('load', () => setTimeout(aviso, 1200));
})();
