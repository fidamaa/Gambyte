/* ==============================================================
   MODULE: bot-personagens.js
   Avatar e falas do bot do "Jogar contra o bot". LISTA guardaria bots com
   personalidade (nome, nível, estilo para BotEngine, falas); hoje vazia.
   ============================================================== */
const BotPersonagens = (() => {
  // Os personagens saíram a pedido do dono (2026-12-04): só o nível.
  // Partidas antigas com personagem aparecem como o bot do nível.
  const LISTA = [];

  // Falas por estilo do bot (pedido do dono, 2026-12-17). Uma linha cada,
  // curtas para caber no balão do celular; nunca dizem qual lance jogar.
  // captura/perdePeca: o bot ganhou/perdeu peça; xeque: o bot deu;
  // levaXeque: o jogador deu; bomLance/gafeJogador: lance do jogador;
  // vitoria/derrota: do ponto de vista do bot. {ab} = nome da abertura.
  const NORMAL = {
    inicio: ['Boa partida!', 'Vamos lá. Boa sorte!', 'Pronto para jogar. Divirta-se!'],
    captura: ['Essa peça agora é minha.', 'Obrigado pela peça!', 'Vou ficar com essa.'],
    perdePeca: ['Boa captura!', 'Ai, essa doeu.', 'Bem visto.'],
    xeque: ['Xeque!', 'Xeque. Cuidado com o rei.'],
    levaXeque: ['Opa, meu rei está em xeque.', 'Xeque em mim? Vou sair dessa.'],
    bomLance: ['Bom lance!', 'Gostei desse lance.', 'Lance firme.'],
    gafeJogador: ['Esse lance me ajudou.', 'Acho que isso foi bom para mim.'],
    ganhando: ['A partida está ficando boa para mim.', 'Acho que estou na frente.'],
    perdendo: ['Você está jogando bem!', 'Estou em apuros.'],
    vitoria: ['Boa partida! Quer analisar?', 'Ganhei essa. Revanche?'],
    derrota: ['Parabéns, bem jogado!', 'Você mereceu. Boa partida!'],
    empate: ['Empate. Boa partida!', 'Ninguém venceu hoje. Bom jogo!'],
    desiste: ['Desisto. Parabéns!']
  };
  const ESTILOS = {
    '': NORMAL,
    agressivo: {
      inicio: ['Prepare o rei, eu vou atacar.', 'Hoje eu vim para atacar.', 'Espero que você saiba defender.'],
      captura: ['Uma a menos para você!', 'Peguei! Quem é a próxima?', 'Essa foi fácil.'],
      perdePeca: ['Pode levar. Eu sigo atacando.', 'Tudo bem, ainda tenho fôlego.', 'Ganhou essa, mas não a partida.'],
      xeque: ['Xeque! Vai correr para onde?', 'Xeque! Seu rei não tem sossego.', 'Xeque! E não acabou.'],
      levaXeque: ['Um xequezinho não me assusta.', 'Xeque? Só me deu mais vontade.'],
      bomLance: ['Hm, você se defende bem.', 'Não esperava essa. Respeito.'],
      gafeJogador: ['Ah, isso eu não vou perdoar.', 'Erro seu, alegria minha.'],
      ganhando: ['Sinto cheiro de mate no ar.', 'Seu rei está ficando sozinho.'],
      perdendo: ['Ainda tenho ataque. Não relaxa.', 'O ataque não para por isso.'],
      vitoria: ['Avisei que ia atacar!', 'O ataque venceu. Revanche?'],
      derrota: ['Você aguentou o ataque. Parabéns!', 'Bem defendido. Da próxima eu pego.'],
      empate: ['Empate? Da próxima eu ataco mais.'],
      desiste: ['Desisto. Mas eu volto atacando!']
    },
    solido: {
      inicio: ['Com calma, sem pressa.', 'Vamos jogar com cuidado.', 'Paciência vence partidas.'],
      captura: ['Uma peça a mais, com calma.', 'Material é material.', 'Devagar e sempre.'],
      perdePeca: ['Tudo bem. Vou me reorganizar.', 'Perdi essa. Sigo firme.', 'Calma, ainda está tudo de pé.'],
      xeque: ['Xeque, com tranquilidade.', 'Xeque. Sem pressa.'],
      levaXeque: ['Xeque. Nada que a calma não resolva.', 'Vou proteger meu rei.'],
      bomLance: ['Lance bem pensado.', 'Muito sólido, gostei.'],
      gafeJogador: ['Pressa demais, talvez?', 'Com calma se erra menos.'],
      ganhando: ['Aos poucos, a posição melhora.', 'Tudo sob controle.'],
      perdendo: ['Vou resistir com paciência.', 'Está difícil, mas sigo firme.'],
      vitoria: ['A paciência venceu hoje. Boa partida!'],
      derrota: ['Bem jogado. Você foi mais preciso.'],
      empate: ['Empate justo. Boa partida.'],
      desiste: ['Desisto com respeito. Parabéns!']
    },
    gambitista: Object.assign({}, NORMAL, {
      inicio: ['Um peão a menos? Vale pela iniciativa.', 'Vamos movimentar esses peões.'],
      captura: ['Aceitou o gambito? Agora sofra.', 'Peça a mais, e o ataque continua.'],
      perdePeca: ['Tudo bem, a iniciativa é minha.', 'Dei material, não a vontade de atacar.'],
      ganhando: ['A iniciativa deu resultado.'], perdendo: ['O gambito não saiu como eu queria.']
    }),
    trocador: Object.assign({}, NORMAL, {
      inicio: ['Prepare-se para muitas trocas.', 'Vou simplificar a partida.'],
      captura: ['Troca feita. A partida fica mais simples.', 'Menos peças, menos riscos.'],
      perdePeca: ['Uma troca a menos para mim.'],
      ganhando: ['Simplificando, o final me favorece.'], perdendo: ['Vou trocar tudo e buscar o empate.']
    }),
    tatico: Object.assign({}, NORMAL, {
      inicio: ['Vou procurar tática em cada lance.', 'Fique atento: aqui tem jogada escondida.'],
      xeque: ['Xeque! Tem mais por vir.', 'Xeque tático, com um motivo.'],
      captura: ['A tática funcionou.', 'Captura calculada.'],
      ganhando: ['A tática está do meu lado.'], perdendo: ['Procurando uma tática para virar...']
    }),
    abertura: Object.assign({}, NORMAL, {
      inicio: ['Vamos treinar: {ab}.', 'Hoje é dia de {ab}.', 'Treino de abertura: {ab}.'],
      livro: ['Ainda na teoria: {ab}.', 'Lance de livro.', 'Até aqui, tudo como manda a teoria.'],
      foraDoLivro: ['Saímos da teoria. Agora é por conta própria.', 'A linha de livro acaba aqui. Agora é jogar.'],
      vitoria: ['Bom treino de {ab}! Revanche?', 'Ganhei, mas o treino valeu.'],
      derrota: ['Você jogou bem a {ab}!', 'Parabéns! Treino bem feito.'],
      empate: ['Empate. Bom treino de abertura!']
    })
  };

  const porId = id => LISTA.find(b => b.id === id) || null;
  // `usadas` (Set, opcional): frases já ditas na partida. Nenhuma se repete;
  // acabou a lista daquele momento, o bot fica quieto.
  function fala(bot, evento, estilo, usadas) {
    const l = ((bot && bot.falas) || ESTILOS[estilo || ''] || NORMAL)[evento] || [];
    const de = usadas ? l.filter(t => !usadas.has(t)) : l;
    const t = de.length ? de[Math.floor(Math.random() * de.length)] : null;
    if (t && usadas) usadas.add(t);
    return t;
  }
  // Avatar: círculo com a inicial na cor do bot (o Máximo usa a logo).
  function avatar(bot, classe = '') {
    if (!bot || bot.logo) return `<span class="jg-av jg-av-bot ${classe}" aria-hidden="true"><img src="logo.png?v=6" alt="" width="26" height="26"></span>`;
    const ini = bot.nome.replace(/^(Dona|Seu|Prof\.|Mestre)\s+/, '').charAt(0);
    return `<span class="jg-av jg-av-pers ${classe}" aria-hidden="true" style="--c1:${bot.cor[0]};--c2:${bot.cor[1]}">${ini}</span>`;
  }

  return { LISTA, porId, fala, avatar };
})();
