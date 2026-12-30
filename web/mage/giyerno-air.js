import {offset} from '../magic/coordinates.js';
import {destination} from '../terrain/terrain-stream.js';
import {clamp} from '../world.js';
import {species} from '../fauna/species.js';

const {sin,cos,exp,abs,PI,hypot,min,max}=Math;
const ease=t=>t*t*(3-2*t);
export const maneuvers={
 rollL:'Tonel izquierdo',rollR:'Tonel derecho',
 bankL:'Cuchillo izquierdo',bankR:'Cuchillo derecho',
 camel:'Lomo de ola',slalom:'Serpentina'
};

// The extra excursion of the chest is bounded by 1.25 m. Sweep a larger
// capsule than the full wing span, including room to straighten out.
export function clearFlight(a,ground,blocked,seconds){
 const length=seconds*max(35,a.speed)+6,steps=Math.ceil(length/2);
 const z=a.altitude;
 if(!Number.isFinite(z)||z-a.floor<6)return false;
 for(let i=0;i<=steps;i++){
   const [lon,lat]=destination(a.lon,a.lat,a.heading,length*i/steps);
   for(const side of [0,-3,3]){
     const p=side?destination(lon,lat,a.heading+PI/2,side):[lon,lat];
     const h=ground(...p);
     if(!Number.isFinite(h)||z-max(h,0)<6)return false;
   }
 }
 return !blocked?.(a,length,5);
}

export function airObstacles(flora,scree,boss,fauna){
 return (a,length,r)=>{
   const {heading:h,altitude:z}=a;
   const along=p=>{
     const [x,y]=offset(a,p);
     const u=clamp(x*sin(h)+y*cos(h),0,length);
     return hypot(x-u*sin(h),y-u*cos(h));
   };
   // London's streets and all moving parts of the whale share its envelope.
   if(boss?.pose&&abs(z-boss.pose.z)<6000&&along(boss.pose)<21000)return true;
   for(const p of flora.trunks){
     if(z+r>=p.z&&z-r<=p.z+p.height*1.25&&along(p)<r+p.height*.58)return true;
   }
   for(const p of flora.logs){
     if(z-r<=max(p.a[2],p.b[2])+p.r&&along(p)<r+p.length+p.r)return true;
   }
   for(const {body:b} of scree.candidates(a,length+r)){
     const radius=r+b.r*3.5+hypot(b.u||0,b.v||0,b.w||0)*.45;
     if((!Number.isFinite(b.z)||abs(z-b.z)<radius)&&along(b)<radius)return true;
   }
   for(const b of fauna?.visible||[]){
     const radius=r+max(2,species[b.kind]?.size||b.size||0)+min(30,abs(b.speed||0));
     if(abs(z-((b.g?.h||0)+(b.alt||0)))<radius&&along(b)<radius)return true;
   }
   return false;
 };
}

// Maneuvers change the local chest frame, never the navigation state.
// Accumulate phase by distance so the wings and spine keep responding to
// the pilot. Check the remaining corridor and yield to any new input.
export function aerobatics(a,dt,ground,blocked){
 const level=!a.walking&&!a.takeoff&&a.drive>.85&&!a.liftAxis&&!a.steering&&abs(a.turn)<.045&&
   a.speed>29&&a.speed<37&&a.cloud<.04&&!a.boosting;
 a.wait??=5+Math.random()*4;
 if(level&&!a.trick&&!a.recover){
   a.wait-=dt;
   if(a.wait<=0){
     const choices=Object.keys(maneuvers).filter(k=>k!==a.previousTrick);
     const id=a.demoTrick||choices[Math.floor(Math.random()*choices.length)];
     if(clearFlight(a,ground,blocked,2.15)){
       a.trick={id,phase:0,check:.09};a.previousTrick=id;
     }
     a.wait=1.5;
   }
 }
 const m=a.trick;
 if(m){
   m.check-=dt;
   if(!level||m.check<=0&&!clearFlight(a,ground,blocked,(1-m.phase)*1.85+.3)){
     a.trick=null;a.recover=true;a.wait=3;
     a.roll=Math.atan2(sin(a.roll||0),cos(a.roll||0));
   }else{
     if(m.check<=0)m.check=.09;
     const t=m.phase=min(1,m.phase+dt*a.speed/64);
     const w=sin(PI*t)**2,side=m.id.endsWith('L')?1:-1;
     const roll=m.id.startsWith('roll'),bank=m.id.startsWith('bank'),arc=m.id==='camel';
     const sway=sin(2*PI*t)*w;
     a.roll=roll?side*2*PI*ease(t):bank?side*1.21*w:arc?0:1.16*sway;
     a.lateral=roll||bank?-side*.68*w:arc?0:1.25*sway;
     a.riseOffset=arc?1.22*w:roll?.55*w:0;
     a.nod=arc?.63*sin(2*PI*t)*sin(PI*t):0;
     if(t===1){a.trick=null;a.wait=7+Math.random()*7;a.roll=0}
   }
 }
 if(a.recover){
   const k=exp(-dt*9);
   for(const key of ['roll','lateral','riseOffset','nod'])a[key]=(a[key]||0)*k;
   if(abs(a.roll)+abs(a.lateral)+abs(a.riseOffset)+abs(a.nod)<.001)a.recover=false;
 }
}

export function airPose(a,dt){
 const rig=a.rig,k=1-exp(-dt*8),flying=!a.walking;
 const hover=flying&&!a.moving&&!a.takeoff,reverse=flying&&a.drive<0;
 const climb=flying&&(a.liftAxis>0||a.takeoff>0),down=flying&&a.liftAxis<0;
 // Alternate powered strokes and glides as the available airspeed changes.
 a.cycle=((a.cycle||0)+dt*(.27+.0014*a.speed))%1;
 const coast=clamp((.39-cos(2*PI*a.cycle))*1.45,0,1);
 const glide=!flying||climb||hover||reverse?0:down?1:coast*(1-.5*abs(a.turn));
 const smooth=(name,value)=>rig[name]=(rig[name]||0)+(value-(rig[name]||0))*k;
 smooth('glide',glide);
 smooth('hover',+hover);
 smooth('reverse',+reverse);
 smooth('curl',hover?.69:reverse?.85:climb?.25:down?-.13:0);
 a.beat+=dt*(hover?14:reverse?18:climb?19:11+min(8,a.speed*.18))*(1-.94*rig.glide);
 const lift=sin(a.beat-.9)*(1-rig.glide);
 a.bob=(.048*lift+.065*rig.hover*sin(rig.time*2.64))*(1-a.fold)
     +.022*rig.gait*sin(2*rig.stride)-.063*rig.compress;
 const pitch=a.pitch+(a.springPitch||0)+(a.nod||0)+.32*rig.hover+.42*rig.reverse+
   .044*lift*(rig.hover+rig.reverse);
 a.poseBank=a.bank+(a.roll||0);
 rig.step(dt,a.heading,pitch,a.poseBank,1-a.fold,a.hop?0:a.speed,a.walking);
}

export function scoutOrigin(a){
 const side=a.lateral||0;
 return [cos(a.heading)*side,-sin(a.heading)*side,(a.bob||0)+(a.riseOffset||0)];
}
