import test from 'node:test';
import assert from 'node:assert/strict';
import {arsenal,encounter,start,steer,stepArena,travel,resolve,advance,geo,local} from '../web/leviatham/battle.js';
import {migration,nextPassage} from '../web/leviatham/migration.js';
import {migratingSpine,count,spacing} from '../web/leviatham/motion.js';
import {courseVector} from '../web/leviatham/footing.js';
import {forward} from '../web/mage/weapons.js';

const epoch=Date.UTC(2026,11,29,23),dive=epoch+nextPassage(epoch,'Dive');
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const bone=(s,i,k)=>Array.from(s.subarray(16*i+k,16*i+k+3));
const gap=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const sea={z:0,depth:5400,wet:true},land={z:360,depth:0,wet:false};

test('Ram keeps moving from its endpoint after thrust and attack cleanup',()=>{
 for(const hz of [15,30,120])for(const angle of [0,1.55,3.09]){
   const dt=1/hz,now=dive+59000,base=migration(now),e=encounter();
   const goal=geo(base,forward(base.heading+angle).map(x=>x*12400));
   let a=start('ram',base,goal,true,e),previous,axis,finish;
   for(let n=1;n<=hz*10;n++){
     const p=migration(now+n*1000/hz);
     stepArena(e,dt);
     if(a&&!steer(a,p,null,dt))a=null;
     travel(e,p,a,dt,{surface:()=>sea});
     if(n===hz*6){finish=p;axis=forward(p.heading,p.pitch)}
     if(n>hz*6){
       const step=local(previous,p);
       assert.ok(dot(step,axis)>0,'no reverse at '+n/hz);
       assert.ok(Math.hypot(...step)<dt*1010,'no snap on release');
     }
     previous=p;
   }
   assert.equal(a,null);
   assert.ok(dot(local(finish,previous),axis)>1200);
 }
});

for(const z of [1800,3800])test('Ray follows the actual mouth across the waterline at centre height '+z,()=>{
 const p={lon:0,lat:0,z,heading:0,pitch:0},e=encounter();
 const player={...geo(p,[0,12000,-z-1700]),walkZ:-1700,body:{}};
 const solve=migratingSpine(),a=start('beam',p,player,false,e);
 let hits=0,water=0,deep=0;
 const env={surface:()=>sea,hurt:()=>hits++,divide:()=>water++,impact:q=>{if(q.z< -5300)deep++}};
 for(let i=0;i<190;i++){
   const frame={...p};
   stepArena(e,.04);steer(a,frame,player,.04);travel(e,frame,a,.04,env);
   resolve(a,frame,solve(i*.04,frame.pitch,frame),player,.04,env);
   advance(e,player,.04,env);
 }
 assert.ok(hits>0&&deep>0);
 assert.equal(water>0,z===3800,'when the mouth is already submerged, no surface crossing');
});

test('Cruise resumes normal migration after the dash without carrying residual displacement',()=>{
 const t=dive+59000,e=encounter();
 let a=start('ram',migration(t),null,true,e);
 for(let i=1;i<=5200;i++){
   const p=migration(t+50*i);
   stepArena(e,.05);if(a&&!steer(a,p,null,.05))a=null;
   travel(e,p,a,.05,{surface:()=>sea});
 }
 assert.equal(e.run,null);
 assert.equal(e.trail.length,0);
});

test('The tornado propagates from head to dorsal to flukes across rigid 200 m links',()=>{
 for(const hz of [15,60,120]){
   const dt=1/hz,e=encounter(),solve=migratingSpine(),normal=migratingSpine();
   const initial=migration(dive+59000),times=[],nodes=[0,35,72];
   let a=start('vortex',initial,null,true,e,()=>.25),last,rest;
   for(let n=1;n<=hz*12;n++){
     const t=n/hz,raw=migration(dive+59000+t*1000),p={...raw};
     stepArena(e,dt);if(a&&!steer(a,p,null,dt))a=null;
     travel(e,p,a,dt);
     const s=solve(p.beat,p.pitch,p),base=normal(raw.beat,raw.pitch,raw);
     const frames=nodes.map(i=>courseVector(p,bone(s,i,4)));
     for(let j=0;j<3;j++){
       const r=courseVector(raw,bone(base,nodes[j],4));
       if(!times[j]&&dot(r,frames[j])<.7)times[j]=t;
       if(last)assert.ok(gap(last[j],frames[j])<dt*5,'no skipped rotation');
     }
     for(let i=1;i<count;i++)assert.ok(Math.abs(gap(bone(s,i,12),bone(s,i-1,12))-spacing)<.003);
     last=frames;rest=gap(s,base);
   }
   assert.ok(times[1]-times[0]>.5&&times[2]-times[1]>.5,times.join(','));
   assert.ok(rest<.01);
 }
});

const locations=[
 ['air',dive+6000,sea],['waterline',dive+33000,sea],['submerged',dive+59000,sea],
 ['breach',epoch+nextPassage(epoch,'WaterBreach')+6000,sea],
 ['land turn',epoch+nextPassage(epoch,'Left')+4000,land]
];
for(const [where,now,bed] of locations)for(const [id] of arsenal)
test(id+' in '+where+' with no pre-existing escorts',()=>{
 const base=migration(now),dt=.08,e=encounter(),solve=migratingSpine();
 const target=geo(base,forward(base.heading+.13).map(x=>x*12400));
 target.z=where==='submerged'?-2300:bed.z;
 const player={...target,walkZ:target.z,body:{}};
 let a=start(id,base,target,false,e,()=>.31),fired=false,seen=false,impact=false,splash=0;
 const env={surface:()=>bed,splash:()=>splash++,impact:q=>{if(q.z< -2000)impact=true}};
 for(let n=1;n<=180;n++){
   const p=migration(now+n*dt*1000);
   stepArena(e,dt);if(a&&!steer(a,p,player,dt))a=null;
   travel(e,p,a,dt,env);
   const s=solve(p.beat,p.pitch,p);
   assert.ok(s.every(Number.isFinite));
   if(a)resolve(a,p,s,player,dt,env);
   advance(e,player,dt,env);
   if(a?.flashAt)fired=true;
   if(id==='beam')seen||=!!a?.beam&&gap(a.beam.from,a.beam.to)>500;
   if(id==='ram')seen||=!!e.run&&p.speed>2000;
   if(id==='cry')seen||=!!a?.stun;
   if(id==='veil')seen||=a?.dissolve===1;
   for(const b of e.entities){
     if(b.age<.15)continue;
     if(id==='vortex')seen||=b.kind==='funnel'&&b.depth===bed.depth&&b.power>.4;
     if(id==='legion')seen||=b.kind==='spirit'&&!!b.spirit.kind;
     if(id==='pillars')seen||=b.kind==='spire'&&b.top>0&&b.depth===bed.depth;
     if(id==='dragons')seen||=b.kind==='wyrm'&&b.age>1&&b.at.z>=bed.z-bed.depth;
     if(id==='meteors')seen||=b.kind==='rock'&&b.at.z>bed.z;
   }
 }
 assert.ok(fired&&seen);
 if(!bed.wet)assert.equal(splash,0);
 if(where==='submerged'&&id==='meteors')assert.ok(impact);
});
