/* ==============================================================
   MODULE: dna-cartao.js
   Cartão do DNA para compartilhar: uma imagem de story (1080×1920)
   desenhada no próprio aparelho, com o estilo, o nível, os números,
   os traços e o endereço do site. Abre uma prévia com "Compartilhar"
   (folha do sistema, com a imagem) e "Baixar imagem".
   dados = { estilo, nivel, faixa, preliminar, stats:[[rótulo, valor]],
             tracos:[[nome, 0..100]], forte, treinar }
   ============================================================== */
const DNACartao = (() => {
  const W = 1080, H = 1920, M = 96;
  const VERDE = '#3fd69a', MARCA = '#f6c3bd', CLARO = '#fecac4', TXT = '#f6f1f2', SUAVE = '#bcb0b4', LINHA = 'rgba(255,255,255,.09)';
  const SERIF = "'DM Serif Display', Georgia, serif", SANS = "'Outfit', system-ui, sans-serif";

  function caixa(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // Texto que não cabe na largura: diminui a fonte até caber
  function caber(ctx, txt, peso, tam, fam, max) {
    let t = tam;
    do { ctx.font = `${peso} ${t}px ${fam}`; t -= 4; } while (ctx.measureText(txt).width > max && t > 24);
  }
  // Até duas linhas; se ainda não couber, diminui a fonte
  function linhas(ctx, txt, peso, tam, fam, max) {
    for (let t = tam; t >= 28; t -= 4) {
      ctx.font = `${peso} ${t}px ${fam}`;
      if (ctx.measureText(txt).width <= max) return [txt];
      const p = txt.split(' ');
      for (let i = p.length - 1; i > 0; i--) {
        const a = p.slice(0, i).join(' '), b = p.slice(i).join(' ');
        if (ctx.measureText(a).width <= max && ctx.measureText(b).width <= max) return [a, b];
      }
    }
    return [txt];
  }
  function imagem(src) {
    return new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  }

  async function desenhar(d) {
    try { await Promise.all([document.fonts.load(`400 100px ${SERIF}`), document.fonts.load(`600 40px ${SANS}`), document.fonts.load(`400 40px ${SANS}`)]); } catch (e) { /* usa a fonte do sistema */ }
    const logo = await imagem('/logo.svg');
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    // Fundo escuro com um brilho verde no alto e a grade fina do site
    ctx.fillStyle = '#0a0507'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W * .75, 260, 40, W * .75, 260, 900);
    g.addColorStop(0, 'rgba(246,195,189,.20)'); g.addColorStop(1, 'rgba(246,195,189,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.025)'; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

    // Marca
    let y = 110;
    if (logo) ctx.drawImage(logo, M, y, 88, 88);
    ctx.fillStyle = TXT; ctx.font = `600 54px ${SANS}`; ctx.textBaseline = 'middle';
    ctx.fillText('Gambyte', M + (logo ? 112 : 0), y + 46);

    // Título: o estilo (ou "Meu nível", sem estilo ainda)
    y = 300;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = MARCA; ctx.font = `600 34px ${SANS}`;
    ctx.fillText('MEU DNA NO XADREZ', M, y);
    y += 140;
    const titulo = d.estilo ? d.estilo.charAt(0).toUpperCase() + d.estilo.slice(1) : 'Meu nível';
    ctx.fillStyle = TXT; caber(ctx, titulo, 400, 160, SERIF, W - 2 * M);
    ctx.fillText(titulo, M, y);
    y += 84;
    ctx.font = `500 54px ${SANS}`; ctx.fillStyle = TXT;
    const nivel = `${d.preliminar ? 'Por enquanto, nível' : 'Nível'} perto de `;
    ctx.fillText(nivel, M, y);
    ctx.fillStyle = CLARO; ctx.font = `600 54px ${SANS}`;
    ctx.fillText(d.nivel, M + (ctx.font = `500 54px ${SANS}`, ctx.measureText(nivel).width), y);
    y += 56;
    ctx.fillStyle = SUAVE; ctx.font = `400 36px ${SANS}`;
    ctx.fillText(d.faixa, M, y);

    // Números em caixas lado a lado
    y += 60;
    const st = d.stats.slice(0, 3), gap = 24, bw = (W - 2 * M - gap * (st.length - 1)) / st.length, bh = 170;
    st.forEach(([rot, val], i) => {
      const x = M + i * (bw + gap);
      caixa(ctx, x, y, bw, bh, 28); ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fill();
      ctx.strokeStyle = LINHA; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = SUAVE; ctx.font = `400 30px ${SANS}`; ctx.fillText(rot, x + 30, y + 54);
      ctx.fillStyle = TXT; caber(ctx, val, 600, 72, SANS, bw - 60); ctx.fillText(val, x + 30, y + 136);
    });
    y += bh + 80;

    // Traços do estilo: barras de 0 a 100
    if (d.tracos.length) {
      ctx.fillStyle = TXT; ctx.font = `600 40px ${SANS}`; ctx.fillText('Meus traços', M, y);
      y += 40;
      d.tracos.slice(0, 4).forEach(([nome, v]) => {
        y += 66;
        ctx.fillStyle = SUAVE; ctx.font = `400 34px ${SANS}`; ctx.fillText(nome, M, y);
        ctx.fillStyle = TXT; ctx.font = `600 34px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(String(v), W - M, y); ctx.textAlign = 'left';
        y += 22;
        caixa(ctx, M, y, W - 2 * M, 14, 7); ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fill();
        const gb = ctx.createLinearGradient(M, 0, W - M, 0); gb.addColorStop(0, '#d98a8d'); gb.addColorStop(1, CLARO);
        caixa(ctx, M, y, Math.max(14, (W - 2 * M) * v / 100), 14, 7); ctx.fillStyle = gb; ctx.fill();
      });
      y += 80;
    }

    // Ponto forte e o que treinar
    const pares = [['Ponto forte', d.forte, VERDE], ['Treinando', d.treinar, '#f0c48d']].filter(p => p[1]);
    if (pares.length) {
      const pw = (W - 2 * M - gap * (pares.length - 1)) / pares.length, ph = 200;
      pares.forEach(([rot, val, cor], i) => {
        const x = M + i * (pw + gap);
        caixa(ctx, x, y, pw, ph, 28); ctx.fillStyle = 'rgba(255,255,255,.035)'; ctx.fill(); ctx.strokeStyle = LINHA; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = cor; ctx.font = `600 30px ${SANS}`; ctx.fillText(rot, x + 30, y + 56);
        ctx.fillStyle = TXT;
        linhas(ctx, val, 600, 46, SANS, pw - 60).forEach((l, k, ls) => ctx.fillText(l, x + 30, y + (ls.length > 1 ? 112 + k * 52 : 130)));
      });
    }

    // Rodapé com o endereço
    ctx.fillStyle = SUAVE; ctx.font = `400 38px ${SANS}`;
    ctx.fillText('Descubra o seu, de graça:', M, H - 190);
    ctx.fillStyle = CLARO; ctx.font = `600 58px ${SANS}`;
    ctx.fillText('gambyte.com.br/dna', M, H - 118);
    return cv;
  }

  const blob = cv => new Promise(ok => cv.toBlob(ok, 'image/png'));

  // Prévia com os botões; fecha com Esc, no fundo ou no X
  async function abrir(d, origem) {
    const cv = await desenhar(d);
    const arq = new File([await blob(cv)], 'meu-dna-gambyte.png', { type: 'image/png' });
    const url = URL.createObjectURL(arq);
    const podeEnviar = !!(navigator.canShare && navigator.canShare({ files: [arq] }));
    const fundo = document.createElement('div');
    fundo.className = 'dc-fundo';
    fundo.innerHTML = `<div class="dc-caixa" role="dialog" aria-modal="true" aria-label="Cartão do seu DNA">
      <button type="button" class="dc-x" aria-label="Fechar">×</button>
      <img class="dc-img" alt="Cartão do seu DNA no xadrez, para compartilhar" src="${url}">
      <div class="dc-bts">
        ${podeEnviar ? '<button type="button" class="dc-bt dc-enviar">Compartilhar</button>' : ''}
        <a class="dc-bt ${podeEnviar ? 'dc-sec' : ''}" href="${url}" download="meu-dna-gambyte.png">Baixar imagem</a>
      </div>
      <p class="dc-nota">No tamanho certo para o story do Instagram e o status do WhatsApp.</p>
    </div>`;
    const fechar = () => { fundo.remove(); URL.revokeObjectURL(url); removeEventListener('keydown', tecla); origem && origem.focus(); };
    const tecla = e => { if (e.key === 'Escape') fechar(); };
    fundo.addEventListener('click', e => { if (e.target === fundo || e.target.closest('.dc-x')) fechar(); });
    fundo.querySelector('.dc-enviar')?.addEventListener('click', async () => {
      try { await navigator.share({ files: [arq], title: 'Meu DNA no xadrez', text: 'Meu DNA no xadrez. Faça o seu de graça: https://gambyte.com.br/dna' }); } catch (e) { /* cancelou */ }
    });
    addEventListener('keydown', tecla);
    document.body.appendChild(fundo);
    fundo.querySelector('.dc-enviar, .dc-bt').focus();
  }

  return { desenhar, abrir };
})();
