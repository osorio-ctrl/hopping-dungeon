import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {migration,period,wakePath,basinDistance,basinWeight} from '../web/leviatham/migration.js';
import {leviatham,migratingSpine,spacing,count} from '../web/leviatham/motion.js';
import {followPose} from '../web/leviatham/world.js';
import {depthAt} from '../web/anywater/depth.js';
import {sample} from '../web/world.js';

const start=Date.UTC(2026,0,5),day=86400000;
test('weekly UTC route reaches all four ports even after a year away',()=>{
 assert.equal(period,7*day);
 for(const jan of [start-7*day,start,start+52*period,start+114*period]){
   const duration=period;
   for(const [d,x,y] of [[0,-95,-61],[140,-70,16],[184,-.1276,51.5072],[258,-157.6,20.5],[365,-95,-61]]){
     const time=jan+Math.round(duration*d/365);
     const p=migration(time);
     assert.ok(Math.abs(p.lon-x)<1e-6&&Math.abs(p.lat-y)<1e-6);
     if(d===184)assert.ok(p.z>2300);
     migration(time+day*71);
     assert.deepEqual(migration(time),p);
     assert.deepEqual(migration(time+period),p);
   }
   const a=migration(jan-10),b=migration(jan+10);
   assert.ok(Math.abs(a.lon-b.lon)<.0001&&Math.abs(a.lat-b.lat)<.0001);
   assert.ok(Math.abs(a.z-b.z)<.1&&Math.cos(a.heading-b.heading)>.9999);
 }
});

test('minute-by-minute positions clear terrain, with eight offshore dives and room for the camera',()=>{
 const data=PNG.sync.read(readFileSync('web/maps/terrain.png')).data;
 let dives=0,below=migration(start-60000).z<0;
 for(let h=0;h<7*1440;h++){
   const p=migration(start+h*60000),ground=sample(data,p.lon,p.lat).height;
   assert.ok(p.speed>8&&p.speed<160&&Math.abs(p.pitch)<.5);
   assert.ok(p.z-(ground>0?ground:-depthAt(data,p))>2050);
   if(p.z<0){
     assert.ok(ground<0&&depthAt(data,p)>5000);
     if(!below)dives++;
   }
   below=p.z<0;
   for(const aspect of [1.66,.46]){
     const camera=followPose(p,aspect),floor=sample(data,camera.lon,camera.lat).height;
     assert.ok(camera.altitude>(floor>0?floor:-depthAt(data,camera)));
     if(p.z< -2300)assert.ok(camera.altitude<0);
   }
 }
 assert.equal(dives,8);
 assert.equal(basinWeight(basinDistance(-38.6,-3.5)),0);
 assert.ok(depthAt(data,migration(start),true)<20);
});

test('the wake recovers the historic tail path including vertical movement across the weekly loop',()=>{
 const time=start+60000,trail=wakePath(time);
 assert.equal(trail.length,5);
 for(const [i,age] of [[2,30],[3,70],[4,140]]){
   assert.deepEqual(trail[i],wakePath(time-age*1000)[1]);
 }
 const descent=wakePath(start+362*period/365);
 assert.ok(descent[0].z<descent[1].z&&descent[1].z<descent[4].z);
});

test('migrating and bestiary rigs share the same neutral pose and articulated spine',()=>{
 const at=migratingSpine(),first=at(0,0).slice(),viewer=leviatham().spine;
 for(let i=0;i<count;i++){
   const n=i*16;
   for(let k=0;k<16;k++){
     const offset=k===12?7000:k===13?6400:0;
     assert.ok(Math.abs(first[n+k]+offset-viewer[n+k])<.002);
   }
 }
 const moved=at(Math.PI,.05);
 assert.ok(Math.abs(moved.at(-3)-first.at(-3))>200);
 for(let i=1;i<count;i++){
   const n=i*16+12;
   const delta=[0,1,2].map(k=>moved[n+k]-moved[n+k-16]);
   assert.ok(Math.abs(Math.hypot(...delta)-spacing)<.002);
 }
});
