import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {build,dot,sub,add,mul} from '../web/leviatham/geometry.js';
import {streetMap,passenger,strideOnDeck,deckCamera,streetFrame,courseVector,streetTap} from '../web/leviatham/footing.js';
import {patrol} from '../web/leviatham/residents.js';
import {escort,orbit,hunt} from '../web/leviatham/escort.js';
import {spectral} from '../web/leviatham/spectral.js';
import {nextPassage,migration} from '../web/leviatham/migration.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {locomotion} from '../web/mage/motion.js';

const C=createRequire(import.meta.url)('cesium'),V=C.Cartesian3,M=C.Matrix4;
const model=build(await loadDorsal(async path=>new Blob([await readFile('web/'+path)]).stream()));
const streets=streetMap(model),now=Date.UTC(2026,11,29),solve=migratingSpine();
const camera=new C.Camera({drawingBufferWidth:709,drawingBufferHeight:1536,mapProjection:new C.GeographicProjection(),mode:C.SceneMode.SCENE3D});
function at(t){
 const pose=migration(t),spine=solve(pose.beat,pose.pitch,pose);
 const chart=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(pose.lon,pose.lat,pose.z));
 return {pose,chart,spine,streets};
}
test('The mage can cross the bridge, jump, stop at a tower and reach London',()=>{
 const q=passenger(),body=locomotion();
 for(let i=0;i<1400;i++){
   strideOnDeck(streets,q,body,{direction:Math.atan(.19),strength:1,run:true,jump:i===35},.05);
   if(i===40)assert.ok(body.lift>1);
   assert.ok(q.y>=1130&&q.y<1151);
 }
 assert.ok(q.z< -415);assert.equal(body.lift,0);
 const wall={...passenger(),x:5124,z:6};
 for(let i=0;i<600;i++)strideOnDeck(streets,wall,body,{direction:Math.atan(.19),strength:1,run:true},.05);
 assert.ok(wall.z> -145&&wall.z< -90);assert.ok(wall.y<1152);
});
test('Cesium camera and feet follow the rolled street at all stages, even upside down',()=>{
 const t=now+nextPassage(now,'Back');
 const state={deck:passenger(),range:11,heading:.188,body:locomotion()};
 let inverted=false;
 for(let i=0;i<=280;i++){
   const boss=at(t+i*100),q=state.deck;
   strideOnDeck(streets,q,state.body,{direction:.188,strength:.6,jump:i===128},.1);
   deckCamera(C,camera,boss,state,.26);
   const world=streetFrame(boss.spine,q.x,q.y,q.z);
   const up=V.fromArray(courseVector(boss.pose,world.Y));
   inverted||=up.z<-.96;
   const vertical=M.multiplyByPointAsVector(boss.chart,up,new V());
   const pavement=M.multiplyByPoint(boss.chart,V.fromArray(courseVector(boss.pose,world.pos)),new V());
   const foot=M.getTranslation(q.frame,new V());
   const height=V.dot(V.subtract(foot,pavement,new V()),vertical);
   assert.ok(Math.abs(height-.025-state.body.lift)<1e-5);
   assert.ok(V.dot(camera.upWC,vertical)>.95);
   assert.ok(V.distance(foot,camera.positionWC)<13);
   const dest=streetTap(C,q,{origin:camera.positionWC,direction:camera.directionWC},state.body.lift);
   assert.ok(dest.z<q.z-6&&dest.x>q.x+1);
   assert.ok(Number.isFinite(state.walkZ+state.lon+state.lat));
 }
 assert.ok(inverted);assert.equal(state.body.lift,0);assert.equal(state.body.swimming,false);
});
test('Residents stay in London and the distant escort emits triangles, no glowing points',()=>{
 const {spine}=at(now),stream=spectral(),group=escort();
 for(const a of group){
   if(a.resident){
     for(let i=0;i<280;i++)patrol(a,streets,i*.05,.05);
     const {x,y,z}=a.street;
     assert.ok(Math.abs(streets.sample(x,z,y,.74).height-y)<1.2,a.kind);
     assert.ok(x>=3000&&x<=5600&&Math.abs(z)<1300);
   }
   const {pos,R,F,U}=orbit(a,spine,5);
   stream.clear(5);stream.put(a,pos,R,F,U,31000,5,.016);
   assert.equal(stream.layers[2].data.length,0);
   const data=stream.layers[1].data;
   assert.equal(data.length>0,!a.resident,a.kind);
   assert.ok(data.every(Number.isFinite));
 }
 for(const id of ['walrus','sea-snake','spider-crab','pink-slug','emperor'])assert.ok(group.find(a=>a.kind===id).resident);
 for(const id of ['orca','clownfish','albatross'])assert.ok(!group.find(a=>a.kind===id).resident);
});
test('Last metres of pursuit are slower than the mage running',()=>{
 const a=escort()[1];Object.assign(a,{lon:0,lat:0,z:5,age:5});
 hunt(a,{lon:0,lat:0,z:0,actor:{},radius:.5,player:true},.05,now);
 assert.ok(5-a.z>0&&5-a.z<=.215);
});

test('The rendered bridge deck follows the local gravity surface during inversion',()=>{
 const t=now+nextPassage(now,'Back');
 const tiles=[];
 for(const batch of model.batches.filter(b=>b.layer===6)){
   const v=batch.values;
   for(let i=0;i<v.length;i+=18){
     if(v[i+1]!==1149||v[i+7]!==2||Math.abs(v[i+2])>303.5||Math.abs(v[i]-5092+.19*v[i+2])>35)continue;
     tiles.push([v[i],v[i+2],(v[i+3]+v[i+9])/2,(v[i+5]+v[i+11])/2]);
   }
 }
 assert.ok(tiles.length>=420);
 for(let j=0;j<28;j++){
   const {spine}=at(t+j*1000);
   for(const [x,z,u,v] of tiles){
     const atPoint=k=>streetFrame(spine,x+k*u,1150,z+k*v);
     const center=atPoint(0),midpoint=mul(add(atPoint(-1).pos,atPoint(1).pos),.5);
     assert.ok(Math.abs(dot(sub(midpoint,center.pos),center.Y))<.08);
   }
 }
});
