/* Feedback do site: botão discreto no canto que abre uma caixinha com
   "Gostei", "Achei um erro" e "Sugestão". Vai para a tabela public.feedback
   do Supabase (só aceita inserir; ninguém lê pelo site). O dono lê no painel
   do Supabase, em Table Editor > feedback.
   Carregado pelo menu.js em todas as páginas. A chave abaixo é a chave
   pública (anon) do site, a mesma do supabase-config.js. */
(() => {
  if (window.__gambyteFeedback) return;
  window.__gambyteFeedback = true;

  const URL_API = 'https://agxispsevxwkprcfptbx.supabase.co/rest/v1/feedback';
  const CHAVE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFneGlzcHNldnh3a3ByY2ZwdGJ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyNTg0NTEsImV4cCI6MjEwNDgzNDQ1MX0.Vv6X8KDEln9HbB93XaUsZVwOBz1OMUDSFiqHAp4lkpI';
  const TIPOS = [
    ['gostei', 'Gostei', 'O que você mais gostou? (opcional)'],
    ['erro', 'Achei um erro', 'O que aconteceu? Em que tela e o que você estava fazendo?'],
    ['sugestao', 'Sugestão', 'O que podia ser melhor ou o que falta no site?']
  ];

  const css = `
.fb-botao{position:fixed!important;right:14px;bottom:14px;z-index:70!important;display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:999px;border:1px solid #23302c;background:#0f1514e8;color:#a9b6b1;font:500 12.5px 'Outfit',system-ui,sans-serif;cursor:pointer;box-shadow:0 6px 18px #0006;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);opacity:.82;transition:opacity .2s,transform .28s ease,border-color .2s}
.fb-botao:hover,.fb-botao:focus-visible{opacity:1;border-color:#3fd69a66;color:#e6efe9}
.fb-botao svg{width:15px;height:15px}
@media(max-width:900px){
  .fb-botao{bottom:calc(76px + env(safe-area-inset-bottom));right:10px;padding:9px;opacity:.7}
  .fb-botao span{display:none}
  html.nav-recolhida .fb-botao{transform:translateY(calc(68px + env(safe-area-inset-bottom)))}
}
/* No celular o botão cobria botões da página; fica o link "Enviar feedback" do rodapé */
@media(max-width:600px){.fb-botao{display:none!important}}
.fb-fundo{position:fixed!important;inset:0;z-index:200!important;background:#0008;display:flex;align-items:flex-end;justify-content:flex-end;padding:16px}
@media(max-width:600px){.fb-fundo{align-items:flex-end;justify-content:center;padding:0}}
.fb-caixa{width:min(380px,100%);background:#101615;border:1px solid #23302c;border-radius:16px;padding:18px;color:#e6efe9;font-family:'Outfit',system-ui,sans-serif;box-shadow:0 20px 50px #000a}
@media(max-width:600px){.fb-caixa{border-radius:16px 16px 0 0;padding-bottom:calc(18px + env(safe-area-inset-bottom))}}
.fb-topo{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}
.fb-topo h2{margin:0;font-size:17px;font-weight:600}
.fb-x{background:none;border:0;color:#8f99a0;font-size:22px;line-height:1;cursor:pointer;padding:2px 6px}
.fb-sub{margin:0 0 12px;color:#8f9b97;font-size:13px}
.fb-tipos{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px}
.fb-tipos button{padding:9px 4px;border-radius:10px;border:1px solid #23302c;background:#151d1b;color:#b8c4bf;font:500 12.5px 'Outfit',system-ui,sans-serif;cursor:pointer}
.fb-tipos button[aria-pressed="true"]{border-color:#3fd69a;background:#3fd69a1f;color:#e6efe9}
.fb-caixa textarea,.fb-caixa input{width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #23302c;background:#0b100f;color:#e6efe9;font:14px 'Outfit',system-ui,sans-serif;padding:10px}
.fb-caixa textarea{min-height:96px;resize:vertical}
.fb-caixa input{margin-top:8px}
.fb-caixa textarea:focus,.fb-caixa input:focus{outline:none;border-color:#3fd69a88}
.fb-rodape{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px}
.fb-msg{font-size:12.5px;color:#8f9b97}
.fb-msg.erro{color:#f08a4b}
.fb-enviar{padding:10px 18px;border-radius:10px;border:0;background:#3fd69a;color:#06110d;font:600 14px 'Outfit',system-ui,sans-serif;cursor:pointer}
.fb-enviar:disabled{opacity:.5;cursor:default}
.fb-ok{text-align:center;padding:14px 4px 6px}
.fb-ok b{display:block;font-size:17px;margin-bottom:4px}
.fb-ok p{margin:0;color:#8f9b97;font-size:13.5px}`;

  const ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z"/></svg>';
  let fundo = null, tipo = 'gostei', ultimoFoco = null;

  function montar() {
    if (document.querySelector('.fb-botao')) return;
    const st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fb-botao';
    b.title = 'Mande sua opinião ou avise de um erro';
    b.setAttribute('aria-label', 'Enviar feedback sobre o site');
    b.innerHTML = ICONE + '<span>Feedback</span>';
    b.addEventListener('click', abrir);
    document.body.appendChild(b);
    // Rodapé: também dá para abrir por lá.
    const rodape = document.querySelector('.info-footer nav');
    if (rodape && !rodape.querySelector('[data-feedback]')) {
      rodape.insertAdjacentHTML('beforeend', '<a href="#feedback" data-feedback>Enviar feedback</a>');
    }
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-feedback]');
      if (a) { e.preventDefault(); abrir(); }
    });
    if (location.hash === '#feedback') abrir();
  }

  function abrir() {
    if (fundo) return;
    ultimoFoco = document.activeElement;
    fundo = document.createElement('div');
    fundo.className = 'fb-fundo';
    fundo.innerHTML = `
      <div class="fb-caixa" role="dialog" aria-modal="true" aria-labelledby="fb-titulo">
        <div class="fb-topo"><h2 id="fb-titulo">Sua opinião sobre o Gambyte</h2><button type="button" class="fb-x" aria-label="Fechar">&times;</button></div>
        <p class="fb-sub">Leva um minuto e ajuda a melhorar o site.</p>
        <div class="fb-corpo">
          <div class="fb-tipos" role="group" aria-label="Tipo">${TIPOS.map(([v, r]) => `<button type="button" data-tipo="${v}" aria-pressed="${v === tipo}">${r}</button>`).join('')}</div>
          <textarea maxlength="2000" aria-label="Mensagem"></textarea>
          <input type="text" maxlength="200" placeholder="E-mail ou contato, se quiser resposta (opcional)" aria-label="Contato (opcional)">
          <div class="fb-rodape"><span class="fb-msg" aria-live="polite"></span><button type="button" class="fb-enviar">Enviar</button></div>
        </div>
      </div>`;
    document.body.appendChild(fundo);
    const txt = fundo.querySelector('textarea');
    const marcar = () => {
      fundo.querySelectorAll('[data-tipo]').forEach(x => x.setAttribute('aria-pressed', x.dataset.tipo === tipo ? 'true' : 'false'));
      txt.placeholder = TIPOS.find(t => t[0] === tipo)[2];
    };
    marcar();
    fundo.querySelector('.fb-tipos').addEventListener('click', e => {
      const t = e.target.closest('[data-tipo]');
      if (t) { tipo = t.dataset.tipo; marcar(); txt.focus(); }
    });
    fundo.addEventListener('click', e => { if (e.target === fundo || e.target.closest('.fb-x')) fechar(); });
    fundo.querySelector('.fb-enviar').addEventListener('click', enviar);
    document.addEventListener('keydown', teclaEsc);
    setTimeout(() => txt.focus(), 30);
  }

  function teclaEsc(e) { if (e.key === 'Escape') fechar(); }

  function fechar() {
    if (!fundo) return;
    fundo.remove();
    fundo = null;
    document.removeEventListener('keydown', teclaEsc);
    if (location.hash === '#feedback') history.replaceState(null, '', location.pathname + location.search);
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  }

  async function enviar() {
    const texto = fundo.querySelector('textarea').value.trim();
    const contato = fundo.querySelector('input').value.trim();
    const msg = fundo.querySelector('.fb-msg');
    const botao = fundo.querySelector('.fb-enviar');
    if (tipo !== 'gostei' && texto.length < 3) {
      msg.className = 'fb-msg erro';
      msg.textContent = tipo === 'erro' ? 'Conte o que aconteceu.' : 'Escreva sua sugestão.';
      return;
    }
    botao.disabled = true;
    msg.className = 'fb-msg';
    msg.textContent = 'Enviando...';
    try {
      const r = await fetch(URL_API, {
        method: 'POST',
        headers: { apikey: CHAVE, Authorization: 'Bearer ' + CHAVE, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          tipo,
          texto: texto.slice(0, 2000),
          pagina: (location.pathname + location.search).slice(0, 300),
          aparelho: `${navigator.userAgent} | ${innerWidth}x${innerHeight}`.slice(0, 300),
          contato: contato.slice(0, 200)
        })
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      fundo.querySelector('.fb-corpo').innerHTML = `<div class="fb-ok"><b>Obrigado!</b><p>${tipo === 'erro' ? 'Vamos olhar esse erro.' : 'Sua mensagem chegou.'}</p></div>`;
      fundo.querySelector('.fb-sub').remove();
      setTimeout(fechar, 2200);
    } catch (e) {
      botao.disabled = false;
      msg.className = 'fb-msg erro';
      msg.textContent = 'Não deu para enviar. Tente de novo.';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar);
  else montar();
})();
