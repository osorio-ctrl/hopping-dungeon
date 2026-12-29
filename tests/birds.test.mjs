import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,species} from '../web/fauna/species.js';
import {birds,canFloat} from '../web/fauna/birds.js';
import {decode,bones,pose} from '../web/fauna/rig.js';
import {anatomy} from '../web/fauna/anatomy.js';
import {canSpawn} from '../web/fauna/ranges.js';
import {dietMatch} from '../web/fauna/behaviour.js';
import {moveBird} from '../web/fauna/landing.js';
import {populate} from '../web/fauna/population.js';
import {animal,cellAt,seedCell,shift,simulate} from '../web/fauna/ecology.js';
const roster=catalog.filter(s=>s.body==='bird'),ground={water:false,h:1},
 sea={water:true,depth:24,h:0},lake={...sea,lake:true},utc=Date.UTC(2026,3,1);
const actor=(s,alt=0)=>({...animal(s,s.id,{lon:0,lat:0},utc,.35,0),alt,drift:0});
const step=(a,s,g,action='explorar')=>{
 a.drift+=.05;
 const v=moveBird(a,s,.05,{u:2,v:-1},0,action,g);
 assert(v.every(Number.isFinite)&&Number.isFinite(a.alt)&&a.alt>=0,s.id);
};

test('all flying rigs tuck both wings, support the feet and release the pose',()=>{
 assert.equal(birds.length,97);
 assert.equal(roster.length,102);
 for(const s of roster){
   const m=decode(null,s),b=new Float32Array(bones*12),a=actor(s,3);
   const jaw=m.rig.joints.findIndex(j=>j.name==='beak');
   const feet=m.rig.joints.map((j,i)=>j.name==='toes'?i:-1).filter(i=>i>=0);
   assert.equal(feet.length,2,s.id);
   assert(jaw>0&&anatomy(s,m).vertices.every(Number.isFinite));
   const tick=()=>pose(s,m.rig,a,0,b,0,1/60);
   a.speed=a.airspeed=s.pace;tick();
   Object.assign(a,{alt:0,dry:true,airspeed:0,speed:0,openMouth:true});
   for(let i=0;i<90;i++)tick();
   assert(a.coast.fold>.99&&a.coast.stroke<.001&&a.coast.angle[jaw]<-.2,s.id);
   let bottom=Infinity,width=0;
   const v=m.levels[0].vertices;
   for(let k=0;k<v.length;k+=11){
     const pos=(id,row)=>{
       const n=12*id+row;
       return v[k]*b[n]+v[k+1]*b[n+1]+v[k+2]*b[n+2]+b[n+3];
     };
     const id=v[k+8],w=v[k+10];
     if(feet.includes(id))bottom=Math.min(bottom,pos(id,8));
     if(['wing','elbow','wrist','primaries'].includes(m.rig.joints[id].name))
       width=Math.max(width,Math.abs(pos(id,0)*(1-w)+pos(v[k+9],0)*w));
   }
   assert(Math.abs(bottom)<.012&&width<.21,s.id+' '+bottom+' '+width);
   const still=b.slice();pose(s,m.rig,a,0,b,0,0);assert.deepEqual(b,still);
   Object.assign(a,{dry:false,alt:3,airspeed:s.pace,flight:'flap'});
   for(let i=0;i<90;i++)tick();
   assert(a.coast.fold<.001&&a.coast.stroke>.65,s.id);
 }
});
test('rest, flotation and escape respond to the actual surface and flight ability',()=>{
 for(const s of roster)for(const g of [ground,sea]){
   const a=actor(s,3);a.airTime=s.soar?60:40;
   for(let i=0;i<43;i++)step(a,s,g);
   if(g.water&&!canFloat(s)){
     assert(!a.dry&&!a.afloat&&a.alt>0,s.id);continue;
   }
   assert.equal(a.afloat,g.water,s.id);assert.equal(a.dry,!g.water,s.id);
   assert.equal(a.airspeed,0,s.id);assert.equal(a.alt,0,s.id);
   step(a,s,g,'huida');
   if(s.grounded)assert(a.alt===0&&a.speed>0,s.id);
   else assert(!a.afloat&&!a.dry&&a.alt>0&&a.airspeed>0,s.id);
 }
});
test('bird families use different feeding motions and prey limits',()=>{
 for(const [id,action] of [['australian-pelican','pesca con bolsa'],['arctic-tern','picado'],
   ['mandarin','filtrado'],['forktail','captura al vuelo'],['scarlet','frutos y semillas']]){
   const s=species[id],a=actor(s);
   step(a,s,canFloat(s)?sea:ground,'alimentación');
   assert.equal(a.action,action,id);
 }
 for(const s of birds)assert.equal(!!dietMatch(s,species.clownfish),['scoop','plunge','fish-eagle','fish-owl'].includes(s.habit));
 assert(!canSpawn(species.pekin,{lon:0,lat:0},sea));
 assert(canSpawn(species.pekin,{lon:0,lat:0},lake));
});
test('spawn a persistent flock on lakes and on land without repopulating empty saves',()=>{
 const env=()=>({realm:'X',biome:1});
 for(const g of [lake,ground]){
   let seen=0;
   for(let i=0;i<20;i++){
     const p=cellAt(-55+i*.005,-12),c=seedCell(p,env(),g.h,g.depth||0,g.lake,utc);
     populate(c,p,env,()=>g,g.depth||0,utc);
     const group=c.animals.filter(a=>species[a.kind].habit);
     for(const a of group){
       assert.equal(!!species[a.kind].surface,g.water);
       seen++;
     }
     for(let k=0;k<15;k++)simulate([c],p,utc,.1,()=>g,shift(p,200,0));
     c.animals=[];populate(c,p,env,()=>g,g.depth||0,utc);
     assert.equal(c.animals.length,0);
   }
   assert(seen>0);
 }
});

import {coatCount,coatIndex,palette,coatLabel} from '../web/fauna/coats.js';
import {plumages,absentFeathers} from '../web/fauna/morphs.js';
test('plumage is visible in the voxel mesh, stable and never recolors the eye',()=>{
 for(const id of Object.keys(plumages)){
   const s=species[id],m=decode(null,s),v=m.levels[0].vertices,seen=new Set();
   for(let k=6;k<v.length;k+=11)seen.add(Math.floor(v[k]*16));
   const variants=new Set();
   for(let i=0;i<coatCount(id);i++){
     const colors=palette(m,id,i);
     assert.equal(colors[8],m.colors[8],id);
     assert(colors.every(Number.isFinite),id);
     variants.add([...seen].map(k=>colors[k]).join(','));
   }
   assert.equal(variants.size,coatCount(id),id);
 }
 const label=(id,sex,young=false,month=5)=>coatLabel(id,coatIndex(id,{sex,variation:.19},young,month));
 for(const id of ['racket-tail','mandarin','condor']){
   assert.equal(absentFeathers(id,0),-1);
   assert(absentFeathers(id,1)>0);
 }
 assert.equal(label('eclectus',0),'Hembra');
 assert.equal(label('sparrow',0),'Hembra');
 assert.equal(label('bald',1,true),'Juvenil');
 assert.equal(label('mallard',1,false,8),'Eclipse');
 assert.equal(label('mallard',0,false,8),'Hembra');
 assert.equal(label('mallard',1),'Macho');
});
test('land, range, thermal flight, suspended feeding and daytime rest',()=>{
 assert.equal(birds.filter(s=>s.extinct).length,3);
 for(const s of birds){
   const [w,e,b,t]=s.box,p={lon:(w+e)/2,lat:(b+t)/2};
   assert.equal(canSpawn(s,p,ground),!s.extinct,s.id);
   assert.equal(canSpawn(s,p,lake),['duck','scoop'].includes(s.habit),s.id);
 }
 const hum=species.anna,h=actor(hum,2),actions=new Set();
 for(let j=0;j<90;j++){
   step(h,hum,ground,'alimentación');actions.add(h.action);
   assert(!h.dry&&h.alt>0&&h.flight==='flap');
   if(h.action==='libando')assert.equal(h.speed,0);
 }
 assert(actions.has('libando')&&actions.has('retroceso'));
 for(const s of [species.tawny,species.kakapo]){
   const a=actor(s,0);
   step(a,s,ground,'reposo diurno');assert(a.dry&&a.speed===0);
 }
 const s=species.condor,a=actor(s,4);
 let gliding=false;
 for(let i=0;i<160;i++){step(a,s,ground);gliding||=a.alt>5&&a.flight==='glide'}
 assert(gliding);
 assert(dietMatch(species.harpy,species.sparrow));
 assert(!dietMatch(species.condor,species.sparrow));
});

test('long rectrices keep their spacing, track turns and stay welded across both LODs',()=>{
 const long=birds.map(s=>[s,decode(null,s).rig.tail]).filter(([,tail])=>tail);
 for(const id of ['forktail','hyacinth','scarlet','troupial','ringneck','racket-tail','martin','budgie'])
   assert(long.some(([s])=>s.id===id),id);
 for(const id of ['pekin','sparrow','snowy'])assert(!decode(null,species[id]).rig.tail);
 for(const [s] of long){
   const m=decode(null,s),{ids,ds}=m.rig.tail;
   const b=new Float32Array(bones*12),a={heading:0,pitch:0,speed:s.pace,turn:0,flight:'glide'};
   const tick=dt=>pose(s,m.rig,a,0,b,0,dt);
   const sample=(i,row)=>{
     const j=m.rig.joints[ids[i]],k=ids[i]*12+row*4;
     return b[k]*j.x+b[k+1]*j.y+b[k+2]*j.z+b[k+3];
   };
   tick(1/60);
   const tip=ids.length-1,initial=sample(tip,2);
   for(let k=1;k<=10;k++){
     a.heading=.066*k;a.pitch=.032*k;tick(1/60);
     for(let i=1;i<=tip;i++){
       const distance=Math.hypot(...[0,1,2].map(r=>sample(i,r)-sample(i-1,r)));
       assert(Math.abs(distance-ds)<1e-6,s.id+' '+distance);
     }
   }
   assert(sample(tip,0)>tip*ds*.06&&sample(tip,2)>initial+.003,s.id);
   assert((sample(tip,0)-sample(tip-1,0))>sample(1,0),s.id);
   const snap=b.slice();tick(0);assert.deepEqual(b,snap);
   for(let i=0;i<135;i++)tick(1/60);
   assert(Math.abs(sample(tip,0))<1e-4,s.id);
   const shared=new Map();
   for(const {vertices:v} of m.levels){
     for(let k=0;k<v.length;k+=11){
       if(!ids.includes(v[k+8]))continue;
       const position=v.slice(k,k+3).join(','),pair=v.slice(k+8,k+11).join(',');
       if(shared.has(position))assert.equal(shared.get(position),pair,s.id);
       shared.set(position,pair);
     }
   }
   assert(shared.size>10);
 }
});
test('tail transport crosses north continuously and converges at 30, 60 and 120 Hz',()=>{
 const s=species.hyacinth,m=decode(null,s),b=new Float32Array(12*bones);
 function simulateTurn(fps){
   const a={heading:3,turn:0,pitch:0,flight:'glide',speed:s.pace};
   pose(s,m.rig,a,0,b,0,0);
   for(let i=1;i<=fps;i++){
     const angle=3+i/fps;
     a.heading=Math.atan2(Math.sin(angle),Math.cos(angle));
     a.pitch=.4*i/fps;
     pose(s,m.rig,a,0,b,0,1/fps);
   }
   return a.coast.trail.p;
 }
 const p=simulateTurn(120);
 for(const fps of [30,60])assert(simulateTurn(fps).every((x,i)=>Math.abs(x-p[i])<.001));
});
