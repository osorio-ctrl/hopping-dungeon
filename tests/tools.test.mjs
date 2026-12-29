import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chase} from '../web/mage/camera.js';
import {edge,sweep,shot,fly,weaponMesh,forward} from '../web/mage/weapons.js';
import {runCycle,pose} from '../web/mage/procedural.js';
import {harvestLog} from '../web/combat/harvest.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';

test('A sideways sweep hits between frames but cannot reach distant roots',()=>{
 const a=edge({x:-.54,y:0},[0,0,1],0),b=edge({x:.54,y:0},[0,0,1],0);
 assert.ok(sweep(a,b,([x,y,z],r)=>Math.hypot(x,y-1,z-1.1)<r));
 assert.equal(sweep(a,b,([,y],r)=>y+r>3),false);
 assert.ok(edge({x:.3,y:-1},[0,0,1.45],0).tip[2]<0);
});

test('Arrows respond to draw, gravity and crosswind, with substeps at low FPS',()=>{
 function travel(n,pull=1){
   const a=shot([0,0,2],forward(0),pull);
   for(let i=0;i<n;i++)fly(a,.6/n,[12,0,0],()=>false);
   return a.p;
 }
 const [x,y,z]=travel(60),slow=travel(6);
 assert.ok(x>0&&y>travel(60,.24)[1]&&z<1);
 assert.ok(Math.hypot(x-slow[0],y-slow[1],z-slow[2])<.01);
 const a=shot([0,0,1],forward(0),1);
 fly(a,.08,[0,0,0],p=>p[1]>=1.6&&p[1]<1.76);
 assert.ok(a.stuck&&Math.abs(a.p[1]-1.6)<.15);
 const stuck=a.p.slice();
 fly(a,.1,[5,0,0],()=>assert.fail());
 assert.deepEqual(stuck,a.p);
});

test('Camera keeps the right shoulder clear and recentres once the wall disappears',()=>{
 const rig={};let view;
 for(let i=0;i<60;i++)view=chase(rig,1/60,0,.24,9,(x,y)=>x<1.2&&y<-2);
 assert.ok(-Math.sin(view.heading)*view.range>1.2&&view.range>8);
 for(let i=0;i<120;i++)view=chase(rig,1/60,0,.24,9,()=>false);
 assert.ok(Math.abs(view.heading)<.01);
 assert.equal(chase(rig,.04,.51,.2,9,()=>true,true).heading,.51);
});

test('Harvest damage survives a chunk rebuild and is isolated per resource',()=>{
 const store=new Map(),prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}});
 try{
   harvestLog('trees').cut('root',.3);
   assert.equal(harvestLog('trees').remaining('root'),.7);
   harvestLog('trees').cut('root',1);
   assert.equal(harvestLog('trees').remaining('root'),0);
   assert.equal(harvestLog('rocks').remaining('root'),1);
 }finally{if(prior)Object.defineProperty(globalThis,'localStorage',prior);else delete globalThis.localStorage}
});

test('The eight poses loop cleanly, tool grips follow the hands and do not corrupt the skeleton',()=>{
 const binary=errantGlb(readFileSync(new URL('../web/mage/maga.glb',import.meta.url)));
 const rig=decode(binary),step=pose(null,null,rig),mesh=weaponMesh();
 assert.deepEqual(runCycle(0),runCycle(1));
 assert.equal(new Set(Array.from({length:8},(_,n)=>runCycle(n/8)[0])).size,8);
 for(const id of ['none','sword','bow']){
   const fit=x=>{
     const tool={id,x,y:.2,pitch:-.1,pull:.8};
     const {joints}=step('Run',.25,1/60,{lon:0,lat:0,range:9,tool},Math.PI/2,0,()=>0,{u:0,v:0});
     mesh.clear();
     if(id==='sword')mesh.sword(edge(tool,joints[14],0));
     if(id==='bow')mesh.bow(joints[26],joints[14],forward(0,-.1));
     assert.ok(rig.palette().every(Number.isFinite)&&mesh.array().every(Number.isFinite));
     assert.equal(mesh.array().length>0,id!=='none');
     return joints[14][0];
   };
   const left=fit(-.9),right=fit(.9);
   if(id==='sword')assert.ok(right>left);
 }
});
