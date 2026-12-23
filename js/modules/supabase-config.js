/* ==============================================================
   MODULE: supabase-config.js
   Configuração do projeto Supabase do Gambyte.

   Os valores abaixo NÃO são segredos — "Project URL" e a chave "anon
   public" são feitas pra ficar no navegador (a segurança de verdade vem
   das políticas RLS no banco, não de esconder isso). Pegue os valores
   reais em: Painel Supabase → Project Settings → API.

   Depende de (carregar ANTES deste arquivo, via <script> no <head>/<body>):
     https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js
   ============================================================== */
const SUPABASE_URL      = "https://agxispsevxwkprcfptbx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFneGlzcHNldnh3a3ByY2ZwdGJ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyNTg0NTEsImV4cCI6MjEwNDgzNDQ1MX0.Vv6X8KDEln9HbB93XaUsZVwOBz1OMUDSFiqHAp4lkpI";                  // ← VOCÊ PREENCHE

// Link de "Esqueci minha senha" que caiu em outra página: leva para o login,
// onde fica o formulário da senha nova.
if (/[#&]type=recovery/.test(location.hash) && !/gambyte-login/.test(location.pathname)) {
  location.replace('/gambyte-login' + location.hash);
}

// Link de confirmação que caiu em outra página, de quem criou a conta para
// assinar o Pro: o login leva de volta ao pagamento (js/pages/conta-cedo.js).
try {
  if (/[#&]type=(signup|magiclink)/.test(location.hash) && !/gambyte-login/.test(location.pathname)
    && Number(localStorage.getItem('gambyte_volta_pro')) > Date.now()) location.replace('/gambyte-login?volta=pro' + location.hash);
} catch (e) { /* sem armazenamento */ }

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
