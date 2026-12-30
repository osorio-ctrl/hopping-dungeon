import {touch,latch,resident,preyContact} from './contact.js';
// The same timeline drives bone motion, the threat indicator and a single
// contact test. Living actors, spectral escorts and the gallery share it.
const moves={
 whale:['Embestida','Coletazo'],fish:['Mordida','Coletazo'],fin:['Embestida','Barrido de aletas'],
 star:['Agarre','Latigazo de brazo'],jelly:['Pulso','Barrido de tentáculos'],
 octopus:['Cabezazo','Abrazo y mordida'],crab:['Pinzazo','Barrido de pinza'],
 slug:['Embestida','Barrido corporal'],turtle:['Mordida','Golpe de caparazón'],
 snake:['Mordida','Coletazo'],penguin:['Picotazo','Aletazo'],bird:['Picotazo','Arañazo'],
 angler:['Mordida','Coletazo'],siphon:['Contracción','Barrido de filamentos'],
 vampire:['Cabezazo','Agarre y mordida']
};
export function techniques(s){
 if(s.id==='walrus')return ['Colmillazo','Golpe de aleta'];
 if(s.id==='orca'||s.id==='sperm-whale')return ['Mordida','Coletazo'];
 return moves[s.body];
}
const {min,max,sin,cos,PI,sqrt,abs}=Math;
export function beginAttack(a,s,index=0){
 const wind=.54+min(.39,sqrt(s.size)*.092)+index*.12;
 const serial=a.strikeNumber=(a.strikeNumber||0)+1;
 const seed=((a.variation||0)+serial*.61803398875)%1;
 a.attack={index,seed,side:seed<.5?-1:1,wind,time:0,duration:wind+.48+index*.12};
 return a.attack;
}
export function attackStep(a,dt){
 const p=a.attack;
 if(!p)return false;
 const before=p.time;p.time+=dt;
 const hit=before<p.wind&&p.time>=p.wind;
 if(p.time>=p.duration)a.attack=null;
 return hit;
}
export function evade(player){
 const body=player.body;
 return body&&(body.roll>.11||body.stroke>.09);
}
export function guarded(player,bearing){
 const t=player.tool;
 return !!t?.shield&&t.block&&cos(bearing-(player.bearing??player.follow?.heading??player.heading)+(t.guardAngle||0))>.12;
}
export function preyStrike(a,s,victim,target){
 if(a.attack?.hostile)return;
 const local=victim&&resident(a);
 let p=a.attack;
 if(!local||!p||!p.hunting){
   p=beginAttack(a,s,a.nextAttack||0);
   a.nextAttack=1-p.index;
   p.hunting=true;p.coils=['octopus','vampire','jelly','siphon'].includes(s.body);
   if(!local)p.time=p.wind;
 }
 p.target=target;
 return local?preyContact(a,victim,target):target;
}
// Bearing points from the player to the attacker. The attacker commits
// to its line during the final part of the wind-up, so sidesteps also work.
export function threaten(a,s,player,dt,ready,d,reach,bearing,impact,posed=false){
 if(!techniques(s))return;
 if(!player||player.dead||player.free||player.scout||player.map||a.dead||a.ragdoll||!Number.isFinite(d)){
   if(a.attack?.hostile)a.attack=null;
   return;
 }
 a.restAttack=max(0,(a.restAttack||0)-dt);
 if(a.attack&&!a.attack.hostile)return;
 if(!a.attack&&ready&&!a.restAttack&&d<=reach){
   const index=a.nextAttack??(a.variation>.5?1:0);
   const p=beginAttack(a,s,index);
   p.hostile=true;p.bearing=bearing;
   a.nextAttack=1-index;
 }
 const p=a.attack;
 if(!p)return;
 const left=p.wind-p.time;
 if(left>.25)p.bearing=bearing;
 p.target={lon:player.lon,lat:player.lat,z:(player.walkZ||0)+(player.body?.lift||0)+1.32,r:.31};
 if(left>.25)p.side=sin(bearing+PI-(a.heading||0))<0?-1:1;
 const valid=d<=reach*(p.index?1.13:1.04)&&cos(p.bearing-bearing)>(p.index?-.32:.38);
 if(left>0&&valid&&(!player.danger||left<player.danger.left))
   player.danger={left,wind:p.wind,bearing,move:techniques(s)[p.index]};
 const crossed=attackStep(a,dt);
 if(crossed)a.restAttack=1.45+.44*p.index;
 if(p.resolved||(!crossed&&(!posed||left>0||left<-.17)))return;
 if(!valid||evade(player)){p.resolved=true;return}
 const at=posed?touch(a,player,p):null;
 if(posed&&!at)return;
 p.resolved=true;
 if(guarded(player,bearing)){
   const angle=bearing-(player.bearing??player.follow?.heading??player.heading)+(player.tool.guardAngle||0);
   player.parryForce=Math.min(1.55,.45+.28*Math.sqrt(s.size||1)+.4*cos(angle)+.18*p.index);
   player.parry=.21;return;
 }
 if(posed&&p.index&&['vampire','octopus','jelly','siphon'].includes(s.body))latch(player,a,p);
 impact(p.index,at);
}

export function motion(p){
 if(!p)return;
 const u=min(1,p.time/p.wind),v=max(0,(p.time-p.wind)/(p.duration-p.wind));
 const load=sin(PI*min(1,u/.98))**2;
 const hit=u<1?max(0,(u-.68)/.32)**2:(1-v)**2;
 const grip=min(1,max(0,(u-.28)/.56))*(1-v*v*(3-2*v));
 return {index:p.index,load,hit,swing:hit-.54*load,grip,progress:u+v,side:p.side||1,seed:p.seed||0,target:p.target};
}
export function attackAngle(s,j,pose){
 const {index,load,hit,swing}=pose,name=j.name,side=j.side||Math.sign(j.x)||1;
 if(s.body==='penguin'&&index)return name==='flipper'?(side===pose.side?-side*(.62*load+1.12*hit):-.32*side*load):name==='neck'?.16*swing:0;
 if(s.body==='vampire'||s.body==='octopus'){
   if(name==='jaw'||name==='beak')return index?-.83*pose.grip+.92*hit:-.17*load;
   return 0;
 }
 if(!index){
   if(/mandible|jaw|beak/.test(name))return -.46*load+.10*hit;
   if(/head|neck|cranium|snout/.test(name))return -.32*swing;
   if(/pincer/.test(name))return side*(.32*load-.53*hit);
   if(/arm|palm|tentacle|thread|filament|cloak/.test(name))return -side*.46*swing;
   if(/bell|body|stomach|lobe|feeler/.test(name))return .28*swing;
   if(/wing|flipper/.test(name))return side*.26*load;
 }else{
   if(/shank|toes|foot/.test(name))return -.81*swing;
   if(/wing|flipper|fin|pectoral/.test(name))return side*.62*swing;
   if(/caudal|tail|fan|fluke|spine|coil/.test(name))return 0;
   if(/pincer|palm|arm|thread|tentacle|filament|cloak|ray|feeler/.test(name))return side*.51*swing;
 }
 return 0;
}
// Rotate the entire articulated hierarchy around its root after skinning.
// Independent translations produce the anticipation and recovery of the strike.
function torso(s,rig,q){
 const j=rig.joints[0],small=s.body==='crab';
 const whip=q.index&&/^(whale|fish|snake|angler|siphon)$/.test(s.body);
 const ceph=s.body==='octopus'||s.body==='vampire',bird=s.body==='penguin';
 const turn=whip?q.side*(.31*q.load-.57*q.hit):q.index?(bird?-q.side*.36:ceph?.08:small?.35:.45)*q.swing:0;
 const pitch=q.swing*(q.index?(s.body==='bird'?.38:bird?-.06:.08):ceph?-.27:-.19);
 const c=cos(turn),u=sin(turn),v=cos(pitch),w=sin(pitch);
 const advance=ceph?(q.index?.25*q.grip-.1*q.hit:.36*q.swing):q.swing*(q.index?.058:.139)*(small?.32:1);
 return {c,u,v,w,advance,j};
}
export function toRestSpace(s,rig,q,aim){
 if(!aim||!q)return aim;
 const {c,u,v,w,advance,j}=torso(s,rig,q);
 const x=aim[0]-j.x,y=aim[1]-j.y-advance,z=aim[2]-j.z;
 const f=c*y-u*x;
 return [j.x+c*x+u*y,j.y+v*f+w*z,j.z-w*f+v*z,...aim.slice(3)];
}
export function attackBody(s,rig,q,buf,base){
 const {c,u,v,w,advance,j}=torso(s,rig,q);
 for(let i=0;i<rig.joints.length;i++){
   for(let k=base+12*i;k<base+12*i+4;k++){
     const offset=(k-base)%4===3,x=buf[k]-offset*j.x,y=buf[k+4]-offset*j.y,z=buf[k+8]-offset*j.z;
     buf[k]=c*x-u*(v*y-w*z)+offset*j.x;
     buf[k+4]=u*x+c*(v*y-w*z)+offset*(j.y+advance);
     buf[k+8]=w*y+v*z+offset*(j.z+(s.body==='bird'&&q.index?.06*q.hit:0));
   }
 }
}
