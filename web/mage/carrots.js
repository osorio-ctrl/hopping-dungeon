import {seed,clamp} from '../world.js';
import {point,offset} from '../magic/coordinates.js';
import {add} from './weapons.js';

const {sin,cos,hypot,floor}=Math;
const gap=122,scale=111195;
const distance=(a,b)=>hypot(...offset(a,b));
const orange=[0xff8931,0xf9771c,0xff9834,0xee6419];
// Crown to taproot is twenty metres. The stem is the towing socket.
export function carrotBlocks(a,visit){
 const k=a.out,tilt=k**2*1.47;
 const axis=[sin(a.angle)*sin(tilt),cos(a.angle)*sin(tilt),cos(tilt)];
 const at=t=>axis.map(n=>n*t);
 for(let i=0;i<20;i++){
   const r=i===0?4.8:6.2*(1-i/21)**.68;
   const p=at(-i-.5);
   visit(p,r,r*.74,1.04,orange[(i+floor(i/4))%4]);
   visit(p,r*.74,r,1.05,orange[(i+1)%4]);
   if(i%3===1)visit(add(p,[.26*r,-.34*r,.25]),r*.32,r*.1,.24,0xba481c);
 }
 for(let j=0;j<7;j++){
   const t=j*2.4,dir=[sin(t),cos(t),0];
   for(let i=0;i<6;i++){
     const leaf=i>=2;
     const p=add(at(.48+i*(.81+.15*cos(t))),dir,i*(j?.71:.07));
     visit(p,leaf?1.38:.62,leaf?1.38:.62,1.16,leaf?[0x4f982a,0x7ebe32,0xa7d739][(j+i)%3]:0x457823);
     if(i===3||i===4)visit(add(p,[dir[1],-dir[0],.42],i===3?1:-1),1.1,1.1,1.03,0x90c039);
   }
 }
}
export function carrots(ground,lake,field,fx){
 const roots=new Map(),delivered=new Set();
 let last,timer=0,revision=0;
 function survey(q,dt){
   timer-=dt;
   if(last&&distance(last,q)<35&&timer>0)return;
   timer=2;last={lon:q.lon,lat:q.lat};
   const j=floor(q.lat*scale/gap);
   for(let b=j-2;b<=j+2;b++){
     const lat=(b+.5)*gap/scale;
     const n=Math.round(360*scale*Math.max(.01,cos(lat*Math.PI/180))/gap);
     const i=floor((q.lon+180)/360*n);
     for(let k=i-3;k<=i+3;k++){
       const a=(k+n)%n,key=a+'/'+b;
       if(roots.has(key)||delivered.has(key)||seed(a,b,691)>.27)continue;
       const lon=(a+.2+.6*seed(a,b,881))*360/n-180;
       const v=lat+(seed(a,b,503)-.5)*.68*gap/scale;
       const h=ground(lon,v);
       if(!(h>1&&h<3400)||lake(lon,v))continue;
       const root={lon,lat:v,z:h+2.9,out:0,angle:6.28*seed(a,b,80),key,soil:h};
       if([[3,0],[-3,0],[0,3],[0,-3]].some(([x,y])=>{
         const p=point(root,x,y),u=ground(p.lon,p.lat);
         return !Number.isFinite(u)||Math.abs(u-h)>2.4||lake(p.lon,p.lat);
       }))continue;
       roots.set(key,root);revision++;
     }
   }
   for(const [key,a] of roots)if(a.eaten||(!a.out&&distance(a,q)>500)){roots.delete(key);revision++}
 }
 function hit(q){
   for(const a of roots.values()){
     if(a.eaten||Math.abs(q.z-a.z)>21||distance(a,q)>23)continue;
     const p=[...offset(a,q),q.z-a.z];let touch=false;
     carrotBlocks(a,(b,w,d,h)=>{
       if(Math.abs(b[0]-p[0])<w/2+.08&&Math.abs(b[1]-p[1])<d/2+.08&&Math.abs(b[2]-p[2])<h/2+.08)touch=true;
     });
     if(touch)return a;
   }
 }
 function pull(a,q,force,dt){
   const [x,y]=offset(a,q),d=hypot(x,y);
   if(d<.2||force<.01)return;
   revision++;
   const goal=Math.atan2(x,y);
   if(a.out===0)a.angle=goal;
   a.angle+=Math.atan2(sin(goal-a.angle),cos(goal-a.angle))*(1-Math.exp(-dt*3));
   if(a.out<1){
     const old=a.out;
     a.out=Math.min(1,a.out+dt*Math.min(1,force)*.89);
     a.z=a.soil+2.9+16.8*a.out*Math.cos(a.out*a.out*1.47);
     if(old<.73&&a.out>=.73){
       field.quarry({lon:a.lon,lat:a.lat},{angle:goal,radius:1.8,mesh:2,depth:2.6});
       fx.dust([ ...offset(q,a),a.soil-q.z ],true);
     }
     return;
   }
   const step=Math.min(dt*8*force,Math.max(0,d-4));
   if(!step)return;
   const p=point(a,x/d*step,y/d*step),h=ground(p.lon,p.lat);
   if(!Number.isFinite(h)||h<=0||lake(p.lon,p.lat))return;
   Object.assign(a,p);a.z=h+3.65;
   a.dust=(a.dust||0)+step;
   if(a.dust>.64){
     a.dust=0;
     const [u,v]=offset(q,a);
     fx.dust([u-4*sin(a.angle),v-4*cos(a.angle),h-q.z+.25]);
   }
 }
 function food(rabbit){
   let best,d=470;
   for(const a of roots.values())if(!a.eaten&&a.out===1){
     const r=distance(a,rabbit);
     if(r<d){d=r;best=a}
   }
   return best;
 }
 function consume(a){revision++;a.eaten=true;delivered.add(a.key)}
 function draw(mesh,q){
   for(const a of roots.values()){
     const p=[...offset(q,a),a.z-q.z];
     if(a.eaten||hypot(...p)>260)continue;
     carrotBlocks(a,(b,w,d,h,col)=>{
       if(!a.out&&b[2]<-6)return;
       const c=add(p,b);
       mesh.segment(add(c,[0,0,-h*.5]),add(c,[0,0,h*.5]),w,d,col,[0,1,0]);
     });
   }
 }
 return {get revision(){return revision},roots,survey,hit,pull,food,consume,draw};
}
