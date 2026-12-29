import {offset,point} from '../magic/coordinates.js';

// Cache only the active extremities of a rendered strike. Never persist
// references to the player or the skeleton in the ecology archive.
const poses=new WeakMap(),holds=new WeakMap(),rendered=new WeakMap(),caught=new WeakMap();
const {min,max,hypot}=Math;
function active(s,j,i,n,p){
 const name=j.name;
 if(p.index){
   if(s.body==='penguin')return name==='flipper'&&j.side===p.side;
   if(s.body==='snake')return name==='spine'&&i>=n*.66;
   if(s.id==='walrus')return /flipper|fin|limb/.test(name);
   if(['fish','whale','angler'].includes(s.body))return /caudal|tail|fan|coil|spine\.[56]/.test(name);
   if(s.body==='bird')return /toes|foot|shank/.test(name);
   if(s.body==='turtle'||s.body==='slug')return !i||name==='body';
   return /pincer|palm|fin|wing|arm|crawl|club|thread|frill|cloak|filament|ray|lobe/.test(name);
 }
 if(s.body==='crab')return /palm|pincer/.test(name);
 if(s.body==='penguin'||s.body==='bird')return /beak|head/.test(name);
 return i===0||/beak|jaw|head|bell|mandible|snout|oral|pincer|ray/.test(name);
}
export function capture(a,s,rig,frame){
 const p=a.attack;
 rendered.set(a,performance.now());
 if(!p||(!p.hostile&&!p.hunting)||p.time<p.wind-.34)return;
 const samples=new Map();
 for(let i=0;i<rig.joints.length;i++){
   const j=rig.joints[i];
   if(!active(s,j,i,rig.joints.length,p))continue;
   for(const [k,v] of (j.ends||[]).entries()){
     if(!v||(!p.index&&!i&&v.y<j.y&&s.body!=='jelly'))continue;
     const cell={x:v.x,y:v.y,z:v.z,joint:i};
     if(a.wound?.holes.has(frame.grid.key(v.x,v.y,v.z)))continue;
     const [x,y,z]=frame.transform(cell);
     samples.set(i*6+k,{...point(frame.anchor,x,y),z:frame.anchor.z+z});
   }
 }
 const old=poses.get(a);
 poses.set(a,{p,samples,time:p.time,prev:old?.p===p?old.samples:null,scale:frame.scale});
}
// Ecological ticks can run outside the resident meshes. Use the coarse
// encounter only there. A resident predator has to touch the moving prey.
export function resident(a){return performance.now()-(rendered.get(a)??-Infinity)<450}
export function preyContact(a,victim,target){
 const p=a.attack,data=poses.get(a);
 if(!p||!data||data.p!==p||p.time<p.wind||p.resolved)return;
 let best=target.r+.065+min(.5,data.scale*.06),at;
 for(const [id,b] of data.samples){
   const relative=q=>[...offset(target,q),q.z-target.z];
   const end=relative(b),start=data.prev?.has(id)?relative(data.prev.get(id)):end;
   const {distance}=closest(start,end,0);
   if(distance<best){best=distance;at=b}
 }
 if(!at)return;
 p.resolved=true;
 if(p.index&&p.coils)caught.set(victim,{a,p});
 return at;
}
export function preyMobility(victim){
 const grip=caught.get(victim);
 if(!grip)return 1;
 if(grip.a.attack===grip.p&&!grip.a.dead&&!grip.a.ragdoll)return .13;
 caught.delete(victim);return 1;
}
// Sweep each posed tip against the upright capsule between ankles and head.
// Split the distance minimization where the closest end cap changes.
export function closest(a,b,height){
 const x=a[0],y=a[1],z=a[2],u=b[0]-x,v=b[1]-y,w=b[2]-z;
 const sat=t=>max(0,min(1,t));
 let best=Infinity,at;
 for(const t of [0,1,sat(-(x*u+y*v)/(u*u+v*v||1)),...([0,height].map(h=>sat(-(x*u+y*v+(z-h)*w)/(u*u+v*v+w*w||1))))]){
   const h=z+t*w,d=hypot(x+t*u,y+t*v,h-max(0,min(height,h)));
   if(d<best){best=d;at=h}
 }
 return {distance:best,z:at};
}
export function touch(actor,player,p){
 const data=poses.get(actor);
 if(!data||data.p!==p||Math.abs(p.time-data.time)>.21)return;
 const base=player.walkZ+(player.body.lift||0)+.24;
 const rel=q=>[...offset(player,q),q.z-base];
 let best=.38+min(.56,.048*data.scale),contact;
 for(const [id,v] of data.samples){
   const end=rel(v),start=data.prev?.has(id)?rel(data.prev.get(id)):end;
   const h=closest(start,end,player.body.swimming?1.35:2.48);
   if(h.distance>best)continue;
   best=h.distance;contact={...point(player,end[0]*.2,end[1]*.2),z:base+max(0,min(2.4,h.z))};
 }
 return contact;
}
export function latch(player,a,p){
 const len=hypot(...offset(player,a));
 holds.set(player,{a,p,len,remaining:.54});
}
export function restraint(player,dt){
 const hold=holds.get(player);
 if(!hold)return 1;
 const {a,p,len}=hold;
 if((hold.remaining-=dt)<=0||a.dead||a.ragdoll||a.hp===0||a.attack!==p||player.dead||player.deck||
    player.body.roll>.1||player.body.stroke>.09||hypot(...offset(player,a))>len+.65){
   holds.delete(player);return 1;
 }
 return .12+.38*(1-hold.remaining/.54)**2;
}
