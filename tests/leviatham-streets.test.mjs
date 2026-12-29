import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {build,dot,sub,add,mul} from '../web/leviatham/geometry.js';
import {streetMap,passenger,strideOnDeck,deckCamera,streetFrame,passengerSpine,courseVector,streetTap} from '../web/leviatham/footing.js';
import {placeWindow} from '../web/mage/visibility.js';
import {front} from '../web/leviatham/homes.js';
import {patrol} from '../web/leviatham/residents.js';
import {escort,orbit,hunt} from '../web/leviatham/escort.js';
import {spectral} from '../web/leviatham/spectral.js';
import {nextPassage,migration} from '../web/leviatham/migration.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {locomotion} from '../web/mage/motion.js';

import {districts,visibleDistricts,streetBlocks,localPlants,streetView} from '../web/leviatham/streetView.js';
import {visibleDrops} from '../web/leviatham/inkSurface.js';
import {addTraffic} from '../web/leviatham/traffic.js';
import {ghostMeshes} from '../web/leviatham/ghostMesh.js';
import {hydraulics} from '../web/leviatham/hydraulics.js';

const C=createRequire(import.meta.url)('cesium'),V=C.Cartesian3,M=C.Matrix4;
const model=build(await loadDorsal(async path=>new Blob([await readFile('web/'+path)]).stream()));
const streets=streetMap(model),now=Date.UTC(2026,11,29),solve=migratingSpine();
const camera=new C.Camera({drawingBufferWidth:709,drawingBufferHeight:1536,mapProjection:new C.GeographicProjection(),mode:C.SceneMode.SCENE3D});
function at(t){
 const pose=migration(t),spine=solve(pose.beat,pose.pitch,pose);
 const chart=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(pose.lon,pose.lat,pose.z));
 return {pose,chart,spine,streets};
}
test('A stationary mage keeps her doorway and aperture in place as the whale moves',()=>{
 const scene={drawingBufferWidth:1280,drawingBufferHeight:720,mapProjection:new C.GeographicProjection(),mode:C.SceneMode.SCENE3D,
   canvas:{clientWidth:1280,clientHeight:720},frameState:{mode:C.SceneMode.SCENE3D}};
 const cam=scene.camera=new C.Camera(scene);
 const u={mageWindow:new C.Cartesian4(),mageFloor:new C.Cartesian2()};
 const q=front(streets.homes.plots[7]),state={deck:q,body:locomotion(),range:10.5,heading:q.travel};
 const local=new Float32Array(at(now).spine.length);
 const corners=[[-2.5,3,-2.5],[2.5,3,-2.5],[1,6,5],[-4,0,1]];
 let reference;
 for(const action of ['Back','Breach','Dive','WaterBreach','Left','Right']){
   const start=now+nextPassage(now,action);
   for(let k=0;k<280;k++){
     const boss=at(start+k*200),source=boss.spine;
     const origin=streetFrame(source,q.x,q.y,q.z).pos;
     boss.spine=passengerSpine(source,q.x,local);
     assert.ok(Math.hypot(...sub(streetFrame(local,q.x,q.y,q.z).pos,origin))<.001);
     assert.deepEqual(local.subarray(0,16),source.subarray(0,16));
     deckCamera(C,cam,boss,state,Math.PI/10);
     placeWindow(C,scene,u,state,NaN,true);
     const cut=u.mageWindow;
     assert.ok(cut.z>0&&Math.hypot(cut.x-640,cut.y-360)<.01);
     const points=corners.map(([x,y,z])=>{
       const p=streetFrame(local,q.x+x,q.y+y,q.z+z).pos;
       const world=M.multiplyByPoint(boss.chart,V.fromArray(courseVector(boss.pose,p)),new V());
       return C.SceneTransforms.worldToWindowCoordinates(scene,world);
     });
     reference??=points;
     points.forEach((p,i)=>assert.ok(C.Cartesian2.distance(reference[i],p)<.1,action+' '+k));
   }
 }
});

test('The room aperture follows the rig during jumps, steep views and inverted rolls',()=>{
 const state={deck:front(streets.homes.plots[7]),body:locomotion(),range:7,heading:0};
 const start=now+nextPassage(now,'Back');
 const u={mageWindow:new C.Cartesian4(),mageFloor:new C.Cartesian2()};
 let inverted=false;
 for(const [w,h] of [[360,780],[1280,720]]){
   const cam=new C.Camera({drawingBufferWidth:w,drawingBufferHeight:h,mapProjection:new C.GeographicProjection(),mode:C.SceneMode.SCENE3D});
   const scene={camera:cam,canvas:{clientWidth:w*2,clientHeight:h*2},drawingBufferWidth:w,drawingBufferHeight:h,frameState:{mode:C.SceneMode.SCENE3D}};
   for(let i=0;i<=140;i++){
     state.body.lift=1.3*Math.abs(Math.sin(i*.13));
     state.heading=i*.23;
     const boss=at(start+i*200),pitch=1.2*Math.sin(i*.28);
     const q=state.deck;
     deckCamera(C,cam,boss,state,pitch);
     const up=V.fromArray(courseVector(boss.pose,streetFrame(boss.spine,q.x,q.y,q.z).Y));
     inverted||=up.z<-.96;
     placeWindow(C,scene,u,state,state.walkZ,true);
     const cut=u.mageWindow;
     assert.ok(Math.hypot(cut.x-w*.5,cut.y-h*.5)<.01);
     const dist=V.distance(cam.positionWC,q.focus);
     assert.ok(dist>=6.99&&Math.abs(dist-cut.w-.08)<.001);
     const local=M.multiplyByPoint(M.inverseTransformation(q.frame,new M()),cam.positionWC,new V());
     assert.ok(Math.abs(local.z+state.body.lift+.025-u.mageFloor.y)<.001);
     for(const z of [0,3.8]){
       const point=M.multiplyByPoint(q.frame,new V(0,0,z),new V());
       const screen=C.SceneTransforms.worldToWindowCoordinates(scene,point);
       assert.ok(Math.hypot(screen.x/2-cut.x,h-screen.y/2-cut.y)<cut.z*.64);
     }
   }
   placeWindow(C,scene,u,state,state.walkZ,false);
   assert.equal(u.mageWindow.z,0);
 }
 assert.ok(inverted);
});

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

test('En el puente solo se envían barrios visibles y se conserva la malla completa exterior',()=>{
 const mesh=model.landscape.find(p=>p.name.startsWith('Barrios')).mesh;
 const indices=mesh.indices.slice(),tiles=districts({...mesh,indices});
 assert.deepEqual(indices.slice().sort(),mesh.indices.slice().sort());
 const boss=at(now),state={deck:passenger(),range:11,heading:.188,body:locomotion()};
 deckCamera(C,camera,boss,state,.26);
 const cullingVolume=camera.frustum.computeCullingVolume(camera.positionWC,camera.directionWC,camera.upWC);
 let total=0;
 visibleDistricts(tiles,streetView(C,boss,{cullingVolume}),(offset,count)=>{
   assert.ok(offset+count<=indices.length);total+=count;
 });
 assert.ok(total>0&&total<indices.length*.8);
 const all=[];
 visibleDistricts(tiles,()=>true,(offset,count)=>all.push([offset,count]));
 assert.deepEqual(all,[[0,indices.length]]);
});

test('La selección de plantas y mobiliario no se reconstruye mientras el lomo se mueve',()=>{
 const roots=new Float32Array([5110,1150,0,2,0,0,5500,1150,0,2,0,0]);
 const q=passenger(),out=roots.slice();
 assert.equal(localPlants({name:'trees',roots},q,out),1);assert.equal(out[0],5110);
 assert.equal(localPlants({name:'trees',roots,from:1450},q,out),1);assert.equal(out[0],5500);
 const props=new Float32Array(38);props[0]=5110;props[19]=5500;
 const select=streetBlocks(props,155),seen=[];
 for(const x of [5100,5101,5110,5500])select({x,z:0},data=>seen.push(data[0]));
 assert.deepEqual(seen,[5110,5500]);
});

test('El agua fuera de cuadro se descarta antes de los filtros de pantalla',()=>{
 const particles=new Float32Array([0,0,40,1,0,0,0,-20,1,.5,100,0,-5,2,0]);
 const result=visibleDrops(particles,C.Matrix4.IDENTITY,C.Matrix4.IDENTITY);
 assert.deepEqual(Array.from(result),[0,0,-20,1,.5]);
});

test('Los coches se siguen simulando y recuperan los dos niveles al salir de Londres',()=>{
 const local={city:model.city,landscape:[]};
 const flow=hydraulics(local),sim=addTraffic(local,flow);
 const {spine}=at(now),q=passenger(),pos=streetFrame(spine,q.x,q.y,q.z).pos;
 const groups=local.landscape.filter(p=>p.name.startsWith('Tráfico'));
 const visible=()=>groups.reduce((n,p)=>n+p.instances,0);
 sim.update(.02,spine);assert.equal(visible(),2*sim.cars.length);
 const n=sim.cars.length;
 sim.update(.02,spine,undefined,pos);
 assert.equal(sim.cars.length,n);assert.ok(visible()>0&&visible()<n);
 sim.update(.02,spine);assert.equal(visible(),2*sim.cars.length);
});

test('Los fantasmas reutilizan su geometría, cambian de pose y conservan los cortes al recibir daño',async()=>{
 const made=[];
 class Buffer {
   constructor(options){Object.assign(this,options);made.push(this)}
   destroy(){this.destroyed=true}
 }
 const engine={...C,Buffer:{createIndexBuffer:x=>x,createVertexBuffer:x=>x},
   VertexArray:Buffer,ShaderProgram:{fromCache:()=>({destroy(){}})},RenderState:{fromCache:o=>o}};
 const gpu=ghostMeshes(engine,{},C.Matrix4.IDENTITY,{ghostPhase:()=>0,ghostDive:()=>1});
 const stream=spectral(()=>{},gpu);
 const a=escort().find(s=>s.kind==='spider-crab');
 const render=t=>{
   const list=[];stream.clear(t);
   stream.put(a,[0,20,0],[1,0,0],[0,1,0],[0,0,1],20,t,.033);
   gpu.submit(list);return list;
 };
 render(0);await new Promise(resolve=>setImmediate(resolve));
 const first=render(.1);
 assert.equal(first.length,3);
 const joints=first[0].uniformMap.joints().map(v=>v.x+v.y+v.z+v.w);
 const next=render(.76);
 assert.equal(made.length,2);assert.equal(first[0],next[0]);
 assert.ok(next[0].uniformMap.joints().some((v,i)=>joints[i]!==v.x+v.y+v.z+v.w));
 assert.equal(next[2].renderState.blending,C.BlendingState.PRE_MULTIPLIED_ALPHA_BLEND);
 assert.equal(next[2].uniformMap.ghostDive(),1);
 a.wound={holes:new Set([1])};
 assert.equal(render(1).length,0);
 assert.ok(stream.layers[1].data.length>0);
 assert.equal(stream.layers[1].data[7],0);
 delete a.wound;assert.equal(render(2).length,3);
 gpu.clear(9);assert.ok(made.every(b=>b.destroyed));
});
