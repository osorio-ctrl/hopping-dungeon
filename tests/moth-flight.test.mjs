import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildMoth} from '../web/moth/model.js';
import {MothBack,bendMoth} from '../web/moth/steering.js';
import {minus,norm,dot} from '../web/moth/steps.js';
import {Pilot,tricks} from '../web/moth/pilot.js';
import {vertex,pick,sample,Climber} from '../web/moth/grip.js';
import {skeleton} from '../web/moth/rider.js';

const model=buildMoth(),neutral={turn:0,pitch:0,bank:0};
const camera={right:[1,0,0],up:[0,1,0],eye:[0,0,1],focus:[0,0,0],radius:40,aspect:1.5};
function rig(){
 const buf=readFileSync(new URL('../web/mage/maga.glb',import.meta.url));
 return skeleton(JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12))));
}
test('The dorsal hinge completes its downstroke regardless of where the legs are',()=>{
 const state={flight:1,breath:0,pitch:0,perched:0,fold:0};
 let crossings=0;
 for(let j=0;j<model.length;j+=16){
   if(model[j+15]!==1||Math.abs(model[j])>25)continue;
   const x=model[j]+model[j+3]*.5,y=model[j+1]+model[j+7]*.5;
   const r=(Math.abs(x)-3)*69.5/69;
   for(let i=0;i<240;i++){
     const t=state.clock=i/60;
     const angle=.11+.055*Math.sin(t*1.8)+.59*Math.sin(t*4.4-r*.012)+.19;
     const pt=vertex(model,j,7,state);
     assert.ok(Math.abs(pt[1]-(8.3+r*Math.sin(angle)+y*Math.cos(angle)))<1e-6);
     if(pt[1]<4)crossings++;
   }
 }
 assert.ok(crossings>0);
});
test('The wing hinge stays on the thorax while the abdomen flexes in three axes',()=>{
 const pilot=new Pilot(true),back=new MothBack();
 let sway=0,wave=0,twist=0;
 for(let i=0;i<400;i++){
   if(i===150)pilot.command('loop');
   pilot.step(1/60,{...neutral,turn:i<120?1:0,bank:i<120?.5:0});
   const frames=back.step(1/60,i/60,pilot);
   assert.deepEqual(bendMoth([0,0,0],frames),[0,0,0]);
   for(let k=1;k<7;k++){
     const a=12*k+9;
     assert.ok(Math.abs(norm(minus(frames.slice(a,a+3),frames.slice(a-12,a-9)))-8)<.00001);
   }
   const end=bendMoth([0,0,-28],frames);
   sway=Math.max(sway,Math.abs(end[0]));wave=Math.max(wave,Math.abs(end[1]));
   twist=Math.max(twist,Math.abs(frames[73]));
   assert.ok(frames.every(Number.isFinite));
 }
 assert.ok(sway>6&&wave>4&&twist>.2);
});
test('A picked triangle follows the moving wing and stays under the hand',()=>{
 const s={model,legs:[],flight:1,perched:0,clock:0,breath:0};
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
