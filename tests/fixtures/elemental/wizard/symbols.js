// UltimateWizard.apk · assets/simbolos.js (ES module)
const circ=(cx,cy,r,a0,a1,n=24)=>[...Array(n+1)].map((_,i)=>{const a=a0+(a1-a0)*i/n;return[cx+Math.cos(a)*r,cy+Math.sin(a)*r];}),TAU=Math.PI*2;
const onda=(p,v,h)=>[...Array(33)].map((_,i)=>[i/32,.5-Math.sin(i/32*TAU*p)*v*h]);
const oito=[...Array(41)].map((_,i)=>{const a=i/40*TAU;return[.5+Math.sin(a)*.5,.5+Math.sin(a*2)*.24];});
const espiral=(n,s)=>[...Array(61)].map((_,i)=>{const u=i/60,a=u*TAU*n-1.57;return[.5+Math.cos(a)*s*(.07+.43*u),.5+Math.sin(a)*(.07+.43*u)];});
const esse=[...circ(.5,.27,.25,-.5,-Math.PI*1.5,16),...circ(.5,.77,.25,-Math.PI/2,Math.PI*.85,16)];
const estrela=[...Array(6)].map((_,i)=>{const a=Math.PI*.7+i*TAU*2/5;return[.5+Math.cos(a)*.5,.5+Math.sin(a)*.5];});
// número = elemento + 4 × tipo (0 lança e jato, 1 gira, 2 especial, 3 escudo; o 15 é o punho). f = formas aceitas; a 1ª é a que se ensina
const S=[
 {n:'Chama',f:[[[0,1],[.5,0],[1,1]]]},
 {n:'Jorro',f:[onda(1,1,.2),onda(1,-1,.2),onda(1.5,1,.16),onda(1.5,-1,.16)],chato:1},
 {n:'Sopro',f:[circ(.5,.5,.5,-1.57,-1.57+TAU)],gira:1},
 {n:'Pedra',f:[[[0,0],[.5,1],[1,0]]]},
 {n:'Roda de fogo',f:[[[0,1],[.25,0],[.5,.85],[.75,0],[1,1]]],alto:1},
 {n:'Redemoinho',f:[oito,oito.map(([x,y])=>[y*1.02,x])],gira:1},
 {n:'Vendaval',f:[espiral(2,1),espiral(2,-1),espiral(2.6,1),espiral(2.6,-1),espiral(1.6,1),espiral(1.6,-1)]},
 {n:'Tremor',f:[[[0,0],[.25,1],[.5,.15],[.75,1],[1,0]]],alto:1},
 {n:'Meteoro',f:[estrela],gira:1},
 {n:'Cura',f:[esse]},
 {n:'Raio',f:[[[0,0],[1,0],[0,1],[1,1]],[[.65,0],[.1,.55],[.9,.45],[.35,1]]]},
 {n:'Casca de pedra',f:[[[0,1],[0,0],[1,0],[1,1]]]},
 {n:'Escudo de fogo',f:[[[.5,0],[1,1],[0,1],[.5,0]]],gira:1},
 {n:'Escudo de água',f:[[[0,0],...circ(.5,.55,.5,Math.PI,0,14),[1,0]]]},
 {n:'Escudo de vento',f:[[[0,.9],...circ(.5,.38,.34,2.2,7.4,24),[1,.9]]]},
 {n:'Punho de pedra',f:[[...circ(.35,.26,.26,-2.4,1.57,12),...circ(.35,.74,.26,-1.57,2.4,12)]]},
 // os dois que só existem nas bibliotecas escondidas: não têm elemento, nível nem mistura
 {n:'Ampulheta',f:[[[0,.5],[1,.5],[.6,.1],[1,.5],[.6,.9]]]},
 {n:'Reflexo',f:[[[0,0],[1,1],[1,0],[0,1]]]},
].map((s,i)=>({...s,i,el:i>15?4:i&3,tipo:i>15?5:i>>2}));
const NP=36,comp=p=>{let l=0;for(let i=1;i<p.length;i++)l+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return l;};
function divide(p,n=NP){const L=comp(p)/(n-1),r=[p[0].slice(0,2)];if(!(L>0))return Array.from({length:n},()=>p[0].slice(0,2));let d=0,a=p[0];for(let i=1;i<p.length;i++){let b=p[i],q=Math.hypot(b[0]-a[0],b[1]-a[1]);while(d+q>=L-1e-9&&r.length<n){const u=(L-d)/q;a=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];r.push(a);q=Math.hypot(b[0]-a[0],b[1]-a[1]);d=0;if(q<1e-9)break;}d+=q;a=b;}while(r.length<n)r.push(p[p.length-1].slice(0,2));return r;}
const caixa=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const [x,y] of p){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y);}return[a,b,c-a,d-b];};
// tira posição e tamanho; estica para o quadrado, menos quando o desenho é bem chato
function normal(p){const [,,w,h]=caixa(p),m=Math.max(w,h)||1,sx=w/m<.15?m:w,sy=h/m<.15?m:h;let cx=0,cy=0;for(const [x,y] of p){cx+=x;cy+=y;}cx/=p.length;cy/=p.length;return p.map(([x,y])=>[(x-cx)/sx,(y-cy)/sy]);}
const rumo=p=>{const r=[];for(let i=1;i<p.length;i++){const dx=p[i][0]-p[i-1][0],dy=p[i][1]-p[i-1][1],l=Math.hypot(dx,dy)||1;r.push([dx/l,dy/l]);}return r;};
const roda=(p,a)=>{const c=Math.cos(a),s=Math.sin(a);return p.map(([x,y])=>[x*c-y*s,x*s+y*c]);};
// giro total do traço, em voltas: separa círculo, espiral e oito
const voltas=p=>{let t=0,a=0;const r=rumo(p);for(let i=1;i<r.length;i++){const g=Math.atan2(r[i-1][0]*r[i][1]-r[i-1][1]*r[i][0],r[i-1][0]*r[i][0]+r[i-1][1]*r[i][1]);t+=g;a+=Math.abs(g);}return[Math.abs(t)/TAU,a/TAU];};
const alisa=p=>p.map((a,j)=>{const b=p[Math.max(0,j-1)],c=p[Math.min(p.length-1,j+1)];return[(a[0]*2+b[0]+c[0])/4,(a[1]*2+b[1]+c[1])/4];});
// giro total em voltas: rabisco gira muito mais que qualquer molde
const medidas=n=>({a:voltas(alisa(alisa(n)))[1]});
const MOLDE=[];for(const s of S)for(const f of s.f){const v=[f,[...f].reverse()];for(const q of v){if(s.gira){const d=divide(q,NP);for(let k=0;k<12;k++){const c=Math.round(k*(NP-1)/12),g=[...d.slice(c,NP-1),...d.slice(0,c+1)],n=normal(divide(g));MOLDE.push({s,p:n,r:rumo(n),...medidas(n)});}}else{const n=normal(divide(q));MOLDE.push({s,p:n,r:rumo(n),...medidas(n)});}}}
// quinas vivas: estrela tem, espiral não
const quinas=p=>{const r=rumo(p);let n=0;for(let i=2;i<r.length;i++)if(r[i][0]*r[i-2][0]+r[i][1]*r[i-2][1]<.1){n++;i+=2;}return n;};
// compara deixando o risco esticar e encolher: uma perna mais longa ou uma curva apressada ainda batem com o molde
const FX=6,PA=new Float64Array(NP+1),PB=new Float64Array(NP+1);
function elastico(c,m){const n=c.n,r=c.r,p=m.p,q=m.r;let a=PA,b=PB;a.fill(1e9);a[0]=0;
  for(let i=0;i<NP;i++){b.fill(1e9);const x=n[i][0],y=n[i][1],u=r[i<NP-1?i:NP-2],j0=Math.max(0,i-FX),j1=Math.min(NP-1,i+FX);for(let j=j0;j<=j1;j++){const X=x-p[j][0],Y=y-p[j][1],v=q[j<NP-1?j:NP-2],k=Math.sqrt(X*X+Y*Y)*1.55+(1-u[0]*v[0]-u[1]*v[1])*.26,d=a[j]+k*2,e=a[j+1]+k*1.25,f=b[j]+k*1.25;b[j+1]=d<e?(d<f?d:f):(e<f?e:f);}const z=a;a=b;b=z;}
  return 1-a[NP]/(2*NP);}
// desenho → {s, nota, folga para o segundo}. sabe = quais valem
function reconhece(pts,sabe){if(pts.length<3)return null;const L=comp(pts),[,,w,h]=caixa(pts);if(L<10||Math.max(w,h)<6)return null;const d0=divide(pts,NP+8),d=divide(pts),[lv]=voltas(d),ch=Math.hypot(d[0][0]-d[NP-1][0],d[0][1]-d[NP-1][1])/L,asp=h/(w||1),qn=quinas(d);if(ch>.93)return null;
  // o dedo encosta e sai de qualquer jeito: tenta também sem o começo, sem o fim e sem os dois
  const cand=[];for(const [a,b,pe] of [[0,0,0],[4,0,.012],[0,4,.012],[4,4,.02]]){const q=a||b?divide(d0.slice(a,NP+8-b)):d;for(const g of [-.40,-.20,0,.20,.40]){const n=normal(roda(q,g));cand.push({n,r:rumo(n),pe:pe+Math.abs(g)*.06,...medidas(n)});}}
  // espiral tem uma ponta no meio do desenho; bola nunca
  const n0=cand[2].n,meio=(()=>{const [x,y,a,b]=caixa(n0),d=q=>Math.hypot(q[0]-x-a/2,q[1]-y-b/2);let m=1,M=0;for(let k=0;k<NP;k++){const v=d(n0[k]);if(v>M)M=v;if((k<6||k>NP-7)&&v<m)m=v;}return m/(M||1);})();
  const topo=S.map(()=>[]);
  for(const m of MOLDE){const l=topo[m.s.i];let b=-9,bc=null;for(const c of cand){let q=0,g=0;for(let k=0;k<NP;k+=2){const X=c.n[k][0]-m.p[k][0],Y=c.n[k][1]-m.p[k][1];q+=Math.sqrt(X*X+Y*Y);const u=c.r[k],v=m.r[k];g+=u[0]*v[0]+u[1]*v[1];}const v=1-q/(NP/2)*1.55-(1-g/(NP/2))*.26-c.pe;if(v>b){b=v;bc=c;}}l.push([b,bc,m]);}
  const nota=S.map(()=>0);let melhor=0;for(const l of topo){l.sort((a,b)=>b[0]-a[0]);if(l[0][0]>melhor)melhor=l[0][0];}
  for(let i=0;i<S.length;i++){const s=S[i],l=topo[i];if(l[0][0]<melhor-.42)continue;let b=0,gi=0;for(let k=0;k<Math.min(2,l.length);k++){const v=elastico(l[k][1],l[k][2])-l[k][1].pe;if(v>b){b=v;gi=Math.min(1.2,Math.abs(l[k][1].a-l[k][2].a))*.12;}}
    if(s.chato&&asp>.80)b-=(asp-.80)*.5;if(s.alto&&asp<.36)b-=(.36-asp)*1.2;
    if(i===2)b-=Math.max(0,lv-1.42)*.8+Math.max(0,.68-lv)*.8+Math.max(0,.5-meio)*.6;if(i===6)b-=Math.max(0,1.10-lv)*.9+Math.max(0,meio-.42)*.8+(qn>2?.16:0);if(i===8)b+=qn>=3?.04:-.10;if(i===5)b-=Math.max(0,lv-.70)*.8;nota[i]=b-gi;}
  let s=-1,a=0,b=0,fo=0;for(let i=0;i<S.length;i++){if(sabe&&!sabe(i)){if(nota[i]>fo)fo=nota[i];continue;}if(nota[i]>a){b=a;a=nota[i];s=i;}else if(nota[i]>b)b=nota[i];}
  // ganhar com folga dos outros soma; perder para um símbolo que ele nem sabe tira
  return s<0?null:{s,nota:a+Math.min(.3,a-b)*.35-Math.max(-.2,Math.min(.3,fo-a))*.3,folga:a-b};}
const reta=pts=>{const L=comp(pts);return L>0?Math.hypot(pts[0][0]-pts[pts.length-1][0],pts[0][1]-pts[pts.length-1][1])/L:1;};
// PASSA ao soltar o dedo; VIVO enquanto ainda risca
const PASSA=.787,VIVO=.905,PERFEITO=1.0;
export {S,reconhece,divide,comp,caixa,reta,PASSA,VIVO,PERFEITO};
