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
 assert.equal(catalog.filter(s=>coatCount(s.id)>1).length,33);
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
