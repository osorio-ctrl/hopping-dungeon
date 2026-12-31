import {seed,clamp} from '../world.js';
import {point,offset} from '../magic/coordinates.js';
import {rootMotion} from './rootMotion.js';
import {flex,loadLeaf} from './carrotLeaves.js';
import {basis,render,socket,surface,carve,touch} from './taproot.js';
export {carrotBlocks} from './taproot.js';
const {cos,hypot,floor}=Math;
const gap=122,scale=111195;
const distance=(a,b)=>hypot(...offset(a,b));
export function carrots(ground,lake,field,fx,flora){
 const physics=rootMotion(ground,field,fx,flora),paths=[];
 let moving=0,settle=0;
 const roots=new Map(),delivered=new Set();
 let last,timer=0,revision=0;
 function survey(q,dt){
   // Reconcile coarse streamed heights once the detailed terrain arrives.
   settle-=dt;
   if(settle<=0){
     settle=.32;
     for(const a of roots.values())if(!a.out&&!a.eaten&&distance(a,q)<150){
       const z=ground(a.lon,a.lat);
       if(Number.isFinite(z)&&Math.abs(a.soil-z)>.05){a.soil=z;a.z=z+2.9;revision++}
     }
   }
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
       const root={lon,lat:v,z:h+2.9,out:0,tilt:0,angle:6.28*seed(a,b,80),key,soil:h};
       if([[3,0],[-3,0],[0,3],[0,-3]].some(([x,y])=>{
         const p=point(root,x,y),u=ground(p.lon,p.lat);
         return !Number.isFinite(u)||Math.abs(u-h)>2.4||lake(p.lon,p.lat);
       }))continue;
       roots.set(key,root);revision++;
     }
   }
   for(const [key,a] of roots)if(a.eaten||(!a.out&&distance(a,q)>500)){roots.delete(key);revision++}
 }
 function contact(q,r=.08){
   for(const a of roots.values()){
     if(a.eaten||Math.abs(q.z-a.z)>22+r||distance(a,q)>23+r)continue;
     const hit=touch(a,q,r);
     if(hit)return {a,hit};
   }
 }
 function hit(q){return contact(q)?.a}
 function anchor(q){
   const item=contact(q);if(!item)return;
   const {a,hit}=item;
   return {carrot:a,stalk:hit.stalk,b:hit.b,point:()=>!a.eaten&&!a.cuts?.has(hit.id)?socket(a,hit.b,hit.stalk):undefined};
 }
 function damage(q,r,origin){
   const item=contact(q,Math.min(.24,r));
   if(!item)return false;
   const {a,hit}=item;
   if(carve(a,hit,r))consume(a);
   if(origin)fx.dust([...offset(origin,q),q.z-origin.z]);
   a.sleep=false;revision++;moving++;
   return true;
 }
 function top(p,base){
   for(const a of roots.values()){
     if(a.eaten||distance(a,p)>(a.out?21:4))continue;
     const z=surface(a,p);if(z>base)base=z;
   }
   return base;
 }
 function pull(a,q,force,dt,last,target){
   loadLeaf(target,q,force);
   const first=!a.out;
   if(physics.pull(a,q,force,dt,last)){moving++;if(first)revision++}
 }
 function step(state,dt){
   paths.length=0;
   if(!Number.isFinite(state.walkZ))return;
   for(const a of roots.values()){
     if(a.eaten)continue;
     const d=distance(state,a);
     if(d>300)continue;
     const active=d<(a.leaves?76:65)||a.leafLoad;
     if(active){
       if(!a.leaves)revision++;
       flex(a,basis(a),state.air,dt);moving++;
     }else if(a.leaves){delete a.leaves;moving++;revision++}
     if(a.out!==1)continue;
     const q={lon:state.lon,lat:state.lat,z:state.walkZ+state.body.lift,walkZ:state.walkZ,body:state.body};
     if(physics.integrate(a,dt,q,paths)){
       moving++;state.lon=q.lon;state.lat=q.lat;state.walkZ=q.walkZ;
     }
   }
 }
 function food(rabbit){
   let best,d=2600;
   for(const a of roots.values())if(!a.eaten&&a.out===1){
     const r=distance(a,rabbit);
     if(r<d){d=r;best=a}
   }
   return best;
 }
 function consume(a){revision++;moving++;a.eaten=true;delivered.add(a.key)}
 function draw(mesh,q,dynamic){
   const list=[];
   for(const a of roots.values()){
     if(a.eaten||dynamic&&!a.out&&!a.leaves||!dynamic&&a.out)continue;
     const p=[...offset(q,a),a.z-q.z],d=hypot(...p);
     if(d<260)list.push({d,p,a});
   }
   for(const {p,a} of list.sort((a,b)=>a.d-b.d))render(a,p,mesh,a.out||!a.leaves?'all':dynamic?'leaves':'root');
 }
 return {get revision(){return revision},get moving(){return moving},roots,survey,hit,anchor,damage,top,pull,step,paths,food,consume,draw};
}
