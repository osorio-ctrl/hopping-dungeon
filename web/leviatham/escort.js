import {catalog,worldScale,species} from '../fauna/species.js';
import {delta,shift,die} from '../fauna/ecology.js';
import {ghostSize} from '../fauna/anatomy.js';
import {section} from './body.js';

const {min,max,cos,sin,hypot,abs,atan2,exp,PI}=Math;
const clamp=(x,a,b)=>max(a,min(x,b));
export const escort=()=>catalog.map((s,i)=>({
 kind:s.id,id:'spirit-'+s.id,index:i,variation:(i*.61803399+.317)%1,
 size:ghostSize(s)*worldScale,hp:1,phase:i*2.39996,turn:0,pitch:0,age:0,
 mode:'orbit',cool:0,speed:s.pace||min(4,s.size*1.26),action:'explorar',flight:'flap'
}));

// Irregular, bounded motion around the moving rib cage. Use the same chain
// for both cameras, including the delayed caudal wave and roll.
export function orbit(a,spine,t){
 const i=a.index,f=a.phase,w=t*(.12+.09*a.variation),side=i%2?1:-1;
 const x=1200+(i*1721%10700)+534*sin(w+f)+198*cos(.53*w+3*f);
 const [width,height,center]=section(x);
 const angle=.74*sin(.49*w+f)+.58*cos(w*.71-f)+.26*sin(1.26*w+f)-.26;
 const r=530+240*sin(w*1.1+f)+114*sin(1.56*w-f);
 const y=center+(height+r)*sin(angle),z=side*(width+r)*cos(angle);
 const k=x/200,n=Math.floor(k),u=k-n;
 const point=idx=>spine[idx+12]+y*spine[idx+4]+z*spine[idx+8];
 const pos=[0,1,2].map(l=>point(n*16+l)*(1-u)+point(n*16+16+l)*u);
 return {x,pos,angle,side};
}
export function home(a,spine,t,p){
 const {pos:[x,y,z]}=orbit(a,spine,t);
 const back=x*cos(p.pitch)+y*sin(p.pitch),u=sin(p.heading),v=cos(p.heading);
 return {...shift(p,-u*back-v*z,-v*back+u*z),z:p.z+y*cos(p.pitch)-x*sin(p.pitch)};
}
function water(a,forming){
 // Positions are local to the moving source. A small pressure/viscosity
 // solver prevents all droplets collapsing to the same spring target.
 a.drops=Array.from({length:54},(_,i)=>{
   const u=i*2.39996+a.phase,r=.16+.19*sin(i*41)**2,k=forming?1:.45;
   return {x:r*cos(u)*k,y:(i/53-.5)*k,z:forming?-.51:r*sin(u)*k,
     u:.57*cos(u),v:.43*sin(u*3),w:.63+.75*sin(17*u)**2,
     tx:.081*cos(u),ty:i/53-.5,tz:.076*sin(u)};
 });
}
export function liquidStep(a,dt,forming){
 for(let left=dt;left>0;left-=1/60){
   const d=min(left,1/60),drops=a.drops;
   for(let i=0;i<drops.length;i++){
     const p=drops[i];
     for(let j=0;j<i;j++){
       const q=drops[j],x=p.x-q.x,y=p.y-q.y,z=p.z-q.z,r2=x*x+y*y+z*z;
       if(r2>=.0144)continue;
       const r=Math.sqrt(r2)+1e-6,h=1-r/.12,k=d*36*h*h/r;
       const u=x*k+d*h*2*(q.u-p.u),v=y*k+d*h*2*(q.v-p.v),w=z*k+d*h*2*(q.w-p.w);
       p.u+=u;p.v+=v;p.w+=w;q.u-=u;q.v-=v;q.w-=w;
     }
   }
   const spring=forming?min(30,3+a.age*19):0,drag=exp(-d*(forming?1+min(6,a.age*5):.86));
   for(const p of drops){
     p.u=(p.u+d*spring*(p.tx-p.x))*drag;p.v=(p.v+d*spring*(p.ty-p.y))*drag;
     p.w=(p.w+d*(spring*(p.tz-p.z)-(forming?.32:2.3)))*drag;
     p.x+=d*p.u;p.y+=d*p.v;p.z+=d*p.w;
   }
 }
}
function transition(a,mode){
 a.mode=mode;a.age=0;a.biting=false;
 if(mode==='burst'||mode==='forming')water(a,mode==='forming');
 else a.drops=null;
 if(mode==='orbit'){a.hp=1;a.target=null;a.action='explorar'}
}
export function wound(a,damage){
 if(!['orbit','chase','return'].includes(a.mode))return false;
 a.hp=max(0,a.hp-damage);a.flash=.18;
 if(!a.hp){transition(a,'burst');a.target=null}
 return true;
}
export function hitEscort(group,q,b,dt){
 const u=b.u*dt,v=b.v*dt,w=b.w*dt;
 let best=2,hit;
 for(const a of group){
   if(!a.hp||!Number.isFinite(a.lon))continue;
   const {dx,dy}=delta(q,a),dz=a.z-b.z;
   const t=clamp(1+(dx*u+dy*v+dz*w)/max(.0001,u*u+v*v+w*w),0,1);
   if(t<best&&hypot(dx+u*(1-t),dy+v*(1-t),dz+w*(1-t))<b.radius+clamp(a.size*.21,.65,4)){
     best=t;hit=a;
   }
 }
 return !!hit&&wound(hit,b.rock?.72:b.op==='fire'?.58:.36);
}
export function lifeCycle(a,dt,anchor){
 a.age+=dt;a.cool=max(0,a.cool-dt);a.flash=max(0,(a.flash||0)-dt);
 if(a.mode==='burst'){
   liquidStep(a,dt,false);
   if(a.age>=.9)transition(a,'lost');
 }else if(a.mode==='lost'&&a.age>6+a.variation*3)transition(a,'forming');
 if(a.mode==='forming'){
   Object.assign(a,anchor);liquidStep(a,dt,true);
   if(a.age>=1.72)transition(a,'orbit');
 }
 return a.hp>0;
}
export function hunt(a,target,dt,utc){
 const victim=target.actor;
 a.biting=false;
 const {dx,dy}=delta(a,target),dz=target.z-a.z,d=hypot(dx,dy,dz);
 const reach=clamp(a.size*.2,.86,3.6)+target.radius;
 const move=min(d,dt*min(4500,11+max(0,d-11)*2.7));
 const dodge=a.cool>.79?-min(dt*6,1):move;
 const k=dodge/max(.001,d);
 const side=sin(a.age*4+a.phase)*min(3,d*.16)*dt;
 Object.assign(a,shift(a,dx*k+side*dy/(d||1),dy*k-side*dx/(d||1)));
 a.z+=dz*k;a.heading=atan2(dx,dy);a.pitch=atan2(dz,hypot(dx,dy));
 a.action='caza';
 if(d<=reach&&!a.cool){
   a.cool=1.42;a.biting=true;
   if(target.player){
     if(!victim.ward){
       victim.hp=max(0,victim.hp-2);victim.ward=.78;victim.recover=8;
       if(!victim.hp){victim.ward=7;victim.downed=4}
     }
   }else if(!victim.dead){
     victim.hp=max(0,victim.hp-.026);victim.escape=a.heading;victim.panic=1.35;
     if(!victim.hp)die(victim,utc);
   }
 }
}
export function guard(){
 const group=escort(),mage={hp:100,ward:0,recover:0,downed:0};
 let clock=0,next=0;
 function update(p,spine,animals,player,ground,dt,utc){
   clock+=dt;
   mage.ward=max(0,mage.ward-dt);mage.recover=max(0,mage.recover-dt);
   if(mage.downed){
     mage.downed=max(0,mage.downed-dt);
     if(!mage.downed)mage.hp=100;
   }else if(!mage.recover)mage.hp=min(100,mage.hp+dt*2);
   const near=p&&spine&&abs(p.z)<15500;
   const playing=player&&Number.isFinite(player.walkZ);
   const targets=[];
   if(playing&&!mage.downed)targets.push({...player,z:player.walkZ+(player.body?.lift||0)+.94,actor:mage,player:true,radius:.5});
   if(near||group.some(a=>a.mode==='chase'))for(const a of animals){
     const s=species[a.kind];
     if(a.dead||!s?.water||!Number.isFinite(a.alt))continue;
     const z=a.z??ground(a)?.h;
     if(Number.isFinite(z))targets.push({lon:a.lon,lat:a.lat,z:z+a.alt,actor:a,radius:clamp(s.size*.24,.13,3)});
   }
   let count=0;const claims=new Map();
   for(const a of group){
     if(!spine&&!a.mode.match(/^(chase|burst|lost)$/))continue;
     const anchor=spine?home(a,spine,clock,p):null;
     if(a.mode==='lost'&&!anchor)continue;
     if(!lifeCycle(a,dt,anchor))continue;
     if(a.mode==='orbit'){
       Object.assign(a,anchor);a.heading=p.heading+.32*sin(clock*.5+a.phase);a.pitch=p.pitch+.21*cos(clock*.34-a.phase);
     }
     if(a.mode==='chase'){
       const target=targets.find(o=>o.actor===a.target);
       if(!target||a.age>36||delta(a,target).d>18000){
         a.target=null;transition(a,'return');
       }else{
         hunt(a,target,dt,utc);count++;claims.set(a.target,1+(claims.get(a.target)||0));
       }
     }
     if(a.mode==='return'){
       if(!anchor){transition(a,'orbit');a.lon=undefined;continue}
       const {dx,dy}=delta(a,anchor),dz=anchor.z-a.z,d=hypot(dx,dy,dz);
       const f=min(1,dt*6200/max(.01,d));
       Object.assign(a,shift(a,dx*f,dy*f));a.z+=dz*f;a.heading=atan2(dx,dy);a.pitch=atan2(dz,hypot(dx,dy));
       if(f===1)transition(a,'orbit');
     }
   }
   // One spatial scan per dispatch, not every ghost × animal every frame.
   if(near&&clock>=next&&targets.length&&count<6){
     next=clock+.32;
     let best=Infinity,pair;
     for(const target of targets){
       if((claims.get(target.actor)||0)>=(target.player?2:1)||delta(p,target).d>12000)continue;
       for(const a of group){
         if(a.mode!=='orbit'||a.cool)continue;
         const d=hypot(delta(a,target).d,a.z-target.z);
         const score=d*(target.player?.25:1);
         if(d<16500&&score<best){best=score;pair={a,target}}
       }
     }
     if(pair){transition(pair.a,'chase');pair.a.target=pair.target.actor}
   }
   return count;
 }
 return {group,mage,update,get clock(){return clock}};
}
