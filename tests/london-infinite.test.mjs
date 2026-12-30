import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createLondon,sectorAt,width,depth} from '../web/london/infinite.js';

test('the kit has no scene dependencies and the live whale imports only the independent kit',async()=>{
 const imports=async entry=>Object.keys((await build({entryPoints:[entry],bundle:true,write:false,metafile:true})).metafile.inputs);
 const kit=await imports('web/london/infinite.js');
 assert.ok(kit.every(f=>f.startsWith('web/london/')&&!/city|island|survey|streets|view|render/.test(f)),kit);
 for(const entry of ['web/leviatham/dorsal.js','web/leviatham/world.js']){
   const files=await imports(entry);
   const city=files.filter(f=>f.startsWith('web/london/'));
   if(entry.endsWith('dorsal.js'))assert.deepEqual(city,[]);
   else{
     assert.ok(city.includes('web/london/infinite.js'));
     assert.ok(city.every(f=>kit.includes(f)),city);
   }
 }
});

test('identical local geometry, materials and interiors after eviction, including negative and distant sectors',()=>{
 const m=createLondon({seed:'Soho'}),a=m.chunk(-900001,71003);
 m.chunk(0,0);
 const b=m.chunk(-900001,71003);
 assert.deepEqual(a.batches,b.batches);
 assert.deepEqual(a.tiles,b.tiles);
 assert.deepEqual(a.addresses,b.addresses);
 assert.ok(a.addresses.length>0);
 assert.notDeepEqual(a.plan.lots.map(p=>p.id),m.plan(-900002,71003).lots.map(p=>p.id));
 assert.notDeepEqual(a.plan.lots.map(p=>p.id),createLondon({seed:2}).plan(-900001,71003).lots.map(p=>p.id));
 assert.throws(()=>m.chunk(.5,0),RangeError);
 assert.throws(()=>createLondon({heightAt:()=>NaN}).chunk(0,0),RangeError);
});

test('moving window queues the closest sector first and retires the old edge',()=>{
 const m=createLondon();
 assert.deepEqual(sectorAt(-.1,-depth/2-.1),[-1,-1]);
 const a=m.windowAround(-.1,0),b=m.windowAround(0,0,1,a.active);
 assert.equal(a.add.length,9);
 assert.deepEqual([a.add[0].i,a.add[0].j],[-1,0]);
 assert.equal(b.add.length,3);
 assert.equal(b.remove.length,3);
 assert.equal(b.active.length,9);
 assert.equal(m.windowAround(1,0,1,b.active).add.length,0);
 assert.ok(b.remove.every(p=>p.i===-2));
});

test('unique landmarks, dry squares and host exclusions without a fallback floor',()=>{
 const m=createLondon();
 assert.deepEqual(m.plan(0,0).icons.map(p=>p[0]),['westminster','eye']);
 assert.equal(m.plan(1,0).icons[0][0],'cathedral');
 let plazas=0;
 for(let i=-20;i<20;i++)for(let j=-20;j<20;j++){
   const p=m.plan(i,j);
   if(j||i!==0&&i!==1)assert.equal(p.icons.length,0);
   for(const q of p.plazas){
     plazas++;
     assert.ok(!p.lots.some(a=>a.s===q.s&&Math.abs(a.x-q.x)<18));
   }
   const [a]=m.plan(i,j+1).links,b=p.links[1];
   assert.deepEqual([a.bridge,a.style],[b.bridge,b.style]);
 }
 assert.ok(plazas>0);
 const c=m.chunk(3,0);
 assert.ok(c.stats.squares>0);
 assert.equal(c.stats.fountains,c.stats.squares);
 assert.equal(c.sample(110,62,1).height,-Infinity);
 const blank=createLondon({allow:()=>false,paving:false}).chunk(0,0);
 assert.equal(blank.stats.buildings,0);
 assert.equal(blank.stats.bridges,0);
 assert.equal(blank.sample(9,0,1).height,-Infinity);
});

test('walk across both ends of a graded avenue, footpath and split bridge',()=>{
 for(const bridge of [false,true]){
   const m=createLondon({heightAt:(x,z)=>x*.009+z*.014,bridgeAt:()=>bridge});
   const a=m.chunk(-1,-1),b=m.chunk(0,-1),c=m.chunk(-1,0);
   let y=a.sample(9,0,20).height;
   for(let k=0;k<=width*10;k++){
     const x=9+k/10;
     const q=x<width?a.sample(x,0,y):b.sample(x-width,0,y);
     assert.ok(Math.abs(q.height-y)<.05&&q.ceiling>y+1.7);
     y=q.height;
   }
   y=a.sample(9,0,20).height;
   for(let k=0;k<=depth*10;k++){
     const z=k/10;
     const q=z<depth/2?a.sample(9,z,y):c.sample(9,z-depth,y);
     assert.ok(Math.abs(q.height-y)<.21&&q.ceiling>y+1.7,JSON.stringify({bridge,z,y,q}));
     y=q.height;
   }
   assert.equal(c.stats.bridges,bridge?2:0);
 }
});

test('walk from the pavement into every generated shop and up to each landing',()=>{
 const m=createLondon();
 for(const [i,j] of [[0,0],[1,0],[-5,4],[3,0]]){
   const c=m.chunk(i,j);
   for(const p of c.addresses){
     let u=0,v=-1,y=p.y;
     function to(a,b){
       const n=Math.ceil(Math.hypot(a-u,b-v)/.1);
       for(let k=1;k<=n;k++){
         const q=c.sample(p.x+u+(a-u)*k/n,p.s*(6.07+v+(b-v)*k/n),y);
         assert.ok(Math.abs(q.height-y)<.21&&q.ceiling>y+1.7,JSON.stringify({p,u,v,a,b,k,y,q}));
         y=q.height;
       }
       u=a;v=b;
     }
     to(0,1.2);to(3.94,1.2);
     for(let f=1;f<p.L;f++){
       to(3.94,7.99);to(2.14,7.99);to(2.14,3.52);
       assert.ok(Math.abs(y-p.y-f*3.42)<.02);
       to(2.14,1.2);to(3.94,1.2);
     }
   }
 }
});
