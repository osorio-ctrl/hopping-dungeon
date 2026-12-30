import test from 'node:test';
import assert from 'node:assert/strict';
import {timber,advanceWood,attachCanopy,crushLeaves} from '../web/flora/timber.js';
import {foliage,plantSolids} from '../web/flora/particles.js';
import {biomes} from '../web/flora/catalog.js';
import {carve,prune,plantContact} from '../web/combat/carve.js';
import {fly,shot} from '../web/mage/weapons.js';
import {forestCover} from '../web/flora/sight.js';
import {point} from '../web/magic/coordinates.js';
import {restoreScenery,sceneryKeys} from '../web/combat/restore.js';
import {landscape} from '../web/magic/field.js';

for(const fps of [30,60,120])for(const [name,scale,floor] of [
 ['sapling',5,()=>0],['large broadleaf',23,()=>0],['uphill',13,x=>x*.21],
 ['downhill',20,x=>-x*.25],['stepped',17,x=>Math.floor(x*.5)*.35]]){
 test(name+' sheds crushed foliage without losing wood at '+fps+' fps',()=>{
  const root={height:scale,z:1.2,radius:scale*.044},b=timber(root,0,[9,0,0]);
  const boxes=plantSolids(foliage(null,biomes[1].species[3],13,false),true);
  b.height=scale;b.boxes=boxes;
  attachCanopy(b,boxes,scale);
  const wood=boxes.filter(x=>!x[6]);
  let contacts=0,maxBounce=0;
  for(let i=0;i<9*fps;i++){
    contacts+=+advanceWood(b,1/fps,floor);
    if(b.grounded)maxBounce=Math.max(maxBounce,b.vb[2]);
    if((b.grounded||b.crown?.compression)&&i%3===0){
      const x=(b.b[0]-b.a[0])/b.length,z=(b.b[2]-b.a[2])/b.length;
      b.basis=[z,0,-x,0,1,0,x,0,z];
      crushLeaves(b,floor);
    }
    assert.ok(Math.abs(Math.hypot(...b.b.map((x,j)=>x-b.a[j]))-b.length)<1e-5);
  }
  assert.equal(contacts,1);assert.ok(b.shattered>0);
  assert.deepEqual(b.boxes.filter(x=>!x[6]),wood);
  assert.ok(maxBounce<.85);
  assert.ok(Math.abs(b.b[2]-floor(b.b[0])-b.r)<.46);
 });
}
test('arrows cut a tunnel through overlapping foliage, stop only on wood',()=>{
 const bark=[0,2,0,.24,.24,1,0],leaf=[0,.8,0,1,1,.8,1];
 let boxes=[leaf,[0,1.5,0,1,1.1,.8,1],bark],hits=0;
 const arrow=shot([0,0,0],[0,1,0],1);
 fly(arrow,.075,[0,0,0],p=>{
   const hit=plantContact(boxes,p,.057);
   if(!hit)return false;
   if(!hit.box[6])return true;
   hits++;boxes=carve(boxes,prune(hit.at,1,'arrow'));
   assert.ok(boxes.includes(bark));
   return false;
 });
 assert.ok(hits>1&&arrow.stuck&&arrow.p[1]>1.8);
 assert.equal(plantContact(boxes,[0,.8,0],.05),undefined);
});
test('the aperture uses screen coverage even for a single close tree in portrait mode',()=>{
 const eye={lon:0,lat:0,z:1.4},target={forward:[0,10,0],right:[3,0,0],up:[0,0,6]};
 const tree=(x,y)=>({...point(eye,x,y),angle:0,height:5,z:0,reach:3,i:0,
   batch:{roots:new Float32Array(8),gone:new Set(),blocks:[[0,0,.35,.1,.1,.7,0],[0,0,.3,.18,.1,.2,1]]}});
 const a=tree(0,4),b=tree(0,6);
 assert.equal(forestCover([a,tree(0,12),tree(3,5)],eye,target),false);
 assert.equal(forestCover([a,b],eye,target),false);
 const near=tree(0,1.42);
 assert.equal(forestCover([near],eye,target),true);
 assert.equal(forestCover([near],eye,{...target,right:[10,0,0]}),false);
 near.batch.gone.add(0);
 assert.equal(forestCover([near],eye,target),false);
 b.boxes=[];
 assert.equal(forestCover([a,b],eye,target),false);
});
test('DEV restores unloaded and resident edits without touching other keys',()=>{
 const map=new Map(sceneryKeys.map(k=>[k,'[]']));map.set('settings','keep');
 const store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const field=landscape(store),q={lon:6.8,lat:45.84};
 field.earth.crush(q,1800,160);
 assert.ok(field.delta(q)<-1);
 restoreScenery(store,field);field.save();
 assert.equal(field.delta(q),0);assert.equal(map.get('settings'),'keep');
 for(const k of sceneryKeys)assert.ok(!map.has(k)||map.get(k)==='[]');
});
