import test from 'node:test';
import assert from 'node:assert/strict';
import {attention,swivel,tresses,locks} from '../web/mage/attention.js';
import {steering} from '../web/mage/controls.js';
import {flightStep,rabbit} from '../web/mage/giyerno.js';
import {weaponMesh,guardFrame} from '../web/mage/weapons.js';
import {bindBody,contact} from '../web/combat/injury.js';
import {stoneTop} from '../web/rocks/scree.js';

test('attention moves eyes before neck, then recruits spine only for sustained off-axis gaze',()=>{
 const aim=attention(),m=[0,1,2,3,4];
 let spine,neck;
 const step=(x,tool)=>{
   const eye=aim(.02,{x,y:.2},tool,m,(i,axis,v)=>{
     if(axis===1){if(i===3)spine=v;else neck=v}
   });
   return eye.x;
 };
 assert.equal(step(1),1);
 assert.equal(neck,0);assert.equal(spine,0);
 for(let i=0;i<6;i++)step(1);
 assert.ok(neck>0);assert.equal(spine,0);
 for(let i=0;i<25;i++)step(1);
 assert.ok(spine>.1&&step(1)<.6);
 for(let i=0;i<60;i++)step(1,{block:true});
 assert.ok(spine<.002);
});
test('shortest turn across north and independent spring tips under gusts',()=>{
 const from=Math.PI-.12,to=-Math.PI+.12;
 assert.ok(swivel(from,to,.016)>from&&swivel(from,to,.016)<from+.24);
 const hair=tresses(),m=Array.from({length:41},()=>new Float64Array(16));
 for(let n=0;n<30;n++)hair(m,m[4],1/60,[9,0,3],{speed:9},0);
 assert.equal(new Set(locks.map(i=>m[i][12])).size,locks.length);
 for(let n=0;n<180;n++)hair(m,m[4],1/60,[0,0,0],{},0);
 assert.ok(locks.every(i=>Math.abs(m[i][12])<.0001));
});
test('mobile stick uses velocity and throw, returns to walking with a light touch',()=>{
 assert.equal(steering(0,-10,50,32,false).run,false);
 assert.equal(steering(0,-30,50,200,false).run,false);
 assert.equal(steering(0,-30,50,60,false).run,true);
 assert.equal(steering(0,-45,50,280,false).run,true);
 assert.equal(steering(0,-10,50,510,true).run,false);
 assert.equal(steering(0,-70,50,310,false).y,1);
});
test('shield moves with forearm and presents a front toward the threat',()=>{
 const m=[];m[24]=[-.35,.2,1.8];m[25]=[.1,.2,1.9];
 const a=guardFrame(m,0,true);
 assert.ok(a.front[1]>.96&&a.hub[1]>.3);
 m[24][2]+=.31;m[25][2]+=.31;
 assert.ok(Math.abs(guardFrame(m,0,true).hub[2]-a.hub[2]-.31)<1e-6);
});
test('flight samples obstacles at speed and turbo fades back to natural flight',()=>{
 const a={lat:0,lon:0,altitude:4,heading:0,pitch:0,bank:0,cloud:0,beat:0,speed:25,turbo:true};
 const input={x:0,y:1,rise:0,dive:0};
 const terrain=(_,lat)=>lat>.00015&&lat<.00019?43:0;
 for(let i=0;i<22;i++)flightStep(a,.08,input,terrain);
 assert.ok(a.altitude>=45&&a.speed>150&&a.cloud>.99);
 a.turbo=false;
 for(let i=0;i<22;i++)flightStep(a,.08,input,terrain);
 assert.ok(a.speed<36&&a.cloud<.01);
});
test('perched, banking and airborne Giyerno fit their vertex stream',()=>{
 const mesh=weaponMesh(15000);
 for(const fold of [0,.5,1]){
   mesh.clear();rabbit(mesh,[0,0,0],1,fold*10,fold,.15,.22);
   const v=mesh.array();
   assert.ok(v.length>30000&&v.length<15000*6&&v.every(Number.isFinite));
   assert.equal(v.length%216,0);
 }
});
test('indexed dense rock queries match brute force including shared edges',()=>{
 const tris=[];
 for(let x=-8;x<8;x++)for(let y=-8;y<8;y++){
   const a=x/8,b=y/8;
   tris.push(new Float32Array([a,b,1,a+.125,b,1+a,a,b+.125,1+b]));
 }
 const mesh=new Float32Array(tris.flatMap(t=>Array.from(t)));
 for(let i=-28;i<=28;i++)for(let j=-16;j<=16;j++){
   const x=i/24,y=j/16;
   assert.equal(stoneTop(mesh,x,y),Math.max(...tris.map(t=>stoneTop(t,x,y))));
 }
});

test('one pose index serves blade and arrow radii without skipping wounded voxels',()=>{
 const a={},cells=new Map();
 for(let i=0;i<45;i++)cells.set(i,{id:i,x:.02*i,y:0,z:.8});
 let transforms=0;
 bindBody(a,{cells,step:.06},{lon:0,lat:0,z:0},1,c=>{transforms++;return [c.x,0,c.z]});
 const cache=new Map();
 for(const r of [.115,.057]){
   for(let i=-1;i<23;i++){
     const q={lon:i*.05/111195,lat:0,z:.83};
     const expected=contact(a,q,r)?.cell.id;transforms=0;
     assert.equal(contact(a,q,r,undefined,cache)?.cell.id,expected);
     assert.equal(transforms,i===-1&&r===.115?cells.size:0);
   }
   a.wound={holes:new Set([0,1,2,3,4])};
 }
});
