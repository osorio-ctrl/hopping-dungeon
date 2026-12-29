import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arsenal,geo,start,steer,resolve,pursuit} from '../web/leviatham/battle.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {migration} from '../web/leviatham/migration.js';
import {deckSPH} from '../web/leviatham/deckSPH.js';
import {hydraulics} from '../web/leviatham/hydraulics.js';
import {whip} from '../web/fauna/wave.js';
import {pose,decode,bones} from '../web/fauna/rig.js';
import {beginAttack,attackStep} from '../web/fauna/attacks.js';
import {catalog} from '../web/fauna/species.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

test('A travelling reversal leads with the root and ends at rest',()=>{
 const sample=(progress,u)=>whip({progress,index:1,side:1},u);
 assert.equal(Math.abs(sample(0,.75)),0);
 assert.equal(Math.abs(sample(2,1)),0);
 assert.ok(sample(.7,.1)>0&&sample(.7,1)<0);
 assert.ok(sample(1.04,1)>sample(1.04,.1));
});

test('A moving anchor changes the tentacle pose at the same time and current',()=>{
 for(const id of ['common-octopus','longfin-squid','cuttlefish','sea-nettle','vampire-squid','giant-siphonophore']){
   const s=catalog.find(a=>a.id===id);
   assert.ok(s,id);
   let bytes;
   if(!s.procedural){
     const file=gunzipSync(readFileSync(new URL('../web/fauna/models/'+id+'.bin',import.meta.url)));
     bytes=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
   }
   const {rig}=decode(bytes,s);
   assert.ok(rig.joints.length<=bones);
   function sample(side){
     const a={variation:.13,heading:0,lon:1,lat:1,rigZ:0,rigSize:2,phase:2,speed:.4};
     const attack=beginAttack(a,s,1);
     const buf=new Float32Array(bones*12);
     for(let i=0;i<45;i++){
       attack.target={lon:1+side*.000004*i/45,lat:1.000004,z:.5,r:.17};
       attackStep(a,attack.wind/45);
       pose(s,rig,a,i/60,buf,0,1/60);
       assert.ok(buf.every(Number.isFinite),id);
     }
     return buf;
   }
   const left=sample(-1),right=sample(1);
   assert.ok(Math.hypot(...left.map((x,i)=>x-right[i]))>.01,id);
 }
});

function exercise(id,preview=false,roll=0){
 const epoch=Date.parse('2026-12-29T23:00:00Z'),dt=.04;
 const base=migration(epoch),solve=migratingSpine();
 const target=geo(base,[5200,-6100,-base.z]);
 const player={...target,walkZ:0,body:{swimming:true,roll}};
 const b=start(id,base,target,preview,true);
 const group=Array.from({length:11},(_,i)=>({...base,phase:i,hp:1,size:90,mode:'orbit'}));
 let hits=0,stun=0,hidden=0,bolts=0,missiles=0,pressure=0,inside=0;
 const hurt=()=>hits++,update=pursuit(group,a=>{a.hp=0},hurt);
 const field={squall:{}},flow={};
 for(let n=1;n<=320;n++){
   const p=migration(epoch+n*dt*1000);
   if(!steer(b,p,player,dt))break;
   const s=solve(p.beat,p.pitch,p,b.strike);
   assert.ok(s.every(Number.isFinite),id);
   resolve(b,p,s,player,dt,flow,{disturb(){}},hurt,field);
   const echoes=update(b,player,dt);
   missiles=Math.max(missiles,echoes.length+group.filter(a=>a.missile).length);
   bolts=Math.max(bolts,b.beams.length);
   if(b.stun)stun++;
   if(b.hidden)hidden++;
   if(b.inside)inside++;
   if(flow.force)pressure++;
 }
 assert.ok(!b.stun&&!b.hidden&&!group.some(a=>a.missile),id);
 return {hits,stun,hidden,missiles,bolts,inside,pressure,fallen:group.filter(a=>!a.hp).length};
}
test('Live moves resolve against the rig and preview attacks leave the player untouched',()=>{
 assert.equal(new Set(arsenal.map(a=>a[0])).size,14);
 for(const [id] of arsenal){
   const b=exercise(id);
   if(id==='veil')assert.ok(b.hidden);
   else if(id==='cry')assert.ok(b.stun);
   else assert.ok(b.hits,id);
   if(id==='whip'||id==='ram')assert.equal(b.hits,1);
   if(id==='swallow'||id==='ambush')assert.ok(b.inside&&b.hits>1);
   if(id==='jet'||id==='vents')assert.equal(b.bolts,id==='jet'?1:5);
   if(['vortex','jet','vents','surge'].includes(id))assert.ok(b.pressure);
   if(id==='hunt'||id==='swarm'){
     assert.equal(b.missiles,id==='swarm'?10:6);
     assert.equal(b.fallen,id==='swarm'?0:6);
   }
   const preview=exercise(id,true);
   assert.equal(preview.hits+preview.fallen,0,id);
 }
 assert.equal(exercise('ram',false,.4).hits,0);
});
test('Existing sea, detached packets and reservoir conserve volume under forcing',()=>{
 for(const id of ['jet','surge','vortex','vents']){
   const flow=hydraulics({landscape:[]}),solve=migratingSpine();
   const p={pitch:0,z:0,speed:0,heading:0,beat:.4};
   const beam=id==='jet'?[[[0,6400,10],[0,8500,-50]]]:id==='vents'?[[[0,6200,0],[0,6200,4200]]]:[];
   flow.force={...p,id,f:1,beam};
   for(let i=0;i<10;i++){
     flow.update(.08,solve(p.beat,0,p),p);
     assert.ok(Math.abs(flow.inventory())<.02,id);
     assert.ok(flow.sea.h.every(v=>Number.isFinite(v)&&v>=0),id);
   }
   if(id==='surge'||id==='vents')assert.ok(flow.parts.some(p=>p.stream&&p.y>100),id);
 }
});

test('The jet spends dorsal SPH particles and hands them to the sea solver',()=>{
 const mesh=(y,k)=>({
   points:Float32Array.from([[6000,-260],[6800,-260],[6800,260],[6000,260]]
     .flatMap(([x,z])=>[x,y,z,0,0,0,k,0,0,0,0])),
   indices:new Uint32Array([0,1,2,0,2,3])
 });
 const model={landscape:[{name:'basin',mesh:mesh(900,1)},{name:'lake',mesh:mesh(925,4)}]};
 const deck=deckSPH(model),flow=hydraulics(model,deck),initial=deck.water.n;
 const solve=migratingSpine(),p={z:1100,heading:0,pitch:0,speed:0,beat:0};
 flow.force={...p,f:1,id:'jet',beam:[[[0,7000,-180],[0,8200,-1100]]]};
 for(let i=0;i<20;i++){
   flow.update(.08,solve(i*.04,0,p),p);
   assert.ok(Math.abs(flow.inventory())<.02);
   assert.ok(deck.pack({x:0,y:1},flow.parts).every(Number.isFinite));
 }
 assert.ok(deck.water.n<initial);
 assert.equal(deck.stats.generated,0);
 assert.ok(flow.parts.some(v=>v.stream==='pressure'));
});
