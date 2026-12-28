/* Página /dna: contas vinculadas como fonte do DNA geral.
   Com Chess.com e/ou Lichess vinculados na conta, o DNA usa só as
   partidas dessas contas (as novas entram sozinhas, via DNASync). Sem
   conta vinculada, convida a vincular e mostra, por enquanto, as
   partidas analisadas neste aparelho. */
(function () {
  const $ = id => document.getElementById(id);
  const NOME = { chesscom: 'Chess.com', lichess: 'Lichess' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let sincronizou = false, t = 0, vinculado = false, exemplo = false, fase = '', falhou = false;
  // Sem conta vinculada, o DNA de exemplo aparece direto (sem clique), até a pessoa sair dele.
  const K_SAIU = 'gambyte_dna_saiu_exemplo';
  let saiuDoExemplo = false;
  try { saiuDoExemplo = sessionStorage.getItem(K_SAIU) === '1'; } catch (e) { /* ok */ }

  function redesenhar(ja) {
    clearTimeout(t);
    const desenhar = () => {
      if (window.DNAPagina) DNAPagina.render();
      window.dispatchEvent(new Event('dna:nomes'));
      // DNA ainda vazio com conta vinculada: explica que está montando
      if (vinculado && !PlayerDNA.ler().length) {
        const v = $('dna-vazio');
        const emDia = fase === 'em-dia';   // já procurou e não achou nada
        v.querySelector('h2').textContent = emDia && falhou ? 'Não deu para buscar as suas partidas' : emDia ? 'Ainda não há partidas suas aqui' : 'Montando o seu DNA';
        v.querySelector('p').textContent = emDia && falhou ? 'O site das partidas não respondeu. Abra esta página de novo daqui a pouco: a busca recomeça sozinha.' : emDia ? 'Não achamos partidas recentes nas suas contas. Jogue uma por lá e volte aqui: ela entra sozinha.' : 'As suas partidas mais recentes estão sendo analisadas, uma por uma. O seu nível aparece já na primeira; com 5, o seu pior problema e o treino para ele.';
        const ac = v.querySelector('.dna-vazio-acoes'); if (ac) ac.hidden = !emDia;
      }
    };
    // a primeira vez é na hora: a página aparece já pronta
    if (ja) desenhar(); else t = setTimeout(desenhar, 200);
  }

  function fontes(cs) {
    const sites = Object.keys(cs), atual = DNASync.fonte();
    const box = $('dc-fontes');
    const op = (k, rot) => `<button type="button" data-fonte="${k}" aria-pressed="${atual === k || (sites.length === 1 && k === sites[0])}">${rot}</button>`;
    box.innerHTML = (sites.length > 1 ? op('ambos', 'As duas') : '') +
      sites.map(k => op(k, `${NOME[k]} <small>${esc(cs[k])}</small>`)).join('');
    if (window.DNACelular) DNACelular.fonte(sites.length > 1 ? (atual === 'ambos' ? 'As duas' : NOME[atual] || '') : '');
  }

  // A troca de página espera o DNA montar, no máximo 3 s (site-info.css).
  setTimeout(() => document.documentElement.classList.add('vt-livre'), 3000);
  PlayerDNA.exigirConta(true);
  function aplicar() {
    if (!AuthSystem.isReady() && !Object.keys(DNASync.contas()).length) return;
    const cs = DNASync.contas(), tem = Object.keys(cs).length > 0;
    vinculado = tem;
    if (tem) exemplo = false;
    else if (!saiuDoExemplo && window.DNA_EXEMPLO) exemplo = true;
    PlayerDNA.usarExemplo(exemplo ? window.DNA_EXEMPLO : null, 'Bot 1200');
    const primeira = document.body.classList.contains('dna-carregando');
    document.body.classList.remove('dna-carregando');
    document.body.classList.toggle('dna-vinculado', tem);
    document.body.classList.toggle('dna-sem-conta', !tem && !exemplo);
    document.body.classList.toggle('dna-modo-exemplo', exemplo);
    PlayerDNA.usarContas(tem ? cs : null, DNASync.fonte());
    $('dna-contas').hidden = !tem;
    $('dna-semconta').hidden = tem || exemplo;
    $('dna-exemplo').hidden = !exemplo;
    if (tem) {
      fontes(cs);
      if (!sincronizou) { sincronizou = true; DNASync.sincronizar(); }
    } else {
      const logado = !!AuthSystem.currentSession();
      $('dsc-tit').textContent = logado ? 'Vincule o seu Chess.com ou o seu Lichess' : 'O seu DNA fica na sua conta';
      $('dsc-txt').textContent = logado
        ? 'O DNA é feito com as partidas do usuário que você cadastrar na sua conta. Vincule o seu Chess.com ou o seu Lichess: as partidas mais recentes entram agora e cada partida nova entra sozinha.'
        : 'Entre na sua conta do Gambyte (é grátis) e vincule o seu usuário do Chess.com ou do Lichess. O DNA é feito só com as suas partidas de lá, e cada partida nova entra sozinha.';
      $('dsc-btn').textContent = logado ? 'Vincular meu usuário' : 'Entrar ou criar conta';
      $('dex-btn').textContent = logado ? 'Vincular meu usuário' : 'Criar minha conta grátis';
    }
    redesenhar(primeira);
  }

  // DNA de exemplo: carregado só quando pedido (js/data/dna-exemplo.js)
  $('dsc-exemplo').addEventListener('click', e => {
    const b = e.currentTarget;
    const abrir = () => {
      saiuDoExemplo = false;
      try { sessionStorage.removeItem(K_SAIU); } catch (e) { /* ok */ }
      exemplo = true; aplicar(); scrollTo({ top: 0, behavior: 'smooth' });
    };
    if (window.DNA_EXEMPLO) return abrir();
    b.disabled = true; b.innerHTML = CARREGADOR + 'Carregando…';
    const sc = document.createElement('script');
    sc.src = '/js/data/dna-exemplo.js?v=1';
    sc.onload = () => { b.disabled = false; b.textContent = 'Ver um DNA de exemplo'; abrir(); };
    sc.onerror = () => { b.disabled = false; b.textContent = 'Não carregou. Tentar de novo'; };
    document.head.appendChild(sc);
  });
  $('dex-sair').addEventListener('click', () => {
    saiuDoExemplo = true;
    try { sessionStorage.setItem(K_SAIU, '1'); } catch (e) { /* ok */ }
    exemplo = false; aplicar();
  });

  $('dc-fontes').addEventListener('click', e => {
    const b = e.target.closest('[data-fonte]');
    if (!b) return;
    DNASync.definirFonte(b.dataset.fonte);
    aplicar();
    if (b.closest('dialog')) b.closest('dialog').close();
  });

  // Andamento da sincronização
  DNASync.onChange(st => {
    const box = $('dc-status');
    if (!box) return;
    fase = st.fase; falhou = !!st.erro;
    const fila = DNASync.fila().length, n = PlayerDNA.ler().length;
    let html = '';
    if (st.fase === 'buscando') html = '<span class="carregador" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><i></i></span>Procurando partidas novas nas suas contas…';
    else if (st.fase === 'preparando') html = '<span class="carregador" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><i></i></span>Preparando o motor de análise…';
    else if (st.fase === 'analisando') {
      const pct = st.total ? Math.round(100 * st.feitas / st.total) : 0;
      html = `<span class="carregador" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b><b></b><b></b><b></b><i></i></span><span>Analisando suas partidas: <b>${Math.min(st.feitas + 1, st.total)} de ${st.total}</b>. O DNA se atualiza a cada partida; a análise continua enquanto esta página estiver aberta.</span><span class="dc-barra"><i style="width:${pct}%"></i></span>`;
    } else if (st.fase === 'em-dia') html = `<span class="dc-ok" aria-hidden="true"></span>Em dia: ${n} ${n === 1 ? 'partida' : 'partidas'}<span class="dc-novas">. As novas entram sozinhas.</span>`;
    else if (st.fase === 'parado' && fila) html = `${fila} ${fila === 1 ? 'partida espera' : 'partidas esperam'} análise. <button type="button" class="dc-continuar" data-continuar>Continuar</button>`;
    if (st.erro) html += `<span class="dc-erro">${esc(st.erro)}</span>`;
    box.innerHTML = html;
    if (window.DNACelular) {
      const q = n === 1 ? 'partida' : 'partidas', falta = st.fase === 'parado' && fila;
      DNACelular.andamento({
        girando: /^(buscando|preparando|analisando)$/.test(st.fase), certo: st.fase === 'em-dia' && !st.erro, erro: !!st.erro, falta: !!falta,
        feito: st.fase === 'analisando' && st.total ? st.feitas / st.total : 0,
        texto: st.erro ? (falta ? 'A análise parou' : 'A busca falhou') : falta ? `${fila} para analisar`
          : { buscando: 'Buscando partidas', preparando: 'Preparando a análise', analisando: `Analisando ${Math.min(st.feitas + 1, st.total)} de ${st.total}`, 'em-dia': `Em dia: ${n} ${q}` }[st.fase] || 'Suas partidas',
      });
    }
    if (st.nova || st.fase === 'em-dia') redesenhar();
  });
  $('dc-status').addEventListener('click', e => { if (e.target.closest('[data-continuar]')) DNASync.sincronizar(); });

  // Partidas que chegaram da conta (outro aparelho): redesenha.
  if (typeof DNANuvem !== 'undefined') DNANuvem.aoMudar(() => redesenhar());
  AuthSystem.onChange(aplicar);
  aplicar();
})();
