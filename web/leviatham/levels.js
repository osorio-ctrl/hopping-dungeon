import {landing} from './station.js';
import {migration} from './migration.js';
import {migratingSpine} from './motion.js';
import {courseVector,streetFrame} from './footing.js';

// Only one simulation owns the player. Climbing the side and escort flight
// still need the exterior skin. Atlas rooms on the back retain their datum.
export function levelOf(q){
 if(!q||q.escort||q.flank||q.wall?.side)return 'earth';
 if(q.inside||q.v7&&!q.v7.dorsal)return 'inside';
 return 'back';
}

export function altitude(pose,chain,point){
 const {x,y,z}=point;
 const [east,north,up]=courseVector(pose,streetFrame(chain,x,y,z).pos);
 const r=6371000;
 return Math.hypot(east,north,r+pose.z+up)-r;
}

// Independent sampler for the lift. Do not mutate the matrices currently
// being used to draw the interior, or integrate 14 km of offscreen physics.
export function tideClock(){
 let last=-Infinity,now;
 const solve=migratingSpine();
 return utc=>{
   if(utc>=last&&utc-last<33)return now;
   const pose=migration(utc);
   const chain=solve(pose.beat,pose.pitch,pose);
   const port=altitude(pose,chain,{...landing,z:landing.z-10});
   last=utc;
   return now={utc,pose,port};
 };
}
export function lockDepth(port,sealed){
 return Number.isFinite(port)?port<(sealed?.2:-.25):true;
}
export function clearance(alt,prior,dt){
 // Do not turn a swept contact into a dive for an airborne animal.
 const speed=dt>0&&dt<=.15&&Number.isFinite(prior)?Math.min(0,(alt-prior)/dt):0;
 return alt+Math.max(-160,speed*.55);
}
export function atmosphere(){
 const veil=document.createElement('div');
 veil.setAttribute('aria-hidden','true');
 veil.style.cssText='position:fixed;inset:0;z-index:15;pointer-events:none;opacity:0;transition:opacity .13s linear';
 document.body.append(veil);
 let peak=0,last=0,wet=false,until=0;
 function cross(water){
   wet=water;peak=1;until=performance.now()+170;
 }
 function tick(dt,state,boss){
   const p=boss.approach,q=state.deck;
   let alpha=0;
   if(!q&&p&&Math.abs(p.z)<2200&&boss.streets?.chart&&!state.free&&!state.map){
     const h=boss.streets.chart.groundAt(p.x,p.z);
     const gap=p.y-Math.max(h.height,h.level??-Infinity);
     if(gap>=0&&gap<90&&Number.isFinite(gap)){
       wet=!!state.body.swimming||state.walkZ<0;
       alpha=.7*(1-gap/90)**2;
     }
   }
   if(performance.now()>until&&(!q||q.placed))peak=Math.max(0,peak-dt*1.85);
   const v=Math.max(peak,alpha);
   if(v||last){
     veil.style.background=wet?
       'radial-gradient(ellipse at 50% 10%,#7ed7dc,#0b536c 60%,#052136)':
       'radial-gradient(ellipse at 45% 33%,#f5fcff,#c3dce6 50%,#93b8cb)';
     veil.style.opacity=v;
   }
   last=v;
 }
 return {cross,tick};
}
