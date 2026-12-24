/* Sala de aula: marca a página antes da primeira pintura. Arquivo à parte porque
   a política de segurança do site (_headers) não deixa rodar script escrito no HTML. */
try {
  if (/aula/.test(location.pathname) ? /[?&]sala=/.test(location.search)
    : /[?&]aula/.test(location.search) || localStorage.getItem('gambyte_aula_aberta') === '1') document.documentElement.classList.add('em-aula');
} catch (e) { /* sem armazenamento */ }
