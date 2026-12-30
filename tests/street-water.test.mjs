import test from 'node:test';
import assert from 'node:assert/strict';
import {locomotion} from '../web/mage/motion.js';
import {footing,chest} from '../web/mage/wading.js';
import {passenger,deckImmersion,strideOnDeck} from '../web/leviatham/footing.js';
import {streetWater} from '../web/leviatham/streetWater.js';

test('Walk up to the chest and resume walking below the return threshold',()=>{
 assert.equal(footing(0,1.81).water,false);
 assert.equal(footing(0,1.23).height,-1.23);
 assert.equal(footing(15,chest).water,true);
 assert.equal(footing(15,1.7,true).water,true);
 assert.equal(footing(15,1.50,true).water,false);
 const q=passenger(),body=locomotion();
 const map={sample:()=>({height:1150,ceiling:Infinity})};
 for(const [depth,wet] of [[.75,false],[1.8,false],[1.84,true],[1.7,true],[1480,true],[1.46,false]]){
   deckImmersion(q,body,0,-depth,1/60);
   assert.equal(body.swimming,wet);
   strideOnDeck(map,q,body,{direction:0,strength:1,remaining:10},1/60);
   assert.equal(body.action==='Swim',wet);
   assert.equal(q.y,1150);
 }
 assert.ok(q.z<1.52);
});

const street={sample:(x,z)=>({height:x>=1?1163:1150,ceiling:Infinity})};
const river={x:[0],z:[0],y:[1110],u:[15],w:[0],n:1};
const rider=()=>({x:0,y:1150,z:0});
test('Under-bridge river stays below road, overtopping switches to fine parcels',()=>{
 const flow=streetWater(street),q=rider();
 flow.update(q,river,.05);
 flow.draw((x,y,z,r)=>assert.ok(y+r<1150));
 assert.ok(flow.stats.river>0);assert.equal(flow.count,0);
 for(let i=0;i<25;i++)flow.update(q,{...river,y:[1150]},1/60);
 assert.ok(flow.count>30);
 flow.draw((x,y,z,r)=>{assert.ok(r<.30);assert.ok(y>=1150);assert.ok(x<1)});
 assert.ok(flow.stats.blocked>0);
 flow.update(null);assert.equal(flow.count,0);
});
test('A wall reflects the normal component, while an overhead drop cannot submerge the passenger',()=>{
 const f=streetWater(street),q=rider(),dry={n:0};
 f.update(q,dry,0);
 f.put(.95,1150.5,0,7,0,1);f.step();
 assert.ok(f.fine.u[0]<0&&f.fine.w[0]>0);
 f.put(0,1153,0,0,0,0);f.update(q,dry,0);
 assert.equal(q.flood,0);
});

test('A wave on the actual London pavement hits the bridge tower without climbing its roof',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {build}=await import('../web/leviatham/geometry.js');
 const {loadDorsal}=await import('../web/leviatham/dorsal.js');
 const {streetMap}=await import('../web/leviatham/footing.js');
 const map=streetMap(build(await loadDorsal(async p=>new Blob([await readFile('web/'+p)]).stream())));
 const f=streetWater(map);
 const x=5149,z=-125,y=map.sample(x,z,1150,.14).height;
 assert.ok(y<1152&&map.sample(x,z-5,y,.14).height>1200);
 f.update({x,y,z},{n:0},0);
 for(let j=-5;j<=5;j++)f.put(x+j*.34,y+.4,z,1,0,-9);
 for(let i=0;i<40;i++){
   f.step();
   for(let j=0;j<f.count;j++){
     assert.ok(f.fine.z[j]>-130);
     assert.ok(f.fine.y[j]<1154);
     assert.ok(map.sample(f.fine.x[j],f.fine.z[j],y,.14).height<=f.fine.y[j]);
   }
 }
 assert.equal(f.count,11);
 assert.ok(f.stats.blocked>0&&f.stats.impacts>0);
});
