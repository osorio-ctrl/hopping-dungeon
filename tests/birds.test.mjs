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
 assert.equal(birds.length,24);
 assert.equal(roster.length,29);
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
   const a=actor(s,3);a.airTime=40;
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
 for(const s of birds)assert.equal(!!dietMatch(s,species.clownfish),['scoop','plunge'].includes(s.habit));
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
