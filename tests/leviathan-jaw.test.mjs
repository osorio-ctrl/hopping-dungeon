import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from '../web/leviatham/geometry.js';
import {leviathamGrid} from '../web/combat/volume.js';
import {jawPoint,aperture,apertureX} from '../web/leviatham/jaw.js';
import {courseVector,streetFrame} from '../web/leviatham/footing.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {start,stepArena,advance,steer,travel,resolve,encounter,distance} from '../web/leviatham/battle.js';
import {ribbons} from '../web/leviatham/plasma.js';
import {paint} from '../web/leviatham/manifestations.js';

test('Both rows of baleen stay embedded in the upper gum while the floor and tongue pivot',()=>{
 const model=build(()=>({})),gums=[],plates=[];
 let tongue=0;
 for(const {layer,values:v} of model.batches){
   if(layer!==3)continue;
   for(let i=0;i<v.length;i+=18){
     const rgb=[12,13,14].reduce((n,j)=>n*256+Math.round(v[i+j]*255),0);
     if(rgb===0xab607f||rgb===0x673a58){assert.equal(v[i+16],-2);tongue++}
     if(rgb!==0x925b71&&rgb!==0xd9c7a0)continue;
     assert.equal(v[i+16],-1);
     const x=v[i],y=v[i+1],z=v[i+2];
     if(rgb===0x925b71)gums.push([x,y,z,v[i+3]/2,v[i+7]/2,v[i+11]/2]);
     else plates.push([x,y+v[i+7]/2,z]);
   }
 }
 assert.ok(tongue>40);
 assert.equal(plates.length,114);
 for(const [x,y,z] of plates)assert.ok(gums.some(([a,b,c,w,h,d])=>
   Math.abs(x-a)<w&&Math.abs(y-b)<h&&Math.abs(z-c)<d));
 const grid=leviathamGrid(model);
 for(const c of grid.cells.values())if(c.x<2800&&c.z>120)assert.notEqual(c.joint,-2);
 assert.ok([...grid.cells.values()].some(c=>c.x<800&&c.joint===-2));
 assert.deepEqual(jawPoint(2900,48,1),[2900,48]);
});

test('The aperture follows both lips through the same rolled spine frame',()=>{
 const p={heading:1.3,pitch:-.38,helm:[{time:1,lift:0,yaw:0,bank:.8}]};
 const spine=migratingSpine()(2,p.pitch,p);
 let last=-1;
 for(const amount of [0,.15,.5,.85,1]){
   const s=aperture(p,spine,amount);
   assert.ok(s.radius>last);last=s.radius;
   for(const h of [s.lower,s.upper]){
     const lip=courseVector(p,streetFrame(spine,apertureX,h,0).pos);
     assert.ok(Math.abs(Math.hypot(...lip.map((v,i)=>v-s.center[i]))-s.radius)<.001);
   }
 }
 assert.ok(last>500&&last<530);
});

for(const z of [0,-2300,4800])test('Visible beam matches the jaw at altitude '+z,()=>{
 const base={lon:0,lat:0,z,heading:.7,pitch:0},e=encounter(),solve=migratingSpine();
 const a=start('beam',base,null,true,e),gas=ribbons();
 const env={surface:()=>({z:0,wet:z<0,depth:z<0?4300:0})};
 a.target.z=Math.min(z,0);
 for(let i=1;i<=160;i++){
   const p={...base};stepArena(e,.05);steer(a,p,null,.05);travel(e,p,a,.05,env);
   const spine=solve(i*.05,p.pitch,p);
   resolve(a,p,spine,null,.05,env);advance(e,null,.05,env);
   if(i<70||i>140||i%14)continue;
   const {from,to,radius}=a.beam;
   assert.deepEqual(from,a.opening.center);
   assert.equal(radius*2,a.opening.upper-a.opening.lower);
   assert.ok(Math.hypot(...to.map((v,j)=>v-from[j]))>3000);
   assert.ok(a.mouth.z-radius> -env.surface().depth);
   gas.clear();assert.equal(gas.solidCount(),0);
   paint(a,e,p,spine,gas.tube,()=>{});
   const data=gas.array(),n=gas.solidCount();
   assert.ok(n>0&&n<data.length/10);
   let edge=0;
   for(let j=0;j<n*10;j+=10){
     assert.equal(data[j+6],6);
     const q=Array.from(data.subarray(j,j+3));
     if(Math.hypot(...q.map((v,k)=>v-from[k]))<radius*1.01)
       edge=Math.max(edge,distance(q,from,to));
   }
   assert.ok(Math.abs(edge-radius)<.01);
 }
});
