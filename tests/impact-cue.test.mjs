import test from 'node:test';
import assert from 'node:assert/strict';
import {impactCue} from '../web/leviatham/phenomena.js';
import {encounter,stepArena,resolve,start,steer} from '../web/leviatham/battle.js';
import {migratingSpine} from '../web/leviatham/motion.js';

for(const id of ['beam','ram','cry','pillars','vortex','veil','dragons','legion','meteors'])test(id+' release ink policy at various frame rates',()=>{
 for(const fps of [15,30,60,144]){
   const dt=1/fps,e=encounter(),solve=migratingSpine();
   const p={lon:0,lat:0,z:1800,beat:0,pitch:0,heading:0};
   const a=start(id,p,null,true,e);
   let cuts=0,prev=0,peak=0;
   for(let i=0;i<(a.wind+.4)*fps;i++){
     stepArena(e,dt);
     steer(a,p,null,dt);
     resolve(a,p,solve(p.beat,p.pitch,p,0,a),null,dt,{surface:()=>({z:0,wet:true,depth:1700})});
     const [lines,ink,reverse]=impactCue(a,e,true);
     assert.ok([lines,ink,reverse].every(x=>x>=0&&x<=1));
     assert.deepEqual(impactCue(a,e,false),[0,0,0]);
     if(a.age<0){assert.equal(ink,0);peak=Math.max(peak,lines)}
     if(ink&&!prev){cuts++;assert.equal(ink,1);assert.equal(reverse,+(id!=='beam'))}
     if(a.age>.15)assert.equal(ink,0);
     prev=ink;
   }
   assert.equal(cuts,id==='beam'?1:0);
   if(id==='ram'||id==='beam')assert.ok(peak>.4);
 }
});
test('Secondary hits and lighter casts do not invert or flash the entire view',()=>{
 for(const flashKind of ['crash','legion','veil','dragons']){
   const [lines,ink,reverse]=impactCue(null,{time:1,flashTime:1,flash:.86,flashKind},true);
   assert.equal(lines,0);
   assert.deepEqual([ink,reverse],[0,0]);
 }
});
