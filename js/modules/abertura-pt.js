/* ==============================================================
   MODULE: abertura-pt.js
   Nome da família da abertura em português, só na tela. A base ECO do
   Lichess (eco-data.js) e os dados guardados (DNA, histórico, banco de
   partidas) continuam com o nome original em inglês.
   Só entram nomes de uso corrente no Brasil, os mesmos do Treino de
   aberturas e da Biblioteca; o resto (e as variantes) fica como está.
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
  // "London System, with Be2": traduz a família e mantém o complemento.
  function nome(n) {
    if (!n) return n;
    const i = n.indexOf(',');
    const fam = i < 0 ? n : n.slice(0, i);
    return N[fam] ? N[fam] + (i < 0 ? '' : n.slice(i)) : n;
  }
  return { nome };
})();
