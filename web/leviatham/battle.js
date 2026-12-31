import {offset,point} from '../magic/coordinates.js';
import {courseVector} from './footing.js';
import {evade,guarded} from '../fauna/attacks.js';
import {add,unit,forward} from '../mage/weapons.js';
import {boardSummon,boardStep} from './boardBattle.js';
import {turnSpeed,turnLimit,indirect,canRain} from './tactics.js';
import {escort} from './escort.js';
import {aperture,apertureX} from './jaw.js';

export const arsenal=[
 ['beam','Rayo del abismo',3,5],['ram','Embestida celestial',2.6,3.4],
 ['pillars','Columnas del juicio',2.3,4.2],['legion','Legión de los ahogados',1.8,4],
 ['veil','Desvanecimiento espectral',1.65,4.5],['dragons','Dragones del océano',2.5,4],
 ['meteors','Lluvia del firmamento',2.8,4.5],['vortex','Torbellino del Leviathan',2.4,5],
 ['cry','Grito de ruptura',1.62,2.2]
];
const {sin,cos,atan2,min,max,hypot,abs,PI,exp}=Math;
export const sat=x=>max(0,min(1,x)),smooth=x=>sat(x)**2*(3-2*sat(x));
const angle=x=>atan2(sin(x),cos(x)),clamp=(x,r)=>max(-r,min(r,x));
export const local=(p,q)=>[...offset(p,q),q.z-p.z];
export const geo=(p,[x,y,z])=>({...point(p,x,y),z:p.z+z});
const actor=p=>({lon:p.lon,lat:p.lat,z:p.walkZ+(p.body?.lift||0)+1.35});
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export function distance(q,a,b){
 const v=add(b,a,-1),u=add(q,a,-1);
 return hypot(...add(u,v,-sat(dot(u,v)/(dot(v,v)||1))));
}
export function encounter(){
 return {entities:[],time:0,shake:0,flash:0,cool:0,nextHit:0,events:[],offset:[0,0,0],
   run:null,recoil:[0,0,0],trail:[],lean:0};
}
export function start(id,p,target,preview=false,arena=encounter(),random=Math.random){
 const entry=arsenal.find(v=>v[0]===id);
 if(!entry)return null;
 const [,name,wind,duration]=entry,dir=forward(p.heading);
 const aim=add(dir.map(v=>v*14300),[cos(p.heading)*2500,-sin(p.heading)*2500,-p.z]);
 const mark=geo(p,aim);
 return {id,name,wind,duration,baseHeading:arena.run?.heading??p.heading,basePitch:arena.run?.pitch??p.pitch,target:target?{...target,z:target.z??0}:mark,
   preview,time:0,age:-wind,shock:0,arena,random,heading:arena.run?.heading??p.heading,
   pitch:arena.run?.pitch??p.pitch,seed:random()*2*PI};
}
function cut(a,at,kind){
 const e=a.arena;
 a.shock=.082;
 e.flash=1;e.flashAt=at;e.flashKind=kind;e.flashTime=e.time;e.shake=1;
}
// Water wakes and acceleration are not collisions.
export function ramContact(a,at,wet=false){
 if(a?.id!=='ram'||a.age<0||a.strength<=.05||a.collided)return false;
 a.collided=true;
 cut(a,at,'ram-contact');
 a.arena.events.push({sound:'crash',at,power:1});
 a.arena.entities.push({kind:'blast',at,age:0,life:1.4,wet,power:1,source:'ram'});
 return true;
}
export function stepArena(e,dt){
 e.time+=dt;e.events.length=0;e.cool-=dt;
 e.flash=max(0,e.flash-dt*8);e.shake*=exp(-dt*4.1);
}
export function steer(a,p,player,dt){
 a.time+=dt;a.age=a.time-a.wind;
 const {id,time:t,age:u,duration:d}=a;
 const prep=sat(t/a.wind),fade=1-smooth((u-d)/2.1);
 if(!a.preview&&id==='meteors'&&!canRain(player,a.arena.zone==='hull'))return false;
 if(!a.preview&&player?.deck){
   if(!indirect.includes(id))return false;
   a.sheltered=true;
 }
 const tracking=a.preview?(id==='beam'?u<d:u<-.31):u<-(id==='ram'?1:id==='beam'?.85:.45);
 if(!a.preview&&player&&tracking)a.target=actor(player);
 const [dx,dy,dz]=local(geo(p,a.arena.offset),a.target),r=hypot(dx,dy);
 a.routeHeading=p.heading;a.routePitch=p.pitch;
 if(a.arena.run){
   p.heading=a.arena.run.heading;p.pitch=a.arena.run.pitch;
 }
 const turn=smooth(prep*1.35)*fade;
 const aiming=id==='beam'||id==='ram';
 if(aiming||id==='cry'){
   if(tracking){
     const rate=a.preview?1.84:turnSpeed;
     const ease=smooth(t/.42);
     const delta=angle(atan2(dx,dy)-a.heading);
     a.heading+=clamp(delta*(1-exp(-dt*6)),rate*ease*dt);
     a.pitch+=clamp((clamp(atan2(dz+225,r),1.32)-a.pitch)*(1-exp(-dt*5)),ease*dt*(a.preview?1:.225));
     if(!a.preview){
       a.heading=a.baseHeading+clamp(angle(a.heading-a.baseHeading),turnLimit);
       a.pitch=a.basePitch+clamp(a.pitch-a.basePitch,.48);
     }
   }
   // Keep the heading unwrapped across north and release the helm gradually.
   if(id!=='ram'&&u>d){
     a.heading+=clamp(angle(p.heading-a.heading),dt*(a.preview?1.65:turnSpeed));
     a.pitch+=clamp(p.pitch-a.pitch,dt*(a.preview?.86:.26));
   }
   p.heading=a.heading;
   p.pitch=aiming?a.pitch:p.pitch+(.34-p.pitch)*turn;
 }
 a.charge=smooth(prep)*fade;
 a.strength=smooth((u+(id==='cry'?.36:0))/(id==='cry'?.55:.16))*(1-smooth((u-d+.67)/.67));
 a.jaw=['beam','cry','legion'].includes(id)?smooth((prep-.33)*1.7)*(1-smooth((u-d+.7)/.72)):0;
 a.stun=id==='cry'&&u>=0&&u<d;
 a.shock=max(0,a.shock-dt/(a.shock>.05?.45:1));
 if(id==='veil')a.dissolve=smooth(prep)*(1-smooth((u-d+1.42)/1.42));
 const hand=sin(a.seed)>0?1:-1,k=a.charge,stroke=a.strength;
 const heave=sin(t*1.55)*k;
 a.bank=0;
 // Let the passenger keep the normal migrating spine during a summon.
 if(!a.sheltered)switch(id){
 case 'vortex':{
   a.roll=4*PI*smooth((t-.35)/(a.wind+d-.35));
   // Lead the spiral with the nose. The tail receives this torque later.
   a.bank=hand*a.roll;
   p.heading+=hand*.25*k*sin(a.roll);
   p.pitch+=k*(.09+.21*cos(a.roll));
   break;
 }
 case 'ram': a.bank=.15*stroke*sin(t*3);p.pitch+=.09*k*(1-smooth((u+.8)/.8));break;
 case 'beam': p.pitch+=.09*k*(1-smooth((u+.7)/.7))-.045*stroke*exp(-max(u,0)*3);break;
 case 'cry': a.bank=.1*heave;break;
 case 'pillars': p.pitch+=.31*k-.42*stroke;a.bank=.19*hand*heave;break;
 case 'legion': p.pitch+=.21*k;p.heading+=.08*heave*hand;break;
 case 'veil': p.pitch-=.19*k;a.bank=.48*hand*k;break;
 case 'dragons': p.heading+=hand*.075*heave;a.bank=-hand*.42*k*cos(t*1.55);break;
 case 'meteors': p.pitch+=.48*k-.2*stroke;a.bank=hand*.18*k;break;
 }
 if(u>=d+2.1){
   if(!a.preview&&!a.arena.run&&(id==='beam'||id==='cry')){
     a.arena.recover={yaw:angle(p.heading-a.routeHeading),lift:p.pitch-a.routePitch};
   }
   p.heading=a.routeHeading;p.pitch=a.routePitch;return false;
 }
 p.stage=a.name;
 return true;
}

// Cruise from the actual endpoint. The route only steers the velocity:
// even an overshoot cannot pull the body backwards along the dash.
function coast(e,p,a,dt,heading,pitch,env){
 const ram=a?.id==='ram'&&a.age<a.duration;
 const run=e.run??={at:geo(p,e.offset),heading:p.heading,pitch:p.pitch,elapsed:0};
 const speed=hypot(p.speed??660,p.vertical||0);
 let v=speed;
 if(run.impact){
   const impact=run.impact;
   impact.left-=dt;
   const blend=Math.min(1,Math.max(0,impact.left*2.5));
   const yaw=Math.min(.34*dt*blend,Math.max(0,1.02-(run.escape?.yaw||0)));
   run.heading+=impact.turn*yaw;
   if(run.escape)run.escape.yaw+=yaw;
   if(impact.turn)run.pitch+=clamp(.43-run.pitch,.28*dt*blend);
   v*=1-impact.brake*blend;
   p.heading=run.heading;p.pitch=run.pitch;
   if(impact.left<=0)delete run.impact;
 }else if(ram){
   run.elapsed=0;run.aligned=false;run.heading=p.heading;
   run.pitch+=clamp(p.pitch-run.pitch,dt*1.25);
   v+=(a.preview?5250:1950)*a.strength;
 }else{
   if(run.escape&&(run.escape.hold-=dt)<=0)delete run.escape;
   run.elapsed+=dt;
   const delta=local(run.at,p),gap=hypot(...delta);
   // Once abreast, follow the exact route increments again, including
   // altitude changes. Use only a small fraction of cruise speed to merge.
   if(run.elapsed>6&&gap<1000&&abs(angle(heading-run.heading))<.06&&abs(pitch-run.pitch)<.06)run.aligned=true;
   if(run.aligned){
     const drift=run.drift,remaining=hypot(...drift);
     const k=min(1,.08*speed*dt/max(.001,remaining),dt*.13);
     run.drift=drift.map(x=>x*(1-k));
     run.at=geo(p,run.drift);
     run.heading=heading;run.pitch=pitch;
     if(remaining<.1)e.run=null;
     return;
   }
   const blend=smooth(run.elapsed/4);
   const correction=min(.05,.4*speed/max(1,gap))*blend;
   const wanted=add(forward(heading,pitch).map(x=>x*speed),delta,correction);
   v=hypot(...wanted);
   const k=1-exp(-dt*1.8),limit=dt*.36*smooth(run.elapsed/1.5);
   run.heading+=clamp(angle(atan2(wanted[0],wanted[1])-run.heading)*k,limit);
   run.pitch+=clamp((atan2(wanted[2],hypot(wanted[0],wanted[1]))-run.pitch)*k,limit);
   if(!a||a.id==='ram')p.heading=run.heading;
 }
 // Pull up ahead of the snout when a dive approaches rock. Open water
 // is traversable all the way down to the actual local seabed.
 if(env?.surface&&run.pitch<0){
   const ahead=geo(run.at,forward(run.heading).map(x=>x*7200));
   const floor=bottom(surface(env,ahead));
   const safe=Math.asin(clamp((floor+240-run.at.z)/7200,.94));
   run.pitch=max(safe,run.pitch);
 }
 if(!a||a.id==='ram')p.pitch=run.pitch;
 run.at=geo(run.at,forward(run.heading,run.pitch).map(x=>x*v*dt));
 run.drift=local(p,run.at);
 p.speed=v*cos(run.pitch);p.vertical=v*sin(run.pitch);
}

// A short history of live steering inputs, sampled in seconds, is shared
// by the body, jaw, water, rider, collision probes and spectral envelope.
function recordHelm(e,p,a,dt,heading,pitch){
 const samples=e.trail,last=samples.at(-1);
 if(!a&&!e.run&&!last)return;
 const yaw=angle(p.heading-heading),lift=p.pitch-pitch;
 const rate=dt>0?angle(yaw-(last?.yaw||0))/dt:0;
 e.lean+=(-clamp(rate*.48,.62)-e.lean)*(1-exp(-dt*4));
 const bank=(a?.bank||0)+e.lean;
 if(!a&&!e.run&&abs(bank)<.0001&&samples[0]?.idle){samples.length=0;e.lean=0;return}
 if(!last)samples.push({time:e.time-dt,yaw:0,lift:0,bank:0});
 if(last?.time===e.time)samples.pop();
 samples.push({time:e.time,yaw,lift,bank,idle:!a&&!e.run&&abs(bank)<.0001});
 while(samples.length>2&&samples[1].time<e.time-2)samples.shift();
 Object.defineProperty(p,'helm',{value:samples,configurable:true});
}
export function travel(e,p,a,dt,env){
 const heading=a?.routeHeading??p.heading,pitch=a?.routePitch??p.pitch;
 if(!a&&!e.run&&!e.trail.length&&hypot(...e.recoil)<.001){
   e.offset.fill(0);e.recoil.fill(0);return;
 }
 if(a?.id==='ram'||e.run){
   if(!e.run)e.recoil=[0,0,0];
   coast(e,p,a,dt,heading,pitch,env);
 }
 // Preview framing can pull back for the camera. Real combat never
 // accelerates the whale backwards just to make room for a shot.
 if(a?.preview&&a.id==='beam'&&a.age<a.duration){
   const gap=local(geo(p,e.offset),a.target);
   const shortage=max(0,9600-hypot(...gap));
   if(shortage>0)e.recoil=add(e.recoil,unit(gap),-min(dt*3200,shortage*(1-exp(-dt*2))));
 }else e.recoil=e.recoil.map(v=>v*exp(-dt*.31));
 const at=geo(e.run?.at||p,e.recoil);
 e.offset=local(p,at);
 Object.assign(p,at);
 if(a?.id==='beam'&&env?.surface){
   // Leave room for the open lower lip. Water can be crossed, only
   // solid ground (or the seabed) should make the head tilt upwards.
   const reach=7000-apertureX;
   const ahead=geo(p,a.opening?.center||forward(p.heading,p.pitch).map(v=>v*reach));
   const floor=bottom(surface(env,ahead));
   const safe=Math.asin(clamp((floor+1340-p.z)/reach,.94));
   const lift=max(0,safe-p.pitch)*smooth(a.time/1.2)*(1-smooth((a.age-a.duration)/1.5));
   a.clearance=(a.clearance||0)+clamp(lift-(a.clearance||0),dt*.8);
   p.pitch=min(1.4,p.pitch+a.clearance);
 }
 if(e.recover){
   const k=e.recover;
   k.yaw-=clamp(k.yaw,dt*turnSpeed);k.lift-=clamp(k.lift,dt*.26);
   p.heading+=k.yaw;p.pitch+=k.lift;
   if(!k.yaw&&!k.lift)e.recover=null;
 }
 recordHelm(e,p,a,dt,heading,pitch);
}
function bone(p,s,n){
 const i=n*16+12;
 return courseVector(p,[s[i],s[i+1],s[i+2]]);
}
function warn(player,left,wind,at,move,bearing){
 if(!player||left<=0||player.danger&&player.danger.left<=left)return;
 const [x,y]=offset(player,at);
 player.danger={left,wind,bearing:bearing??atan2(x,y),move};
}
function hit(e,player,at,power,env,cast,bearing){
 if(!player||player.dead||cast?.spent||e.nextHit>e.time)return;
 if(player.deck&&!cast?.aboard)return;
 // One damage opportunity per cast, even for overlapping heads, rocks
 // or a sustained ray. Dodging or blocking consumes the same opportunity.
 if(cast)cast.spent=true;
 if(evade(player))return;
 const [x,y]=offset(player,at),h=bearing??atan2(x,y);
 if(guarded(player,h)){player.parryForce=Math.min(1.7,.65+power*2);player.parry=.21;return true}
 e.nextHit=e.time+3.5;
 // Only a heavy collision carries enough momentum for a knockdown.
 const impulse=power>=.3?8:3;
 env.hurt?.(power,[-sin(h)*impulse,-cos(h)*impulse,4]);
 return true;
}
function surface(env,q){
 const h=env.surface?.(q);
 return Number.isFinite(h?.z)?h:{z:0,wet:true,depth:1200};
}
const bottom=bed=>bed.z-(bed.wet?max(0,bed.depth||0):0);
function strike(e,q,kind,power,preview,env){
 const bed=surface(env,q);
 const at={...q,z:bed.wet?max(bottom(bed),min(q.z,bed.z)):bed.z};
 if(!preview&&kind!=='breach')env.impact?.(at,kind,bed.wet,power);
 if(e.entities.length<68)e.entities.push({kind:'blast',at,age:0,life:1.4,wet:bed.wet,power,source:kind});
 if(kind!=='breach'&&e.cool<=0){
   e.events.push({sound:'crash',at,power});e.cool=.32;
   if(kind==='meteors'||kind==='beam')e.shake=max(e.shake,power*.48);
 }
}
export function resolve(a,p,s,player,dt=.016,env={}){
 const {id,age:u,arena:e,preview}=a,live=preview?null:player;
 if(live?.deck&&!indirect.includes(id))return;
 if(live&&id==='meteors'&&!canRain(live,e.zone==='hull'))return;
 a.cast??={aboard:!!live?.deck};
 const head=bone(p,s,0);
 const opening=a.opening=aperture(p,s,a.jaw);
 const mouth=opening.center;
 a.mouth=geo(p,mouth);
 if(id!=='veil')warn(live,-u,a.wind,a.mouth,a.name);
 if(!a.charging){a.charging=true;e.events.push({sound:'charge',at:a.mouth,power:1})}
 if(u>=0&&!a.flashAt){
   a.flashAt=a.mouth;
   const power=id==='veil'?.25:['legion','dragons'].includes(id)?.56:1;
   e.events.push({sound:id,at:a.mouth,power});
   if(id==='beam')cut(a,a.mouth,'beam');
   if(id==='cry')e.shake=max(e.shake,.52);
   if(live?.deck)boardSummon(a,live,env);else summon(a,p,env);
 }
 if(id==='beam'&&a.strength>0){
   const desired=unit(local(a.mouth,a.target)),front=opening.direction;
   // Once released, only the muzzle moves. The ray cannot track a dodge.
   const inArc=abs(angle(atan2(desired[0],desired[1])-a.baseHeading))<=turnLimit;
   const aim=(preview?dot(desired,front)>.47:inArc&&dot(desired,front)>.97)?desired:front;
   const prev=a.direction||front;
   const diff=add(aim,prev,-1);
   if(preview)a.direction=unit(add(prev,diff,min(1,dt*.48/(hypot(...diff)||1))));
   else a.direction??=aim;
   let range=min(32000,u*27500);
   const at=d=>geo(a.mouth,a.direction.map(v=>v*d));
   const below=d=>{const q=at(d);return q.z<=bottom(surface(env,q))};
   let end=false,crossing,track;
   const radius=opening.radius;
   // A grazing shot can touch the water without its centre crossing it.
   const touch=(q,bed)=>{
     if(!bed.wet||abs(q.z-bed.z)>radius)return;
     const at={...q,z:bed.z};
     if(!track)track={from:at};
     track.to=at;
   };
   let previous=a.mouth,level=surface(env,previous);
   touch(previous,level);
   for(let d=0;d<range;d+=280){
     let hi=min(d+280,range);
     const sample=at(hi),bed=surface(env,sample);
     if(bed.wet&&level.wet&&(sample.z-bed.z)*(previous.z-level.z)<=0&&sample.z!==previous.z){
       crossing=at(d+(hi-d)*sat((bed.z-previous.z)/(sample.z-previous.z)));
       touch(crossing,bed);
     }
     touch(sample,bed);
     if(sample.z>bottom(bed)){previous=sample;level=bed;continue}
     let lo=d;
     for(let j=0;j<8;j++){const m=(hi+lo)/2;if(below(m))hi=m;else lo=m}
     range=hi;end=true;break;
   }
   const q=at(range),last=local(p,q);
   a.beam={from:mouth,to:last,end,radius,track};
   if(!preview&&u>=(a.nextWake||0)){
     a.nextWake=u+.1;
     env.shaft?.(a.mouth,q,radius,a.strength);
     if(track){
       env.pressure?.(track.from,track.to,radius,a.strength*1.4);
       env.divide?.(track.from,track.to,a.strength);
     }
   }
   if(live){
     const v=local(p,actor(live));
     const arrival=(dot(add(v,mouth,-1),a.direction)-radius-range)/27500;
     if(arrival>0&&arrival<.8&&!a.cast.spent)warn(live,arrival,.8,a.mouth,a.name);
     if(distance(v,mouth,last)<radius||a.lastBeam&&distance(v,local(p,a.lastBeam),last)<radius)
       hit(e,live,a.mouth,.24,env,a.cast);
   }
   a.lastBeam=q;
   if((crossing||end)&&u>=(a.nextImpact||0)){
     a.nextImpact=u+.18;
     if(crossing)strike(e,crossing,id,a.impacted?.32:.86,preview,env);
     if(end)strike(e,q,id,a.impacted?.32:.86,preview,env);
     a.impacted=true;
   }
 }else a.beam=null;
 if(id==='ram'){
   const chain=Array.from({length:13},(_,i)=>bone(p,s,i*6));
   if(a.strength>.05){
     const v=live&&local(p,actor(live));
     if(v&&!a.cast.spent){
       const delta=add(v,chain[0],-1),axis=forward(p.heading,p.pitch);
       const along=dot(delta,axis);
       const arrival=(along-1250)/max(1,hypot(p.speed||0,p.vertical||0));
       if(arrival>0&&arrival<2&&hypot(...add(delta,axis,-along))<1500)warn(live,arrival,2,a.mouth,a.name);
     }
     for(let i=0;i<chain.length;i++){
       const b=chain[i],old=a.previous?local(p,a.previous[i]):b;
       if(v&&!a.hit&&min(distance(v,old,b),distance(v,chain[i-1]||b,b))<1250-i*72){
         if(hit(e,live,geo(p,old),.32,env,a.cast)){
           a.hit=true;ramContact(a,actor(live),!!live.body?.swimming);
         }
       }
     }
     if(u>=(a.nextImpact||0)){
       a.nextImpact=u+.16;
       const q=geo(p,head);
       const bed=surface(env,q);
       if(!preview&&bed.wet&&abs(q.z-bed.z)<800){
         const at={...q,z:bed.z};
         env.splash?.(at,12*(1-abs(q.z-bed.z)/800));
         env.pressure?.(at,at,720,a.strength*.8);
       }
       e.entities.push({kind:'wake',at:geo(p,chain[11]),life:2,age:0,axis:forward(p.heading,p.pitch)});
     }
   }
   a.previous=chain.map(v=>geo(p,v));
 }
}

// Everything released into the sea/sky keeps its own geographic frame.
// Preview actors are ephemeral and cannot write to the live world.
function summon(a,p,env){
 const {arena:e,id,random:r,preview,target}=a;
 const spawn=(kind,at,life,delay=0,props={})=>e.entities.push({
   kind,at,life,cast:a.cast,age:-delay,preview,target,seed:r()*PI*2,...props});
 const around=(q,radius,t)=>geo(q,[sin(t)*radius,cos(t)*radius,0]);
 if(id==='pillars'){
   const count=8+Math.floor(r()*13);
   for(let i=0;i<count;i++){
     const bearing=a.seed+i*2.4;
     let at=around(p,2800+r()*7500,bearing);
     if(i%4===0)at=around(target,i?150+900*r():0,bearing);
     const bed=surface(env,at);
     at.z=bed.z;
     const depth=at.z-bottom(bed);
     spawn('spire',at,4.6,r()*2.5,{depth,wet:bed.wet,radius:95+r()*150,
       height:max(p.z-at.z+900,target.z-at.z+900,4400+r()*6100)});
   }
 }
 if(id==='meteors')for(let i=0;i<11;i++){
   const at=around(target,i? (preview?6000:120)*(.12+.9*r()):0,r()*PI*2);
   const bed=surface(env,at);
   at.z=bed.wet?max(bottom(bed),min(bed.z,target.z)):bed.z;
   const fall=(preview?2.2:3.6)+r()*1.45,wind=env.air||{},v=[800+r()*1400+(wind.u||0),r()*1400-700+(wind.v||0),-2800-r()*1200];
   v[2]=min(v[2],(at.z-max(p.z,bed.z,target.z)-2200)/fall);
   const origin=geo(at,[-v[0]*fall,-v[1]*fall,-v[2]*fall+4.905*fall*fall]);
   spawn('rock',origin,fall+.35,i*.45,{mark:at,fall,v,radius:preview?135+r()*180:2.3+r()*2.2});
 }
 if(id==='vortex'){
   const bed=surface(env,p),at={lon:p.lon,lat:p.lat,z:bed.z};
   spawn('funnel',at,13,0,{spin:0,phase:0,hand:sin(a.seed)>0?1:-1,core:480,
     depth:at.z-bottom(bed),height:max(8500,p.z-at.z+1800)});
 }
 if(id==='dragons')for(let i=0;i<3;i++){
   let at=around(p,2200+r()*1450,p.heading+(i-1)*1.8);
   const bed=surface(env,at),floor=bottom(bed);
   at.z=bed.wet?max(floor+1,min(p.z,bed.z-420)):max(bed.z+280,p.z-1400);
   const slope=min(1,max(0,at.z-floor-1)/(110*38));
   const tail=forward(p.heading,Math.asin(slope));
   const nodes=Array.from({length:39},(_,j)=>geo(at,tail.map(x=>-110*j*x)));
   spawn('wyrm',at,16,i*.8,{nodes,velocity:[0,0,960],link:110,side:i-1});
 }
 if(id==='legion'){
   const pool=(env.spirits||[]).filter(v=>!v.resident&&v.hp>0&&v.mode==='orbit'&&Number.isFinite(v.lon+v.lat+v.z));
   const available=pool.length;
   if(available<9)pool.push(...escort().filter(v=>!v.resident).slice(0,9-available));
   for(let i=0;i<min(9,pool.length);i++){
     const index=(i+Math.floor(a.seed*5))%pool.length,v=pool[index];
     const borrow=!preview&&index<available&&i%2===0;
     const spirit=borrow?v:{kind:v.kind,index:v.index,phase:v.phase,variation:v.variation,
       id:'summon-'+e.time+'-'+i,size:preview?max(v.size,330):min(42,max(9,v.size)),hp:1,
       speed:v.speed,heading:p.heading,pitch:p.pitch,age:0,cool:0,turn:0,action:'caza',flight:v.flight,
       ...(i%2?a.mouth:v.lon!=null?{lon:v.lon,lat:v.lat,z:v.z}:a.mouth)};
     Object.assign(spirit,{mode:'chase',summoned:true,attack:null,target:null});
     spawn('spirit',spirit,17,i*.14,{borrow,spirit});
   }
 }
}
function release(v){
 if(v.kind!=='spirit')return;
 const a=v.spirit;
 delete a.summoned;
 a.target=null;a.attack=null;a.biting=false;
 if(v.borrow&&a.hp>0){a.mode='return';a.age=0}
}
// Changing frames invalidates world-space projectiles and borrowed
// escorts. Keep the actual migration/ram endpoint and ease out residual helm.
export function changeArena(e,active,zone){
 if(e.zone===zone)return false;
 const entering=e.zone!==undefined;
 e.zone=zone;
 if(!entering)return false;
 e.entities.forEach(release);e.entities.length=0;
 e.flash=e.shake=0;
 const last=e.trail.at(-1);
 if(active&&last&&!e.run)e.recover={yaw:last.yaw,lift:last.lift};
 return true;
}
export function clearArena(e){
 e.entities.forEach(release);Object.assign(e,encounter(),{zone:undefined,recover:null,history:[]});
}
function pursue(b,goal,dt){
 const [dx,dy,dz]=local(b.at,goal),r=hypot(dx,dy,dz)||1;
 const h=hypot(dx,dy)||1,wobble=sin(b.age*2.8+b.seed)*min(r*.38,1200);
 const dir=unit([dx+wobble*dy/h,dy-wobble*dx/h,dz+min(1,r/2000)*550*cos(b.age*2.3)+max(0,1.6-b.age)*3300]);
 // The ocean-scale dragon must cross kilometres, but brakes on approach.
 // Commit the last stretch instead of chasing through a successful dodge.
 if(!b.preview&&r<400&&!b.line)b.line=unit([dx,dy,dz]);
 const speed=b.preview?min(3100,260+r*.68):min(1620,115+max(0,r-400)*.68);
 const k=1-exp(-dt*(b.line?8:3.7));
 b.velocity=b.velocity.map((v,i)=>v+((b.line||dir)[i]*speed-v)*k);
 b.at=geo(b.at,b.velocity.map(v=>v*dt));b.nodes[0]=b.at;
 for(let i=1;i<b.nodes.length;i++){
   const prev=b.nodes[i-1],d=local(prev,b.nodes[i]);
   b.nodes[i]=geo(prev,unit(d).map(v=>v*b.link));
 }
}
export function advance(e,player,dt,env={}){
 let vortex=null;
 const additions=[];
 const keep=[];
 const protectedFromRain=!canRain(player,e.zone==='hull');
 if(protectedFromRain&&player?.danger?.move==='Lluvia del firmamento')player.danger=null;
 for(const b of e.entities.slice()){
   // Cancel delayed waves too. Surfacing cannot revive a previous volley.
   if(!b.preview&&b.kind==='rock'&&protectedFromRain)continue;
   b.age+=dt;
   if(b.age<0){keep.push(b);continue}
   const h=min(dt,b.age),live=!b.preview&&player&&!player.dead&&!player.deck?player:null;
   if(b.aboard){
     if(player?.deck&&!player.dead&&boardStep(b,player,h,env,warn,(at,power,bearing)=>hit(e,player,at,power,env,b.cast,bearing)))keep.push(b);
     else release(b);
     continue;
   }
   const goal=live?actor(live):b.target;
   const near=q=>live?hypot(...local(q,goal)):Infinity;
   if(b.kind==='rock'){
     const old=b.at;b.v[2]-=9.81*h;
     b.at=geo(old,[h*b.v[0],h*b.v[1],h*(b.v[2]+4.905*h)]);
     const left=b.fall-b.age;
     if(near(b.mark)<120)warn(live,left,b.fall,b.mark,'Lluvia del firmamento');
     if(live&&distance(local(old,goal),[0,0,0],local(old,b.at))<b.radius)hit(e,live,old,.2,env,b.cast);
     const bed=surface(env,b.at);
     if(bed.wet&&!b.entered&&old.z>bed.z&&b.at.z<=bed.z){
       b.entered=true;
       if(b.mark.z<bed.z-1)additions.push([{...b.at,z:bed.z},'meteors',.49,b.preview]);
     }
     if(left<=0||b.at.z<=bottom(bed)){
       const at=left<=0?b.mark:b.at;
       if(near(at)<b.radius*2.2)hit(e,live,at,.18,env,b.cast);
       additions.push([at,'meteors',.86,b.preview]);continue;
     }
   }
   if(b.kind==='spire'){
     const t=b.age-1.42;
     b.power=smooth(t/.19)*smooth((b.life-b.age)/.85);
     b.top=min(b.height,max(0,t*max(11000,(b.height+b.depth)/1.55))-b.depth);
     if(live&&hypot(...offset(b.at,goal))<b.radius+18){
       warn(live,-t,1.42,b.at,'Columnas del juicio');
       if(b.power>.1&&goal.z<b.top+b.at.z&&goal.z>=b.at.z-b.depth)hit(e,live,b.at,.2,env,b.cast);
     }
     if(b.top>0&&!b.open){b.open=true;additions.push([b.at,'pillars',.54,b.preview])}
     if(b.wet&&!b.preview&&b.age>=(b.next||0)){b.next=b.age+.21;env.splash?.(b.at,b.power*9+.6)}
   }
   if(b.kind==='wyrm'){
     const old=b.at;
     pursue(b,goal,h);
     const level=surface(env,b.at);
     if(level.wet&&(b.at.z-level.z)*(old.z-level.z)<=0&&old.z!==b.at.z){
       const q=geo(old,local(old,b.at).map(x=>x*(level.z-old.z)/(b.at.z-old.z)));
       if(!b.preview){
         env.splash?.(q,12);env.pressure?.(q,q,180,1.45);
       }
       additions.push([q,'breach',.52,b.preview]);
     }
     if(b.age>=(b.nextWake||0)){
       b.nextWake=b.age+.14;
       // A raised head can leave a track far behind at the moving tail.
       b.foam=[];
       if(!b.preview)env.shaft?.(b.lastWake||old,b.at,115,.54,true);
       b.lastWake=b.at;
       for(let i=0;i<b.nodes.length;i+=3){
         const node=b.nodes[i],bed=surface(env,node),r=122*(1-i/40);
         if(!bed.wet||abs(node.z-bed.z)>r+45)continue;
         const at={...node,z:bed.z};
         b.foam.push(at);
         if(!b.preview){
           env.pressure?.(at,at,r+55,.54);
           env.splash?.(at,3);
         }
       }
     }
     if(near(b.at)<420)warn(live,min(2.7,(near(b.at)-110)/115),2.7,b.at,'Dragón de agua');
     const caught=distance(local(old,goal),[0,0,0],local(old,b.at))<110;
     if(caught||b.at.z<bottom(level)||b.age>=b.life){
       if(caught)hit(e,live,old,.18,env,b.cast);
       if(b.at.z<=bottom(level)+1||level.wet&&b.at.z<=level.z+120){
         additions.push([b.at,'wyrm',.72,b.preview]);
       }else{
         // A mid-air burst cannot dig the ground kilometres below it.
         keep.push({kind:'blast',source:'wyrm',at:b.at,age:0,life:1.1,power:.63,wet:true});
       }
       continue;
     }
   }
   if(b.kind==='spirit'){
     const v=b.spirit;
     if(!v.hp){release(b);continue}
     if(b.age>b.life-1&&!b.borrow)v.size*=exp(-h*4);
     v.age+=h;v.cool=max(0,v.cool-h);
     if(live)env.hunt?.(v,live,h,()=>hit(e,live,v,.12,env,b.cast));
     else{
       const [x,y,z]=local(v,goal),r=hypot(x,y,z)||1;
       const angle=b.seed+e.time*.95,arc=min(1450,750+r*.1);
       Object.assign(v,geo(v,[x+arc*sin(angle),y+arc*cos(angle),z+620+arc*sin(angle*2)].map(f=>f*min(h*1.6,2800*h/r))));
       v.heading=atan2(x,y);v.pitch=atan2(z,hypot(x,y));v.phase+=3*h;
     }
   }
   if(b.kind==='funnel'){
     vortex=b;
     const air=env.air||{},k=1-exp(-h*2.4);
     b.power=smooth(b.age/2.2)*smooth((b.life-b.age)/3);
     b.spin+=k*(b.hand*(49+.16*hypot(air.u||0,air.v||0))*b.power-b.spin);
     b.phase+=b.spin*h*.048;
     b.at=geo(b.at,[(air.u||0)*h,(air.v||0)*h,0]);
     const bed=surface(env,b.at);
     b.at.z=bed.z;b.depth=bed.z-bottom(bed);
     b.wet=!!bed.wet;
     if(!b.preview&&b.age>=(b.next||0)){
       b.next=b.age+.14;
       if(bed.wet){
         env.splash?.(b.at,b.power*13);
         env.pressure?.(b.at,b.at,b.core*1.8,b.power*2,b.hand);
       }
       for(let j=0;j<4;j++){
         const theta=b.phase+j*PI*.5,at=geo(b.at,[cos(theta)*b.core,sin(theta)*b.core,0]);
         const edge=surface(env,at);at.z=edge.z;
         if(edge.wet)env.splash?.(at,b.power*6);
         else if(b.power>.18)env.drench?.(at,theta+b.hand*PI*.5,b.power);
       }
       if(!bed.wet&&b.power>.18)env.drench?.(b.at,b.phase,b.power);
     }
     if(live&&goal.z>=bottom(bed)&&goal.z<=bed.z+b.height){
       const [x,y]=offset(b.at,live),r=hypot(x,y)||1;
       const speed=h*b.power*max(0,1-r/5400)*28/r;
       Object.assign(live,point(live,(-x-y*b.hand)*speed,(-y+x*b.hand)*speed));
       if(r<b.core)hit(e,live,b.at,.14,env,b.cast);
     }
   }
   if(b.age<b.life)keep.push(b);else release(b);
 }
 e.entities=keep;
 for(const [at,kind,power,preview] of additions)strike(e,at,kind,power,preview,env);
 return vortex;
}
