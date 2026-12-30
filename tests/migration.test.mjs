import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {migration,period,wakePath,basinDistance,basinWeight,nextPassage,dives as sites} from '../web/leviatham/migration.js';
import {leviatham,migratingSpine,spacing,count} from '../web/leviatham/motion.js';
import {section} from '../web/leviatham/body.js';
import {followPose} from '../web/leviatham/world.js';
import {depthAt} from '../web/anywater/depth.js';
import {point} from '../web/magic/coordinates.js';
import {sample} from '../web/world.js';

const start=Date.UTC(2026,0,5),day=86400000;
test('UTC arc-length route crosses all ports and repeats after a lap',()=>{
 assert(period>0&&period<day);
 for(const jan of [start-7*period,start,start+52*period,start+114*period]){
   for(const [d,x,y] of [[0,-95,-61],[140,-70,16],[184,-.1276,51.5072],[187,2.3522,48.8566],[189,6.865,45.835],[258,-157.6,20.5]]){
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

test('second-by-second positions clear terrain, with charted offshore dives and room for the camera',()=>{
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
 assert.equal(dives,sites.length+Math.floor(sites.length/2));
 assert(sites.length>=50);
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

test('The live route rolls its spine, banks into real turns and recovers',()=>{
 const solve=migratingSpine();
 function at(action,t){
   const p=migration(start+nextPassage(start,action)+t*1000);
   const bones=solve(p.beat,p.pitch,p).slice();
   assert(bones.every(Number.isFinite));
   for(let i=16;i<bones.length;i+=16){
     const dx=[12,13,14].map(k=>bones[i+k]-bones[i+k-16]);
     assert(Math.abs(Math.hypot(...dx)-spacing)<.002);
   }
   return {p,bones,head:bones[5],city:bones[16*22+5],tail:bones[16*72+5]};
 }
 const jump=at('Breach',13),apex=at('Breach',17);
 assert(jump.head<-.9&&jump.tail>.25);
 assert(apex.p.z>=17300-1&&apex.city<-.8);
 assert(at('Breach',26).head>.95);
 assert(Math.abs(at('Side',14).city)<.08);
 assert(at('Back',14).city<-.9&&at('Back',26).city>.9);
 const l=at('Left',4),r=at('Right',4);
 assert(l.p.angular<-.15&&r.p.angular>.15);
 assert(l.bones[14]<-800&&r.bones[14]>800);
 assert(l.p.bank>.35&&r.p.bank<-.35);
 assert(at('Space',39).p.z>=83500);
});
test('A dive carries the full body and tracking camera below sea level before surfacing',()=>{
 const t=start+nextPassage(start,'Dive'),solve=migratingSpine();
 assert(migration(t).z>6000);
 assert(migration(t+39000).vertical<0);
 assert(migration(t+88000).vertical>0);
 assert(migration(t+127000).z>6000);
 const p=migration(t+64000),bones=solve(p.beat,p.pitch,p);
 assert(followPose(p,1.78).altitude<0);
 for(let i=0;i<count;i++){
   const [,half,centre]=section(Math.min(13600,i*spacing));
   const y=p.z+bones[16*i+13]+centre;
   assert(y+half<0&&y-half> -5300);
   if(i>=14&&i<=29)assert(y+1700<0);
 }
});

test('Marine breaches clear the water, invert in air and re-enter the same deep basin',()=>{
 const data=PNG.sync.read(readFileSync('web/maps/terrain.png')).data;
 const solve=migratingSpine();
 let utc=start;
 for(let n=0;n<Math.floor(sites.length/2);n++){
   utc+=nextPassage(utc,'WaterBreach');
   assert(utc<start+period);
   let crossings=0,under=true;
   for(let j=0;j<=44;j+=.5){
     const p=migration(utc+j*1000),s=solve(p.beat,p.pitch,p);
     const floor=depthAt(data,p);
     assert(floor>5000);
     if((p.z<0)!==under){crossings++;under=!under}
     for(let i=0;i<count;i++){
       const [,half,c]=section(Math.min(13600,i*spacing));
       const h=p.z+Math.cos(p.pitch)*s[16*i+13]-Math.sin(p.pitch)*s[16*i+12];
       assert(h-half-Math.abs(c)>-floor);
       if(j===0||j===44)assert(h+half+Math.abs(c)<0);
       if(j===22)assert(h-half-Math.abs(c)>0);
     }
     if(j===22)assert(s[22*16+5]<-.9);
   }
   assert(under&&crossings===2);
   utc+=45000;
 }
});
test('Bestiary Salto during Océano goes back below water after the dorsal roll',()=>{
 const sim=leviatham();
 sim.command('Dive');sim.step(8);sim.command('Breach');
 const stages=new Set();
 let inverted=false,submergedAgain=false;
 for(let i=0;i<430;i++){
   sim.step(.2);stages.add(sim.stage);
   if(sim.height>5000&&sim.at(4600).Y[1]<-.8)inverted=true;
   if(inverted&&sim.height< -2700&&sim.at(14400).p[1]< -1500)submergedAgain=true;
 }
 assert(stages.has('takeoff')&&stages.has('splash')&&inverted&&submergedAgain);
 assert.equal(sim.mode,'Drift');
});

test('continental flights climb over the Alps and Rockies and keep the body clear of the relief',()=>{
 const data=PNG.sync.read(readFileSync(new URL('../web/maps/terrain.png',import.meta.url))).data;
 const terrain=p=>sample(data,p.lon,p.lat).height;
 let now=start;
 for(const phase of [188.5,225]){
   now+=nextPassage(now,'Overland');
   const p=migration(now);
   assert.equal(p.action,'Overland');
   assert.ok(Math.abs(p.phase-phase)<.001&&terrain(p)>0);
   assert.ok(migration(now+60000).z>p.z+500);
 }
 let overLand=0,low=Infinity,high=0;
 for(let ms=0;ms<period;ms+=2000){
   const p=migration(start+ms);
   if(p.action!=='Overland')continue;
   assert.equal(p.mode,'Drift');
   assert.ok(Math.abs(p.vertical)<40);
   if(terrain(p)>0){
     overLand+=2;
     low=Math.min(low,p.z);high=Math.max(high,p.z);
   }
   for(let x=-12000;x<=12000;x+=6000)for(let y=-12000;y<=12000;y+=6000){
     assert.ok(p.z-terrain(point(p,x,y))>2500);
   }
 }
 assert.ok(overLand>5400&&low<3000&&high>=8100);
});
