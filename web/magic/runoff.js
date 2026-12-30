import {Basin,entry} from '../water/basin.js';
import {point,offset} from './coordinates.js';
import {traits} from './materials.js';

const n=161,r=n>>1,dx=.5,areaCell=dx*dx,step=1/32;
const clamp=(a,b)=>Math.max(-b,Math.min(b,a));
const key='hopping.runoff.2';
// Old deposits from elemental play can survive in a copied catchment.
// Migrate only the spawn clearing, once, leaving other basins intact.
export function cleanSpawn(storage){
 const flag='hd.spawn.drained.1';
 try{
   if(!storage?.removeItem||storage.getItem(flag)==='1')return;
   const old=JSON.parse(storage.getItem(key)||'[]');
   const keep=old.filter(a=>!Array.isArray(a)||Math.hypot(...offset({lon:6.911,lat:45.926},{lon:a[0],lat:a[1]}))>85);
   if(old.length!==keep.length)storage.setItem(key,JSON.stringify(keep));
   storage.setItem(flag,'1');
 }catch{}
}
// Each active catchment is stored in geographical coordinates. Sleeping
// catchments keep their inventory while Cesium unloads the local terrain.
export function runoff(field,terrain,lake,storage){
 cleanSpawn(storage);
 const grid=new Basin(n,n,dx),{h,ice,bed,u,v,drag,foam}=grid;
 grid.rapid=true;
 const pressure=grid.pressure=new Float32Array(h.length);
 const heat=new Float32Array(h.length),sea=new Uint8Array(h.length);
 const coords=[],stored=[];
 let anchor,elapsed=0,timer=0,age=0,revision=0,dirty=false,refresh=0,changed=true;
 let active=false,lower=n,upper=-1,left=n,right=-1;
 const budget={ocean:0,vapour:0,drained:0,source:0};
 try{for(const a of JSON.parse(storage?.getItem(key)||'[]'))
   if(Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)&&a[2]>=0&&a[3]>=0&&a[2]+a[3]>0)stored.push(a)}catch{}
 const loc=i=>coords[i]??=point(anchor,(i%n-r)*dx,(Math.floor(i/n)-r)*dx);
 function index(q){
   if(!anchor)return -1;
   const [x,y]=offset(anchor,q),a=Math.round(x/dx)+r,b=Math.round(y/dx)+r;
   return a<0||a>=n||b<0||b>=n?-1:a+n*b;
 }
 function remember(list){
   if(!active)return;
   for(let i=0;i<h.length;i++)if(h[i]+ice[i]>0){
     const q=loc(i);list.push([q.lon,q.lat,h[i]*areaCell,ice[i]*areaCell]);
   }
 }
 function save(){
   if(!dirty||!storage)return;
   const all=stored.slice();remember(all);
   try{storage.setItem(key,JSON.stringify(all));dirty=false}catch{}
 }
 function bounds(i){
   left=Math.min(left,i%n);right=Math.max(right,i%n);
   const y=Math.floor(i/n);lower=Math.min(lower,y);upper=Math.max(upper,y);active=true;
 }
 function move(q){
   remember(stored);coords.length=0;
   for(const a of [h,ice,u,v,foam,drag,heat,sea])a.fill(0);
   bed.fill(Infinity);elapsed=0;lower=left=n;upper=right=-1;active=false;
   anchor={lon:q.lon,lat:q.lat};revision++;changed=true;
   let k=0;
   for(const a of stored){
     const i=index({lon:a[0],lat:a[1]});
     if(i<0){stored[k++]=a;continue}
     h[i]+=a[2]/areaCell;ice[i]+=a[3]/areaCell;bounds(i);sample(i);
   }
   stored.length=k;
 }
 function sample(i){
   const q=loc(i),z=terrain(q.lon,q.lat);
   if(!Number.isFinite(z))return;
   bed[i]=z;sea[i]=+(lake(q.lon,q.lat)||z<=.2&&z-field.delta(q)<=.2);
 }
 function deposit(q,m3,x=0,y=0,cold=false){
   if(!(m3>0&&Number.isFinite(m3+x+y)))return;
   if(!anchor)move(q);
   let i=index(q);
   if(i<0){stored.push([q.lon,q.lat,cold?0:m3,cold?m3:0]);dirty=true;return}
   if(!Number.isFinite(bed[i]))sample(i);
   if(sea[i]&&!cold){budget.ocean+=m3;field.toShore?.(q,m3,x,y);return}
   if(cold)ice[i]+=m3/areaCell;else grid.add(i,m3,clamp(x,7),clamp(y,7));
   bounds(i);revision++;dirty=true;
 }
 function at(q){
   const i=index(q);
   if(i<0||!active||sea[i]&&!ice[i]||!(h[i]+ice[i]>.001)||!Number.isFinite(bed[i]))return;
   return {depth:h[i],ice:ice[i],level:bed[i]+ice[i]+h[i],u:u[i],v:v[i]};
 }
 function take(q,m3){
   const i=index(q);
   if(i<0||!active)return 0;
   const amount=-grid.add(i,-Math.max(0,m3));revision++;dirty=true;return amount;
 }
 function each(q,radius,fn){
   if(!anchor)return;
   const [ex,ey]=offset(anchor,q),x=ex/dx,y=ey/dx;radius/=dx;
   for(let b=Math.max(0,Math.ceil(y+r-radius));b<=Math.min(n-1,y+r+radius);b++)
   for(let a=Math.max(0,Math.ceil(x+r-radius));a<=Math.min(n-1,x+r+radius);a++){
     const d=Math.hypot(a-r-x,b-r-y);
     if(d<radius)fn(a+n*b,1-d/radius,(a-r-x)*dx,(b-r-y)*dx);
   }
 }
 function nearest(q,radius){
   if(!active)return;
   let found,best=0;
   each(q,radius,(i,w)=>{
     if(w>best&&h[i]>.001&&ice[i]<.04&&Number.isFinite(bed[i])){
       found={...loc(i),h:bed[i]+h[i]+ice[i]};best=w;
     }
   });
   return found;
 }
 function withdraw(q,amount){
   if(!active)return 0;
   let left=amount;
   const i=index(q);
   if(i>=0&&ice[i]<.04)left+=grid.add(i,-left);
   if(left>0)each(q,2.25,j=>{
     if(left>0&&ice[j]<.04)left+=grid.add(j,-left);
   });
   if(left<amount){dirty=true;revision++}
   return amount-left;
 }
 function interact(q,p,level=1,dir=0,area=1,amount=1){
   if(!anchor||index(q)<0)move(q);
   const m=traits(p),op=p.op,power=level*area,radius=Math.max(1.5,(2+level)*area);
   if(m.water&&amount>0&&!['steam','fog'].includes(op)&&(lake(q.lon,q.lat)||terrain(q.lon,q.lat)<=.2||at(q)?.depth))
     field.disturb?.(q,amount,2*Math.sin(dir),2*Math.cos(dir),-Math.sqrt(9.81*level));
   const freeze=m.heat<=-12,hot=m.fire||['boil','steam','spring'].includes(op);
   const drain=op==='drain';
   let sum=0;
   each(q,radius,(i,w)=>sum+=w);
   each(q,radius,(i,w,x,y)=>{
     if(drain){
       budget.drained-=grid.add(i,-w*power*2);
       u[i]-=x*w*4;v[i]-=y*w*4;
     }else if(m.water&&amount>0){
       const vol=amount*w/sum;
       budget.source+=vol;
       if(op==='steam'||op==='fog')budget.vapour+=vol;
       else deposit(loc(i),vol,Math.sin(dir)*2,Math.cos(dir)*2,freeze);
     }
     if(m.wind){
       u[i]+=w*power*(m.swirl?-y:Math.sin(dir)*3);
       v[i]+=w*power*(m.swirl?x:Math.cos(dir)*3);
     }
     if(m.earth||p.family==='life')changed=true;
     if(p.family==='mud')drag[i]=2;
     else if(p.family==='life')drag[i]=0;
     if(freeze||hot)heat[i]=(freeze?-1:1)*w*(.9+level);
   });
   if(active)dirty=true;
 }
 function stir(q,m3,x,y,z){
   if(!active)return;
   const r=Math.max(.48,Math.min(1.8,Math.cbrt(Math.abs(m3))*2));
   const scale=Math.min(1,Math.abs(m3)/(.035*r*r));
   each(q,r,(i,w,a,b)=>{
     if(h[i]<.002||ice[i]>.02)return;
     const k=w*scale*.29,out=Math.abs(z)/r;
     u[i]=clamp(u[i]+k*(x+out*(a+.5*dx)),10);
     v[i]=clamp(v[i]+k*(y+out*(b+.5*dx)),10);
     foam[i]=Math.min(1,foam[i]+k*Math.hypot(x,y,z)*.34);
   });
 }
 function splash(q,displaced,speed,emit){
   const {volume,launch}=entry(displaced,speed);
   const quantity=take(q,volume);
   if(quantity>0)emit(q,quantity,launch);
 }
 function tick(dt,focus,emit,steam){
   if(!anchor||Math.hypot(...offset(anchor,focus))>22)move(focus);
   timer+=dt;
   if(timer>5){timer=0;save()}
   if(!active)return;
   elapsed+=Math.min(.12,dt);
   while(elapsed>=step){
     elapsed-=step;age++;
     const lo=Math.max(0,lower-1)*n,hi=Math.min(n,upper+2)*n;
     grid.low=lo;grid.high=hi;
     const minX=grid.left=Math.max(0,left-1),maxX=grid.right=Math.min(n,right+2);
     const rebuild=changed||field.edits?.some(e=>e.rise<1);
     changed=false;
     const air=focus.windAt?.(...offset(focus,anchor))||focus.air;
     const wx=air?.u||0,wy=air?.v||0,speed=Math.hypot(wx,wy);
     const phase=1.8*dx/Math.max(.01,speed),amp=Math.min(.09,.0008*speed*speed);
     for(let row=lo;row<hi;row+=n)for(let i=row+minX;i<row+maxX;i++){
       pressure[i]=0;
       if(h[i]+ice[i]<=0)continue;
       if(amp&&h[i]>.006&&ice[i]<.01){
         const k=((i-row-r)*wx+(row/n-r)*wy)*phase;
         pressure[i]=Math.min(h[i]*.2,amp)*Math.sin(k-age*step*4.2);
       }
       if(rebuild||!Number.isFinite(bed[i])||i%30===refresh)sample(i);
       if(!Number.isFinite(bed[i]))continue;
       for(const j of [i-1,i+1,i-n,i+n])if(j>=0&&j<h.length&&(rebuild||!Number.isFinite(bed[j])))sample(j);
       if(sea[i]&&h[i]>0){
         budget.ocean+=h[i]*areaCell;field.toShore?.(loc(i),h[i]*areaCell,u[i],v[i]);h[i]=0;
       }
       if(heat[i]<-.01){
         const m=Math.min(h[i],-heat[i]*step);h[i]-=m;ice[i]+=m;
       }else if(ice[i]>0){
         const m=Math.min(ice[i],(.001+Math.max(0,heat[i])/areaCell)*step);h[i]+=m;ice[i]-=m;
       }
       if(heat[i]>.01&&h[i]>0){
         const m=Math.min(h[i],heat[i]*.17*step);h[i]-=m;budget.vapour+=m*areaCell;
         if(i%12===age%12)steam?.(loc(i),bed[i]+h[i]);
       }
       heat[i]*=.979;
       if(h[i]>.004&&i%15===age%15){
         const q=loc(i);
         field.soak(q,.85,.94);
         const c=field.cell(q);
         if(c.heat>.15)heat[i]=Math.max(heat[i],c.heat);
         if(c.heat<-.1)heat[i]=Math.min(heat[i],c.heat);
       }
     }
     refresh=(refresh+1)%30;
     grid.step(step,.003*wx*speed,.003*wy*speed,emit?(i,j,m,x,y,d)=>{
       if(m<.002||sea[j])return false;
       return emit(loc(i),loc(j),grid.head[i],m,x,y,d);
     }:null);
     lower=left=n;upper=right=-1;active=false;
     for(let row=lo;row<hi;row+=n)for(let i=row+minX;i<row+maxX;i++)if(h[i]+ice[i]>0){
       if(h[i]+ice[i]<1e-6){budget.vapour+=(h[i]+ice[i])*areaCell;h[i]=ice[i]=0}
       if(h[i]+ice[i]>0)bounds(i);
     }
     revision++;dirty=true;
   }
 }
 function clear(){
   stored.length=0;active=false;anchor=null;dirty=true;h.fill(0);ice.fill(0);
   for(const k of Object.keys(budget))budget[k]=0;
   save();revision++;
 }
 return {grid,budget,tick,at,move,stir,nearest,withdraw,deposit,interact,take,save,clear,splash,
   get anchor(){return anchor},get revision(){return revision},get active(){return active},
   volume:()=>grid.volume()+stored.reduce((s,a)=>s+a[2]+a[3],0)};
}
