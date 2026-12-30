import test from 'node:test';
import assert from 'node:assert/strict';
import {start,stepArena,advance,clearArena,steer,travel,resolve,arsenal,geo,local,encounter} from '../web/leviatham/battle.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {migration,nextPassage} from '../web/leviatham/migration.js';
import {paint} from '../web/leviatham/manifestations.js';
import {ribbons} from '../web/leviatham/plasma.js';
import {weaponMesh} from '../web/mage/weapons.js';
const epoch=Date.parse('2026-12-29T23:00:00Z');
function trial(id,preview,dt=.05,render=false){
 const now=epoch+nextPassage(epoch,'Dive')+13000;
 const model=()=>({lon:0,lat:0,z:1800,beat:0,pitch:0,heading:0});
 const base=preview?migration(now):model(),e=encounter(),solve=migratingSpine();
 const target=geo(base,[0,12500,-base.z]),player={...target,walkZ:0,body:{}};
 let n=1,hits=0,marks=0,count=0,stuns=0,flash=0,peak=0,peakDraw=0,hunt=0,roll=0,cloak=0,vertices=0;
 const spirits=Array.from({length:9},(_,i)=>({...base,mode:'orbit',index:i,hp:1,size:7,phase:i,kind:i}));
 const a=start(id,base,preview?null:target,preview,e,()=>((n=n*16807%2147483647)/2147483647));
 const env={spirits,surface:()=>({z:0,wet:true,depth:1750}),hurt:()=>hits++,impact:()=>marks++,hunt:()=>hunt++,air:{u:8,v:-4}};
 const mesh=render&&weaponMesh(68000),gas=render&&ribbons();
 let active=true,dist=0,lasting=false;
 for(let j=0;j<Math.ceil(24/dt);j++){
   const p=preview?migration(now+j*dt*1000):model();if(!preview){p.lat=j*dt*.0004;p.beat=j*dt}
   stepArena(e,dt);
   if(active)active=steer(a,p,player,dt);
   travel(e,p,active?a:null,dt);
   const bones=solve(p.beat,p.pitch,p,id==='ram'?a.charge:0,active?a:null);
   if(active)resolve(a,p,bones,player,dt,env);
   advance(e,preview?null:player,dt,env);
   if(!active&&e.entities.some(b=>b.kind==='wyrm'||b.kind==='funnel'||b.kind==='spirit'))lasting=true;
   if(!active&&!e.entities.length)break;
   dist=Math.max(dist,Math.hypot(...local(base,p)));
   if(a.beam)peak=Math.max(peak,Math.hypot(...a.beam.to.map((x,i)=>x-a.beam.from[i])));
   if(a.stun)stuns++;
   if(e.flash)flash++;
   roll=Math.max(roll,a.roll||0);cloak=Math.max(cloak,a.dissolve||0);
   count=Math.max(count,e.entities.length);
   for(const b of e.entities){
     assert.ok(Number.isFinite(b.at.lon+b.at.lat+b.at.z));
     if(b.nodes&&b.age>0)for(let i=1;i<b.nodes.length;i++)assert.ok(Math.abs(Math.hypot(...local(b.nodes[i-1],b.nodes[i]))-110)<.02);
   }
   if(render&&j%19===0){
     gas.clear();mesh.clear();paint(active?a:null,e,p,bones,gas.tube,mesh.segment);
     const stream=gas.array(),solid=mesh.array();
     assert.ok(stream.every(Number.isFinite)&&solid.every(Number.isFinite));
     peakDraw=Math.max(peakDraw,stream.length/10);vertices=Math.max(vertices,stream.length+solid.length);
   }
 }
 assert.ok(dist>10,id);
 assert.equal(flash>0,id==='beam'||id==='ram'&&!preview,id);
 assert.equal(e.entities.length,0,id);assert.ok(spirits.every(s=>!s.summoned));
 if(preview)assert.equal(hits+marks+hunt,0);
 if(render)assert.ok(vertices>0&&peakDraw<164990);
 return {hits,marks,count,peak,hunt,dist,lasting,roll,cloak,stuns};
}
for(const [id] of arsenal)test('Geographic preview and autonomous combat: '+id,()=>{
 const demo=trial(id,true,.064,true),live=trial(id,false);
 if(id==='beam'){assert.ok(demo.peak>1800);assert.ok(live.hits&&live.marks)}
 if(id==='ram'){assert.ok(live.dist>11000);assert.equal(live.hits,1)}
 if(id==='pillars')assert.ok(live.count>=8&&live.marks>=8&&live.hits);
 if(id==='dragons')assert.ok(live.count>=3&&live.lasting&&live.hits);
 if(id==='legion')assert.ok(live.count===9&&live.lasting&&live.hunt>0);
 if(id==='meteors')assert.ok(live.marks===11&&live.hits);
 if(id==='vortex')assert.ok(live.lasting&&live.roll>12);
 if(id==='veil')assert.ok(live.cloak===1&&!live.hits);
 if(id==='cry')assert.ok(live.stuns>0);
});
test('Aborting a summon releases the original escort and removes all transients',()=>{
 const e=encounter(),spirit={summoned:true,hp:1,mode:'chase'};
 e.entities.push({kind:'spirit',spirit,borrow:true},{kind:'rock'});clearArena(e);
 assert.equal(spirit.mode,'return');assert.ok(!spirit.summoned);assert.equal(e.entities.length,0);
});
test('A fast charge cannot miss a crossing between time steps',()=>{
 for(const hz of [15,30,120])assert.equal(trial('ram',false,1/hz).hits,1);
});
