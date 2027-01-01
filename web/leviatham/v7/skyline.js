import {facades} from './gabinete/flight.js';
import {district} from './district.js';
import {triangles} from './tri.js';
const {sin,cos,min,max,hypot,round}=Math;
// An exterior-only flight mesh. The same survey outline, entrance and
// material palette survive eviction from the full interactive cabinet.
export function skyline(p,quad,close){
 const poly=p.foot,plan=facades[p.id];
 if(!plan)return false;
 const [base,x,z,angle,shape]=plan;
 const [masonry,wall,trim,slate]=district.theme(p.id,base.match(/.{6}/g)).map(s=>parseInt(s,16));
 const X=min(...poly.map(t=>t[0]))+x,Z=(min(...poly.map(t=>t[1]))+max(...poly.map(t=>t[1])))/2+z;
 const cx=p.center[0],cz=p.center[1],y=p.floor;
 const n=p.spec.floors,pitch=p.spec.wall/n,h=y+p.spec.wall,cap=h+min(p.spec.height-p.spec.wall,3.33);
 const type=globalThis.V7Plans[p.id][0],flat=/health|police|parking|market|campus|lab|works|shop|public/.test(type);
 const shrink=flat?0:[.14,.23,.31,.08][shape]||.12;
 const roof=poly.map(([a,b])=>[a+(cx-a)*shrink,cap,b+(cz-b)*shrink]);
 for(const [a,b,c] of triangles(poly))quad(roof[a],roof[b],roof[c],roof[c],slate,1.23);
 const signed=poly.reduce((v,[a,b],i)=>v+a*poly[(i+1)%poly.length][1]-b*poly[(i+1)%poly.length][0],0);
 for(let i=0;i<poly.length;i++){
  const j=(i+1)%poly.length,[u,v]=poly[i],[a,b]=poly[j],L=hypot(a-u,b-v);
  if(L<.001)continue;
  const c=(a-u)/L,s=(b-v)/L,sign=signed>0?-1:1;
  const light=.78+.16*c*sign-.12*s*sign;
  quad([u,h,v],[a,h,b],roof[j],roof[i],slate,light);
  const at=(r,k,t)=>[u+c*r-sign*s*t,k,v+s*r+sign*c*t];
  function band(l,r,k,H,t,col,g=1){
   quad(at(l,k,t),at(r,k,t),at(r,k+H,t),at(l,k+H,t),col,g*light);
  }
  band(0,L,y-.32,h-y+.32,0,masonry);
  if(L<1.5)continue;
  band(0,L,h-.48,.49,.09,trim);
  band(0,L,y,.54,.08,wall,.8);
  band(0,.42,y,h-y,.12,trim,1.13);
  band(L-.42,L,y,h-y,.12,trim,.97);
  band(0,L,h-.78,.25,.14,wall,.75);
  if(close&&!flat)for(let t=y+.96;t<h-.95;t+=1.36){
    band(0,.66,t,.49,.16,trim);
    band(L-.66,L,t,.49,.16,trim);
  }
  const entry=(X-u)*c+(Z-v)*s,portal=entry>=0&&entry<=L&&Math.abs((X-u)*s-(Z-v)*c)<.09;
  if(portal){
   band(entry-2.25,entry+2.25,y,5.34,.18,trim);
   band(entry-1.95,entry+1.95,y,5.1,.24,0x392931);
   band(entry-1.5,entry+1.5,y+3,1.59,.3,0x8cb3b5);
   const l=entry-3.2,r=entry+3.2;
   quad(at(l,y+5.8,0),at(r,y+5.8,0),at(r,y+5.35,2.3),at(l,y+5.35,2.3),wall,1.3);
   quad(at(l,y+5.35,2.3),at(r,y+5.35,2.3),at(r,y+4.89,2.3),at(l,y+4.89,2.3),trim);
  }
  if(L<3.1)continue;
  const count=max(1,round(L/(flat?5.4:7.5))),w=min(5.4,L/count*(flat?.82:.53));
  for(let k=0;k<n;k++){
   const H=y+k*pitch;
   if(k)band(0,L,H-.19,.36,.08,wall,1.15);
   for(let m=0;m<count;m++){
    const r=L*(m+.5)/count;
    if(!k&&portal&&Math.abs(r-entry)<2.4+w/2)continue;
    const top=H+pitch*.22,d=pitch*(flat?.55:.4);
    const col=(i*17+k*3+m*7+x|0)%6===0?0xf1c879:flat?0x76a4b4:0x416375;
    const l=r-w/2,e=r+w/2;
    band(l-.23,e+.23,top-.18,d+.42,.08,trim,1.18);
    band(l,e,top,d,.13,col);
    {
     band(r-.08,r+.08,top,d,.18,wall);
     band(l,e,top+d*.65,.16,.18,wall);
     band(l-.26,e+.26,top-.31,.24,.22,trim);
     if(close){
       band(l,e,top+d-.28,.28,.16,wall,.7);
       band(l-.32,e+.32,top+d+.08,.25,.2,trim,1.26);
       if(!flat){
         band(l+.22,e-.22,top+d+.33,.25,.18,trim);
         band(r-.41,r+.41,top+d+.17,.59,.25,wall);
         if(k&&m%2===0){
           quad(at(l-.32,top-.22,0),at(e+.32,top-.22,0),at(e+.32,top-.22,.8),at(l-.32,top-.22,.8),slate);
           band(l-.32,e+.32,top+.62,.13,.8,slate);
           for(let j=0;j<=6;j++){
             const rail=l-.32+(w+.64)*j/6;
             band(rail-.06,rail+.06,top-.22,.84,.8,slate);
           }
         }
       }
     }
    }
   }
  }
 }
 return true;
}
