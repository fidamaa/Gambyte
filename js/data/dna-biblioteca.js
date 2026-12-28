/* ==============================================================
   Mapa DNA → Biblioteca → exercícios (muitos para muitos).

   Cada diagnóstico do DNA (js/modules/dna-treino.js) aponta para os guias
   que ensinam a resolver e para os exercícios que treinam. As chaves são
   os identificadores internos do treino:
     causa          pecas, troca, golpe, rei, perdido, abrigo, conversao,
                    abertura, plano, tecnica (DNATreino.chaveVaz)
     causa.subtipo  o detalhe de cada causa (pecas.moveu, golpe.garfo...)
     ctx.<k>        os contextos de "Quando acontece" (pouco, ganha,
                    final, abertura)
   Cada entrada separa três coisas, e o DNA nunca afirma a causa:
     observado   o que o tabuleiro mostra (fato, medido pelo motor)
     causas      causas prováveis (hipóteses; só o jogador sabe o que pensou)
     habilidade  a habilidade que corrige
   ler: guias em ordem ("slug" ou "slug#secao"); o 1º é o do botão
        "Aprender a corrigir esse problema".
   treinar: temas de puzzle (/puzzles?tema=), "posicoes" (Suas posições,
        com o ponto do DNA) e "aberturas" (/aberturas).
   DNABiblioteca.EXTRA: o que cada causa tem além de puzzles e guia: o minijogo
   ou a partida comentada (o cartão do pior problema, js/pages/dna-visao.js).
   O subtipo soma o que tem de próprio ao da causa (vem primeiro).
   Usado pelo DNA (js/pages/dna-plano.js) e pelo build da Biblioteca
   (tools/build.mjs, o bloco "Pratique" no fim de cada guia).
   ============================================================== */
const DNABiblioteca = (() => {
  const TEMAS = { mate: 'Mate', garfo: 'Garfo', cravada: 'Cravada', espeto: 'Espeto', descoberto: 'Ataque descoberto', pecasolta: 'Peça solta', desvio: 'Desvio', sacrificio: 'Sacrifício', promocao: 'Promoção', final: 'Finais', abertura: 'Abertura' };
  const D = {
    pecas: {
      observado: 'Uma peça ou um peão seu ficou sem defesa e o adversário capturou.',
      causas: ['Não conferir, antes de soltar a peça, o que fica atacado depois do lance.', 'Olhar só o próprio plano e não a resposta do adversário.', 'Pressa, quando o relógio aperta.'],
      habilidade: 'Conferir a segurança das peças antes de cada lance.',
      ler: ['pecas-indefesas', 'lances-candidatos#verificar', 'valor-das-pecas#contando'],
      treinar: ['posicoes', 'pecasolta'],
    },
    'pecas.moveu': { observado: 'Você levou uma peça para uma casa atacada, sem defesa suficiente.', ler: ['pecas-indefesas#checklist'] },
    'pecas.defesa': { observado: 'O lance tirou a defesa de outra peça sua, que ficou solta.', causas: ['A peça que se mexeu tinha uma tarefa de defesa que passou despercebida.'], ler: ['desvio-e-sobrecarga#sobrecarga'] },
    'pecas.ameaca': { observado: 'Uma peça sua já estava atacada e o lance não resolveu.', causas: ['Não perguntar o que o último lance do adversário ameaça.'], ler: ['lances-candidatos#ameaca'] },
    'pecas.peao': { observado: 'Um peão ficou sem defesa e caiu.', ler: ['pecas-indefesas#checklist'] },

    troca: {
      observado: 'Você capturou e, depois das recapturas, ficou com menos material.',
      causas: ['Contar mal quantas peças atacam e defendem a casa.', 'Esquecer a ordem das capturas: quem vale menos captura primeiro.'],
      habilidade: 'Contar atacantes e defensores e comparar o valor das peças antes de trocar.',
      ler: ['valor-das-pecas#contando', 'valor-das-pecas#peca-certa', 'pecas-indefesas'],
      treinar: ['posicoes', 'pecasolta'],
    },
    'troca.peca-errada': { observado: 'A captura era boa, mas com a outra peça.', ler: ['valor-das-pecas#peca-certa'] },

    golpe: {
      observado: 'Depois do seu lance, o adversário tinha um golpe tático e ganhou material.',
      causas: ['Não procurar os xeques, capturas e ameaças do adversário antes de jogar.', 'Deixar peças soltas ou alinhadas com o rei e a dama.'],
      habilidade: 'Prever a resposta do adversário: os lances forçantes dele vêm antes do seu plano.',
      ler: ['lances-candidatos#antecipar', 'garfo', 'cravada-e-espeto', 'ataque-descoberto', 'desvio-e-sobrecarga'],
      treinar: ['posicoes', 'garfo', 'cravada', 'descoberto'],
    },
    'golpe.garfo': { observado: 'O adversário deu um garfo: atacou duas peças suas de uma vez.', ler: ['garfo#como-nao-cair'], treinar: ['garfo'] },
    'golpe.cravada': { observado: 'O adversário cravou uma peça sua na frente de outra mais valiosa.', ler: ['cravada-e-espeto#saindo-da-cravada'], treinar: ['cravada'] },
    'golpe.espeto': { observado: 'O adversário atacou uma peça valiosa e, atrás dela, havia outra sua.', ler: ['cravada-e-espeto#espeto'], treinar: ['espeto'] },
    'golpe.descoberto': { observado: 'Uma peça do adversário saiu da frente e outra passou a atacar.', ler: ['ataque-descoberto#como-defender'], treinar: ['descoberto'] },
    'golpe.combinacao': { observado: 'O adversário tinha uma combinação de alguns lances que ganha material.', ler: ['desvio-e-sobrecarga', 'lances-candidatos#calcular'], treinar: ['desvio', 'sacrificio'] },

    rei: {
      observado: 'O seu rei sofreu mate ou um ataque com xeques seguidos.',
      causas: ['Peças do adversário perto do rei sem que os xeques dele fossem conferidos.', 'Rei sem abrigo: peões do roque avançados ou roque adiado.'],
      habilidade: 'Ver os xeques do adversário e manter o rei abrigado.',
      ler: ['seguranca-do-rei', 'padroes-de-mate', 'defender-posicoes-piores'],
      treinar: ['posicoes', 'mate'],
    },
    'rei.mate': { observado: 'O lance permitiu um mate.', ler: ['padroes-de-mate', 'seguranca-do-rei#ameacas'] },
    'rei.ataque': { observado: 'O lance expôs o rei a xeques seguidos.', ler: ['seguranca-do-rei#ameacas', 'defender-posicoes-piores#trocas'] },

    perdido: {
      observado: 'Você tinha um golpe que ganhava material ou dava mate e jogou outro lance.',
      causas: ['Não procurar primeiro os próprios xeques, capturas e ameaças.', 'Descartar um lance forçante cedo demais, sem calcular.'],
      habilidade: 'Procurar os lances forçantes a cada lance e calcular antes de descartar.',
      ler: ['lances-candidatos', 'garfo', 'desvio-e-sobrecarga', 'padroes-de-mate'],
      treinar: ['posicoes', 'garfo', 'mate', 'desvio'],
    },
    'perdido.mate': { observado: 'Havia um mate e ele passou.', ler: ['padroes-de-mate'], treinar: ['mate'] },
    'perdido.garfo': { observado: 'Havia um garfo seu e ele passou.', ler: ['garfo'], treinar: ['garfo'] },
    'perdido.solta': { observado: 'O adversário deixou uma peça solta e você não capturou.', ler: ['pecas-indefesas#do-outro-lado'], treinar: ['pecasolta'] },
    'perdido.promocao': { observado: 'Havia uma promoção e ela passou.', ler: ['finais-de-rei-e-peao', 'estrutura-de-peoes#peao-passado'], treinar: ['promocao'] },
    'perdido.ganho': { observado: 'Havia um lance que ganhava material e ele passou.', ler: ['lances-candidatos#forcantes'], treinar: ['desvio', 'sacrificio'] },
    'perdido.forcante': { observado: 'O melhor lance era forçante (xeque ou captura) e você jogou um lance calmo.', ler: ['lances-candidatos#forcantes'] },

    abrigo: {
      observado: 'O rei ficou sem abrigo: roque adiado ou um peão do roque mexido sem necessidade.',
      causas: ['Adiar o roque para fazer outros lances.', 'Avançar peões na frente do rei para atacar ou espantar peças.'],
      habilidade: 'Manter o rei abrigado: roque cedo e peões do roque só com motivo.',
      ler: ['seguranca-do-rei', 'principios-de-abertura#erros-de-tempo'],
      treinar: ['posicoes', 'mate'],
    },
    'abrigo.roque': { observado: 'O melhor lance era rocar, e o roque ficou para depois.', ler: ['seguranca-do-rei#roque'] },
    'abrigo.peoes-rei': { observado: 'Um peão na frente do rei rocado andou e abriu casas para o adversário.', ler: ['seguranca-do-rei#peoes'] },

    conversao: {
      observado: 'Com a partida ganha (vantagem de 2 peões ou mais), um lance deixou a vantagem cair.',
      causas: ['Relaxar quando a partida parece decidida.', 'Ignorar o contra-jogo do adversário.', 'Manter peças demais no tabuleiro em vez de simplificar.'],
      habilidade: 'Converter a vantagem: simplificar, cortar o contra-jogo e seguir conferindo as ameaças.',
      ler: ['converter-vantagem', 'valor-das-pecas#quando-trocar', 'finais-de-rei-e-peao'],
      treinar: ['posicoes', 'final'],
    },

    abertura: {
      observado: 'Nos primeiros lances, um lance sem perda de material piorou a posição.',
      causas: ['Mexer a mesma peça mais de uma vez ou sair cedo com a dama.', 'Deixar peças em casa e adiar o roque.', 'Gastar lances com peões de flanco.'],
      habilidade: 'Aplicar os princípios de abertura: centro, desenvolvimento e roque.',
      ler: ['principios-de-abertura', 'seguranca-do-rei#roque'],
      treinar: ['aberturas', 'abertura', 'posicoes'],
    },
    'abertura.dama': { observado: 'A dama saiu cedo e virou alvo.', ler: ['principios-de-abertura#erros-de-tempo'] },
    'abertura.desenvolver': { observado: 'Uma peça ficou em casa quando o melhor era desenvolvê-la.', ler: ['principios-de-abertura#os-tres-objetivos'] },
    'abertura.peao-flanco': { observado: 'Um lance de peão de flanco gastou tempo na abertura.', ler: ['principios-de-abertura#erros-de-tempo'] },

    plano: {
      observado: 'No meio-jogo, um lance sem perda de material piorou a posição.',
      causas: ['Jogar sem um plano: mexer peças sem saber para quê.', 'Ignorar a pior peça e as casas fracas.', 'Mexer em peões sem pensar na estrutura.'],
      habilidade: 'Escolher um plano a partir da posição: pior peça, colunas abertas, casas fracas e estrutura de peões.',
      ler: ['plano-no-meio-jogo', 'estrutura-de-peoes#plano', 'lances-candidatos'],
      treinar: ['posicoes'],
    },

    tecnica: {
      observado: 'No final, um lance sem perda de material piorou a posição.',
      causas: ['Deixar o rei parado no final.', 'Segurar um peão passado que devia andar.', 'Não contar os lances de uma corrida de peões.'],
      habilidade: 'Técnica de final: rei ativo, peão passado e contagem de lances.',
      ler: ['finais-de-rei-e-peao', 'finais-de-torre#principios', 'converter-vantagem#final'],
      treinar: ['final', 'promocao', 'posicoes'],
    },
    'tecnica.rei-ativo': { observado: 'No final, o melhor lance era do rei e ele ficou parado.', ler: ['finais-de-rei-e-peao#oposicao'] },
    'tecnica.peao-passado': { observado: 'No final, o peão passado tinha que andar.', ler: ['estrutura-de-peoes#peao-passado', 'finais-de-rei-e-peao#regra-do-quadrado'], treinar: ['promocao'] },

    // Contextos ("Quando acontece"): aparecem junto do ponto quando o DNA mede
    'ctx.pouco': { observado: 'Você erra bem mais por lance com pouco tempo no relógio.', habilidade: 'Distribuir o tempo e decidir rápido nas posições simples.', ler: ['gestao-do-tempo'], treinar: [] },
    'ctx.ganha': { observado: 'Você erra bem mais por lance com a partida ganha.', habilidade: 'Converter a vantagem.', ler: ['converter-vantagem'], treinar: ['final'] },
    'ctx.final': { observado: 'Você erra bem mais por lance no final.', habilidade: 'Técnica de final.', ler: ['finais-de-rei-e-peao', 'finais-de-torre'], treinar: ['final'] },
    'ctx.abertura': { observado: 'Você erra bem mais por lance na abertura.', habilidade: 'Princípios de abertura e repertório.', ler: ['principios-de-abertura'], treinar: ['aberturas', 'abertura'] },
  };

  const RADAR = ['/radar', 'Radar de perigo', 'Minijogo'], SEGURO = ['/seguro', 'Lance seguro?', 'Minijogo'];
  const OPERA = ['/aprender/partida-da-opera', 'Ver partida', 'Partida da Ópera'], IMORTAL = ['/aprender/partida-imortal', 'Ver partida', 'Partida Imortal'];
  const EXTRA = { pecas: RADAR, troca: SEGURO, golpe: SEGURO, rei: IMORTAL, perdido: IMORTAL, abrigo: OPERA, abertura: OPERA };

  // Títulos curtos dos guias (o build confere que todo slug existe)
  const GUIAS = {
    'pecas-indefesas': 'Peças indefesas', 'valor-das-pecas': 'Valor das peças e trocas', 'lances-candidatos': 'Lances candidatos e cálculo',
    'garfo': 'Garfo', 'cravada-e-espeto': 'Cravada e espeto', 'ataque-descoberto': 'Ataque descoberto', 'desvio-e-sobrecarga': 'Desvio e sobrecarga',
    'padroes-de-mate': 'Padrões de mate', 'seguranca-do-rei': 'Segurança do rei', 'defender-posicoes-piores': 'Defender posições piores',
    'converter-vantagem': 'Converter a vantagem', 'principios-de-abertura': 'Princípios de abertura', 'plano-no-meio-jogo': 'Plano no meio-jogo',
    'estrutura-de-peoes': 'Estrutura de peões', 'finais-de-rei-e-peao': 'Finais de rei e peão', 'finais-de-torre': 'Finais de torre',
    'gestao-do-tempo': 'Gestão do tempo',
  };

  /* Abertura do DNA (PlayerDNA.partidasDe, campo minha) → treino de /aberturas
     (id em tools/aberturas.mjs) e guia. O guia é o do próprio treino (campo guia
     de aberturas.mjs, que o build copia para GuiasDicas.ab); o 2º item só entra
     quando o guia certo é outro ou é uma seção. Sem entrada = sem material próprio. */
  const ABERTURAS = {
    w: {
      'Espanhola': ['espanhola'], 'Italiana': ['italiana'], 'Escocesa': ['escocesa'], 'Ponziani': ['ponziani'],
      'Quatro Cavalos': ['quatro-cavalos'], 'Vienense': ['vienense'], 'Abertura do Bispo': ['abertura-do-bispo'],
      'Abertura do Centro': ['gambito-dinamarques'], 'Gambito do Rei': ['gambito-do-rei'],
      'Siciliana Aberta': ['contra-a-siciliana'], 'Siciliana Alapin': ['contra-a-siciliana'],
      'Siciliana Fechada': ['contra-a-siciliana'], 'Siciliana Grand Prix': ['contra-a-siciliana'],
      'Anti-Siciliana': ['contra-a-siciliana'], 'Sistema Londres': ['londres'], 'Gambito da Dama': ['gambito-da-dama'],
      'Trompowsky': ['trompowsky'], 'Sistema Colle': ['trompowsky'], 'Gambito Blackmar-Diemer': ['blackmar-diemer'], 'Inglesa': ['inglesa'], 'Réti': ['reti'],
    },
    b: {
      'Defesa Siciliana': ['siciliana'], 'Defesa Caro-Kann': ['caro-kann'], 'Defesa Francesa': ['francesa'], 'Defesa Escandinava': ['escandinava'],
      'Defesa Pirc': ['pirc'], 'Defesa Moderna': ['pirc'], 'Defesa Alekhine': ['alekhine'], 'Defesa Petrov': ['petrov'], 'Defesa Philidor': ['philidor'],
      'Abertura Italiana': ['dois-cavalos', 'abertura-italiana#dois-cavalos'], 'Abertura Espanhola': ['espanhola-pretas', 'abertura-espanhola'],
      'Defesa Índia do Rei': ['india-do-rei'], 'Defesa Nimzo-Índia': ['nimzo'], 'Defesa Índia da Dama': ['india-da-dama'], 'Defesa Bogo-Índia': ['india-da-dama'],
      'Defesa Grünfeld': ['grunfeld'], 'Defesa Eslava': ['semi-eslava', 'gambito-da-dama#eslava'], 'Defesa Semi-Eslava': ['semi-eslava'], 'Defesa Tarrasch': ['tarrasch'],
      'Gambito da Dama': ['', 'gambito-da-dama'], 'Gambito da Dama Recusado': ['', 'gambito-da-dama#recusado'], 'Gambito da Dama Aceito': ['', 'gambito-da-dama#aceito'],
      'Defesa Holandesa': ['holandesa'], 'Defesa Benoni': ['benoni'], 'Gambito Benko': ['benoni'], 'Gambito Benko Aceito': ['benoni'],
      'Abertura Inglesa': ['contra-a-inglesa'], 'Sistema Londres': ['', 'sistema-londres#criticas'],
    },
  };

  // O diagnóstico completo de uma causa (com o subtipo mais comum, se houver)
  function de(k, sub) {
    const base = D[k] || D.plano, s = (sub && D[k + '.' + sub]) || {};
    const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
    const porGuia1 = a => a.filter((x, i) => a.findIndex(y => y.split('#')[0] === x.split('#')[0]) === i); // um link por guia
    return {
      k, sub: sub || '',
      observado: s.observado || base.observado,
      causas: uniq((s.causas || []).concat(base.causas || [])).slice(0, 3),
      habilidade: s.habilidade || base.habilidade,
      ler: porGuia1((s.ler || []).concat(base.ler || [])),
      treinar: uniq((s.treinar || []).concat(base.treinar || [])),
    };
  }
  // Os diagnósticos que levam a um guia (o caminho de volta)
  function porGuia(slug) {
    return Object.keys(D).filter(k => (D[k].ler || []).some(l => l.split('#')[0] === slug));
  }
  // Os exercícios de um guia: a união dos diagnósticos que levam a ele
  function treinoDoGuia(slug) {
    const out = [];
    porGuia(slug).forEach(k => (de(k.split('.')[0], k.split('.')[1]).treinar || []).forEach(t => { if (!out.includes(t)) out.push(t); }));
    return out;
  }
  const titulo = slug => GUIAS[slug.split('#')[0]] || slug;
  const url = l => { const [s, h] = l.split('#'); return '/aprender/' + s + (h ? '#' + h : ''); };
  return { D, EXTRA, TEMAS, GUIAS, ABERTURAS, de, porGuia, treinoDoGuia, titulo, url };
})();
if (typeof module !== 'undefined') module.exports = DNABiblioteca;
