import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pilot,cruise} from '../web/moth/pilot.js';
import {moth,buildMoth} from '../web/moth/model.js';
import {speeds} from '../web/leviatham/flight.js';
import {Runner,behavior} from '../web/moth/bounds.js';
import {pawRig} from '../web/moth/paws.js';
import {makeRabbit} from '../web/moth/rabbit.js';
import {dot,minus,norm} from '../web/moth/steps.js';
import {MothBack} from '../web/moth/steering.js';
import {Climber,sample,support} from '../web/moth/grip.js';
import {skeleton} from '../web/moth/rider.js';

const b=readFileSync(new URL('../web/mage/maga.glb',import.meta.url));
const rig=()=>skeleton(JSON.parse(b.subarray(20,20+b.readUInt32LE(12))));
const cam={right:[1,0,0],up:[0,1,0]};
const distance=(a,b)=>norm(minus(a,b));

test('Cruise beats the fastest whale mode, and both spines propagate a turn at constant length',()=>{
 assert.ok(cruise*moth.metresPerUnit>Math.max(...Object.values(speeds)));
 for(const sim of [new Pilot(true),new Runner()]){
   for(let f=0;f<120;f++){
     sim.step(1/60,{turn:1,pitch:0,bank:0});
     const {links:a,yaws:h}=sim.spine;
     if(f===10)assert.ok(h[0]>h[2]&&h[2]>h[6]);
     for(let j=3;j<a.length;j+=3)
       assert.ok(Math.abs(Math.hypot(a[j]-a[j-3],a[j+1]-a[j-2])-8)<.00001);
   }
 }
});

test('Both scratch sides keep segment lengths and grooming clears the muzzle',()=>{
 for(const mode of [3,6])for(let i=0;i<600;i++){
   const m=behavior(mode,i/60);
   for(const side of [-1,1]){
     const r=pawRig(side,m);
     for(const [a,b,length] of [[r.hip,r.knee,8.4],[r.knee,r.hock,12.9],[r.hock,r.hind,6.7],
                                 [r.shoulder,r.elbow,8.8],[r.elbow,r.wrist,8.65]])
       assert.ok(Math.abs(distance(a,b)-length)<.00001);
     if(m.wash>.99)assert.ok(distance(r.fore,m.head)>13.5);
     if(r.scr>.99)assert.ok(distance(r.hind,m.head)<15.5);
   }
 }
});

test('Surface pins follow the mesh. Wind and overhangs increase the effort',()=>{
 const scene={rabbit:true,model:new Float32Array([0,0,0,30,0,0,0,1,0,0,0,30,0,0,0,0]),legs:[]};
 const g=support(scene,[1,.5,2],[0,1,0],[1,2,2],2);
 assert.ok(g);
 scene.model[0]=.7;
 assert.ok(distance(sample(g,scene).p,[1.7,.5,2])<.00001);
 const load=(n,v)=>{
   const sim=new Runner(),actor=rig();
   sim.velocity=v;
   const grip={scene,p:[0,n[1]*.5,0],n,side:1,k:0};
   let p;
   for(let i=0;i<55;i++)p=actor.pose(grip,sim,1/60,i/60);
   assert.ok(dot(n,p.gaze)<-.8&&dot(n,p.chest)<-.8);
   return p;
 };
 const flat=load([0,1,0],[0,0,0]),gust=load([0,1,0],[82,0,0]),roof=load([0,-1,0],[0,0,0]);
 assert.ok(roof.effort>flat.effort+.55&&gust.effort>flat.effort+.55);
 assert.equal(gust.contacts,4);
 for(const foot of gust.feet)assert.ok(Math.abs(foot[1]-.5)<.001);
});

test('A climbing hand stays pinned through a jump or takeoff, a turn and a gust',()=>{
 const model=buildMoth();
 for(const rabbit of [false,true]){
   const c=new Climber(),actor=rig(),back=new MothBack(),sim=rabbit?new Runner():new Pilot();
   let max=0;
   for(let i=0;i<156;i++){
     const t=i/40;
     if(i===12)sim.toggle();
     sim.step(1/40,{turn:i>70?.82:0,pitch:rabbit?.75:0,bank:0,boost:i>105});
     const mesh=rabbit?makeRabbit(0,t,behavior(5,t,sim)):{model};
     const scene={...mesh,rabbit,legs:[],clock:t,breath:0,flight:sim.air,
       perched:1-sim.air,frames:back.step(1/40,t,sim)};
     const g=c.step(scene,1/40,0,i>14?1:0,cam),r=actor.pose(g,sim,1/40,t);
     c.effort=r.effort;max=Math.max(max,r.contacts);
     assert.ok(r.contacts>0&&r.matrices.every(Number.isFinite));
     assert.ok(Math.min(distance(g.p,r.palm),g.other?distance(g.other,r.second):Infinity)<.0001);
   }
   assert.ok(c.count>=5&&max>=3);
 }
});
