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
test('UTC arc-length route crosses all ports and repeats after a lap',()=>{
 assert(period>0&&period<day);
 for(const jan of [start-7*period,start,start+52*period,start+114*period]){
   for(const [d,x,y] of [[0,-95,-61],[140,-70,16],[184,-.1276,51.5072],[258,-157.6,20.5]]){
     let lo=0,hi=period;
     while(hi-lo>1){
       const t=Math.floor((hi+lo)/2);
       if(migration(jan+t).phase<d)lo=t;else hi=t;
     }
     const time=jan+lo;
     const p=migration(time);
     assert.ok(Math.abs(p.lon-x)<.0001&&Math.abs(p.lat-y)<.0001);
     if(d===184)assert.ok(p.z>2300);
     migration(time+day*71);
     assert.deepEqual(migration(time),p);
     const {beat,...again}=migration(time+period);
     assert.deepEqual({...again,beat:p.beat},p);
   }
   const a=migration(jan-10),b=migration(jan+10);
   assert.ok(Math.hypot((a.lon-b.lon)*.485,a.lat-b.lat)*111195<14);
   assert.ok(Math.abs(a.z-b.z)<.1&&Math.cos(a.heading-b.heading)>.9999);
 }
});

test('World displacement matches the 1x bestiary in all four modes',()=>{
 const targets={Drift:1160,Breach:2470,Space:4200,Dive:660};
 const matches={},peak={},events={};
 let prev;
 for(let i=0;i<period;i+=1000){
   const p=migration(start+i),mode=p.mode;
   if(mode!==prev)events[mode]=(events[mode]||0)+1;
   prev=mode;
   peak[mode]=Math.max(peak[mode]||0,p.z);
   const a=migration(start+i-50),b=migration(start+i+50);
   const v=Math.hypot((b.lon-a.lon)*1111950*Math.cos(p.lat*Math.PI/180),(b.lat-a.lat)*1111950,(b.z-a.z)*10);
   assert(Math.abs(Math.hypot(p.speed,p.vertical)-v)<1e-6);
   if(Math.abs(v-targets[mode])<targets[mode]*.01){
     matches[mode]=(matches[mode]||0)+1;
     assert(Math.abs(Math.sin(b.beat-a.beat)-Math.sin(.1*(.99+targets[mode]*.00032)))<.005);
   }
 }
 for(const mode of Object.keys(targets))assert(matches[mode]>100);
 assert(peak.Space>=83500&&peak.Breach>=17300);
 assert(events.Space>40&&events.Breach>80);
});

test('second-by-second positions clear terrain, with eight offshore dives and room for the camera',()=>{
 const data=PNG.sync.read(readFileSync('web/maps/terrain.png')).data;
 let dives=0,below=migration(start-1000).z<0;
 for(let h=0;h*1000<period;h++){
   const p=migration(start+h*1000),ground=sample(data,p.lon,p.lat).height;
   assert.ok(p.speed>600&&p.speed<4300&&Math.abs(p.pitch)<1.02);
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

test('the wake recovers the historic tail path including vertical movement across the UTC loop',()=>{
 const time=start+60000,trail=wakePath(time);
 assert.equal(trail.length,5);
 for(const [i,age] of [[2,30],[3,70],[4,140]]){
   assert.deepEqual(trail[i],wakePath(time-age*1000)[1]);
 }
 const descent=wakePath(start-38000);
 assert.ok(descent[0].z<descent[1].z&&descent[1].z<descent[2].z);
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
