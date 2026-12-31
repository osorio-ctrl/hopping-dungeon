import {creatureLoot} from '../items/yields.js';
import {threaten,preyStrike,attackStep} from '../fauna/attacks.js';
import {onStreet,patrol,footing} from './residents.js';
import {streetFrame} from './footing.js';
import {mul,add,cross,unit} from './geometry.js';
import {damage,contact,mend,mobility,bodyFrame} from '../combat/injury.js';
import {ghostCatalog,worldScale,species} from '../fauna/species.js';
import {delta,shift,die} from '../fauna/ecology.js';
import {ghostSize} from '../fauna/anatomy.js';
import {section} from './body.js';

const {min,max,cos,sin,hypot,abs,atan2,exp,PI}=Math;
const clamp=(x,a,b)=>max(a,min(x,b));
export const escort=(residents=true)=>ghostCatalog.filter(s=>residents||!onStreet(s)).map((s,i)=>({
 kind:s.id,resident:onStreet(s),id:'spirit-'+s.id,index:i,variation:(i*.61803399+.317)%1,
 size:ghostSize(s)*worldScale,hp:1,phase:i*2.39996,turn:0,pitch:0,age:0,
 mode:'orbit',cool:0,speed:s.pace||min(4,s.size*1.26),action:'explorar',flight:'flap'
}));

// Irregular, bounded motion around the moving rib cage. Use the same chain
// for both cameras, including the delayed caudal wave and roll.
export function orbit(a,spine,t){
 if(a.resident&&a.street)return footing(a,spine);
 const i=a.index,f=a.phase,w=t*(.029+.019*a.variation),side=i%2?1:-1;
 const bird=species[a.kind].body==='bird';
 const x=910+(i*1721%11300)+327*sin(w+f)+106*cos(.53*w+3*f);
 const [width,height,center]=section(x);
 const angle=.58*sin(.49*w+f)+.52*cos(w*.71-f)+.22*sin(1.26*w+f)-.24;
 const r=1110+510*sin(w*1.1+f)+218*sin(1.56*w-f);
 const y=bird?height+1040+480*sin(w+f):center+(height+r)*sin(angle);
 const z=side*(width+r)*cos(angle);
 const frame=streetFrame(spine,x,y,z),U=frame.Y;
 const F=unit(add(mul(frame.X,-1),frame.Z,.25*sin(w+f)));
 return {...frame,F,R:cross(F,U),U,angle,side};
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
 a.mode=mode;a.age=0;a.attack=null;a.biting=false;
 if(mode==='burst'||mode==='forming')water(a,mode==='forming');
 else a.drops=null;
 if(mode==='orbit'){
   if(a.hp===0){delete a.wound;a.hp=1}
   a.target=null;a.action='explorar';
 }
}
export function wound(a,power,hit){
 if(!['orbit','chase','return'].includes(a.mode))return false;
 const f=bodyFrame(a);
 // The bestiary's Disipar button previews extraction without a world ray.
 if(!hit){
   hit={cell:f.grid.heart,frame:f};
   if(!Number.isFinite(a.lon))damage(a,hit,power);
 }
 a.flash=.18;
 if(damage(a,hit,power)){
   creatureLoot(a,null,{lon:a.lon,lat:a.lat,z:a.z},true);
   transition(a,'burst');a.target=null;
 }
 return true;
}
export function hitEscort(group,q,b,dt){
 let best=2,hit,target;
 const path=[b.u*dt,b.v*dt,b.w*dt];
 for(const a of group){
   if(!a.hp||!Number.isFinite(a.lon)||delta(q,a).d>b.radius+1.5*a.size+hypot(...path))continue;
   const h=contact(a,{...q,z:b.z},b.radius,path);
   if(h&&h.time<best){best=h.time;hit=h;target=a}
 }
 return !!hit&&wound(target,b.rock?.72:b.op==='fire'?.58:.36,hit);
}
export function lifeCycle(a,dt,anchor){
 mend(a,dt);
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
 const tail=(a.attack?.index??a.nextAttack)===1&&/^(whale|fish|angler|snake)$/.test(species[a.kind].body)&&species[a.kind].id!=='walrus';
 const gap=target.player?min(reach*.82,a.size*(tail?.37:.23)):0;
 // Cruise over ocean distances, then brake before reaching the player.
 const speed=target.player?min(940,3.2+max(0,d-9)*.78):min(1250,4.2+max(0,d-7)*1.42);
 const move=min(max(0,d-gap),dt*mobility(a)*speed);
 const dodge=a.cool>1.03?-min(dt*2.6,1):move;
 const k=dodge/max(.001,d);
 const side=sin(a.age*4+a.phase)*min(3,d*.16)*dt;
 Object.assign(a,shift(a,dx*k+side*dy/(d||1),dy*k-side*dx/(d||1)));
 a.z+=dz*k;
 const bearing=atan2(dx,dy),turn=bearing+(tail?PI:0)-(a.heading??bearing);
 a.heading=(a.heading??bearing)+atan2(sin(turn),cos(turn))*(1-Math.exp(-dt*8));
 a.pitch=(tail?-1:1)*atan2(dz,hypot(dx,dy));
 a.action='caza';
 const hit=(_,at)=>{
   a.cool=2.15;a.biting=true;
   const h=contact(victim,at||a);
   if(target.player)target.hurt?.(h,.14,[sin(a.heading)*2,cos(a.heading)*2,1]);
   else if(!victim.dead){
     victim.escape=a.heading;victim.panic=1.35;
     if(damage(victim,h,.09))die(victim,utc);
   }
 };
 if(target.player)threaten(a,species[a.kind],victim,dt,!a.cool,d,reach,bearing+PI,hit,!!victim.body);
 else{
   attackStep(a,dt);
   if(d<=reach&&!a.cool){
      const at=preyStrike(a,species[a.kind],victim,{lon:target.lon,lat:target.lat,z:target.z,r:target.radius});
      if(at)hit(0,at);
    }
 }
}
export function guard(hurt,residents=true){
 const group=escort(residents);
 let clock=0,next=0;
 function update(p,spine,animals,player,ground,dt,utc,streets){
   clock+=dt;
   const near=p&&spine&&abs(p.z)<15500;
   const playing=player&&Number.isFinite(player.walkZ);
   const targets=[];
   if(playing&&!player.dead&&!player.deck)targets.push({lon:player.lon,lat:player.lat,z:player.walkZ+(player.body?.lift||0)+1.41,actor:player,player:true,radius:.5,hurt});
   if(near||group.some(a=>a.mode==='chase'))for(const a of animals){
     const s=species[a.kind];
     if(a.dead||!s?.water||!Number.isFinite(a.alt))continue;
     const z=a.z??ground(a)?.h;
     if(Number.isFinite(z))targets.push({lon:a.lon,lat:a.lat,z:z+a.alt,actor:a,radius:clamp(s.size*.24,.13,3)});
   }
   let count=0;const claims=new Map();
   for(const a of group){
     if(a.summoned||a.stiffUntil>performance.now())continue;
     if(!spine&&!a.mode.match(/^(chase|burst|lost)$/))continue;
     if(a.resident&&spine&&streets)patrol(a,streets,clock,dt,player?.dead?null:player?.deck);
     const anchor=spine?home(a,spine,clock,p):null;
     if(a.mode==='lost'&&!anchor)continue;
     if(!lifeCycle(a,dt,anchor))continue;
     if(a.mode==='orbit'){
       Object.assign(a,anchor);a.heading=p.heading+.32*sin(clock*.5+a.phase);a.pitch=p.pitch+.21*cos(clock*.34-a.phase);
     }
     if(a.resident){
       a.biting=false;
       if(a.pursuing&&player?.deck&&!player.dead&&player.body.lift<1.1){
         const d=hypot(a.street.x-player.deck.x,a.street.z-player.deck.z);
         const bearing=atan2(a.street.x-player.deck.x,player.deck.z-a.street.z);
         threaten(a,species[a.kind],player,dt,!a.cool&&count<2,d,2.1,bearing,()=>{
           a.cool=2.45;a.biting=true;
           hurt?.(contact(player,a),.09,[0,0,.4]);
         });
         if(d<2.1)count++;
       }else a.attack=null;
       continue;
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
       const f=min(1,dt*3200/max(.01,d));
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
         if(a.resident||a.mode!=='orbit'||a.cool)continue;
         const d=hypot(delta(a,target).d,a.z-target.z);
         const score=d*(target.player?.25:1);
         if(d<16500&&score<best){best=score;pair={a,target}}
       }
     }
     if(pair){transition(pair.a,'chase');pair.a.target=pair.target.actor}
   }
   return count;
 }
 return {group,update,get clock(){return clock}};
}
