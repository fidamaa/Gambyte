/* Radar de perigo (/radar): a pessoa toca nas próprias peças que o adversário pode capturar com ganho de material.
   A rodada misturada mostra qual tipo de perigo mais escapa; o treino é só daquele tipo. Tudo fica no aparelho (gambyte_radar).
   Posições: js/data/radar-posicoes.js. Peças, cores e som: os do site (js/puzzles-motor.js, js/modules/sons.js). Teste: tools/teste-radar.js. */
(()=>{
const POS=window.RADAR_POSICOES,$=s=>document.querySelector(s),sleep=ms=>new Promise(r=>setTimeout(r,ms)),NOME={p:'peão',n:'cavalo',b:'bispo',r:'torre',q:'dama',k:'rei'},calmo=matchMedia('(prefers-reduced-motion:reduce)').matches;
const fem=p=>/[rq]/i.test(p),art=p=>fem(p)?'a':'o';
/* Guardado só neste aparelho; sem armazenamento, vale enquanto a página está aberta. */
let G={relogio:1};try{Object.assign(G,JSON.parse(localStorage.getItem('gambyte_radar')||'{}'))}catch(e){}
/* d de cada posição: dificuldade medida em lances de partidas reais, na escala do rating. n: terço dela dentro do tipo.
   Sem perigo não dá para medir em partida: d é suposta pelo número de peças. */
for(const t of ['solta','barata','conta','cravada']){const l=POS.filter(p=>p.p[0]&&p.p[0][2]===t).sort((a,b)=>a.d-b.d);l.forEach((p,i)=>p.n=Math.floor(3*i/l.length))}for(const p of POS)p.d??=[700,850,1000][p.n];
const TIPOS=['solta','barata','conta','cravada'];
/* Tudo numa escala só, a do rating: a dificuldade de um tabuleiro sai do nível da posição e do tempo dado,
   e a habilidade (uma por tipo de perigo) é a dificuldade em que a pessoa acerta 80%, mais 241 (Elo). */
const MEIA=350,dific=(d,s)=>d+MEIA*Math.log2(8/s),chance=(h,d)=>1/(1+10**((d-h)/400));
const tempoDe=(h,d)=>Math.max(2.5,Math.min(20,8*2**((d+241-h)/MEIA)));
/* Ponto de partida pelo rating das partidas (do DNA ou da escolha; sem nada, 760). Depois só o acerto manda. */
function inicial(rating){return rating?Math.max(600,Math.min(1600,600+(rating-600)*.75)):760}
function zeraH(){G.h=Object.fromEntries(TIPOS.map(t=>[t,{e:inicial(G.rating),f:0}]))}
if(!Array.isArray(G.rodadas))G.rodadas=[];if(!Array.isArray(G.vistos))G.vistos=[];G.pts??=800;G.pn??=0;G.melhor??=0;G.v=4;
/* Quem nunca jogou começa pelo rating do DNA, quando há um medido (js/modules/player-dna.js). É só leitura. */
function doDNA(){try{const c=JSON.parse(localStorage.getItem('gambyte_treino_ctx_v1')||'null');if(!c||!c.sites?.length)return 0;PlayerDNA.exigirConta(true);const cs={};c.sites.forEach((k,i)=>{if(c.nomes?.[i])cs[k]=c.nomes[i]});PlayerDNA.usarContas(cs,c.sites.length>1?'ambos':c.sites[0]);const r=PlayerDNA.rating(PlayerDNA.partidasDe(PlayerDNA.meusNomes()));return r.usados>=3&&!r.palpite?r.valor:0}catch(e){return 0}}
const dna=G.jogou||G.h&&G.rating?0:doDNA();if(dna)G.rating=dna;if(!G.h||dna)zeraH();
const guarda=()=>{try{localStorage.setItem('gambyte_radar',JSON.stringify(G))}catch(e){}};
const TIPO={solta:'Peça sem defesa',barata:'Atacada por peça mais barata',conta:'Conta da troca',cravada:'Defesa cravada'};
const VER={solta:'Achou uma peça sua atacada? Procure quem defende. Se ninguém defende, ela cai.',barata:'Veja se um peão ou outra peça que vale menos ataca a sua. Mesmo defendida, você perde na troca.',conta:'Peça defendida também cai: conte quem ataca e quem defende aquela casa.',cravada:'Quem protege o próprio rei não pode sair do lugar para defender.'};
let R,P,casas,vez,cel={},rel=null,t0=0,pausa=0,fase='';   // R: rodada; P: posição atual
function ler(f){const o={};let r=8,c=0;for(const x of f.split(' ')[0]){if(x==='/'){r--;c=0}else if(+x)c+=+x;else o['abcdefgh'[c++]+r]=x}return o}
const minha=sq=>casas[sq]&&(casas[sq]<'a')===(vez==='w');
const xy=sq=>{const c=sq.charCodeAt(0)-97,r=+sq[1]-1;return vez==='w'?[c,7-r]:[7-c,r]};
function desenha(){const t=$('#rd-tab');t.innerHTML='';cel={};for(let i=0;i<64;i++){const k=vez==='w'?i:63-i,sq='abcdefgh'[k&7]+(8-(k>>3)),b=document.createElement('button'),p=casas[sq];b.className='c '+(((k>>3)+(k&7))%2?'cd':'cl')+(minha(sq)?' minha':'');b.dataset.sq=sq;if(!(i&7))b.dataset.r=sq[1];if(i>55)b.dataset.f=sq[0];b.tabIndex=minha(sq)?0:-1;
b.setAttribute('aria-label',p?`${NOME[p.toLowerCase()]} ${p<'a'?'branc':'pret'}${art(p)} em ${sq}`:sq);if(p)b.innerHTML=`<img alt="" draggable="false" src="${GambytePuzzle.pecaSrc(p)}">`;cel[sq]=b;t.append(b)}
t.insertAdjacentHTML('beforeend','<svg id="rd-setas" viewBox="0 0 8 8" aria-hidden="true"></svg>');if(!calmo)t.animate([{opacity:.25},{opacity:1}],{duration:160})}
function marca(sq,tipo,sinal){cel[sq].querySelector('u')?.remove();const u=document.createElement('u');u.className=tipo;if(sinal)u.innerHTML=`<b>${sinal}</b>`;cel[sq].append(u);if(sinal&&!calmo)u.animate([{transform:'scale(.7)',opacity:0},{transform:'none',opacity:1}],{duration:150});return u}
function seta(de,para,fina){const p=casas[de]||'',[a,b]=xy(de).map(v=>v+.5),[c,d]=xy(para).map(v=>v+.5),dx=c-a,dy=d-b,L=Math.abs(dx*dy)===2&&/n/i.test(p),m=L?(Math.abs(dx)>Math.abs(dy)?[c,b]:[a,d]):[a,b],n=Math.hypot(c-m[0],d-m[1]),x=(c-m[0])/n,y=(d-m[1])/n,s=L?[m[0]-a,m[1]-b].map(v=>v/Math.hypot(m[0]-a,m[1]-b)):[x,y],tx=c-x*.12,ty=d-y*.12,bx=tx-x*.42,by=ty-y*.42;
if(fina)return $('#rd-setas').insertAdjacentHTML('beforeend',`<path class="fina" d="M${a} ${b}L${c} ${d}" stroke="#fff" stroke-width=".09" stroke-dasharray=".2 .14" style="filter:drop-shadow(0 0 .05px #000)"/>`);
$('#rd-setas').insertAdjacentHTML('beforeend',`<g opacity=".88"><polyline points="${a+s[0]*.28},${b+s[1]*.28} ${L?m+' ':''}${bx},${by}" fill="none" stroke="#ff9a1f" stroke-width=".2"/><path fill="#ff9a1f" d="M${bx-y*.27} ${by+x*.27}L${tx} ${ty}L${bx+y*.27} ${by-x*.27}Z"/></g>`)}
function fala(t,s='',c=''){const f=$('#rd-fala');f.className=c;$('#rd-txt').className=fase==='exemplo'?'ex':t||c?'res':'';f.innerHTML='';if(t){const b=document.createElement('strong');b.textContent=t;f.append(b)}if(s){const b=document.createElement('span');b.textContent=s;f.append(b)}}
function botao(t,forte,fn){const b=$('#rd-bt');b.textContent=t;b.className='rd-bt'+(forte?' f':'');b.onclick=fn;b.hidden=!t}
/* Relógio: uma animação de transform; o fim dela é o fim do tempo. Para quando a página sai da vista. */
let tique=0;function liga(s){const b=$('#rd-barra');$('#rd-tempo').style.visibility=s?'':'hidden';clearInterval(tique);t0=performance.now();rel=null;if(!s)return;rel=b.firstElementChild.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:s*1000,fill:'forwards'});rel.onfinish=()=>acabou();
const m=()=>{$('#rd-seg').textContent=Math.max(0,Math.ceil(s-(rel.currentTime||0)/1000))+' s'};m();tique=setInterval(m,200)}
function para(){const s=(performance.now()-t0)/1000;clearInterval(tique);if(rel){rel.onfinish=null;rel.pause()}return s}
document.addEventListener('visibilitychange',()=>{if(!/radar|lance/.test(fase))return;if(document.hidden){pausa=performance.now();rel&&rel.pause()}else if(pausa){t0+=performance.now()-pausa;pausa=0;rel&&rel.play()}});
// No exemplo, só posição em que cada seta vem de um lado: atacantes na mesma linha ficam uma seta por cima da outra
const claro=x=>{const l=(x[6]||x[1]).split(' ').map(s=>Math.atan2(s.charCodeAt(0)-x[0].charCodeAt(0),s[1]-x[0][1]));return new Set(l).size===l.length};
const daVez=(i,q)=>{const x=POS[i];if(q.claro&&!(x.p.length===1&&claro(x.p[0])))return false;return q.nada?!x.p.length&&(!q.t||x.q.includes(q.t)):x.p.length&&x.p[0][2]===q.t&&(!q.lance||x.l)};
// Na rodada misturada, os quatro tipos saem da mesma faixa de dificuldade (a que todos têm); fora dela, comparar tipos seria injusto. O resto do ajuste vem do tempo.
const FAIXA=[650,1000];
/* Só as últimas vistas são evitadas. Sem limite, perto da 15ª rodada acabavam as inéditas do nível da pessoa, vinham as difíceis demais e a pontuação caía
   (jogador simulado de 1000: de 1024 para 929). Com 150, umas 10 rodadas, fica parada até a 60ª. */
const VISTOS=150;
// Dificuldade mais perto da pessoa (a que ela acerta 80% em 8 s); no treino, primeiro o terço pedido. A já vista só entra se a nova estiver muito longe, e a vista há mais tempo vem antes
function sorteia(q){const alvo=R.modo==='misto'?Math.max(FAIXA[0],Math.min(FAIXA[1],forca(q)-241)):forca(q)-241,custo=i=>{const v=G.vistos.lastIndexOf(i),l=Math.abs(POS[i].d-alvo);return(q.n===undefined?l/250:Math.abs(POS[i].n-q.n)+l/2500)+(v<0?0:1.5+v/1e4)},todas=mistura(POS.map((p,i)=>i).filter(i=>daVez(i,q))),novas=todas.filter(i=>!R.usadas.includes(i)),l=novas.length?novas:todas;return l.reduce((a,b)=>custo(b)<custo(a)?b:a)}
/* Na rodada misturada todos os tipos usam a média: com um ritmo por tipo, todos iriam a 80% e o ponto fraco sumiria. No treino vale o do tipo. */
const media=()=>TIPOS.reduce((a,t)=>a+G.h[t].e,0)/4,forca=q=>R.modo==='treino'?G.h[R.t].e:media();
const mistura=l=>{for(let i=l.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[l[i],l[j]]=[l[j],l[i]]}return l};
function abre(modo,t,plano){R={modo,t,plano,rel:!!G.relogio,ganho:0,i:0,usadas:[],notas:[],tempos:[],errados:0,seguidos:0,p:{}};$('#rd-inicio').hidden=$('#rd-fim').hidden=true;$('#rd-jg').hidden=false;tela('jogo')}
/* Rodada misturada: 3 de cada tipo e 2 sem perigo, na dificuldade da pessoa. */
function descobre(){abre('misto',pendente(),mistura([...TIPOS,...TIPOS,...TIPOS].map(t=>({t})).concat({nada:1},{nada:1})));proxima()}
/* Fecha o treino: 5 tabuleiros misturados, porque no treino a pessoa já sabe o que procurar. */
function curta(t){const o=mistura(TIPOS.filter(x=>x!==t));abre('misto',t,mistura([{t},{t},{t:o[0]},{t:o[1]},{nada:1}]));R.curta=1;proxima()}
/* Treino de um tipo: 8 tabuleiros do fácil ao difícil, 2 deles sem perigo mas parecidos, e 2 lances. */
function treina(t){const l=[0,0,1,1,1,2,2,2].map(n=>({t,n})),a=1+Math.floor(Math.random()*3);l[a].nada=l[a+3].nada=1;abre('treino',t,l.concat({t,n:1,lance:1},{t,n:2,lance:1}));exemplo()}
function exemplo(){const k=sorteia({t:R.t,n:0,claro:1});poe(k);fase='exemplo';liga(0);painel();$('#rd-pos').textContent=$('#rd-vezk').textContent='Exemplo';$('#rd-perg').textContent=TIPO[R.t];for(const x of P.p)aponta(x);fala('',P.p[0][3]+' '+VER[R.t]);R.seguidos=0;botao('Entendi',1,proxima)}
function poe(k){R.usadas.push(k);G.vistos=G.vistos.filter(i=>i!==k);G.vistos.push(k);G.vistos=G.vistos.slice(-VISTOS);P=POS[k];R.toques=0;R.achou=[];vez=P.f.split(' ')[1];casas=ler(P.f);desenha()}
function aponta(x){marca(x[0],'falta','!');for(const de of (x[6]||x[1]).split(' '))seta(de,x[0]);if(x[5])seta(x[5],Object.keys(casas).find(s=>minha(s)&&/k/i.test(casas[s])),1)}
function proxima(){if(R.i>=R.plano.length)return final();if(R.seguidos>1)return exemplo();const q=R.plano[R.i++],jogar=q.lance;poe(sorteia(q));
painel();const cor=`Você está de ${vez==='w'?'brancas':'pretas'}.`;$('#rd-vezk').textContent=cor;
const com=R.rel&&(R.modo==='treino'?R.i>1:G.jogou);G.jogou=1;R.T=com?tempoDe(forca(q),P.d):0;const s=R.T;if(jogar){fase='lance';fala('',cel1()?cor:'');$('#rd-perg').textContent='Jogue o lance que salva a peça';botao('Não sei, mostrar',0,()=>errou('Veja a peça em perigo.',salva()));liga(com?s*2.2:0)}else{fase='radar';fala('',cel1()?cor:'');$('#rd-perg').textContent='Toque nas suas peças em perigo';botao('Nenhuma em perigo',0,nenhuma);liga(com?s:0)}}
const cel1=()=>document.documentElement.classList.contains('ta-on'),som=s=>window.Sons?.tocar(s);
/* No celular, jogando e parado são duas telas (js/tela-app.js). */
function tela(t){$('#rd-jogo').dataset.t=t;window.TelaApp?.atualizar()}
addEventListener('rd-voltar',()=>inicio());
/* Passo grande nos primeiros tabuleiros, pequeno depois; dobra com 6 acertos ou 2 erros seguidos (G.sq). Perto de 80% de acerto, para de mexer. */
function anota(v,seg){R.notas.push(v);if(v)R.tempos.push(seg);const q=R.plano[R.i-1],d=dific(P.d,R.T||20);if(R.modo==='misto')(R.b||=[]).push([q.nada?-1:TIPOS.indexOf(q.t),Math.round(d),v]);G.sq=v===1?Math.max(0,G.sq||0)+1:v?0:Math.min(0,G.sq||0)-1;if(!q.lance){const c=R.p[q.nada?'nada':q.t]||=[0,0];c[0]+=v>0;c[1]++;if(!q.nada)R.seguidos=v||R.modo==='misto'?0:R.seguidos+1}
for(const t of TIPOS){const x=G.h[t],peso=q.t===t?1:!q.t||(R.modo==='misto'&&x.f<9)?.35:0;if(!peso)continue;const K=(x.f<3?220:x.f<9?110:40)*(G.sq>5||G.sq<-1?2:1);x.e=Math.max(300,Math.min(2600,x.e+K*peso*(v-chance(x.e,d))));if(q.t===t)x.f++}
if(R.modo==='misto'&&R.T)pontua(v,seg);painel();guarda()}
/* Pontuação do Radar: a conta do rating dos Puzzles (js/puzzles-motor.js, registrar). Resolver antes da metade do tempo conta como tabuleiro mais difícil.
   Só rodada misturada com relógio: no treino a pessoa já sabe o que procurar. Quem está 400 acima do tabuleiro não ganha mais nada com ele. */
function pontua(v,seg){const d=dific(P.d,v===1?Math.max(2,R.T/2,Math.min(seg,R.T)):R.T),K=G.pn<10?60:G.pn<30?40:G.pn<100?24:16,antes=G.pts;let g=K*(v-chance(G.pts,d));if(g>0&&G.pts>d+400)g=0;G.pts=Math.max(100,Math.round(G.pts+g));G.pn++;R.ganho+=G.pts-antes;if(G.pn>=10)G.melhor=Math.max(G.melhor,G.pts)}
const sinal=n=>n>0?'+'+n:n<0?'−'+-n:'0';
function painel(){const N=R.plano.length,vale=R.modo==='misto'&&R.rel;$('#rd-rt').textContent=R.modo==='treino'?'Seu treino':'Sua rodada';$('#rd-pos').textContent=`${Math.max(1,R.i)} de ${N}`;const ac=R.notas.filter(v=>v===1).length;$('#rd-ac').textContent=ac;$('#rd-ac').nextElementSibling.textContent=ac===1?'certo':'certos';
$('.pts').textContent=G.pts;const e=$('.dl');e.textContent=vale?sinal(R.ganho):'';e.className='dl '+(R.ganho>0?'s':R.ganho<0?'n':'');$('.mel').textContent=!R.rel?'Sem relógio, não vale pontos':R.modo==='treino'?'Treino não vale pontos':G.melhor?'Melhor marca: '+G.melhor:'';
$('#rd-fita').innerHTML=Array.from({length:N},(_,i)=>{const v=R.notas[i];return v===undefined?`<i${i===R.notas.length?' class="a"':''}></i>`:v===1?'<i class="s">✓</i>':v?'<i class="m">½</i>':'<i class="n">✕</i>'}).join('');$('#rd-fita').setAttribute('aria-label',R.notas.map((v,i)=>`${i+1}: ${v===1?'certo':v?'meio acerto':'errado'}`).join(', ')||'Nenhum tabuleiro feito')}
async function certo(t,s=''){fase='';som('acerto');anota(R.toques?.5:1,para());fala(t,s,'bom');botao('');const r=R,i=R.i;await sleep(s?1500:900);if(R===r&&R.i===i&&fase==='')proxima()}
function errou(t,mais=''){const seg=para();fase='';som('erro');anota(0,seg);const f=P.p.filter(x=>!R.achou.includes(x[0]));for(const x of f)aponta(x);
const resto=f.slice(1).map(x=>x[0]);fala(t,f.length?f[0][3]+(resto.length?` Também em perigo: ${resto.join(', ')}.`:'')+mais:'Nenhuma peça sua estava em perigo.','mau');segue()}
function segue(){$('#rd-txt').classList.add('fim');botao(R.i>=R.plano.length?'Ver o resultado':'Próxima',1,proxima);$('#rd-bt').focus({preventScroll:true})}
const acabou=()=>errou('Tempo esgotado.',fase==='lance'?salva():'');
function nenhuma(){if(fase!=='radar')return;P.p.length?errou(R.achou.length?'Faltou peça.':'Tinha peça em perigo.'):certo('Isso, nenhuma em perigo.')}
function toca(sq){if(!minha(sq)||cel[sq].querySelector('u'))return;const p=casas[sq];if(/k/i.test(p))return fala('','O rei não conta aqui.');
if(P.p.some(x=>x[0]===sq)){R.achou.push(sq);marca(sq,'ok','✓');if(R.achou.length===P.p.length)certo('Isso!');else{fala('Achou uma.','Ainda tem mais.','bom');botao('Mostrar o que falta',0,nenhuma)}return}
R.toques++;R.errados++;marca(sq,'nao','✕');const pq=P.s[sq]||`Ninguém ataca ${art(p)} ${NOME[p.toLowerCase()]} de ${sq}.`;if(R.toques>1){errou('Dois toques errados.');if(!P.p.length)fala('Dois toques errados.',pq+' Não havia nenhuma em perigo.','mau');return}
fala('Essa não.',pq,'mau');if(rel){const d=rel.effect.getComputedTiming().duration;rel.currentTime=Math.min(d,rel.currentTime+2000);t0-=2000}}
let sel=null;const destinos=sq=>Object.keys(P.l).filter(u=>u.slice(0,2)===sq);
function limpa(){sel=null;for(const u of document.querySelectorAll('u.sel,u.ir'))u.remove()}
function escolhe(sq){limpa();const d=destinos(sq);if(!d.length){fala('',minha(sq)?'Essa peça não tem lance.':'');return}sel=sq;marca(sq,'sel');for(const u of d)marca(u.slice(2),casas[u.slice(2)]?'ir cap':'ir')}
function move(u,rapido){const a=u.slice(0,2),b=u.slice(2,4),p=casas[a],pecas=[[a,b]];if(/k/i.test(p)&&Math.abs(a.charCodeAt(0)-b.charCodeAt(0))===2)pecas.push(b[0]==='g'?['h'+a[1],'f'+a[1]]:['a'+a[1],'d'+a[1]]);
for(const [x,y] of pecas){const img=cel[x].querySelector('img'),[x1,y1]=xy(x),[x2,y2]=xy(y);cel[y].querySelector('img')?.remove();cel[y].append(img);casas[y]=casas[x];delete casas[x];img.style.transform='';if(!rapido&&!calmo){const w=100/.96;img.animate([{transform:`translate(${(x1-x2)*w}%,${(y1-y2)*w}%)`},{transform:'none'}],{duration:180,easing:'cubic-bezier(.2,.75,.2,1)'})}}marca(a,'ult');marca(b,'ult')}
// Um exemplo, de preferência com a própria peça atacada saindo dali
function salva(){const l=Object.keys(P.l).filter(u=>P.l[u]===1),u=l.find(u=>u.slice(0,2)===P.p[0][0])||l[0],c=ler(P.f),p=c[u.slice(0,2)];return ` Um lance que salva: ${/k/i.test(p)&&/^e.[gc]/.test(u)&&u[0]==='e'?'roque':NOME[p.toLowerCase()]+' de '+u.slice(0,2)+' para '+u.slice(2)}.`}
function joga(u,rapido){const v=P.l[u],alvo=P.p[0];limpa();if(v===1){move(u,rapido);const n=casas[u.slice(2,4)]&&alvo[0]===u.slice(0,2)?u.slice(2,4):alvo[0];marca(n,'ok','✓');return certo('Boa!','Assim você não perde material.')}
anota(0,para());fase='';som('erro');move(u,rapido);marca(u.slice(2,4),'nao','✕');seta(v[0].slice(0,2),v[0].slice(2,4));fala('Esse lance não resolve.',v[1]+salva(),'mau');segue()}
/* Um caminho só para toque, mouse, arrasto e teclado. */
let arr=null,pulou=0;const casaEm=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest?.('#rd-tab .c')?.dataset.sq;
function aciona(sq){if(fase==='radar')toca(sq);else if(fase==='lance'){if(sel&&P.l[sel+sq])joga(sel+sq);else if(minha(sq)&&sq!==sel)escolhe(sq);else limpa()}}
$('#rd-tab').addEventListener('pointerdown',e=>{if(e.button)return;const sq=casaEm(e);if(!sq)return;pulou=performance.now();if(fase==='lance'&&minha(sq)&&!(sel&&P.l[sel+sq])){if(sel!==sq)escolhe(sq);if(sel===sq)arr={sq,x:e.clientX,y:e.clientY,img:cel[sq].querySelector('img')};return}aciona(sq)});
addEventListener('pointermove',e=>{if(!arr)return;const dx=e.clientX-arr.x,dy=e.clientY-arr.y;if(!arr.foi&&Math.hypot(dx,dy)<6)return;arr.foi=1;cel[arr.sq].style.zIndex=5;arr.img.style.transform=`translate(${dx}px,${dy}px) scale(1.15)`});
const solta=e=>{if(!arr)return;const a=arr,sq=casaEm(e);arr=null;cel[a.sq].style.zIndex='';if(!a.foi)return;a.img.style.transform='';if(e.type==='pointerup'&&fase==='lance'&&P.l[a.sq+sq])joga(a.sq+sq,1)};addEventListener('pointerup',solta);addEventListener('pointercancel',solta);
$('#rd-tab').addEventListener('click',e=>{if(e.detail===0&&performance.now()-pulou>400){const b=e.target.closest('.c');b&&aciona(b.dataset.sq)}});
const num=v=>String(v).replace('.',',');
/* ── Ponto fraco ── Só valem rodadas misturadas; as de um tipo, só depois do último treino dele. No máximo as 6 mais novas. */
const mistas=l=>l.filter(x=>x.m==='misto'),soma=(l,t)=>mistas(l).slice(-6).reduce((a,x)=>[a[0]+(x.p[t]?.[0]||0),a[1]+(x.p[t]?.[1]||0)],[0,0]);
const ultimo=t=>G.rodadas.findLastIndex(x=>x.m==='treino'&&x.t===t),agora=t=>soma(G.rodadas.slice(ultimo(t)+1),t);
function antes(t){const l=G.rodadas.slice(0,ultimo(t)),i=l.findLastIndex(x=>x.m==='treino'&&x.t===t);return soma(l.slice(i+1),t)}
/* Ponto fraco: errar mais do que o esperado. O esperado sai da dificuldade e do tempo de cada tabuleiro e da força que a pessoa mostrou nos OUTROS tipos,
   começando pelo rating dela. Rodadas antigas só têm a contagem: valem com a dificuldade do meio. */
const LIM=2.6,DESCUIDO=.2,SOBRA=1.5;   // medidos com jogadores simulados: folga exigida, descuido que qualquer um tem até no tabuleiro fácil e erros a mais que o esperado
const tabs=t=>mistas(G.rodadas.slice(ultimo(t)+1)).slice(-6).flatMap(x=>{const k=TIPOS.indexOf(t);if(x.b)return x.b.filter(b=>b[0]===k).map(b=>[b[1],b[2]]);const [c,n]=x.p[t]||[0,0];return Array.from({length:n},(_,i)=>[900,+(i<c)])});
function espera(l,outros){let h=inicial(G.rating),u=0;for(let k=0;k<12;k++){let g1=(inicial(G.rating)-h)/9e4,g2=1/9e4;u=g2;for(const [d,v] of outros){const p=(1-DESCUIDO)*chance(h,d);g1+=(v-p)*.005756;u+=p*(1-p)*3.31e-5}h+=Math.max(-300,Math.min(300,g1/u))}let e=0,s=0,m=0;for(const [d] of l){const p=(1-DESCUIDO)*chance(h,d);e+=p;s+=p*(1-p);m+=p*(1-p)*.005756}return{e,z:(e-l.reduce((a,x)=>a+x[1],0))/Math.sqrt(s+m*m/u+.1)}}
function diag(){const T=Object.fromEntries(TIPOS.map(t=>[t,tabs(t)]));const l=TIPOS.map(t=>{const [c,n]=agora(t);return{t,c,n,...espera(T[t],TIPOS.filter(x=>x!==t).flatMap(x=>T[x]))}}).sort((a,b)=>b.z-a.z);return l.some(x=>x.n<3)||l[0].z<LIM||l[0].e-l[0].c<SOBRA?null:l[0]}
const pendente=()=>{const u=G.rodadas.at(-1);return u&&u.m==='treino'?u.t:null};
const linhas=l=>{$('#rd-fd').innerHTML=l.map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')};
function final(){fase='';const s=R.notas.reduce((a,b)=>a+b,0),t=R.tempos.length?R.tempos.reduce((a,b)=>a+b,0)/R.tempos.length:0,N=R.plano.length;
/* Fica no aparelho para medir depois: modo, acertos, segundos por acerto, dificuldade média, relógio e [achou, viu] por tipo; b: [tipo, dificuldade com o tempo dado, acerto] de cada tabuleiro. */
G.rodadas.push({d:Date.now(),m:R.modo,...(R.modo==='treino'?{t:R.t}:{}),a:s,t0:+t.toFixed(1),n:Math.round(R.usadas.reduce((x,k)=>x+POS[k].d,0)/R.usadas.length),g:R.ganho,pts:G.pts,r:+R.rel,p:R.p,...(R.b?{b:R.b}:{})});if(G.rodadas.length>60)G.rodadas.shift();guarda();
const D=diag(),conf=R.modo==='misto'&&R.t;$('#rd-fita2').innerHTML=$('#rd-fita').outerHTML.replace('id="rd-fita"','');const pl=R.modo==='misto'&&R.rel?[['Pontuação do Radar',`${G.pts} (${sinal(R.ganho)})`],...(G.melhor?[['Melhor marca',G.melhor]]:[])]:R.modo==='misto'?[['Pontuação do Radar','Sem relógio, não vale']]:[];
linhas([['Acertos',`${num(s)} de ${N}`],['Tempo médio',t?num(t.toFixed(1))+' s por acerto':'Sem acertos'],...pl]);
if(R.modo==='treino'){$('#rd-ft').textContent='Treino feito';$('#rd-fp').textContent=TIPO[R.t]+'. Agora misturado, sem saber o que procurar.';const c=R.t;botaoF('Fechar com 5 misturados',()=>curta(c))}
else{const de=([c,n])=>n?`${c} de ${n}`:'sem rodada misturada';if(conf){const g=agora(conf),a=antes(conf);$('#rd-ft').textContent=TIPO[conf];linhas([['Antes do treino',de(a)],['Agora',de(g)],...pl]);$('#rd-fp').textContent=g[1]<6||a[1]<6?'Achadas em rodadas misturadas. Ainda é pouco para comparar.':'Achadas em rodadas misturadas.'}
else if(D){$('#rd-ft').textContent='Seu ponto fraco: '+TIPO[D.t];$('#rd-fp').textContent=`Você achou ${D.c} de ${D.n}. Pela dificuldade, o esperado era ${Math.round(D.e)}.`}
else{$('#rd-ft').textContent='Ainda não dá para saber seu ponto fraco';$('#rd-fp').textContent=R.notas.filter(v=>!v).length<2?'Quase nada escapou. Outra rodada mostra melhor.':'Nenhum tipo escapou bem mais que o esperado. Outra rodada mostra melhor.'}
D?botaoF(conf?'Treinar: '+TIPO[D.t]:'Treinar isso',()=>treina(D.t)):botaoF('Outra rodada',descobre)}
$('#rd-jg').hidden=true;$('#rd-fim').hidden=false;tela('fim');$('#rd-f1').focus({preventScroll:true})}
function botaoF(t,fn){$('#rd-f1').textContent=t;$('#rd-f1').onclick=fn}
/* Um botão principal: descobrir, conferir o treino que acabou ou treinar o ponto fraco. */
function inicio(){if(/radar|lance/.test(fase))para();fase='inicio';$('#rd-fim').hidden=$('#rd-jg').hidden=true;$('#rd-inicio').hidden=false;tela('inicio');$('#rd-semr').checked=!G.relogio;for(const b of document.querySelectorAll('#rd-fx [data-f]'))b.setAttribute('aria-checked',+b.dataset.f===G.rating);
const novo=!mistas(G.rodadas).length,c=pendente(),D=c?null:diag(),v=$('#rd-vai'),w=$('#rd-vai2');$('#rd-regras').hidden=!novo;$('#rd-fx').hidden=!!G.jogou||!!dna;$('#rd-it').textContent=c?'Falta conferir o treino':D?'Seu ponto fraco: '+TIPO[D.t]:novo?'Ache o perigo antes do adversário':'Radar de perigo';if(!R){P=POS.find(x=>x.n===0&&x.p[0]&&x.p[0][2]==='solta'&&x.f.endsWith('w'));vez='w';casas=ler(P.f);desenha();aponta(P.p[0])}$('#rd-sit').hidden=novo&&!c&&!dna;w.hidden=!c&&!D;
if(c){$('#rd-sit').textContent=`Você treinou: ${TIPO[c]}. São 5 tabuleiros novos, misturados.`;v.textContent='Conferir o treino';v.onclick=()=>curta(c);w.textContent='Treinar de novo';w.onclick=()=>treina(c)}
else if(D){$('#rd-sit').textContent=`Você achou ${D.c} de ${D.n}. Pela dificuldade, o esperado era ${Math.round(D.e)}.`;v.textContent='Treinar isso';v.onclick=()=>treina(D.t);w.textContent='Rodada misturada';w.onclick=descobre}
else{$('#rd-sit').textContent=novo?`Começa pelo seu nível no DNA: ${dna}.`:'Ainda não dá para saber seu ponto fraco. Outra rodada mostra melhor.';v.textContent=novo?'Descobrir meu ponto fraco':'Outra rodada';v.onclick=descobre}}
$('#rd-semr').onchange=e=>{G.relogio=+!e.target.checked;guarda()};for(const b of document.querySelectorAll('#rd-fx [data-f]'))b.onclick=()=>{G.rating=+b.dataset.f;zeraH();guarda();inicio()};
$('#rd-f2').onclick=$('#rd-sair').onclick=inicio;inicio();
/* A página aparece de uma vez, já com as peças (js/pz-cedo.js). */
Promise.race([Promise.all([...document.querySelectorAll('#rd-tab img')].map(i=>i.decode().catch(()=>{})).concat(document.fonts?.ready)),sleep(1200)]).then(()=>document.documentElement.classList.remove('pz-montando'));
})();
