import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {decode,pose,bones} from '../web/fauna/rig.js';
import {marine,tusk,mageHeight} from '../web/fauna/marine.js';
import {species,displaySize,worldScale} from '../web/fauna/species.js';
import {animal,cellAt,shift,simulate,seedCell,delta,suitable} from '../web/fauna/ecology.js';
import {sculpt} from '../tools/marine/sculpt.mjs';

function load(id){
 const file=readFileSync('web/fauna/models/'+id+'.bin');
 return decode(Uint8Array.from(gunzipSync(file)).buffer,species[id]);
}
test('Ten rigged marine models, both LODs in mage scale and no detached voxel islands',()=>{
 assert.equal(Object.keys(marine).length,10);
 for(const id of Object.keys(marine)){
   const s=species[id],m=load(id);
   assert.equal(m.rig.joints.length,16);
   for(const [j,{vertices}] of m.levels.entries()){
     const N=j?44:id==='walrus'?66:82;
     let front=-Infinity,rear=Infinity;
     const edges=new Map();
     for(let i=0;i<vertices.length;i+=11){
       front=Math.max(front,vertices[i+1]);rear=Math.min(rear,vertices[i+1]);
       const p=vertices.slice(i,i+3).join()+(vertices[i+8]===9?'jaw':''),weights=vertices.slice(i+8,i+11).join();
       if(edges.has(p))assert.equal(edges.get(p),weights);
       edges.set(p,weights);
     }
     const relative=(front-rear)*displaySize(s,m.height)/(worldScale*mageHeight);
     assert(Math.abs(relative-(s.size+(id==='narwhal'?tusk:0))/mageHeight)<.07,id);
     const {voxels}=sculpt(id,N);
     const todo=[voxels.keys().next().value];
     while(todo.length){
       const k=todo.pop();
       if(voxels.delete(k))for(const d of [1,256,65536])todo.push(k+d,k-d);
     }
     assert.equal(voxels.size,0,id);
   }
 }
});
test('Steering loads the spine, propulsion bends vertically for mammals and laterally for sharks',()=>{
 for(const id of Object.keys(marine)){
   const {rig}=load(id),s=species[id],a={speed:3,turn:0,phase:.15},buf=new Float32Array(bones*12);
   let travel=0;
   for(let n=0;n<78;n++){
     pose(s,rig,a,n/60,buf,0);
     travel=Math.max(travel,Math.abs(a.swim.angle[6]));
   }
   assert.equal(rig.joints[6].axis,s.body==='fish'?2:0);
   assert(travel>.04,id);
   a.turn=1;
   for(let n=0;n<40;n++)pose(s,rig,a,n/60,buf,0);
   assert(a.swim.yaw[8]<-.12);
   a.turn=0;pose(s,rig,a,1,buf,0);
   assert(a.swim.yaw[8]<-.1);
   assert(buf.every(Number.isFinite));
 }
});
test('The same walrus can land, hop under gravity, then swim back without a new actor',()=>{
 const utc=Date.UTC(2026,5,8,12),loc=cellAt(12,70),env={realm:'P',biome:0};
 const record=seedCell(loc,env,0,30,false,utc);
 const s=species.walrus,a=animal(s,'W',shift(loc,0,-1),utc,.45,0);
 const ground=p=>delta(loc,p).dy>=0?{water:false,h:.24,depth:0}:{water:true,h:0,depth:8};
 assert(!suitable(s,'polar','P',{lat:-70}));
 record.animals=[a];
 const {rig}=load(s.id),buf=new Float32Array(bones*12);
 const track=dir=>{
   a.heading=dir>0?0:Math.PI;a.target=shift(loc,0,dir*15);a.wait=10;a.block=0;
   let peak=0,landed=false;
   for(let i=0;i<(dir>0?38:50);i++){
     simulate([record],loc,utc,.1,ground,shift(loc,50,0));
     a.dry=!ground(a).water;
     for(let j=0;j<6;j++){
       pose(s,rig,a,0,buf,0);
       peak=Math.max(peak,a.swim.lift);
       if(peak>.05&&!a.swim.lift)landed=true;
     }
   }
   return {peak,landed};
 };
 const up=track(1);
 assert(a.dry&&up.peak>.1&&up.landed);
 assert.equal(a.alt,0);
 track(-1);
 assert(!a.dry&&a.alt<0&&a.swim.wet>.98&&a.swim.lift===0);
 assert.equal(record.animals[0],a);
});
