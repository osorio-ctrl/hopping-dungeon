// The same timeline drives bone motion, the threat indicator and a single
// contact test. Living actors, spectral escorts and the gallery share it.
const moves={
 whale:['Embestida','Coletazo'],fish:['Mordida','Coletazo'],fin:['Embestida','Barrido de aletas'],
 star:['Agarre','Latigazo de brazo'],jelly:['Pulso','Barrido de tentáculos'],
 octopus:['Agarre','Latigazo de tentáculo'],crab:['Pinzazo','Barrido de pinza'],
 slug:['Embestida','Barrido corporal'],turtle:['Mordida','Golpe de caparazón'],
 snake:['Mordida','Coletazo'],penguin:['Picotazo','Aletazo'],bird:['Picotazo','Arañazo'],
 angler:['Mordida','Coletazo'],siphon:['Contracción','Barrido de filamentos'],
 vampire:['Agarre','Barrido de manto']
};
export function techniques(s){
 if(s.id==='walrus')return ['Colmillazo','Golpe de aleta'];
 if(s.id==='orca'||s.id==='sperm-whale')return ['Mordida','Coletazo'];
 return moves[s.body];
}
const {min,max,sin,cos,PI,sqrt,abs}=Math;
export function beginAttack(a,s,index=0){
 const wind=.54+min(.39,sqrt(s.size)*.092)+index*.12;
 a.attack={index,wind,time:0,duration:wind+.48+index*.12};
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
// Animal prey may already be in contact on the first simulation tick.
// In that case begin at the contact pose and play the recovery immediately.
export function preyStrike(a,s){
 if(a.attack?.hostile)return;
 const p=beginAttack(a,s,a.nextAttack||0);
 a.nextAttack=1-p.index;p.time=p.wind;
}
// Bearing points from the player to the attacker. The attacker commits
// to its line during the final part of the wind-up, so sidesteps also work.
export function threaten(a,s,player,dt,ready,d,reach,bearing,impact){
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
 const valid=d<=reach*(p.index?1.13:1.04)&&cos(p.bearing-bearing)>(p.index?-.32:.38);
 if(left>0&&valid&&(!player.danger||left<player.danger.left))
   player.danger={left,wind:p.wind,bearing,move:techniques(s)[p.index]};
 if(attackStep(a,dt)){
   a.restAttack=1.45+.44*p.index;
   if(!valid||evade(player))return;
   if(guarded(player,bearing)){player.parry=.21;return}
   impact(p.index);
 }
}

export function motion(p){
 if(!p)return;
 const u=min(1,p.time/p.wind),v=max(0,(p.time-p.wind)/(p.duration-p.wind));
 const load=sin(PI*min(1,u/.98))**2;
 const hit=u<1?max(0,(u-.68)/.32)**2:(1-v)**2;
 return {index:p.index,load,hit,swing:hit-.54*load};
}
export function attackAngle(s,j,pose){
 const {index,load,hit,swing}=pose,name=j.name,side=j.side||Math.sign(j.x)||1;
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
   if(/caudal|tail|rudder|fan|fluke/.test(name))return .49*swing;
   if(/spine/.test(name))return .125*swing;
   if(/pincer|palm|arm|thread|tentacle|filament|cloak|ray|feeler/.test(name))return side*.51*swing;
 }
 return 0;
}
// Rotate the entire articulated hierarchy around its root after skinning.
// Independent translations produce the anticipation and recovery of the strike.
export function attackBody(s,rig,q,buf,base){
 const j=rig.joints[0],small=s.body==='crab';
 const sweep=q.index&&/whale|fish|snake|angler/.test(s.body);
 const turn=q.index?q.swing*(sweep?2.35:small?.35:.72):0;
 const pitch=q.swing*(q.index?(s.body==='bird'?.38:.08):-.19);
 const c=cos(turn),u=sin(turn),v=cos(pitch),w=sin(pitch);
 const advance=q.swing*(q.index?.058:.139)*(small?.32:1);
 for(let i=0;i<rig.joints.length;i++){
   for(let k=base+12*i;k<base+12*i+4;k++){
     const offset=(k-base)%4===3,x=buf[k]-offset*j.x,y=buf[k+4]-offset*j.y,z=buf[k+8]-offset*j.z;
     buf[k]=c*x-u*(v*y-w*z)+offset*j.x;
     buf[k+4]=u*x+c*(v*y-w*z)+offset*(j.y+advance);
     buf[k+8]=w*y+v*z+offset*(j.z+(s.body==='bird'&&q.index?.06*q.hit:0));
   }
 }
}
