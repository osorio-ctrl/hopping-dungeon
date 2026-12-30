import test from 'node:test';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import {readFileSync} from 'node:fs';
import {catalog,species,displaySize,worldScale} from '../web/fauna/species.js';
import {mageHeight} from '../web/fauna/marine.js';
import {decode,pose,bones} from '../web/fauna/rig.js';
import {inRange,profile,canSpawn,spawnHeight,waterBand} from '../web/fauna/ranges.js';
import {coatCount,coatIndex} from '../web/fauna/coats.js';
import {depthAt,chartDepth} from '../web/anywater/depth.js';
import {populate} from '../web/fauna/population.js';
import {animal,simulate,seedCell,cellAt,shift,delta,advanceCell,day} from '../web/fauna/ecology.js';
const utc=Date.UTC(2026,5,1,12),lookup=()=>({realm:'X',biome:0});
test('each aquatic profile has actual sites on the terrain chart and stays inside the column',()=>{
 const data=PNG.sync.read(readFileSync('web/maps/terrain.png')).data;
 for(const s of catalog){
   const range=profile(s);
   assert.ok(range,s.id);
   if(s.habit){
     const [w,e,b,t]=s.box,p={lon:(w+e)/2,lat:(b+t)/2};
     assert.equal(canSpawn(s,p,{water:false,h:1}),!s.extinct,s.id);
     assert.equal(canSpawn(s,p,{water:true,lake:true,depth:4}),s.habit==='duck'||s.habit==='scoop',s.id);
     continue;
   }
   assert.ok(!canSpawn(s,{lon:0,lat:0},{lake:true,water:true,depth:10}));
   if(s.landOnly)continue;
   let found=false;
   sample:for(const [w,e,b,t] of range.boxes){
     for(let lat=b+.05;lat<t;lat+=.2)for(let lon=w+.05;lon<(w<=e?e:e+360);lon+=.2){
       const p={lon:lon>180?lon-360:lon,lat},metres=chartDepth(data,p);
       if(metres<=0)continue;
       const g={metres,depth:depthAt(data,p),water:true};
       if(!canSpawn(s,p,g))continue;
       const alt=spawnHeight(s,g,.62);
       assert.ok(alt>=-g.depth&&Number.isFinite(alt));
       if(range.mode==='bed')assert.equal(alt,-g.depth);
       else if(range.mode==='air')assert(alt>0);
       else{
         const [lo,hi]=waterBand(s,g);
         assert.ok(-alt>=lo&&-alt<=hi+.001,s.id);
       }
       found=true;break sample;
     }
   }
   assert.ok(found,s.id);
 }
});
test('distribution limits separate the Arctic, Antarctic, tropical reefs and deep slopes',()=>{
 const accepts=(id,lon,lat,metres)=>canSpawn(species[id],{lon,lat},{water:true,depth:45,metres});
 assert(accepts('spider-crab',139,34,320));
 assert(!accepts('spider-crab',139,34,35));
 assert(!accepts('spider-crab',-70,34,350));
 assert(accepts('tasmanian-crab',146,-43,180));
 assert(!accepts('fanfin',-130,7,100));
 assert(accepts('fanfin',-130,7,3200));
 assert(!accepts('coconut-crab',105,-10,2));
 assert(accepts('red-king',179,57,75)&&accepts('red-king',-179,57,75));
 assert(!inRange(species.narwhal,{lon:12,lat:-70}));
 assert(!accepts('adelie',25,70,50));
 assert(!accepts('manatee',-81,26,80));
 assert(accepts('humboldt',-75,-16,30));
 assert(!accepts('clownfish',-75,-16,12));
});
test('new meshes use the stated reference axis, retain mouth pivots and hold still at dt=0',()=>{
 for(const s of catalog.filter(s=>s.procedural)){
   const {rig,levels}=decode(null,s),buf=new Float32Array(12*bones);
   const axis=s.body==='penguin'?2:['crab','bird'].includes(s.body)?0:1;
   const xs=levels[0].vertices.filter((v,i)=>i%11===axis);
   const span=Math.max(...xs)-Math.min(...xs);
   assert(Math.abs(displaySize(s)*span/(worldScale*mageHeight)-s.size/1.697)<1e-6,s.id);
   const jaw=rig.joints.findIndex(j=>['beak','oral','jaw','mandible'].includes(j.name));
   assert(jaw>0,s.id);
   const a={speed:s.pace,dry:s.landOnly||s.body==='penguin',turn:.34,phase:.18};
   pose(s,rig,a,0,buf,0,.1);
   const before=buf.slice(),start=a.coast.angle[jaw];
   pose(s,rig,a,99,buf,0,0);assert.deepEqual(before,buf);
   a.openMouth=true;
   for(let i=0;i<20;i++)pose(s,rig,a,0,buf,0,.016);
   assert(a.coast.angle[jaw]<start-.15,s.id);
   assert(buf.every(Number.isFinite),s.id);
 }
});
test('colors persist through save and reload and black clownfish stay around Darwin',()=>{
 assert.equal(catalog.filter(s=>!s.habit&&coatCount(s.id)>1).length,37);
 const fish={variation:.04,lon:130.8,lat:-12.4};
 assert.equal(coatIndex('clownfish',fish),1);
 assert.notEqual(coatIndex('clownfish',{...fish,lon:111}),1);
 for(const s of catalog)for(let i=0;i<64;i++){
   const a={variation:i/64,lon:130,lat:-12},v=coatIndex(s.id,a);
   assert(v>=0&&v<coatCount(s.id));
   assert.equal(v,coatIndex(s.id,structuredClone(a)));
 }
});
test('coastal crabs and chicks spawn on land, and the chick grows into a swimming adult',()=>{
 for(const [lon,lat,id] of [[105.6,-10.4,'coconut-crab'],[25,-70,'emperor-chick']]){
   let found;
   for(let i=0;i<20&&!found;i++){
     const p=cellAt(lon+i*.003,lat),ground=q=>delta(p,q).dx>0?{water:true,h:0,depth:14}:{water:false,h:1,depth:0};
     const c=seedCell(p,lookup(),1,0,false,utc);
     populate(c,p,lookup,ground,0,utc);
     const a=c.animals.find(a=>a.kind===id);
     if(!a)continue;
     found=true;
     for(let j=0;j<75;j++)simulate([c],p,utc,.12,ground,shift(p,300,0));
     assert(!ground(a).water&&a.alt===0);
     if(id==='emperor-chick'){
       assert(c.animals.some(b=>b.id===a.mother&&b.kind==='emperor'));
       advanceCell(c,utc+151*day);assert.equal(a.kind,'emperor');
     }
   }
   assert(found,id);
 }
});
test('bottom walker, surface drifter, flying bird and deep angler remain separate',()=>{
 for(const [id,lon,lat,metres,depth] of [['med-spider',8,40,45,22],['blue-dragon',75,-8,3100,130],['albatross',60,-50,2100,102],['fanfin',-120,8,3100,125]]){
   const p=cellAt(lon,lat),g={water:true,depth,metres,h:0},s=species[id];
   const c=seedCell(p,lookup(),0,metres,false,utc),a=animal(s,'ref',p,utc,.52,0);
   a.alt=spawnHeight(s,g,.52);a.depthReady=true;c.animals=[a];
   for(let i=0;i<18;i++)simulate([c],p,utc,.1,()=>g,shift(p,300,0));
   if(s.bottom)assert.equal(a.alt,-depth);
   if(id==='blue-dragon')assert(a.alt>-.05&&a.alt<0);
   if(id==='albatross')assert(a.alt>0);
   if(id==='fanfin')assert(-a.alt>=waterBand(s,g)[0]);
 }
});

test('emperor hatching waits for a return to shore',()=>{
 const p=cellAt(25,-70),c=seedCell(p,lookup(),0,60,false,utc);
 const a=animal(species.emperor,'parent',p,utc,.52,0);
 a.alt=-12;a.due=utc+day;c.animals=[a];
 advanceCell(c,utc+day);assert.equal(c.animals.length,1);
 a.alt=0;advanceCell(c,utc+day+100);
 assert.equal(c.animals[1].kind,'emperor-chick');
 assert.equal(c.animals[1].alt,0);
});

test('albatross beats at cruise speed, bends its wrists, then settles into a glide',()=>{
 const s=species.albatross,{rig}=decode(null,s),buf=new Float32Array(bones*12);
 const a={speed:s.pace,action:'aleteo',phase:.2},motion=[];
 const id=name=>rig.joints.findIndex(j=>j.name===name&&j.side===1);
 const shoulder=id('wing'),wrist=id('wrist'),tip=id('primaries');
 for(let i=0;i<240;i++){
   pose(s,rig,a,0,buf,0,1/120);
   if(i>80)motion.push(a.coast.angle[shoulder]);
   assert(Math.abs(a.coast.angle[shoulder]+a.coast.angle[shoulder-4])<1e-6);
 }
 assert(Math.max(...motion)>.37&&Math.min(...motion)<-.69);
 assert(a.coast.twist[tip]!==0&&a.coast.angle[wrist]!==a.coast.angle[shoulder]);
 a.action='planeo';
 for(let i=0;i<120;i++)pose(s,rig,a,0,buf,0,1/60);
 assert(a.coast.stroke<.001);
 assert(Math.abs(a.coast.angle[shoulder]+.09)<.002);
});
test('wild albatross alternates propulsion and soaring without bestiary commands',()=>{
 const s=species.albatross,p=cellAt(60,-50),g={water:true,h:0,depth:140,metres:3050};
 const c=seedCell(p,lookup(),0,g.metres,false,utc),a=animal(s,'flight',p,utc,.5,0);
 a.alt=4;a.energy=.95;a.depthReady=true;c.animals=[a];
 const actions=new Set();
 for(let i=0;i<150;i++){
   simulate([c],p,utc,.1,()=>g,shift(p,400,0));
   actions.add(a.action);
 }
 assert(actions.has('planeo')&&actions.has('aleteo'));
});
test('snake steers progressively, preserving length and jaw attachment across frame rates',()=>{
 const s=species['sea-snake'],{rig}=decode(null,s),joints=rig.joints;
 const last=joints.findLastIndex(j=>j.name==='spine');
 assert.equal(last,38);
 const tick=hz=>{
   const a={speed:s.pace,phase:.4,turn:0,heading:0,pitch:0};
   const buf=new Float32Array(2*bones*12),base=bones*12;
   function position(i,j=joints[i]){
     return [0,1,2].map(r=>{
       const k=base+i*12+r*4;
       return buf[k]*j.x+buf[k+1]*j.y+buf[k+2]*j.z+buf[k+3];
     });
   }
   const dist=(x,y)=>Math.hypot(...x.map((v,k)=>v-y[k]));
   for(let i=0;i<2*hz;i++){
     a.heading+=.54/hz;a.pitch+=.08/hz;
     pose(s,rig,a,0,buf,base,1/hz);
     for(let j=1;j<=last;j++){
       assert(Math.abs(dist(position(j),position(j-1))-(joints[j-1].y-joints[j].y))<1e-6);
     }
     assert(dist(position(last+1),position(0,joints[last+1]))<1e-6);
   }
   const q=a.coast.chain;
   assert(q.course[last]>.4&&q.course[last]>q.course[2]*4);
   assert(Math.abs(q.incline[last])>.06);
   assert.equal(q.points.length,117);
   const old=buf.slice();pose(s,rig,a,0,buf,base,0);assert.deepEqual(old,buf);
   return q.points;
 };
 const slow=tick(30),fast=tick(120);
 assert(slow.every((v,k)=>Math.abs(v-fast[k])<.005));
});
test('the snake skin has identical influences at shared positions, near and far',()=>{
 const {levels,rig}=decode(null,species['sea-snake']);
 for(const {vertices:v} of levels){
   const shared=new Map(),weights=new Set();
   for(let i=0;i<v.length;i+=11){
     if(rig.joints[v[i+8]].name==='jaw')continue;
     const key=v.slice(i,i+3).join(),pair=v.slice(i+8,i+11).join();
     if(shared.has(key))assert.equal(pair,shared.get(key));
     shared.set(key,pair);
     weights.add(v[i+8]);if(v[i+10]>0)weights.add(v[i+9]);
   }
   assert.equal(weights.size,39);
 }
});

test('air velocity and weather advection remain separate at waypoints and unloaded edges',()=>{
 const p=cellAt(50,-49),g={water:true,h:0,depth:140,metres:3000};
 for(const s of catalog.filter(x=>x.body==='bird'&&!x.grounded)){
   const run=u=>{
     const c=seedCell(p,lookup(),0,g.metres,false,utc),a=animal(s,s.id,p,utc,.45,0);
     c.animals=[a];Object.assign(a,{alt:4,heading:0,energy:.95,target:{...p}});
     let samples=0;
     for(let i=0;i<75;i++){
       const from={lon:a.lon,lat:a.lat};
       simulate([c],p,utc,.1,()=>g,shift(p,500,0),i,(x,y)=>{
         samples++;assert(Number.isFinite(x+y));return {u,v:0};
       });
       assert(delta(from,a).d>.005&&a.airspeed>0&&a.alt>0,s.id);
     }
     assert.equal(samples,75);
     return delta(p,a).dx;
   };
   if(s.habit==='hover')assert.equal(run(18),run(-18),s.id);
   else assert(run(18)>40&&run(-18)<-40,s.id);
 }
});
test('birds break a headwind stall and can drift on the surface, never hover to eat',async()=>{
 const {sail}=await import('../web/fauna/flight.js'),s=species.albatross;
 const a={heading:0,alt:4,variation:.25,turn:0,drift:2,airspeed:12};
 const [x,y]=sail(a,s,.02,{u:0,v:-12/(.69+.15*Math.log1p(4))},0,'caza',true);
 assert(Math.hypot(x,y)>.02);
 a.alt=.04;sail(a,s,.1,{u:4,v:0},0,'alimentación',true);
 assert(a.afloat&&a.alt<.1&&a.speed>0&&a.airspeed===0);
 sail(a,s,.1,{u:4,v:0},0,'explorar',true);
 assert(!a.afloat&&a.airspeed>0&&a.flight==='flap');
});
test('deep animals stay in their own water band and defend or filter without chasing fish',()=>{
 const p=cellAt(-123,35),g={water:true,h:0,depth:140,metres:3000};
 for(const id of ['giant-siphonophore','vampire-squid']){
   const s=species[id],a=animal(s,id,p,utc,.48,0),c=seedCell(p,lookup(),0,g.metres,false,utc);
   assert(!canSpawn(s,p,{...g,metres:50}));
   c.animals=[a];a.alt=spawnHeight(s,g,.4);a.depthReady=true;
   const [lo,hi]=waterBand(s,g);
   for(let i=0;i<45;i++){
     simulate([c],p,utc,.1,()=>g,{...p,body:{depth:-a.alt}});
     assert(-a.alt>=lo&&-a.alt<=hi);
   }
   if(s.body==='vampire')assert.equal(a.action,'defensa');
   const {rig}=decode(null,s),buf=new Float32Array(12*bones);
   pose(s,rig,a,0,buf,0,.1);
   if(s.body==='siphon'){
     const q=a.coast.chain,ds=rig.joints[0].y-rig.joints[1].y;
     assert.equal(q.yaw.length,45);
     for(let i=3;i<q.points.length;i+=3){
       const d=[0,1,2].map(k=>q.points[i+k]-q.points[i+k-3]);
       assert(Math.abs(Math.hypot(...d)-ds)<1e-7);
     }
   }else assert(a.coast.defence>0);
 }
});
