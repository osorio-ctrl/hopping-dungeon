import test from 'node:test';
import assert from 'node:assert/strict';
import {cable} from '../web/mage/line.js';
import {intercept,crossings,tug} from '../web/mage/ropeContact.js';
import {carrots} from '../web/mage/carrots.js';
import {carrotBlocks,socket,basis} from '../web/mage/taproot.js';
import {flex,loadLeaf} from '../web/mage/carrotLeaves.js';
import {point,offset} from '../web/magic/coordinates.js';

const span=()=>{const line=cable(32);line.update([0,0,0],[32,0,0],1/60);return line};
test('catch a step, a mid-span landing between frames and conserve incoming momentum',()=>{
 const line=span(),dt=1/60;
 const walk=intercept(line,[.13,.02,-.09],[0,0,-.13],{direction:Math.PI/2,speed:3,vy:0},dt);
 assert.ok(walk.t<.01&&walk.speed>2.8);
 const z=line.sample(.5)[2],p=[16,0,z-.4],prev=[15.8,0,z+.52];
 assert.equal(intercept(line,p,prev,{vy:4},dt),undefined);
 assert.equal(intercept(line,p,prev,{vy:-24,releaseTime:.1},dt),undefined);
 assert.equal(intercept(line,[16,1,z],null,{vy:-2},dt),undefined);
 const a=intercept(line,p,prev,{vy:-24,speed:4,direction:Math.PI/2},dt);
 assert.ok(Math.abs(a.t-.5)<.01&&a.speed>3.9);
 line.update([0,0,0],[32,0,0],dt,a.t,0,a);
 assert.ok(line.sample(a.t)[2]<z-.24);
 for(let i=0;i<180;i++)line.update([0,0,0],[32,0,0],dt,a.t,0,a);
 assert.ok(line.nodes.every(Number.isFinite));
});
test('a fast passing animal shakes the line between frames and fixed endpoints stay fixed',()=>{
 const line=span(),contacts=crossings(),a={};
 for(const y of [-.5,.5]){
   contacts.begin();contacts.pass(line,a,[16,y,-1.6],.15,.54,4,1/60);
 }
 line.update([0,0,0],[32,0,0],1/60);
 assert.ok(Math.abs(line.sample(.5)[1])>.1);
 assert.deepEqual(line.sample(0),[0,0,0]);assert.deepEqual(line.sample(1),[32,0,0]);
});
test('birds keep independent steering, speed and wing state while resisting the line on Earth and on the back',()=>{
 for(const dorsal of [true,false]){
   const a={kind:'sparrow',lon:0,lat:0,z:0,x:0,g:{h:0},alt:9,heading:1,speed:6,perched:true,phase:.25,dorsal};
   const link={target:{actor:a},tension:1};
   const paths=[];
   for(let i=0;i<90;i++){
     tug(link,[1,0,0],1,1/60,i/60,()=>0);
     paths.push(a.escape);
   }
   assert.equal(a.ragdoll,undefined);assert.equal(a.towed,undefined);assert.equal(a.speed,6);
   assert.ok(a.lon<0&&!a.perched&&a.panic>0&&Math.max(...paths)-Math.min(...paths)>.6);
   a.stiffUntil=performance.now()+5000;
   const x=a.lon;tug(link,[1,0,0],1,.05,3,()=>0);assert.equal(a.lon,x);
 }
});
test('only the targeted frond bends under the line, all respond to wind, and a cut frees the moving socket',()=>{
 const c=carrots(()=>100,()=>false),a={lon:1,lat:1,z:103,angle:0,out:0};
 c.roots.set('root',a);
 const other={...a};
 let tip;
 carrotBlocks(a,(p,w,d,h,col,j)=>{if(j===5&&(!tip||tip[2]<p[2]))tip=p});
 const p=socket(a,tip),target=c.anchor(p);
 assert.equal(target.stalk,5);
 const player={...point(a,22,0),z:101};
 const air={u:3,v:-2,w:0};
 for(let i=0;i<90;i++){
   loadLeaf(target,player,1);
   for(const root of [a,other])flex(root,basis(root),air,1/60);
 }
 for(const [j,b] of a.leaves.entries()){
   assert.ok(Math.hypot(b.x,b.y)>.005);
   if(j!==5)assert.deepEqual(b,other.leaves[j]);
 }
 const after=target.point();
 assert.ok(Math.hypot(...offset(p,after))>1);
 assert.equal(c.anchor(after).stalk,5);
 assert.ok(c.damage(after,.46));assert.equal(target.point(),undefined);
});
