import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arsenal,geo,start,steer,resolve} from '../web/leviatham/battle.js';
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

test('Only the cry and the eight new techniques are selectable',()=>{
 assert.deepEqual(arsenal.map(v=>v[0]),['beam','ram','pillars','legion','veil','dragons','meteors','vortex','cry']);
 for(const id of ['whip','vortexWater','surge','jet','swarm','hunt','swallow','ambush','vents','storm','rocks']){
   assert.equal(start(id,{},null,true),null,id);
   assert.equal(start(id,{},null,false),null,id);
 }
});

test('The moving cry warns only in combat, sounds once without hit stop and releases the stun',()=>{
 for(const preview of [false,true]){
   const epoch=Date.parse('2026-12-29T23:00:00Z'),dt=.04;
   const base=migration(epoch),solve=migratingSpine();
   const target=geo(base,[5200,-6100,-base.z]);
   const player={...target,walkZ:0,body:{swimming:true}};
   const a=start('cry',base,target,preview);
   let flash,stun=0,open=0;
   for(let n=1;n<=170;n++){
     const p=migration(epoch+n*dt*1000);
     const position=[p.lon,p.lat,p.z,p.beat];
     if(!steer(a,p,player,dt))break;
     assert.deepEqual([p.lon,p.lat,p.z,p.beat],position);
     const s=solve(p.beat,p.pitch,p,a.charge);
     assert.ok(s.every(Number.isFinite));
     resolve(a,p,s,player);
     assert.ok(Number.isFinite(a.mouth.lon+a.mouth.lat+a.mouth.z));
     if(a.age<0)assert.equal(a.flashAt,undefined);
     else{
       if(!flash){assert.equal(a.shock,0);flash=a.flashAt}
       assert.equal(a.flashAt,flash);
     }
     if(a.stun)stun+=dt;
     open=Math.max(open,a.jaw);
   }
   assert.equal(player.danger?.move,preview?undefined:a.name);
   assert.ok(flash&&open>.99&&Math.abs(stun-2.2)<.05);
   assert.ok(!a.stun&&!a.shock&&!a.jaw&&!a.charge);
 }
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
