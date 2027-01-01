import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {rideFrame,floorAt} from '../web/leviatham/concourse.js';
import {landing,apron} from '../web/leviatham/station.js';
import {loadDorsal} from '../web/leviatham/wild.js';
import {build} from '../web/leviatham/geometry.js';
import {dorsal} from '../web/leviatham/voxelHull.js';
const asset=p=>readFile(new URL('../web/'+p,import.meta.url));
const model=JSON.parse(gunzipSync(Buffer.from(await asset('leviatham/abyss.b64').then(b=>b.toString()),'base64')));
test('lift moves only with closed doors and returns to the same landing',()=>{
 for(let t=0;t<=5.8;t+=.01){
   const a=rideFrame(t,true),b=rideFrame(t,false);
   assert.equal(a.progress+b.progress,1);
   if(a.progress>0&&a.progress<1)assert.equal(a.doors,0);
 }
 assert.deepEqual(rideFrame(5.8,false),{progress:0,doors:1,complete:true});
 assert.equal(apron(landing.x,landing.z-14,1032),landing.y);
});
test('the cabin opens to a walkable market and the track has its own clearance',()=>{
 const walk=(x,z,lower=true,moving=false)=>Number.isFinite(floorAt(x,z,lower,moving,model.walls));
 assert.ok(walk(0,0,false,true)&&!walk(0,-6,false,true));
 assert.ok(walk(0,-6,false)&&!walk(0,-12,false));
 assert.ok(!walk(0,-39)&&!walk(20,-25));
 assert.ok(walk(0,-88)&&walk(55,-46));
 for(const [x,z] of [[0,-6],[0,-20],[-12,-20],[0,-77],[20,-77],[-20,-77]])assert.ok(walk(x,z));
 assert.equal(model.unit,.05625);
 for(const g of ['left','right','cabin','roof','shaft','gate','hall','platform','train']){
   const boxes=model.groups[g];assert.ok(boxes.length&&boxes.length%8===0);
   assert.ok(boxes.every((v,i)=>i%8===7||Number.isInteger(v)));
 }
});
test('the dorsal lake has a closed bed, fine banks and a walkable station',async()=>{
 const chart=dorsal(build(await loadDorsal(async p=>new Blob([await asset(p)]).stream())));
 const bed=chart.groundAt(7310,-339);
 assert.equal(bed.level,948);
 assert.ok(bed.height<935&&bed.height>840);
 // Check the whole water boundary, including both river mouths.
 let edges=0;
 for(let x=6600;x<8480;x+=2)for(let z=-992;z<800;z+=2){
   if(chart.surface(x,z)!==948)continue;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
     if(chart.surface(x+2*dx,z+2*dz)===948)continue;
     edges++;
     let last;
     for(let d=-6;d<=6;d+=.5){
       const h=chart.groundAt(x+d*dx,z+d*dz).height;
       assert.ok(Number.isFinite(h));
       if(last!==undefined)assert.ok(Math.abs(h-last)<=.5,'shore near '+x+','+z);
       last=h;
     }
   }
 }
 assert.ok(edges>3000);
 let old;
 for(let z=-940;z<=-835;z+=.5){
   const h=chart.groundAt(7310,z);
   if(old!==undefined)assert.ok(Math.abs(h.height-old)<=.5,z+' at '+h.height);
   assert.ok(!h.opening);
   old=h.height;
 }
 assert.equal(chart.groundAt(landing.x,landing.z-14).height,landing.y);
});
