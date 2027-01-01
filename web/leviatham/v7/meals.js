import {point,offset} from '../../magic/coordinates.js';
import {bodyFrame,mend} from '../../combat/injury.js';
import {strike} from '../../fauna/physics.js';
import {species} from '../../fauna/species.js';
const {hypot,sin,cos,abs,max,min}=Math;
function target(origin,actors,limit,heading){
 let best=null,dist=limit;
 for(const a of actors){
  if(a===origin||a.dead||!species[a.kind]||species[a.kind].body==='fungus'||!bodyFrame(a))continue;
  if(heading!=null&&!a.huntPlayer&&!a.attack&&!a.retaliate&&species[a.kind].diet!=='hunt')continue;
  const [x,y]=offset(origin,a),d=hypot(x,y);
  if(d>=dist||d<.01||heading!=null&&x*sin(heading)+y*cos(heading)<d*.73)continue;
  best=a;dist=d;
 }
 return best;
}
function blink(state,ground){
 const a=state.bearing??state.heading??0,d=state.deck;
 const floor=d?.v7||d?.crown;
 if(d&&!floor||state.scout||state.body.swimming||state.body.ragdoll)return false;
 let dest;
 for(let i=.35;i<9;i+=.35){
  const x=sin(a)*i,y=cos(a)*i;
  if(d){
   const u=d.x+x,v=d.z-y,p=floor.sample(u,v,d.y);
   if(!Number.isFinite(p.height)||abs(d.y-p.height)>1.5||p.ceiling-p.height<3.6||p.water)break;
   dest={x:u,z:v,y:p.height};
  }else{
   const q=point(state,x,y),h=ground(q.lon,q.lat);
   if(!Number.isFinite(h)||abs(state.walkZ-h)>1.45)break;
   dest={...q,walkZ:h};
  }
 }
 if(!dest)return false;
 Object.assign(d||state,dest);return true;
}
// Durations advance on game time. Refresh a family instead of multiplying
// identical effects. Offensive servings travel before applying status.
export function meals(state,fauna,field,ground){
 state.mealEffects=[];
 const victims=new Set();
 function buff(id,power,seconds){
  const old=state.mealEffects.find(e=>e[0]===id);
  if(old){old[1]=max(old[1],power);old[2]=max(old[2],seconds)}
  else{if(state.mealEffects.length>=4)state.mealEffects.shift();state.mealEffects.push([id,power,seconds])}
 }
 function apply(a,id,strength,duration){
  const n=min(1.1,max(.1,strength)),ttl=min(12,duration*.18);
  const s={id,n,remaining:ttl,delay:0};
  Object.defineProperty(a,'mealStatus',{value:s,configurable:true,writable:true});
  victims.add(a);
  if(id===12){s.remaining=min(4,ttl*.48);a.attack=null}
  if(id===13||id===14){a.attack=null;a.retaliate=0}
  if(id===15||id===16){
   const hot=id===16;
   const q={lon:a.lon,lat:a.lat,z:(a.z||0)+(a.alt||0)+.7};
   const spell=hot?{op:'fire',family:'fire'}:{op:'thunder',family:'storm'};
   field.impact(q,spell,1,state.bearing||0,false,false,.5);
   state.mealFlash={q,hot};
   if(hot)a.burning=1.5*n;
   if(bodyFrame(a))strike(a,0,0,hot?2:5,.21*n,Date.now()/1000);
   s.remaining=0;
  }
 }
 state.serveMeal=plate=>{
  if(state.dead||state.free||state.map||!state.body)return false;
  const [id,n,duration]=plate.effects[0];
  if(id===10&&!blink(state,ground))return false;
  if(id>=11){
   if(state.deck||state.foodShot)return false;
   const a=target(state,fauna.actors,26,state.bearing??state.heading??0);
   if(!a)return false;
   const dist=hypot(...offset(state,a));
   state.foodShot={a,id,n,duration,origin:{lon:state.lon,lat:state.lat,z:state.walkZ+2},elapsed:0,flight:max(.3,dist/21)};
  }
  for(const [k,m,t] of plate.effects)if(k<10)buff(k,m,t);
  return true;
 };
 return dt=>{
  if(state.dead){state.mealEffects.length=0;state.foodShot=null}
  const b=state.body,effects=state.mealEffects;
  for(let i=effects.length-1;i>=0;i--)if((effects[i][2]-=dt)<=0)effects.splice(i,1);
  const strength=id=>effects.find(e=>e[0]===id)?.[1]||0;
  if(b)b.nutrition=effects.length?{speed:strength(2),swim:strength(1),feather:strength(3),float:strength(4),jump:strength(8)}:null;
  state.swordScale=1+strength(5)*.82+strength(7)*.37;
  state.bowScale=1+strength(6)*.74+strength(7)*.21;
  state.mealGuard=strength(9)*.42;
  if(strength(0))mend(state,dt*strength(0)*2);
  const shot=state.foodShot;
  if(shot){
   const {a,id,n,duration,origin}=shot;
   const t=min(1,(shot.elapsed+=dt)/shot.flight),[x,y]=offset(origin,a);
   shot.pos={...point(origin,x*t,y*t),z:origin.z*(1-t)+t*((a.z||0)+(a.alt||0)+.7)+7*t*(1-t)};
   if(state.deck||a.dead)state.foodShot=null;
   else if(t>=1){apply(a,id,n,duration);state.foodShot=null}
  }
  for(const a of victims){
   const s=a.mealStatus;
   if(a.dead||!s||(s.remaining-=dt)<=0){delete a.mealStatus;victims.delete(a);continue}
   if(s.id===13){
    const rival=target(a,fauna.actors,12);
    s.rival=rival;s.delay-=dt;
    if(rival&&s.delay<=0){
     const [x,y]=offset(a,rival);
     if(hypot(x,y)<3.5){
      strike(rival,x*2,y*2,1,.16*s.n,Date.now()/1000);
      s.delay=1.25;
     }
    }
   }
  }
 };
}
