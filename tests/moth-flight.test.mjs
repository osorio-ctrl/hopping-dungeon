import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMoth,boxes,dressLeg,varieties} from '../web/moth/model.js';
import {legs,legBounds,terrain,castBoxes,traverse,plus,minus,rotate,norm,dot} from '../web/moth/steps.js';
import {Pilot,tricks} from '../web/moth/pilot.js';
import {vertex,pick,sample,Climber} from '../web/moth/grip.js';
import {skeleton} from '../web/moth/rider.js';

const model=buildMoth(),neutral={turn:0,pitch:0,bank:0};
const camera={right:[1,0,0],up:[0,1,0],eye:[0,0,1],focus:[0,0,0],radius:40,aspect:1.5};
function rig(){
 const buf=readFileSync(new URL('../web/mage/maga.glb',import.meta.url));
 return skeleton(JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12))));
}
test('The wing boxes clear every dressed leg through walking, wall transitions and flight',()=>{
 for(const mode of ['walk','cliff','rest','launch','flight','land']){
   const wall=mode==='cliff',ground=['cliff','rest','walk'].includes(mode);
   const pose=legs(),rocks=terrain(wall),cast=(...args)=>castBoxes(rocks,...args);
   for(let i=0;i<=60;i++){
     const clock=ground?i*.26:i*.05;
     const flight=ground?0:mode==='flight'?1:mode==='launch'?i/60:1-i/60;
     const {body,angle:pitch}=ground?traverse(mode==='rest'?0:clock,wall):{body:[0,0,0],angle:0};
     const breath=.24*Math.sin(clock*2.6)-flight*1.72*Math.sin(clock*4.4-.65);
     const g=boxes(),h=flight*145;
     const pad=(o,v,d)=>v[1]<0&&(-12-h-o[1])/v[1]<=d?{point:plus(o,v,(-12-h-o[1])/v[1]),n:[0,1,0]}:null;
     const feet=pose(ground?.26:.05,plus(body,rotate([0,breath,0],pitch)),pitch,ground?cast:h<4?pad:null,clock);
     for(const f of feet)dressLeg(g,minus(f.hip,body),minus(f.knee,body),minus(f.foot,body),f.n,varieties[0].palette);
     const guard=legBounds(g.data,pitch);
     const state={clock,breath,flight,pitch,guard,perched:ground?+(mode==='rest'):1-flight,
       fold:ground?.89:0,floorY:ground?2.1-body[1]:-100};
     const [X,Y,Z]=guard;
     let count=0;
     for(let j=0;j<model.length;j+=16){
       if(![1,2].includes(model[j+15]))continue;
       let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,minY=Infinity;
       for(let k=0;k<8;k++){
         const [x,y,z]=rotate(vertex(model,j,k,state),-pitch);
         minX=Math.min(x,minX);maxX=Math.max(x,maxX);minZ=Math.min(z,minZ);maxZ=Math.max(z,maxZ);
         minY=Math.min(minY,y);
       }
       if(minX>X-7||maxX<7-X||minZ>Z-7||maxZ<7-Z)continue;
       count++;assert.ok(minY>Y,mode+' '+i+' wing '+j+' clearance '+(minY-Y));
     }
     assert.ok(count>0);
   }
 }
});
test('A picked triangle follows the moving wing and stays under the hand',()=>{
 const s={model,legs:[],guard:[22,2,24],flight:1,perched:0,clock:0,breath:0};
 const cam={...camera,eye:[0,1,0],up:[0,0,-1]};
 const g=pick(s,cam,.52,-.12);
 assert.ok(g);
 const initial=sample(g,s);
 assert.equal(initial.id,1);
 const w=1-dot(initial.p,cam.eye)/(3*cam.radius);
 assert.ok(Math.abs(dot(initial.p,cam.right)/(w*cam.radius*cam.aspect)-.52)<1e-6);
 const mage=rig(),pilot=new Pilot(true);
 let moved=0;
 for(let i=0;i<140;i++){
   s.clock+=1/60;pilot.step(1/60,neutral);
   const hit=sample(g,s),pose=mage.pose({...hit,side:-1,k:0},pilot,1/60,s.clock);
   assert.ok(norm(minus(hit.p,pose.palm))<1e-5);
   assert.ok(pose.matrices.every(Number.isFinite));
   moved=Math.max(moved,norm(minus(hit.p,initial.p)));
 }
 assert.ok(moved>14);
});
test('One hand stays planted while climbing over the brow during takeoff',()=>{
 const mage=rig(),climber=new Climber(),pilot=new Pilot();
 pilot.toggle();
 const s={model,legs:[],clock:0,breath:0};
 let peak=0;
 for(let i=0;i<180;i++){
   pilot.step(1/60,neutral);s.clock+=1/60;s.flight=pilot.air;
   const grip=climber.step(s,1/60,0,1,camera),p=mage.pose(grip,pilot,1/60,s.clock);
   assert.ok(p.matrices.every(Number.isFinite));
   const held=Math.min(norm(minus(grip.p,p.palm)),grip.other?norm(minus(grip.other,p.second)):Infinity);
   assert.ok(held<1e-4,'hand error '+held+' at '+i);
   peak=Math.max(peak,p.wind);
 }
 assert.ok(climber.count>=5&&peak>30);
});
test('Free flight, inversion, loop, banking, steering and landing',()=>{
 for(const name of Object.keys(tricks)){
   const p=new Pilot(true);p.command(name);
   let minUp=1,maxAlt=0,maxBank=0;
   for(let i=0;i<500;i++){
     p.step(1/90,neutral);minUp=Math.min(minUp,p.basis.y[1]);maxAlt=Math.max(maxAlt,p.position[1]);
     maxBank=Math.max(maxBank,Math.abs(p.lean));
     assert.ok(Math.abs(norm(p.basis.x)-1)<1e-6);
   }
   assert.equal(p.maneuver,null);
   if(['invert','loop','roll'].includes(name))assert.ok(minUp<-.99);
   if(name==='loop')assert.ok(maxAlt>180);
   if(name.startsWith('bank'))assert.ok(maxBank>1);
   if(name==='left'||name==='right')assert.ok(Math.abs(p.yaw)>2);
   assert.ok(p.basis.y[1]*(name==='invert'?-1:1)>.99);
   p.toggle();for(let i=0;i<310;i++)p.step(1/90,neutral);
   assert.equal(p.position[1],0);assert.equal(p.speed,0);
 }
});
