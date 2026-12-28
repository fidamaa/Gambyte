/* Esse lance é seguro? (/seguro): um lance marcado, duas respostas. Depois, a refutação passa no tabuleiro.
   Mesmo desenho do Radar (css/radar.css e os ids rd-*). Tudo fica no aparelho (gambyte_seguro).
   Posições: js/data/seguro-posicoes.js. Teste: tools/teste-seguro.js.
   shortcut: tabuleiro, relógio e gráfico são cópias enxutas de js/pages/radar.js; se vier um terceiro minijogo, tirar para um módulo só. */
(()=>{
const POS=window.SEGURO_POSICOES,$=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),NOME={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'},calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
const TIPO={casa:'Casa atacada',larga:'Larga a defesa',ameaca:'Ameaça esquecida',golpe:'Golpe em seguida'},TIPOS=Object.keys(TIPO),N=12;
/* Um número só, G.pts. Dele saem o tempo e a dificuldade das posições. Quem chuta acerta metade: por isso a chance começa em 50%.
   Tempo: o que dá 80% de acerto. Sempre menos quando o rating sobe, sem piso: 600 tem 16,5 s, 1000 tem 12,1 s, 1600 tem 7,9 s, 2300 tem 4,8 s. */
const TOQUE=.7,BASE=12,MEIA=350,dific=(d,s)=>d+MEIA*Math.log2((BASE-TOQUE)/Math.max(.1,s-TOQUE)),chance=(h,d)=>.5+.5/(1+10**((d-h)/400));
const nivelDe=r=>Math.max(600,Math.min(2000,700+(r-600)*.6)),tempoDe=r=>TOQUE+(BASE-TOQUE)*2**((nivelDe(r)-r+70)/MEIA);
let G={relogio:1};try{Object.assign(G,JSON.parse(localStorage.getItem('gambyte_seguro')||'{}'))}catch(e){}
if(!Array.isArray(G.rodadas))G.rodadas=[];if(!Array.isArray(G.vistos))G.vistos=[];G.pn??=0;
/* Quem nunca jogou começa pelo rating do DNA, quando há um medido. É só leitura. */
function doDNA(){try{const c=JSON.parse(localStorage.getItem('gambyte_treino_ctx_v1')||'null');if(!c||!c.sites?.length)return 0;PlayerDNA.exigirConta(true);const cs={};c.sites.forEach((k,i)=>{if(c.nomes?.[i])cs[k]=c.nomes[i]});PlayerDNA.usarContas(cs,c.sites.length>1?'ambos':c.sites[0]);const r=PlayerDNA.rating(PlayerDNA.partidasDe(PlayerDNA.meusNomes()));return r.usados>=3&&!r.palpite?r.valor:0}catch(e){return 0}}
if(!G.jogou)G.pts=doDNA()||1000;G.pts??=1000;
const guarda=()=>{try{localStorage.setItem('gambyte_seguro',JSON.stringify(G))}catch(e){}},som=s=>window.Sons?.tocar(s);
let R,P,casas,vez,cel={},rel=null,t0=0,pausa=0,fase='',passe=0;
function ler(f){const o={};let r=8,c=0;for(const x of f.split(' ')[0]){if(x==='/'){r--;c=0}else if(+x)c+=+x;else o['abcdefgh'[c++]+r]=x}return o}
const xy=sq=>{const c=sq.charCodeAt(0)-97,r=+sq[1]-1;return vez==='w'?[c,7-r]:[7-c,r]};
function desenha(){const t=$('#rd-tab');t.innerHTML='';cel={};for(let i=0;i<64;i++){const k=vez==='w'?i:63-i,sq='abcdefgh'[k&7]+(8-(k>>3)),b=document.createElement('div'),p=casas[sq];b.className='c '+(((k>>3)+(k&7))%2?'cd':'cl');b.dataset.sq=sq;if(!(i&7))b.dataset.r=sq[1];if(i>55)b.dataset.f=sq[0];if(p)b.innerHTML=`<img alt="" draggable="false" src="${GambytePuzzle.pecaSrc(p)}">`;cel[sq]=b;t.append(b)}
t.insertAdjacentHTML('beforeend','<svg id="rd-setas" viewBox="0 0 8 8" aria-hidden="true"></svg>')}
function marca(sq,tipo,sinal){const u=document.createElement('u');u.className=tipo;if(sinal)u.innerHTML=`<b>${sinal}</b>`;cel[sq].append(u)}
const limpa=()=>{for(const u of document.querySelectorAll('#rd-tab u'))u.remove();$('#rd-setas').innerHTML=''};
function seta(de,para){const p=casas[de]||'',[a,b]=xy(de).map(v=>v+.5),[c,d]=xy(para).map(v=>v+.5),dx=c-a,dy=d-b,L=Math.abs(dx*dy)===2&&/n/i.test(p),m=L?(Math.abs(dx)>Math.abs(dy)?[c,b]:[a,d]):[a,b],n=Math.hypot(c-m[0],d-m[1]),x=(c-m[0])/n,y=(d-m[1])/n,s=L?[m[0]-a,m[1]-b].map(v=>v/Math.hypot(m[0]-a,m[1]-b)):[x,y],tx=c-x*.12,ty=d-y*.12,bx=tx-x*.42,by=ty-y*.42;
$('#rd-setas').insertAdjacentHTML('beforeend',`<g opacity=".88"><polyline points="${a+s[0]*.28},${b+s[1]*.28} ${L?m+' ':''}${bx},${by}" fill="none" stroke="#ff9a1f" stroke-width=".2"/><path fill="#ff9a1f" d="M${bx-y*.27} ${by+x*.27}L${tx} ${ty}L${bx+y*.27} ${by-x*.27}Z"/></g>`)}
function move(u){const a=u.slice(0,2),b=u.slice(2,4),p=casas[a],pecas=[[a,b]];if(/k/i.test(p)&&Math.abs(a.charCodeAt(0)-b.charCodeAt(0))===2)pecas.push(b[0]==='g'?['h'+a[1],'f'+a[1]]:['a'+a[1],'d'+a[1]]);
if(/p/i.test(p)&&a[0]!==b[0]&&!casas[b]){const c=b[0]+a[1];cel[c].querySelector('img')?.remove();delete casas[c]}
limpa();for(const [x,y] of pecas){const img=cel[x].querySelector('img'),[x1,y1]=xy(x),[x2,y2]=xy(y);cel[y].querySelector('img')?.remove();cel[y].append(img);casas[y]=casas[x];delete casas[x];if(!calmo){const w=100/.96;img.animate([{transform:`translate(${(x1-x2)*w}%,${(y1-y2)*w}%)`},{transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.75,.2,1)'})}
if(u[4]&&y===b){casas[b]=p<'a'?u[4].toUpperCase():u[4];img.src=GambytePuzzle.pecaSrc(casas[b])}}marca(a,'ult');marca(b,'ult')}
/* A refutação: o lance, a resposta e o que vem depois. Quem sai no meio (passe) para a sequência. */
async function passa(){const k=++passe,vale=()=>k===passe;casas=ler(P.f);desenha();await sleep(150);if(!vale())return;move(P.u);const l=P.l;for(const u of l){await sleep(820);if(!vale())return;move(u)}
if(P.m){const b=l.at(-1).slice(2,4);marca(b,'falta','!')}else if(!l.length)marca(P.u.slice(2,4),'ok','✓')}
function fala(t,s='',c=''){const f=$('#rd-fala');f.className=c;$('#rd-txt').className=t?'res':'';f.innerHTML='';for(const [e,x] of [['strong',t],['span',s]])if(x){const b=document.createElement(e);b.textContent=x;f.append(b)}}
function botoes(l){$('#rd-pe').innerHTML='';for(const [t,resto,fn,forte] of l){const b=document.createElement('button');b.type='button';b.className='rd-bt'+(forte?' f':'');b.innerHTML=t+(resto?`<span class="rd-pc">${resto}</span>`:'');b.onclick=fn;$('#rd-pe').append(b)}}
/* Relógio: uma animação de transform; o fim dela é o fim do tempo. Para quando a página sai da vista. */
let tique=0;function liga(s){const b=$('#rd-barra');$('#rd-tempo').style.visibility=s?'':'hidden';clearInterval(tique);t0=performance.now();rel=null;if(!s)return;rel=b.firstElementChild.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:s*1000,fill:'forwards'});rel.onfinish=()=>responde(null);
const m=()=>{$('#rd-seg').textContent=Math.max(0,Math.ceil(s-(rel.currentTime||0)/1000))+' s'};m();tique=setInterval(m,200)}
function para(){const s=(performance.now()-t0)/1000;clearInterval(tique);if(rel){rel.onfinish=null;rel.pause()}return s}
document.addEventListener('visibilitychange',()=>{if(fase!=='pergunta')return;if(document.hidden){pausa=performance.now();rel&&rel.pause()}else if(pausa){t0+=performance.now()-pausa;pausa=0;rel&&rel.play()}});
/* Seguro ou não sai na moeda a cada posição: nem contar os que já saíram ajuda a chutar. Depois, entre as 8 mais perto do nível, uma qualquer. */
const VISTOS=170;
function sorteia(){const mau=+(Math.random()<.5),alvo=nivelDe(G.pts);let l=POS.map((p,i)=>i).filter(i=>POS[i].m===mau&&!R.usadas.includes(i));const custo=i=>{const v=G.vistos.lastIndexOf(i);return Math.abs(POS[i].d-alvo)/250+(v<0?0:1.5+v/1e4)};l=l.map(i=>[custo(i),i]).sort((a,b)=>a[0]-b[0]).slice(0,8);return l[Math.floor(Math.random()*l.length)][1]}
function abre(){R={rel:!!G.relogio,ganho:0,i:0,usadas:[],notas:[],tempos:[],c:[]};$('#rd-inicio').hidden=$('#rd-fim').hidden=true;$('#rd-jg').hidden=false;tela('jogo');proxima()}
function proxima(){passe++;if(R.i>=N)return final();R.i++;const k=sorteia();R.usadas.push(k);G.vistos=G.vistos.filter(i=>i!==k).concat(k).slice(-VISTOS);P=POS[k];vez=P.f.split(' ')[1];casas=ler(P.f);desenha();if(!calmo)$('#rd-tab').animate([{opacity:.25},{opacity:1}],{duration:160});mostra();
$('#rd-tab').setAttribute('aria-label',descreve());const cor=`Você está de ${vez==='w'?'brancas':'pretas'}.`;$('#rd-vezk').textContent=cor;fala('',cel1()?cor:'');$('#rd-perg').textContent=lance()+': é seguro?';R.T=R.rel&&(G.jogou||R.i>1)?tempoDe(G.pts):0;fase='pergunta';botoes([['Seguro','',()=>responde(0)],['Perde',' material',()=>responde(1)]]);painel();liga(R.T)}
function mostra(){limpa();marca(P.u.slice(0,2),'sel');seta(P.u.slice(0,2),P.u.slice(2,4))}
/* Para quem ouve a tela: as peças, casa por casa, e o lance. */
const descreve=()=>{const l=c=>Object.keys(casas).filter(s=>(casas[s]<'a')===c).map(s=>NOME[casas[s].toLowerCase()]+' '+s).join(', '),a=P.u.slice(0,2);return`Brancas: ${l(true)}. Pretas: ${l(false)}. Lance: ${NOME[casas[a].toLowerCase()]} de ${a} para ${P.u.slice(2,4)}.`};
const lance=()=>{const [a,b]=[P.u.slice(0,2),P.u.slice(2,4)],n=NOME[casas[a].toLowerCase()];return n[0].toUpperCase()+n.slice(1)+(casas[b]?' captura em ':' para ')+b};
const cel1=()=>document.documentElement.classList.contains('ta-on');
function tela(t){$('#rd-jogo').dataset.t=t;window.TelaApp?.atualizar()}
addEventListener('rd-voltar',()=>inicio());
function responde(r){if(fase!=='pergunta')return;const seg=para(),v=+(r===P.m);fase='';G.jogou=1;som(v?'acerto':'erro');R.notas.push(v);if(v)R.tempos.push(seg);R.c.push([P.m?TIPOS.indexOf(P.t):-1,Math.round(dific(P.d,R.T||30)),v]);if(R.T)pontua(v);painel();guarda();
fala(v?P.m?'Isso, perde material.':'Isso, é seguro.':r===null?`Tempo esgotado. ${P.m?'Perdia material.':'Era seguro.'}`:P.m?'Não era seguro.':'Era seguro.',P.fr,v?'bom':'mau');$('#rd-txt').classList.add('fim');botoes([['Rever','',passa],[R.i>=N?'Resultado':'Próxima','',proxima,1]]);$('#rd-pe').lastElementChild.focus({preventScroll:true});passa()}
/* Passo grande nas primeiras posições, pequeno depois; dobra numa sequência bem fora dos 80%. */
function pontua(v){G.sq=v?Math.max(0,G.sq||0)+1:Math.min(0,G.sq||0)-1;const K=(G.pn<6?220:G.pn<14?180:G.pn<42?90:44)*(G.sq>9||G.sq<-2?2:1),antes=G.pts;G.pts=Math.max(400,Math.round(G.pts+K*(v-chance(G.pts,dific(P.d,R.T)))));G.pn++;R.ganho+=G.pts-antes;if(G.pn>=N)G.melhor=Math.max(G.melhor||0,G.pts)}
const num=v=>String(v).replace('.',','),segs=()=>num(tempoDe(G.pts).toFixed(1))+' s',sinal=n=>n>0?'+'+n:n<0?'−'+-n:'0';
function painel(){$('#rd-pos').textContent=`${R.i} de ${N}`;const ac=R.notas.filter(Boolean).length;$('#rd-ac').textContent=ac;$('#rd-ac').nextElementSibling.textContent=ac===1?'certo':'certos';$('.pts').textContent=G.pts;const e=$('.dl');e.textContent=R.rel?sinal(R.ganho):'';e.className='dl '+(R.ganho>0?'s':R.ganho<0?'n':'');$('.mel').textContent=R.rel?segs()+' por posição':'Sem relógio, não vale';
$('#rd-fita').innerHTML=Array.from({length:N},(_,i)=>{const v=R.notas[i];return v===undefined?`<i${i===R.notas.length?' class="a"':''}></i>`:v?'<i class="s">✓</i>':'<i class="n">✕</i>'}).join('');$('#rd-fita').setAttribute('aria-label',R.notas.map((v,i)=>`${i+1}: ${v?'certo':'errado'}`).join(', ')||'Nenhuma posição feita')}
/* O que mais escapa: o tipo que a pessoa vê bem menos que os outros, nas últimas 8 rodadas. Só aparece com folga: são quatro tipos, e um deles sempre fica por último. */
function fraco(){const l=G.rodadas.slice(-8).flatMap(x=>x.c||[]),c=TIPOS.map((t,k)=>{const m=l.filter(x=>x[0]===k);return{t,n:m.length,v:m.filter(x=>x[2]).length}}),todos=c.reduce((a,x)=>[a[0]+x.v,a[1]+x.n],[0,0]);if(c.some(x=>x.n<4))return null;
const z=c.map(x=>{const n2=todos[1]-x.n,p=todos[0]/todos[1];return{...x,z:((todos[0]-x.v)/n2-x.v/x.n)/Math.sqrt(p*(1-p)*(1/x.n+1/n2)+1e-9)}}).sort((a,b)=>b.z-a.z)[0];return z.z>2.4?z:null}
const linhas=l=>{$('#rd-fd').innerHTML=l.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')};
function final(){fase='';const s=R.notas.reduce((a,b)=>a+b,0),t=R.tempos.length?R.tempos.reduce((a,b)=>a+b,0)/R.tempos.length:0,mau=R.c.filter(x=>x[0]>=0),bom=R.c.filter(x=>x[0]<0),ac=l=>l.filter(x=>x[2]).length,e1=mau.length-ac(mau),e2=bom.length-ac(bom);
/* 3 de cada 4 certos ou mais: a rodada termina ganhando (como no Radar; aqui o corte é maior porque chutar já acerta metade). */
const min=4*(s-.75*N)+4;if(R.rel&&s>=.75*N&&R.ganho<min){G.pts+=Math.round(min-R.ganho);R.ganho=Math.round(min);if(G.pn>=N)G.melhor=Math.max(G.melhor||0,G.pts)}
G.rodadas.push({d:Date.now(),a:s,t0:+t.toFixed(1),g:R.ganho,pts:G.pts,r:+R.rel,c:R.c});if(G.rodadas.length>60)G.rodadas.shift();guarda();
$('#rd-ft').textContent=s===N?'Tudo certo':e1>e2+1?'Você confiou demais':e2>e1+1?'Você desconfiou demais':'Rodada feita';
$('#rd-fp').textContent=s===N?'Nenhum lance enganou você.':e1>e2+1?`${e1} ${e1>1?'lances perdiam':'lance perdia'} material e você achou seguro.`:e2>e1+1?`${e2} ${e2>1?'lances eram seguros':'lance era seguro'} e você não confiou.`:'Erros parecidos dos dois lados.';
$('#rd-fita2').innerHTML=$('#rd-fita').outerHTML.replace('id="rd-fita"','');linhas([['Acertos',`${s} de ${N}`],['Perdiam material',mau.length?`viu ${ac(mau)} de ${mau.length}`:'nenhum'],['Eram seguros',bom.length?`viu ${ac(bom)} de ${bom.length}`:'nenhum'],...(R.rel?[['Rating',`${G.pts} (${sinal(R.ganho)})`],['Próxima rodada',segs()+' por posição']]:[['Rating','Sem relógio, não vale']])]);
$('#rd-jg').hidden=true;$('#rd-fim').hidden=false;tela('fim');$('#rd-f1').focus({preventScroll:true})}
/* ── Início ── Mini tabuleiros 4×4: [frase, peças (coluna, linha), casa que cai, setas do adversário, o lance]. Maiúscula é da pessoa. */
const MINI={casa:['O lance põe a peça onde ela cai.',{N02:1,p10:1,P33:1},[21],[[10,21]],[2,21]],larga:['A torre sai, e o cavalo fica sem defesa.',{r20:1,N21:1,R23:1},[21],[[20,21]],[23,3]],
ameaca:['O bispo já atacava o cavalo. O lance não ajuda.',{b30:1,N12:1,P33:1},[12],[[30,12]],[33,32]],golpe:['Vem um garfo, e a torre cai depois.',{n10:1,K03:1,R30:1,P13:1},[30],[[10,22]],[13,12]]};
function mini(t){const [frase,pecas,[alvo],setas,lance]=MINI[t],xy=n=>[Math.floor(n/10)+.5,n%10+.5],lin=(a,b)=>{const [x,y]=xy(a),[u,v]=xy(b),n=Math.hypot(u-x,v-y),dx=(u-x)/n,dy=(v-y)/n;return[x+dx*.3,y+dy*.3,u-dx*.2,v-dy*.2,dx,dy]};let g='';
for(let i=0;i<16;i++)g+=`<rect class="${((i>>2)+i)%2?'e':'l'}" x="${i%4}" y="${i>>2}" width="1.01" height="1.01"/>`;g+=`<rect class="p" x="${xy(alvo)[0]-.45}" y="${xy(alvo)[1]-.45}" width=".9" height=".9"/>`;
for(const k in pecas)g+=`<image href="${GambytePuzzle.pecaSrc(k[0])}" x="${k[1]}" y="${k[2]}" width="1" height="1"/>`;const [a,b,c,d]=lin(...lance);g+=`<path class="v" d="M${a} ${b}L${c} ${d}"/>`;
for(const [a,b] of setas){const [x,y,u,v,dx,dy]=lin(a,b),p=u-dx*.3,q=v-dy*.3;g+=`<path class="s" d="M${x} ${y}L${p} ${q}"/><path class="t" d="M${p-dy*.2} ${q+dx*.2}L${u} ${v}L${p+dy*.2} ${q-dx*.2}Z"/>`}
return`<div><svg viewBox="0 0 4 4" aria-hidden="true">${g}</svg><p><strong>${TIPO[t]}</strong>${frase}</p></div>`}
const MINIS=TIPOS.map(mini).join('');$('.rd-tipos').innerHTML=MINIS;
$('#rd-abre').onclick=()=>{const d=document.createElement('dialog');d.className='pzp-sobre rd rd-como';d.setAttribute('aria-label','Como funciona');d.innerHTML=`<div class="pzp-sobre-topo"><strong>Como funciona</strong><button type="button" class="nav-gaveta-fechar" aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>${$('.rd-passos').outerHTML}<div class="rd-tipos">${MINIS}</div>`;d.onclick=e=>{if(e.target===d||e.target.closest('.nav-gaveta-fechar'))d.close()};d.onclose=()=>d.remove();$('main').append(d);d.showModal()};
function grafico(){const l=G.rodadas.filter(x=>x.r&&x.pts).slice(-12).map(x=>x.pts),h=$('#rd-hist');h.hidden=l.length<2;if(l.length<2)return;const a=Math.min(...l),b=Math.max(...l,a+40),x=i=>6+i*288/(l.length-1),y=v=>50-(v-a)/(b-a)*44,s=h.firstElementChild;
s.innerHTML=`<path class="ar" d="M6 56${l.map((v,i)=>`L${x(i)} ${y(v)}`).join('')}L294 56Z"/><path class="li" d="M${l.map((v,i)=>`${x(i)} ${y(v)}`).join('L')}"/><path class="po" d="M294 ${y(l.at(-1))}h.01"/>`;s.setAttribute('aria-label','Rating no fim de cada rodada: '+l.join(', '));h.lastElementChild.textContent=`Últimas ${l.length} rodadas: ${sinal(l.at(-1)-l[0])}`}
function inicio(){if(fase==='pergunta')para();fase='inicio';passe++;$('#rd-fim').hidden=$('#rd-jg').hidden=true;$('#rd-inicio').hidden=false;$('#rd-semr').checked=!G.relogio;const novo=!G.rodadas.length,D=fraco();$('#rd-inicio').dataset.novo=+novo;$('#rd-conv').hidden=!novo;$('#rd-nv').hidden=$('#rd-fraco').hidden=novo;
$('#rd-nv b').textContent=G.pts;$('#rd-nv span').textContent=segs()+' por posição';$('#rd-nv small').textContent=G.melhor>=G.pts?'Melhor: '+G.melhor:'';if(novo)$('#rd-hist').hidden=true;else grafico();
$('#rd-fraco strong').textContent=D?TIPO[D.t]:'Ainda não dá para saber';$('#rd-fraco small').textContent=D?`Você viu ${D.v} de ${D.n}.`:'Jogue mais rodadas.';
if(!R){P=POS.find(x=>x.t==='casa'&&x.f.endsWith('w'))||POS.find(x=>x.m);vez=P.f.split(' ')[1];casas=ler(P.f);desenha();mostra()}tela('inicio')}
$('#rd-semr').onchange=e=>{G.relogio=+!e.target.checked;guarda()};$('#rd-vai').onclick=$('#rd-f1').onclick=abre;$('#rd-f2').onclick=$('#rd-sair').onclick=inicio;inicio();
/* A página aparece de uma vez, já com as peças (js/pz-cedo.js). */
Promise.race([Promise.all([...document.querySelectorAll('#rd-tab img')].map(i=>i.decode().catch(()=>{})).concat(document.fonts?.ready)),sleep(1200)]).then(()=>document.documentElement.classList.remove('pz-montando'));
})();
