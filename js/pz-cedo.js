/* Puzzles: esconde a página até o primeiro puzzle estar montado no
   tabuleiro (sem mostrar uma posição e trocar por outra). Limite de 3 s. */
(function () {
  var r = document.documentElement;
  r.classList.add('pz-montando');
  setTimeout(function () { r.classList.remove('pz-montando'); }, 3000);
})();
