import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../web/leviatham/geometry.js';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {landing,streetFrame,streetMap,strideOnDeck,passenger} from '../web/leviatham/footing.js';
import {deckSPH} from '../web/leviatham/deckSPH.js';
import {locomotion} from '../web/mage/motion.js';

const model=build(await loadDorsal(f=>new Response(readFileSync('web/'+f)).body));
const map=streetMap(model),spine=migratingSpine();
test('invert the real dorsal frame, reject distant actors and the underside',()=>{
 for(const t of [0,2.5,5,10]){
   const s=spine(t,.42);
   for(const [x,z] of [[5100,1.52],[6203,105],[9202,10]]){
     const y=map.sample(x,z,3000).height;
     const at=h=>landing(s,streetFrame(s,x,y+h,z).pos,map);
     const q=at(6);
     assert.ok(q&&Math.hypot(q.x-x,q.z-z,q.lift-6)<.12,JSON.stringify({x,z,y,q}));
     assert.equal(at(-10),undefined);assert.equal(at(35),undefined);
   }
 }
});
test('local gravity carries a jump and permits descending a cliff',()=>{
 const q=passenger(),b=locomotion(),flat={sample:x=>({height:x<5103?1150:1144,ceiling:Infinity})};
 let apex=0;
 for(let i=0;i<150;i++){
   strideOnDeck(flat,q,b,{jump:i===0,strength:1,direction:Math.PI/2},1/60);
   apex=Math.max(apex,q.y+b.lift-1150);
 }
 assert.ok(apex>2.5&&apex<2.6);assert.equal(q.y,1144);assert.equal(b.lift,0);
});
test('city water is above the player even during a dive, with no street flood',()=>{
 const d=deckSPH(model),q={...passenger(),dryCity:true,flood:22};
 d.rider=q;
 const s=spine(0,0);
 d.update(1/60,s,{z:-7000,pitch:0},[5,3],()=>{});
 d.visit(q,map,.016);
 const a=d.pack({x:0,y:1},[]);
 assert.equal(q.flood,0);assert.ok(a.length>0);
 for(let i=2;i<a.length;i+=5)assert.ok(a[i]>q.y+75);
 assert.ok(d.water.n>0);
});

test('Only the local bed and lake set immersion outdoors, never global sea level',()=>{
 const lake=map.sample(7310,0);
 assert.ok(lake.column>1.8&&lake.height>model.floor(7310,0));
 assert.equal(map.sample(7300,980).column,0);
 assert.equal(map.sample(5100,1.52).column,undefined);
});
