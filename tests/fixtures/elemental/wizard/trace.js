// UltimateWizard.apk · assets/traco.js, with noise and palette from palco.js and ui.js.
import * as G from './symbols.js';
const T={fundo:[22,14,28],fundo2:[34,22,40],borda:[104,76,96],claro:[236,218,184],fraco:[164,142,140],ouro:[250,190,84],alma:[196,150,255],mal:[236,92,72],bom:[150,220,140],esc:[10,6,14]};
const COR=[[1,.56,.18],[.36,.68,1],[.66,.96,.84],[.86,.66,.36]],COR8=COR.map(c=>c.map(v=>Math.round(v*255))),NOME=['Fogo','Água','Ar','Terra'];COR8[4]=T.alma;
function sorteio(s){return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const RU=new Float32Array(4096);{const r=sorteio(9);for(let i=0;i<4096;i++)RU[i]=r();}
const ruido=(x,y)=>{const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y,a=u*u*(3-2*u),b=v*v*(3-2*v),h=(i,j)=>RU[((i*73+j*151)&4095)];return(h(X,Y)*(1-a)+h(X+1,Y)*a)*(1-b)+(h(X,Y+1)*(1-a)+h(X+1,Y+1)*a)*b;};
const R=Math.random,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,mist=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const FOGO=[[255,250,214],[255,206,92],[250,134,38],[196,58,26],[96,30,34]],TERRA=[[232,200,142],[178,136,84],[112,76,50],[52,34,32]];
export class Traco{
  constructor(U){this.U=U;this.fa=[];this.vai=[];this.t=0;}
  pt(x,y,c,a=1){const P=this.U.P;x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=P.W||y>=P.H)return;const p=(y*P.W+x)*4,q=P.px;q[p+3]=Math.max(q[p+3],255*a);q[p]+=(c[0]-q[p])*a;q[p+1]+=(c[1]-q[p+1])*a;q[p+2]+=(c[2]-q[p+2])*a;}
  faisca(x,y,c,o={}){if(this.fa.length<420)this.fa.push({x,y,vx:(o.vx||0)+(R()-.5)*(o.e??20),vy:(o.vy||0)+(R()-.5)*(o.e??20),g:o.g||0,v:o.v||.5,v0:o.v||.5,c,s:o.s||1,puxa:o.puxa});}
  // um risco inteiro. el -1 = ainda sem dono; k = força (0..1); a = opacidade
  linha(pts,el,o={}){const L=G.comp(pts);if(!(L>0))return;const n=Math.min(230,Math.max(2,Math.ceil(L*1.15))),d=G.divide(pts,n),t=this.t,k=o.k??1,a=o.a??1,r=ruido;
    const nor=i=>{const p=d[Math.max(0,i-1)],q=d[Math.min(n-1,i+1)],x=q[0]-p[0],y=q[1]-p[1],l=Math.hypot(x,y)||1;return[-y/l,x/l];};
    if(el<0||el>3){for(let i=0;i<n;i++){const [x,y]=d[i],[u,v]=nor(i),q=.55+.45*Math.sin(i*.4-t*14);this.pt(x+u*1.3,y+v*1.3,T.alma,.42*a);this.pt(x-u*1.3,y-v*1.3,T.alma,.42*a);this.pt(x,y,mist([214,178,255],[255,252,240],q),a);}}
    else if(el===0){for(let i=0;i<n;i++){const [x,y]=d[i],h=(1.5+r(i*.33,t*8)*7.5*(i%3?.7:1))*k;for(let j=Math.ceil(h);j>=0;j--){const u=j/(h+.01),c=FOGO[Math.min(4,(u*4.4)|0)];this.pt(x+Math.sin(j*.7+t*9+i*.2)*u*1.3,y-j,c,a*(1-u*.45));}this.pt(x,y+1,FOGO[2],a*.9);this.pt(x+1,y,FOGO[1],a*.7);}}
    else if(el===1){for(let i=0;i<n;i++){const [x,y]=d[i],[u,v]=nor(i),w=Math.sin(i*.30-t*8)*1.1*k;for(let j=-2;j<=2;j++){const q=Math.sin(i*.42-t*11+j*.5);this.pt(x+u*(j*.8+w),y+v*(j*.8+w),Math.abs(j)===2?[24,62,150]:q>.62?[232,250,255]:j<0?[118,196,255]:[58,132,236],a*(Math.abs(j)===2?.75:1));}}}
    else if(el===2){for(const s of [-1,1])for(let i=0;i<n;i++){if(((i-t*46*(s>0?1:.8)|0)%19+19)%19<4)continue;const [x,y]=d[i],[u,v]=nor(i),w=Math.sin(i*.26+t*9+s*1.57)*2.5*k;this.pt(x+u*w,y+v*w,s>0?[236,255,250]:[126,226,200],a);this.pt(x+u*(w+.8),y+v*(w+.8),[88,176,160],a*.45);}}
    else{for(let i=0;i<n;i+=3){const [x,y]=d[i],h=(i*7+3)%5,X=Math.round(x+(h%3-1)*.7),Y=Math.round(y+((h*2)%3-1)*.7),b=k>.5?2:1;for(let j=-b;j<=b;j++)for(let m=-b;m<=b;m++){if(Math.abs(j)+Math.abs(m)>b+1-(h&1))continue;this.pt(X+m,Y+j,j===b||m===b?TERRA[3]:j<0&&m<=0?TERRA[0]:h===2&&!j?TERRA[2]:TERRA[1],a);}}}
    // o que cai, sobe e voa do risco
    if(!o.quieto)for(let q=0;q<(o.solta??2);q++){const [x,y]=d[(R()*n)|0];if(el===0&&R()<.8)this.faisca(x,y-3,FOGO[(R()*3)|0],{vy:-26,e:22,v:.35+R()*.4,g:-14});else if(el===1&&R()<.5)this.faisca(x,y+2,[150,214,255],{vy:14,e:6,v:.45+R()*.3,g:120});else if(el===2&&R()<.5)this.faisca(x,y,[214,255,244],{vx:26,e:34,v:.25+R()*.3});else if(el===3&&R()<.35)this.faisca(x,y+2,TERRA[(R()*3)|0],{e:12,v:.4+R()*.3,g:170,s:R()<.3?2:1});else if((el<0||el>3)&&R()<.5)this.faisca(x,y,[232,206,255],{e:16,v:.3+R()*.3});}}
  ponta(x,y,el){const c=el<0?[255,240,255]:COR8[el];for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const d=i*i+j*j;if(d<11)this.pt(x+i,y+j,d<3?[255,255,250]:c,d<3?1:d<6?.75:.3);}}
  // deu certo: o risco estoura em luz e corre para a mão de quem desenhou
  pega(pts,el,para,o={}){const d=G.divide(pts,Math.min(150,Math.max(20,G.comp(pts)|0)));this.vai.push({d,el,para,t:0,b:o.b});const c=COR8[el];for(let i=0;i<d.length;i+=2)for(let q=0;q<(o.perfeito?3:1);q++)this.faisca(d[i][0],d[i][1],R()<.35?[255,255,240]:o.perfeito&&R()<.5?T.ouro:c,{e:o.perfeito?110:70,v:.25+R()*.35});}
  // não deu: o risco apaga e cai em cinza
  falha(pts){for(const [x,y] of G.divide(pts,Math.min(90,Math.max(8,G.comp(pts)*.8|0))))this.faisca(x,y,[126+R()*50,112+R()*40,132+R()*40],{e:9,vy:-4,g:70+R()*50,v:.4+R()*.45});}
  passo(){this.t+=1/30;for(const v of this.vai)v.t++;this.vai=this.vai.filter(v=>v.t<15);let n=0;for(const f of this.fa){f.v-=1/30;if(f.v<=0)continue;f.vy+=f.g/30;f.x+=f.vx/30;f.y+=f.vy/30;this.fa[n++]=f;}this.fa.length=n;}
  desenha(){for(const v of this.vai){const [hx,hy]=v.para(),n=v.d.length,u=v.t;if(u<4){this.linha(v.d,v.el,{k:1.5,solta:4});if(u<3)for(const [x,y] of v.d){this.pt(x,y,[255,255,245]);this.pt(x+1,y,[255,255,245],.8);this.pt(x,y+1,[255,255,245],.8);}}else{const e=(u-3)/12,p=v.d.map(([x,y],i)=>{const q=cl(e*1.7-(1-i/n)*.7),s=q*q*(3-2*q),g=Math.sin(s*3.14)*9;return[x+(hx-x)*s+g*Math.sin(i*.2),y+(hy-y)*s-g];});this.linha(p,v.el,{k:1-e*.6,solta:3});}}
    for(const f of this.fa){const a=Math.min(1,f.v/f.v0*1.6);for(let j=0;j<f.s;j++)for(let i=0;i<f.s;i++)this.pt(f.x+i,f.y+j,f.c,a);}}
  // símbolo pequeno, gravado ou aceso. k = quanto já foi desenhado
  marca(s,x,y,w,c,o={}){const f=G.S[s].f[0],n=Math.round(w*(o.n||4.6)),d=G.divide(f,n),b=G.caixa(f),q=o.k??1,m=Math.max(b[2],b[3]),e=(w-1)/m,ox=(w-1-b[2]*e)/2,oy=(w-1-b[3]*e)/2,pr=[];for(let i=0;i<n*q;i++)pr.push([Math.round(x+ox+(d[i][0]-b[0])*e),Math.round(y+oy+(d[i][1]-b[1])*e)]);
    if(o.fundo)for(const [i,j] of pr)for(const [u,v] of [[-1,0],[1,0],[0,-1],[0,1],[1,1]])this.pt(i+u,j+v,o.fundo,o.af??.8);if(o.sulco)for(const [i,j] of pr)this.pt(i+1,j+1,o.sulco,.9);for(const [i,j] of pr)this.pt(i,j,c,o.a??1);}
  // mão que mostra como se faz: o risco completo pontilhado e a ponta que percorre
  guia(s,cx,cy,w,t){const S=G.S[s],f=S.f[0],b=G.caixa(f),m=Math.max(b[2],b[3]),e=w/m,p=f.map(([x,y])=>[cx+(x-b[0]-b[2]/2)*e,cy+(y-b[1]-b[3]/2)*e]),L=G.comp(p),d=G.divide(p,Math.ceil(L)),n=d.length,dur=.55+L/95,u=cl((t%(dur+.8))/dur),k=Math.max(2,Math.round(n*u));
    for(let i=0;i<n;i+=3)this.pt(d[i][0],d[i][1],mist(COR8[S.el],[20,14,26],.45));if(d.length)this.ponta(d[0][0],d[0][1],-1);if(k>2)this.linha(d.slice(0,k),S.el,{solta:1});const q=d[k-1];this.ponta(q[0],q[1],S.el);}
}
