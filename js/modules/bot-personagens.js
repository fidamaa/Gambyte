/* ==============================================================
   MODULE: bot-personagens.js
   Os bots com personalidade do "Jogar contra o bot": nome, nível, jeito
   de jogar (estilo, usado por BotEngine até 1300) e o que cada um fala
   durante a partida.

   estilo: multiplica o peso dos lances de cada tipo no sorteio do bot
   (captura, troca, xeque, ataque = avançar no campo do adversário, recuo,
   roque, peao, dama). 1 = neutro.
   ============================================================== */
const BotPersonagens = (() => {
  const LISTA = [
    {
      id: 'tico', nome: 'Tico', nivel: 250, cor: ['#ffb86b', '#e0703a'],
      bio: 'Aprendeu ontem como o cavalo anda. Distraído: empurra peão à toa e nem sempre vê a peça que você deixa solta.',
      estilo: { peao: 1.8, captura: .6, dama: 1.2 },
      falas: {
        inicio: ['Oi! Já sei mexer todas as peças. Acho.', 'Bora! Eu fico com as peças bonitas.'],
        xeque: ['Xeque! Isso é bom, né?', 'Olha, xeque!'],
        captura: ['Peguei uma!', 'Opa, essa era sua?'],
        perdePeca: ['Ei! Eu ia usar essa!', 'Nem vi que estava atacada…'],
        ganhando: ['Tô ganhando? Tô ganhando!'],
        perdendo: ['Hmm… tem como voltar?', 'Você joga sempre assim?'],
        vitoria: ['Ganhei! Vou contar pra todo mundo!'],
        derrota: ['Boa! Me ensina depois?'],
        empate: ['Empate é tipo meio ganhar, né?'],
        desiste: ['Tá bom, você venceu. Vou estudar!']
      }
    },
    {
      id: 'neide', nome: 'Dona Neide', nivel: 500, cor: ['#f6a6c8', '#c0588a'],
      bio: 'Joga no clube do bairro desde sempre. Roca cedo, gosta de trocar peças e não tem pressa nenhuma.',
      estilo: { roque: 3, troca: 1.8, recuo: 1.4, ataque: .7, xeque: .8 },
      falas: {
        inicio: ['Vamos com calma, querido. Quer um cafezinho?', 'Boa partida! Sem pressa, viu?'],
        xeque: ['Xeque, meu bem.', 'Cuidado com o rei!'],
        captura: ['Troquinha boa.', 'Essa eu vou guardar.'],
        perdePeca: ['Ai, minha nossa!', 'Esses jovens são rápidos…'],
        ganhando: ['Devagar se vai ao longe.'],
        perdendo: ['Hoje você está inspirado!'],
        vitoria: ['Experiência conta, querido!'],
        derrota: ['Muito bem! Vou contar pras meninas do clube.'],
        empate: ['Empate, que coisa boa. Ninguém fica triste.'],
        desiste: ['Já deu pra mim. Parabéns, querido!']
      }
    },
    {
      id: 'bruno', nome: 'Bruno Trovão', nivel: 700, cor: ['#ff7a7a', '#c22d4b'],
      bio: 'Ataca sem pensar duas vezes: dama na rua desde cedo, xeque sempre que dá e peão para cima do seu rei.',
      estilo: { xeque: 2.2, ataque: 1.9, dama: 1.8, captura: 1.3, recuo: .55, roque: .7 },
      falas: {
        inicio: ['Defesa é para quem tem medo!', 'Prepare o seu rei.'],
        xeque: ['XEQUE!', 'Corre, rei!', 'Mais um xeque!'],
        captura: ['Pá! Tomei!', 'Essa foi para a conta.'],
        perdePeca: ['Era sacrifício. Claro que era.', 'Calculado. Mais ou menos.'],
        ganhando: ['O ataque não para!'],
        perdendo: ['Ainda tenho ataque… acho.'],
        vitoria: ['Ataque sempre vence!'],
        derrota: ['Revanche. Agora!'],
        empate: ['Empate? Eu queria sangue.'],
        desiste: ['Tá, tá. Você defendeu bem. Revanche?']
      }
    },
    {
      id: 'lia', nome: 'Lia', nivel: 900, cor: ['#9ad7ff', '#3b82c4'],
      bio: 'Estudante do clube da escola. Joga certinho, desenvolve as peças, mas às vezes se distrai no meio da partida.',
      estilo: {},
      falas: {
        inicio: ['Boa partida! Vamos ver se a aula de aberturas valeu.', 'Oi! Boa sorte.'],
        xeque: ['Xeque!', 'Xeque. Pensa bem.'],
        captura: ['Essa estava solta.', 'Obrigada pela peça!'],
        perdePeca: ['Ah, não vi essa.', 'Boa! Não tinha visto.'],
        ganhando: ['Tô gostando da minha posição.'],
        perdendo: ['Você está jogando bem!'],
        vitoria: ['Boa partida! Valeu o treino.'],
        derrota: ['Parabéns! Vou rever essa partida depois.'],
        empate: ['Empate justo. Boa!'],
        desiste: ['Não tem mais o que fazer. Parabéns!']
      }
    },
    {
      id: 'lauro', nome: 'Seu Lauro', nivel: 1100, cor: ['#d9c08a', '#8a6a2c'],
      bio: 'O rei da praça. Empurra os peões, fecha a posição e espera você errar primeiro.',
      estilo: { peao: 1.7, troca: .7, ataque: 1.1, dama: .8 },
      falas: {
        inicio: ['Senta aí, moleque. Vamos ver.', 'Na praça eu ganho de todo mundo.'],
        xeque: ['Xeque, rapaz.', 'Olha o xeque.'],
        captura: ['Na praça isso não passa.', 'Vacilou, perdeu.'],
        perdePeca: ['Hum. Essa foi boa.', 'Tá bom, essa eu dei.'],
        ganhando: ['Peão a peão se ganha a partida.'],
        perdendo: ['Calma que o jogo é longo.'],
        vitoria: ['Volta amanhã que eu te ensino mais.'],
        derrota: ['Joga bem, hein. Volta aqui amanhã.'],
        empate: ['Empate de respeito.'],
        desiste: ['Vou deitar o rei. Bem jogado, rapaz.']
      }
    },
    {
      id: 'marina', nome: 'Marina', nivel: 1300, cor: ['#b69cff', '#6d4ad6'],
      bio: 'Resolve puzzles todo dia. Procura xeques e capturas em todo lance e não perdoa peça solta.',
      estilo: { captura: 1.6, xeque: 1.8, ataque: 1.3 },
      falas: {
        inicio: ['Vamos ver quantas táticas cabem nesta partida.', 'Boa partida! Atenção às peças soltas.'],
        xeque: ['Xeque!', 'Xeque. Tem só uma saída boa.'],
        captura: ['Tática!', 'Peça solta não dura.'],
        perdePeca: ['Boa tática!', 'Uau, essa eu não vi.'],
        ganhando: ['A posição está do meu lado.'],
        perdendo: ['Você calculou bem essa.'],
        vitoria: ['Faz uns puzzles e volta!'],
        derrota: ['Bem jogado! Partida de alto nível.'],
        empate: ['Empate. Ninguém achou o golpe.'],
        desiste: ['Está perdido. Parabéns, bem jogado!']
      }
    },
    {
      id: 'otavio', nome: 'Prof. Otávio', nivel: 1600, cor: ['#7fe0c0', '#1f8f6a'],
      bio: 'Professor de xadrez. Posicional e paciente: melhora as peças devagar e cobra caro cada fraqueza.',
      estilo: {},
      falas: {
        inicio: ['Boa tarde. Lembre-se: primeiro o centro.', 'Vamos à aula prática.'],
        xeque: ['Xeque.', 'Xeque. Observe a diagonal.'],
        captura: ['Peças soltas, partidas perdidas.', 'Material é material.'],
        perdePeca: ['Muito bem visto.', 'Bom. Você está atento.'],
        ganhando: ['A estrutura de peões decide.'],
        perdendo: ['Excelente partida até aqui.'],
        vitoria: ['Reveja a abertura. Está lá a lição.'],
        derrota: ['Parabéns. Nota dez.'],
        empate: ['Empate correto.'],
        desiste: ['Abandono. Partida exemplar, parabéns.']
      }
    },
    {
      id: 'katia', nome: 'Kátia Fênix', nivel: 1900, cor: ['#ffcf5a', '#e07b12'],
      bio: 'Campeã estadual. Agressiva e precisa: abre a posição e parte para cima do seu rei.',
      estilo: {},
      falas: {
        inicio: ['Vamos jogar de verdade.', 'Pronta. E você?'],
        xeque: ['Xeque.', 'Xeque. Cuidado.'],
        captura: ['Obrigada.', 'Essa é minha.'],
        perdePeca: ['Bom lance.', 'Hum, boa.'],
        ganhando: ['Agora é técnica.'],
        perdendo: ['Você está jogando muito.'],
        vitoria: ['Boa partida. Treina e volta.'],
        derrota: ['Impressionante. Parabéns!'],
        empate: ['Empate merecido.'],
        desiste: ['Não tem defesa. Parabéns, você foi melhor.']
      }
    },
    {
      id: 'ramos', nome: 'Mestre Ramos', nivel: 2200, cor: ['#c9d1d9', '#5b6672'],
      bio: 'Mestre veterano. Quase não erra e transforma qualquer pequena vantagem em vitória.',
      estilo: {},
      falas: {
        inicio: ['Boa partida.', 'Que vença o melhor plano.'],
        xeque: ['Xeque.'],
        captura: ['Hum.', 'Obrigado.'],
        perdePeca: ['Interessante.', 'Bem visto.'],
        ganhando: ['A posição fala por si.'],
        perdendo: ['Você joga como mestre.'],
        vitoria: ['Boa luta. Analise a partida com calma.'],
        derrota: ['Parabéns. Poucos chegam aqui.'],
        empate: ['Empate. Bem defendido.'],
        desiste: ['Abandono. Parabéns, partida de mestre.']
      }
    },
    {
      id: 'maximo', nome: 'Gambyte Máximo', nivel: 2600, cor: ['#6ee7b4', '#0f7d57'], logo: true,
      bio: 'O Stockfish sem limite de força. Ganhar é para muito poucos: o objetivo realista é sobreviver.',
      estilo: {},
      falas: {
        inicio: ['Calculando… boa sorte.', 'Iniciando. Boa sorte, humano.'],
        xeque: ['Xeque.'],
        captura: ['Material +1.'],
        perdePeca: ['Inesperado.'],
        ganhando: ['Avaliação: vencendo.'],
        perdendo: ['Erro detectado. No meu cálculo?'],
        vitoria: ['Partida concluída. Analise e volte.'],
        derrota: ['Impossível. Parabéns, de verdade!'],
        empate: ['Empate. Resultado respeitável.'],
        desiste: ['Abandono. Você venceu o motor!']
      }
    }
  ];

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
    if (!bot || bot.logo) return `<span class="jg-av jg-av-bot ${classe}" aria-hidden="true"><img src="logo.png" alt="" width="26" height="26"></span>`;
    const ini = bot.nome.replace(/^(Dona|Seu|Prof\.|Mestre)\s+/, '').charAt(0);
    return `<span class="jg-av jg-av-pers ${classe}" aria-hidden="true" style="--c1:${bot.cor[0]};--c2:${bot.cor[1]}">${ini}</span>`;
  }

  return { LISTA, porId, fala, avatar };
})();
