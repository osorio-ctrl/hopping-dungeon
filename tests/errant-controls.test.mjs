import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {advance,locomotion} from '../web/mage/motion.js';
import {buoyancy} from '../web/anywater/depth.js';
import {pose} from '../web/mage/procedural.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';
import {cameraTravel} from '../web/mage/camera.js';
import {add,bowLine,forward,guardFrame,heldSword,perchPoint} from '../web/mage/weapons.js';
const C=createRequire(import.meta.url)('cesium');
const distance=(a,b)=>Math.hypot(...add(a,b,-1));
const {Cartesian3:V,Matrix3,Matrix4}=C;
const rig=decode(errantGlb(readFileSync('web/mage/maga.glb')));
function avatar(){
 const step=pose(C,{getNode:()=>({})},rig);
 return (tool,yaw=0)=>step('Idle',0,1/60,{lon:0,lat:0,range:8,tool},Math.PI/2-yaw,0,()=>0,{u:0,v:0}).joints;
}
test('Water entry retains horizontal and downward momentum, bottoms out and floats back up',()=>{
 for(const rate of [30,60,120]){
   const dt=1/rate,place={lat:0,lon:0},body={...locomotion(),direction:Math.PI/2,lift:.03,vy:-9,speed:6};
   const step=()=>{
     advance(body,place,{direction:0,strength:0},dt,()=>({height:0,water:true}));
     buoyancy(body,0,12,dt);
   };
   step();
   assert.ok(body.swimming&&body.sink>7&&body.depth>0);
   const x=place.lon;
   step();
   assert.ok(place.lon>x&&body.speed>4.6&&Math.abs(place.lat)<1e-10);
   let peak=0;
   for(let i=0;i<rate*6;i++){step();peak=Math.max(peak,body.depth)}
   assert.ok(peak>2&&peak<3.6);
   assert.equal(body.depth,0);
   assert.equal(body.speed,0);
 }
});
test('Game sockets match the glTF axis correction at every compass heading',()=>{
 const sample=avatar();
 for(const yaw of [0,.8,1.57,3,4.71]){
   const j=sample({id:'flute',perch:true},yaw);
   rig.palette();
   const rotation=Matrix3.fromRotationZ(Math.PI/2-yaw);
   const gltf=Matrix4.multiply(C.Axis.Y_UP_TO_Z_UP,C.Axis.Z_UP_TO_X_UP,new Matrix4());
   for(const id of [9,14,21,24,25,26]){
     const v=V.fromArray(rig.bones[id].global,12);
     Matrix4.multiplyByPoint(gltf,v,v);
     Matrix3.multiplyByVector(rotation,v,v);
     assert.ok(distance(j[id],[v.x*2.15,v.y*2.15,v.z*2.15])<1e-5);
   }
   const feet=add(perchPoint(j),[0,0,-.332]);
   assert.ok(distance(feet,j[25])<.09&&distance(feet,j[23])>.42);
 }
});
test('Shield sits outside the arm and follows a continuous guard transition with each weapon',()=>{
 for(const id of ['none','sword','bow','flute']){
   const sample=avatar(),tool={id,shield:true,x:0,y:0,pitch:0,vy:0,vx:0};
   const j=sample(tool),frame=guardFrame(j,0,false);
   assert.ok(frame.front[0]<0&&frame.hub[0]<.53*j[25][0]+.47*j[24][0],id);
   tool.block=true;
   const first=sample(tool);
   assert.ok(distance(first[25],j[25])<.09,id);
   let end;
   for(let n=0;n<20;n++)end=sample(tool);
   assert.ok(guardFrame(end,0,true).front[1]>.8);
   tool.block=false;
   assert.ok(distance(sample(tool)[25],end[25])<.09);
 }
});
test('Bow and sword stay relative to the body with the camera behind the player',()=>{
 const sample=avatar();
 for(const yaw of [0,1.7,-2.8])for(const x of [-.65,.65]){
   const tool={id:'bow',x:-x,y:0,vx:0,vy:0,pitch:0,pull:1};
   const j=sample(tool,yaw);
   assert.ok(distance(bowLine(j[26],j[14]),forward(yaw+x*.65))<.001);
   tool.id='sword';
   for(const shield of [false,true]){
     tool.shield=shield;
     const sword=heldSword(sample(tool,yaw),yaw,0,tool);
     assert.ok(distance(sword.axis,forward(yaw+x*1.33,.39))<.001);
   }
 }
});
test('Companion camera travels both ways and can reverse mid-flight',()=>{
 const cam={positionWC:new V(6378137,0,0),rightWC:new V(0,1,0),upWC:new V(1,0,0),directionWC:new V(0,0,1),
   setView({destination,orientation}){V.clone(destination,this.positionWC);V.clone(orientation.up,this.upWC);
     V.clone(orientation.direction,this.directionWC);V.cross(this.directionWC,this.upWC,this.rightWC)}};
 const path=cameraTravel(C,cam);
 const frame=scout=>{
   cam.positionWC=new V(6378137,scout?55:0,0);
   path(scout,1/60);
   return cam.positionWC.y;
 };
 frame(false);
 assert.ok(frame(true)<.1);
 for(let n=0;n<40;n++)frame(true);
 const mid=cam.positionWC.y;
 assert.ok(mid>10&&mid<54);
 assert.ok(Math.abs(frame(false)-mid)<.1);
 for(let n=0;n<140;n++)frame(false);
 assert.equal(cam.positionWC.y,0);
});
