/* ==============================================================
   MODULE: abertura-pt.js
   Nome da família da abertura em português, só na tela. A base ECO do
   Lichess (eco-data.js) e os dados guardados (DNA, histórico, banco de
   partidas) continuam com o nome original em inglês.
   N tem os nomes de uso corrente no Brasil, os mesmos do Treino de aberturas
   e da Biblioteca. O resto, e as variantes, segue a regra do fim do nome
   ("Van Geet Opening" → "Abertura Van Geet"); nomes próprios ficam como estão.
   ============================================================== */
const AberturaPT = (() => {
  const N = {
    'Sicilian Defense': 'Defesa Siciliana',
    'Ruy Lopez': 'Abertura Espanhola',
    'French Defense': 'Defesa Francesa',
    'Caro-Kann Defense': 'Defesa Caro-Kann',
    'Italian Game': 'Abertura Italiana',
    'Scotch Game': 'Abertura Escocesa',
    'Vienna Game': 'Abertura Vienense',
    "Bishop's Opening": 'Abertura do Bispo',
    'Four Knights Game': 'Abertura dos Quatro Cavalos',
    'Three Knights Opening': 'Abertura dos Três Cavalos',
    'Ponziani Opening': 'Abertura Ponziani',
    'English Opening': 'Abertura Inglesa',
    'Catalan Opening': 'Abertura Catalã',
    'Réti Opening': 'Abertura Réti',
    'Bird Opening': 'Abertura Bird',
    'Polish Opening': 'Abertura Polonesa',
    "Queen's Gambit": 'Gambito da Dama',
    "Queen's Gambit Accepted": 'Gambito da Dama Aceito',
    "Queen's Gambit Declined": 'Gambito da Dama Recusado',
    "King's Gambit": 'Gambito do Rei',
    "King's Gambit Accepted": 'Gambito do Rei Aceito',
    "King's Gambit Declined": 'Gambito do Rei Recusado',
    'Danish Gambit': 'Gambito Dinamarquês',
    'Danish Gambit Accepted': 'Gambito Dinamarquês Aceito',
    'Danish Gambit Declined': 'Gambito Dinamarquês Recusado',
    'Blackmar-Diemer Gambit': 'Gambito Blackmar-Diemer',
    'Blackmar-Diemer Gambit Accepted': 'Gambito Blackmar-Diemer Aceito',
    'Blackmar-Diemer Gambit Declined': 'Gambito Blackmar-Diemer Recusado',
    'Benko Gambit': 'Gambito Benko',
    'Benko Gambit Accepted': 'Gambito Benko Aceito',
    'Benko Gambit Declined': 'Gambito Benko Recusado',
    'Latvian Gambit': 'Gambito Letão',
    'Latvian Gambit Accepted': 'Gambito Letão Aceito',
    'Englund Gambit': 'Gambito Englund',
    'Englund Gambit Declined': 'Gambito Englund Recusado',
    'Center Game': 'Jogo do Centro',
    "King's Indian Defense": 'Defesa Índia do Rei',
    "Queen's Indian Defense": 'Defesa Índia da Dama',
    'Nimzo-Indian Defense': 'Defesa Nimzo-Índia',
    'Bogo-Indian Defense': 'Defesa Bogo-Índia',
    'Old Indian Defense': 'Defesa Índia Antiga',
    'Indian Defense': 'Defesa Índia',
    "King's Indian Attack": 'Ataque Índio do Rei',
    'Slav Defense': 'Defesa Eslava',
    'Semi-Slav Defense': 'Defesa Semi-Eslava',
    'Dutch Defense': 'Defesa Holandesa',
    'Benoni Defense': 'Defesa Benoni',
    'Grünfeld Defense': 'Defesa Grünfeld',
    'Alekhine Defense': 'Defesa Alekhine',
    "Petrov's Defense": 'Defesa Petrov',
    'Scandinavian Defense': 'Defesa Escandinava',
    'Philidor Defense': 'Defesa Philidor',
    'Pirc Defense': 'Defesa Pirc',
    'Modern Defense': 'Defesa Moderna',
    'Tarrasch Defense': 'Defesa Tarrasch',
    'Nimzowitsch Defense': 'Defesa Nimzowitsch',
    'Owen Defense': 'Defesa Owen',
    'London System': 'Sistema Londres',
    'Colle System': 'Sistema Colle',
    'Trompowsky Attack': 'Ataque Trompowsky',
    'Torre Attack': 'Ataque Torre',
    "Queen's Pawn Game": 'Abertura do Peão da Dama',
    "King's Pawn Game": 'Abertura do Peão do Rei',
  };
  // Fim do nome em inglês → [em português, gênero]
  const FIM = { Variation: ['Variante', 0], Defense: ['Defesa', 0], Opening: ['Abertura', 0], Line: ['Linha', 0], Game: ['Jogo', 1], Formation: ['Formação', 0], Trap: ['Armadilha', 0],
    Gambit: ['Gambito', 1], Countergambit: ['Contragambito', 1], Attack: ['Ataque', 1], Counterattack: ['Contra-ataque', 1], System: ['Sistema', 1] };
  // Palavras que não são nome próprio: adjetivo [feminino, masculino] ou complemento
  const ADJ = { Classical: ['Clássica', 'Clássico'], Modern: ['Moderna', 'Moderno'], Symmetrical: ['Simétrica', 'Simétrico'], Closed: ['Fechada', 'Fechado'], Open: ['Aberta', 'Aberto'], Orthodox: ['Ortodoxa', 'Ortodoxo'],
    English: ['Inglesa', 'Inglês'], Spanish: ['Espanhola', 'Espanhol'], Sicilian: ['Siciliana', 'Siciliano'], Scandinavian: ['Escandinava', 'Escandinavo'], French: ['Francesa', 'Francês'], Dutch: ['Holandesa', 'Holandês'], Czech: ['Tcheca', 'Tcheco'], Polish: ['Polonesa', 'Polonês'], Hungarian: ['Húngara', 'Húngaro'], Portuguese: ['Portuguesa', 'Português'], Russian: ['Russa', 'Russo'], Scotch: ['Escocesa', 'Escocês'], Italian: ['Italiana', 'Italiano'], Danish: ['Dinamarquesa', 'Dinamarquês'], Yugoslav: ['Iugoslava', 'Iugoslavo'], Berlin: ['Berlinesa', 'Berlinês'], Vienna: ['Vienense', 'Vienense'], Swedish: ['Sueca', 'Sueco'], German: ['Alemã', 'Alemão'], American: ['Americana', 'Americano'], Accelerated: ['Acelerada', 'Acelerado'], Delayed: ['Adiada', 'Adiado'], Normal: ['Normal', 'Normal'], Central: ['Central', 'Central'], Old: ['Antiga', 'Antigo'], Quiet: ['Tranquila', 'Tranquilo'], Double: ['Dupla', 'Duplo'], Norwegian: ['Norueguesa', 'Norueguês'], Mexican: ['Mexicana', 'Mexicano'], Australian: ['Australiana', 'Australiano'], Irish: ['Irlandesa', 'Irlandês'], Basque: ['Basca', 'Basco'], 'Semi-Slav': ['Semi-Eslava', 'Semi-Eslavo'], 'Modern Main': ['Principal Moderna', 'Principal Moderno'], 'Classical Main': ['Principal Clássica', 'Principal Clássico'], Improved: ['Melhorada', 'Melhorado'], Mainline: ['Principal', 'Principal'], Main: ['Principal', 'Principal'] };
  const COMP = { Exchange: 'das Trocas', Advance: 'do Avanço', Fianchetto: 'do Fianqueto', Dragon: 'do Dragão', 'Two Knights': 'dos Dois Cavalos', 'Three Knights': 'dos Três Cavalos', 'Four Knights': 'dos Quatro Cavalos', 'Four Pawns': 'dos Quatro Peões', 'Three Pawns': 'dos Três Peões', "King's Knight": 'do Cavalo do Rei', "Queen's Knight": 'do Cavalo da Dama', "King's Pawn": 'do Peão do Rei', "Queen's Pawn": 'do Peão da Dama', "Bishop's": 'do Bispo', "Knight's": 'do Cavalo', "King's": 'do Rei', "Queen's": 'da Dama', Center: 'do Centro', Pawn: 'do Peão', Knight: 'do Cavalo', Bishop: 'do Bispo', Queen: 'da Dama', King: 'do Rei', Rook: 'da Torre', Retreat: 'do Recuo', 'Poisoned Pawn': 'do Peão Envenenado', 'Early Queen': 'da Dama Cedo', Elephant: 'do Elefante', Lion: 'do Leão', Hedgehog: 'do Ouriço', Wing: 'da Ala', "King's Indian": 'Índia do Rei', "Queen's Indian": 'Índia da Dama', 'Old Indian': 'Índia Antiga', 'East Indian': 'Índia do Leste', "King's English": 'Inglesa do Rei' };
  const INTEIRO = { 'Modern Variations': 'Variantes Modernas', 'Modern Steinitz Defense': 'Defesa Steinitz Moderna', 'Neo-Catalan Declined': 'Neocatalã Recusada', 'Botvinnik System Reversed': 'Sistema Botvinnik Invertido', 'Old Benoni': 'Benoni Antiga',
    'Delayed Exchange Variation': 'Variante das Trocas Adiada', 'Modern Exchange Variation': 'Variante das Trocas Moderna', 'Semi-Classical Variation': 'Variante Semiclássica', 'Neo-Modern Variation': 'Variante Neomoderna', 'Reversed Closed Sicilian': 'Siciliana Fechada Invertida', 'Modern Bishop\'s Opening': 'Abertura do Bispo Moderna', "Wayward Queen Attack": 'Ataque da Dama Precoce', Classical: 'Clássica', 'Three Knights': 'Três Cavalos', 'Two Knights': 'Dois Cavalos',
    'Main Line': 'Linha principal', Closed: 'Fechada', Open: 'Aberta', Mainline: 'Linha principal', 'Giuoco Pianissimo': 'Giuoco Pianissimo' };
  function regra(n) {
    if (INTEIRO[n]) return INTEIRO[n];
    if (/^Reversed \w+$/.test(n)) return `${(ADJ[n.slice(9)] || [n.slice(9)])[0]} Invertida`;
    const m = n.match(/^(.*?) (\w+)( Accepted| Declined| Deferred)?$/), f = m && FIM[m[2]];
    if (!f) return n;
    const x = m[1], g = f[1], fim = { ' Accepted': g ? ' Aceito' : ' Aceita', ' Declined': g ? ' Recusado' : ' Recusada', ' Deferred': g ? ' Adiado' : ' Adiada' }[m[3]] || '';
    return `${f[0]} ${COMP[x] || (ADJ[x] || [])[g] || x.replace(/'s$/, '')}${fim}`;
  }
  // "London System, with Be2": traduz a família e mantém o complemento.
  function nome(n) {
    if (!n) return n;
    const i = n.indexOf(','), fam = i < 0 ? n : n.slice(0, i);
    return (N[fam] || regra(fam)) + (i < 0 ? '' : ', ' + variante(n.slice(i + 2)));
  }
  // "Dragon Variation, Classical Variation" → "Variante do Dragão, Variante Clássica"
  const variante = v => (v ? v.split(', ').map(x => N[x] || (/^with /.test(x) ? 'com ' + regra(x.slice(5)) : regra(x))).join(', ') : v);
  return { nome, variante };
})();
