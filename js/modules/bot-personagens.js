/* ==============================================================
   MODULE: bot-personagens.js
   Avatar e falas do bot do "Jogar contra o bot". LISTA guardaria bots com
   personalidade (nome, nível, estilo para BotEngine, falas); hoje vazia.
   ============================================================== */
const BotPersonagens = (() => {
  // Os personagens saíram a pedido do dono (2026-12-04): só o nível.
  // Partidas antigas com personagem aparecem como o bot do nível.
  const LISTA = [];

  // Bot "só o nível" (sem personalidade): fala pouco.
  const GENERICO = {
    inicio: ['Boa partida!'], xeque: ['Xeque!'], captura: [], perdePeca: [], ganhando: [], perdendo: [],
    vitoria: ['Boa partida! Quer analisar?'], derrota: ['Parabéns, bem jogado!'], empate: ['Empate. Boa partida!'],
    desiste: ['Desisto. Parabéns!']
  };

  const porId = id => LISTA.find(b => b.id === id) || null;
  function fala(bot, evento) {
    const l = ((bot && bot.falas) || GENERICO)[evento] || [];
    return l.length ? l[Math.floor(Math.random() * l.length)] : null;
  }
  // Avatar: círculo com a inicial na cor do bot (o Máximo usa a logo).
  function avatar(bot, classe = '') {
    if (!bot || bot.logo) return `<span class="jg-av jg-av-bot ${classe}" aria-hidden="true"><img src="logo.png?v=3" alt="" width="26" height="26"></span>`;
    const ini = bot.nome.replace(/^(Dona|Seu|Prof\.|Mestre)\s+/, '').charAt(0);
    return `<span class="jg-av jg-av-pers ${classe}" aria-hidden="true" style="--c1:${bot.cor[0]};--c2:${bot.cor[1]}">${ini}</span>`;
  }

  return { LISTA, porId, fala, avatar };
})();
