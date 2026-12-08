/* ==============================================================
   MODULE: perfis-jogador.js
   Perfil de previsão de cada jogador, para as peças fantasmas: o que ele
   jogou em cada posição dos primeiros 12 lances (o repertório dele). É o
   que mais melhora a previsão (medido: de 42% para 56% de acerto com 20
   partidas ou mais no perfil). Estilo (capturas, xeques, avanços) foi
   medido e não ajudou, por isso não entra.

   - Aprende com toda partida aberta no analisador (os dois lados) e, com
     as peças fantasmas ligadas, com as partidas públicas recentes do
     jogador no Lichess ou no Chess.com.
   - Fica no aparelho. Com conta, o perfil de usuários do Lichess e do
     Chess.com (partidas públicas) também vai para o Supabase e é o mesmo
     para todos (perfil_somar não guarda quem mandou). Nomes sem site
     (PGN colado, partida de clube) ficam só no aparelho.

   Depende de: pgn-parser.js, free-play.js (regras), supabase-config.js e
               game-import.js (opcionais)
   ============================================================== */
const PerfisJogador = (() => {
  const KEY = 'gambyte_perfis_v1';
  const REP = 24;          // meios-lances de cada partida que entram
  const MAX_JOG = 40, MAX_POS = 1500, MAX_IDS = 400;
  const BUSCA = 50;        // partidas públicas buscadas por jogador
  const DIA = 864e5;

  function lerTudo() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function gravar(t) {
    const ks = Object.keys(t);
    if (ks.length > MAX_JOG) ks.sort((a, b) => (t[a].uso || 0) - (t[b].uso || 0)).slice(0, ks.length - MAX_JOG).forEach(k => delete t[k]);
    try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) { /* cheio: fica sem gravar */ }
  }

  const limpo = n => String(n || '').trim();
  const SEM_NOME = /^(\?|-|anônimo|anonymous|brancas|pretas|white|black|nn)?$/i;
  // Chave do jogador de um lado da partida.
  function chaveDe(h, cor) {
    const nome = limpo(cor === 'w' ? h.White : h.Black);
    if (SEM_NOME.test(nome)) return null;
    const site = String(h.Site || '') + ' ' + String(h.Link || '');
    if (/lichess\.org/i.test(site)) return { chave: 'lichess:' + nome.toLowerCase(), nome, site: 'lichess', publico: true };
    if (/chess\.com/i.test(site)) return { chave: 'chesscom:' + nome.toLowerCase(), nome, site: 'chesscom', publico: true };
    return { chave: 'nome:' + nome.toLowerCase(), nome, site: null, publico: false };
  }
  const valida = k => /^(lichess|chesscom):[a-z0-9_-]{2,40}$/.test(k);

  const fen3 = fen => fen.split(' ').slice(0, 3).join(' ');
  // { fen3: uci } dos primeiros lances de um lado da partida.
  function repDe(sans, ini, cor) {
    const rep = {};
    let st = PGNParser.fenToBoard(ini || PGNParser.INITIAL_FEN);
    for (let i = 0; i < Math.min(REP, sans.length); i++) {
      const fen = PGNParser.boardToFen(st), nx = PGNParser.applyMove(st, sans[i]);
      if (!nx) break;
      if (fen.split(' ')[1] === cor) {
        const alvo = fen3(PGNParser.boardToFen(nx));
        const u = FreePlay.regras.lancesLegais(fen).find(x => { const s = PGNParser.applyMoveUCI(PGNParser.fenToBoard(fen), x); return s && fen3(PGNParser.boardToFen(s)) === alvo; });
        if (u) rep[fen3(fen)] = u;
      }
      st = nx;
    }
    return rep;
  }

  // Soma partidas ao perfil do aparelho. jogos: [{ id, rep }]
  function somarLocal(chave, jogos) {
    const t = lerTudo();
    const p = t[chave] || (t[chave] = { n: 0, ids: [], rep: {} });
    let novos = 0;
    for (const j of jogos) {
      if (!j.id || p.ids.includes(j.id)) continue;
      for (const [f, u] of Object.entries(j.rep)) {
        if (!p.rep[f] && Object.keys(p.rep).length >= MAX_POS) continue;
        const m = p.rep[f] || (p.rep[f] = {});
        m[u] = (m[u] || 0) + 1;
      }
      p.ids.push(j.id); novos++;
    }
    p.ids = p.ids.slice(-MAX_IDS);
    p.n += novos; p.uso = Date.now();
    gravar(t);
    return novos;
  }

  async function logado() {
    try { const { data } = await supabaseClient.auth.getSession(); return !!(data && data.session); } catch (e) { return false; }
  }
  // Com conta: manda para o perfil compartilhado (a função ignora partidas repetidas).
  async function somarNuvem(chave, jogos) {
    if (!valida(chave) || typeof supabaseClient === 'undefined' || !(await logado())) return;
    for (let i = 0; i < jogos.length; i += 60) {
      try { await supabaseClient.rpc('perfil_somar', { p_chave: chave, p_jogos: jogos.slice(i, i + 60) }); } catch (e) { /* fica no aparelho */ }
    }
  }
  const nuvem = new Map(); // chave → { n, rep } lido do Supabase (uma vez por página)
  async function lerNuvem(chave) {
    if (!valida(chave) || typeof supabaseClient === 'undefined') return null;
    if (nuvem.has(chave)) return nuvem.get(chave);
    let r = null;
    try {
      const { data } = await supabaseClient.from('perfis_jogadores').select('partidas, rep').eq('chave', chave).maybeSingle();
      if (data) r = { n: data.partidas, rep: data.rep || {} };
    } catch (e) { /* sem rede */ }
    nuvem.set(chave, r);
    return r;
  }

  function idDe(h, sans) {
    const link = /lichess\.org\/(\w{8})/.exec(String(h.Site || '') + String(h.Link || ''));
    if (link) return 'lichess:' + link[1];
    if (/chess\.com\/game/i.test(h.Link || '')) return String(h.Link).replace(/^https?:\/\/(www\.)?/, '').slice(0, 110);
    // Sem link: nomes, data e lances.
    const s = [h.White, h.Black, h.Date, sans.join(' ')].join('|');
    let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0;
    return 'h:' + (x >>> 0).toString(36) + ':' + sans.length;
  }

  // Uma partida aberta no analisador: entra no perfil dos dois lados.
  function aprender(parsed) {
    if (!parsed || !parsed.headers || !parsed.moves || parsed.moves.length < 6) return;
    const h = parsed.headers;
    if (h.SetUp === '1' || h.FEN) return;
    const id = idDe(h, parsed.moves);
    for (const cor of ['w', 'b']) {
      const k = chaveDe(h, cor);
      if (!k) continue;
      const jogos = [{ id, rep: repDe(parsed.moves, null, cor) }];
      if (somarLocal(k.chave, jogos) && k.publico) somarNuvem(k.chave, jogos);
    }
  }

  // Busca as partidas públicas recentes (uma vez por dia por jogador).
  const buscando = new Map();
  function buscar(k) {
    if (!k || !k.publico || typeof GameImport === 'undefined') return Promise.resolve(0);
    if (buscando.has(k.chave)) return buscando.get(k.chave);
    const t = lerTudo(), p = t[k.chave];
    if (p && p.buscado && Date.now() - p.buscado < DIA) return Promise.resolve(0);
    const pr = (async () => {
      let lista = [];
      try { lista = k.site === 'lichess' ? await GameImport.buscarLichess(k.nome, BUSCA) : await GameImport.buscarChessCom(k.nome, BUSCA, 3); } catch (e) { lista = []; }
      const jogos = [];
      for (const g of lista) {
        if (/\[(SetUp|FEN) /.test(g.pgn)) continue;
        const ps = PGNParser.parsePGN(g.pgn);
        const cor = limpo(g.brancas).toLowerCase() === k.nome.toLowerCase() ? 'w' : limpo(g.pretas).toLowerCase() === k.nome.toLowerCase() ? 'b' : null;
        if (!cor || !ps.moves || ps.moves.length < 6) continue;
        jogos.push({ id: idDe(ps.headers || {}, ps.moves) || g.id, rep: repDe(ps.moves, null, cor) });
      }
      const novos = somarLocal(k.chave, jogos);
      const t2 = lerTudo(); if (t2[k.chave]) { t2[k.chave].buscado = Date.now(); gravar(t2); }
      if (jogos.length) somarNuvem(k.chave, jogos);
      return novos;
    })();
    buscando.set(k.chave, pr);
    return pr;
  }

  // O perfil para prever: o maior entre o do aparelho e o compartilhado.
  async function perfil(k) {
    if (!k) return null;
    const p = lerTudo()[k.chave], nv = await lerNuvem(k.chave);
    const a = p ? { n: p.n, rep: p.rep } : null;
    if (nv && (!a || nv.n > a.n)) return nv;
    return a;
  }

  // Traços do lance para o modelo: quanto ele joga este lance nesta posição.
  function tracos(pf, fen, uci) {
    const m = pf && pf.rep && pf.rep[fen3(fen)];
    if (!m) return { meu: 0, foraMeu: 0 };
    let tot = 0; for (const v of Object.values(m)) tot += v;
    const share = (m[uci] || 0) / tot;
    return { meu: Math.round(share * 100) / 100, foraMeu: +(!share) };
  }

  window.addEventListener('gambyte:partida', e => { try { aprender(e.detail && e.detail.parsed); } catch (err) { /* não atrapalha a análise */ } });

  return { chaveDe, perfil, buscar, tracos, aprender, repDe };
})();
