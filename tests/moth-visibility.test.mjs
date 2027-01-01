import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {size,create,territory,mountSurvey,syncPilotedMoth} from '../web/moth/range.js';
import {rideMoth} from '../web/moth/travel.js';
import {walkMoth,deckPose} from '../web/moth/deck.js';
import {poseJob} from '../web/moth/wild-pose.js';
import {Steering} from '../web/moth/steering.js';
import {wildView} from '../web/moth/wild-view.js';
import {landFragment} from '../web/leviatham/landMaterial.js';
import {locomotion} from '../web/mage/motion.js';
import {session} from '../web/leviatham/v7/runtime.js';
import {survey} from '../web/leviatham/v7/survey.js';
import {strideOnDeck,streetMap,deckImmersion} from '../web/leviatham/footing.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {crown} from '../web/leviatham/v7/crown.js';
import {build} from '../web/leviatham/geometry.js';
const C=createRequire(import.meta.url)('cesium');
const animal=()=>create(territory({key:'prueba'}),{lon:0,lat:0},false,0,.5,2400);
test('The piloted moth submits both streams immediately, during turbo and across a delayed worker reply',t=>{
 let worker,primitive;
 const prev=globalThis.Worker;
 globalThis.Worker=class{constructor(){worker=this}postMessage(o){this.task=o}terminate(){}};
 t.after(()=>{if(prev)globalThis.Worker=prev;else delete globalThis.Worker});
 const frustum={computeVisibility:()=>C.Intersect.OUTSIDE};
 const scene={camera:{frustum:{computeCullingVolume:()=>frustum}},globe:{material:{uniforms:{}}},context:{},primitives:{add(p){primitive=p}}};
 const buffer=()=>({destroy(){},copyFromArrayView(){}});
 const api={...C,ShaderProgram:{fromCache:buffer},RenderState:{fromCache:()=>({})},Buffer:{createVertexBuffer:buffer},VertexArray:class{destroy(){}}};
 const view=wildView(api,scene,true);
 const a=animal(),k=size(a),pilot={...a,altitude:300,floor:100,walking:false,speed:0,heading:0,pitch:0,turn:0,bank:0};
 for(let i=0;i<240;i++){
  rideMoth(pilot,1/30,{x:.35,y:i<150?1:-.8,boost:true},k,()=>100);
  syncPilotedMoth(a,pilot,1/30);
  view.tick([{a,s:mountSurvey(a,pilot),d:27000,fade:0,piloted:true}],new C.Cartesian4());
  if(i===36){
   const task=worker.task;
   worker.onmessage({data:{id:a.id,job:task.job,...poseJob(task,{})}});
  }
  const frame={passes:{render:true},commandList:[],cullingVolume:frustum};primitive.update(frame);
  assert.equal(frame.commandList.length,2);
  for(const cmd of frame.commandList){
   assert.ok(cmd.instanceCount>0&&!cmd.cull&&!cmd.occlude);
   assert.equal(cmd.uniformMap.coverage().x,1);
   assert.ok(C.Cartesian3.distance(cmd.boundingVolume.center,C.Cartesian3.fromDegrees(a.lon,a.lat,a.z))<.01);
  }
 }
 primitive.destroy();
});
test('Mounted legs advance relative to the whale and the existing cliff solver clears the lip',()=>{
 const a=animal(),k=size(a),q={x:120,y:100,z:60,travel:0,mount:{a,riding:true}},body=locomotion();
 const chart={groundAt:(x,z)=>({height:z<0?185:100})},rig={},links=new Steering().links;
 let vertical=0,foot,changed=false;
 for(let i=0;i<480;i++){
  walkMoth(chart,q,body,{strength:1,direction:0,run:true},1/30);
  Object.assign(q.mount,{x:q.x,y:q.y,z:q.z});
  a.clock+=1/30;a.air=0;a.mode='walk';a.heading=q.travel;
  if(q.mount.stride.cliff)vertical++;
  if(i%6)continue;
  const local=deckPose(q.mount,chart);
  const pose=poseJob({...local.a,links,gait:{scale:k,yaw:0,survey:local.s}},rig);
  assert.ok(pose.data.every(Number.isFinite));
  if(foot&&i<36&&pose.data.some((v,j)=>Math.abs(v-foot[j])>.1))changed=true;
  foot=pose.data;
 }
 assert.ok(changed&&vertical>30&&q.z<0&&Math.abs(q.y-185)<.1,JSON.stringify([changed,vertical,q.z,q.y]));
});
test('Guided landing coordinates cross the real lake bank on foot as a mounted moth',async()=>{
 const map=streetMap(build(await loadDorsal(path=>new Response(readFileSync('web/'+path)).body)),crown);
 const a=animal(),q={x:7310,z:-923,travel:Math.PI,placed:true,mount:{a,riding:true}},body=locomotion();
 q.y=map.chart.groundAt(q.x,q.z).height;
 for(let i=0;i<480&&!q.lake;i++){
  strideOnDeck(map,q,body,{strength:1,direction:Math.PI,factor:3.5,mobility:1,run:true},1/60);
  assert.ok(Number.isFinite(q.x+q.y+q.z)&&q.y>900);
 }
 assert.equal(q.lake,948);
 const state={deck:q,heading:0,bearing:0,body,range:14,tilt:37};
 const sim=session(await survey(readFileSync('web/leviatham/v7/atlas.html','utf8')));
 let seen=false;
 for(let j=0;j<6500&&!q.v7;j++){
  const swimming=q.z>=-780;
  strideOnDeck(map,q,body,{strength:swimming?0:1,dive:swimming,direction:Math.PI,factor:1.48,run:true,mobility:1,canGrip:true},1/60);
  map.chart.town.tick(state,1/60);
  deckImmersion(q,body,0,7000,1/60);
  if(q.inside){
   q.subcity??=sim.start(state,'column');
   const y=q.y+body.lift;
   if(!q.subcity.descend(true))seen||=q.subcity.near.length>0;
   assert.ok(Math.abs(y-q.y-body.lift)<.001);
   assert.ok(!q.mount.stride);
  }
 }
 assert.ok(seen&&q.v7?.natural&&q.mount.riding,JSON.stringify([q.x,q.y,q.z,q.inside,seen]));
});
test('Near terrain rejects the interpolated coarse rim while retaining the base and fine hills',()=>{
 for(const globe of [true,false])assert.match(landFragment(globe),/kind==3&&detail.w<\.99999/);
});
