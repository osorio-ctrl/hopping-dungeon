import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {species} from '../web/fauna/species.js';
import {decode,pose,bones} from '../web/fauna/rig.js';
import {marine} from '../web/fauna/marine.js';
import {reefNames} from '../web/fauna/soft.js';
import {cellAt,shift,seedCell,simulate,animal,distance,suitable,delta} from '../web/fauna/ecology.js';
import {haulout,populate} from '../web/fauna/population.js';
import {visibleGroups} from '../web/anywater/depth.js';
import {groupSize} from '../web/fauna/behaviour.js';

function model(id){
 const file=readFileSync('web/fauna/models/'+id+'.bin');
 return decode(Uint8Array.from(gunzipSync(file)).buffer,species[id]);
}
const utc=Date.UTC(2026,6,11,12),loc=cellAt(12,70),ground=()=>({water:true,h:0,depth:25});
const fresh=()=>({...seedCell(loc,{realm:'P',biome:0},0,25,false,utc),animals:[]});
const make=(id,n,x=0,y=0)=>({...animal(species[id],id+n,shift(loc,x,y),utc,.34+n*.06,0),herd:id,heading:0,alt:-2,energy:.8,depthReady:true});
function tick(c,n=1,terrain=ground){
 for(let i=0;i<n;i++)simulate([c],loc,utc,.1,terrain,shift(loc,100,0));
}
for(const id of Object.keys({...marine,...reefNames}))test(id+' · both LODs and oral articulation',()=>{
 const m=model(id),{joints}=m.rig;
 assert.equal(Buffer.from(m.texture.subarray(8,12)).toString(),'WEBP');
 assert(m.levels[1].indices.length<m.levels[0].indices.length);
 assert(joints.length<=bones&&joints.every((j,i)=>j.parent<i));
 const mouth=joints.findIndex(j=>['beak','mandible','tube','jaw','oral','stomach'].includes(j.name));
 assert(mouth>=0);
 const used=new Set();
 for(const {vertices,indices} of m.levels){
   assert(indices.every(i=>i<vertices.length/11)&&vertices.every(Number.isFinite));
   let found=false;
   for(let i=0;i<vertices.length;i+=11){
     const [a,b,w]=vertices.subarray(i+8,i+11);
     assert(a<joints.length&&b<joints.length&&w>=0&&w<=1);
     if(a===mouth&&w<1||b===mouth&&w>0)found=true;
     if(w<1)used.add(a);if(w>0)used.add(b);
   }
   assert(found);
 }
 assert.equal(used.size,joints.length);
 const run=openMouth=>{
   const a={...make(id,0),openMouth,speed:.33},out=new Float32Array(bones*12);
   for(let k=0;k<90;k++){
     a.turn=Math.sin(k*.1);pose(species[id],m.rig,a,k/60,out,0);
   }
   assert(out.every(Number.isFinite));
   if(id==='sea-nettle'){
     assert.equal(a.soft.strands.filter(Boolean).length,72);
     for(const [i,p] of a.soft.strands.entries()){
       if(!p||!joints[i].index)continue;
       const q=a.soft.strands[i-1],len=joints[i-1].z-joints[i].z;
       assert(Math.abs(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)-len)<1e-6);
     }
   }
   return out.slice(mouth*12,mouth*12+12);
 };
 assert.notDeepEqual(run(true),run(false));
});
test('orcas share a target and flank it, white sharks select independently',()=>{
 const c=fresh();
 for(const id of ['orca','great-white-shark']){
   const a=make(id,0,-5),b=make(id,1,5),d=make(id,2,1);
   const prey=make('yellowfin-tuna',0,-5,18),other=make('yellowfin-tuna',1,5,18);
   a.energy=.25;b.energy=.26;d.energy=.88;
   c.animals=[a,b,d,prey,other];tick(c);
   assert.equal(a.huntId,prey.id);
   if(id==='orca'){
     assert.equal(b.huntId,a.huntId);assert.equal(d.huntId,a.huntId);assert.notEqual(b.turn,d.turn);
   }else{
     assert.equal(b.huntId,other.id);assert.equal(d.huntId,null);
     assert.equal(groupSize(species[id],()=>.9,3),1);
   }
 }
});
test('walrus colony respects shore and draw limits, a hungry walrus dives rather than chasing fish',()=>{
 const c=fresh(),shore=p=>delta(loc,p).dy>18?ground():{water:false,h:.4,depth:0};
 haulout(c,loc,shore,utc,()=>.5);
 assert(c.animals.length>=100&&c.animals.every(a=>!shore(a).water));
 tick(c,2,shore);
 assert(c.animals.every(a=>a.action==='descanso en colonia'));
 const rows=c.animals.map(a=>({a,s:species.walrus,length:12}));
 assert.equal(visibleGroups(rows,false).length,128);
 assert.equal(visibleGroups(rows,true).length,44);
 const hungry=c.animals.find(a=>delta(loc,a).dy>10);
 c.animals=[hungry];hungry.energy=.26;
 tick(c,1,shore);
 assert.equal(hungry.action,'volver al agua');
 assert(hungry.energy<.26);
 tick(c,360,shore);assert(shore(hungry).water);
 const w=make('walrus',0);w.energy=.24;
 c.animals=[w,make('clownfish',1,2)];tick(c);
 assert.equal(w.action,'descenso');assert.equal(w.huntId,null);assert(w.alt< -2);
});
test('bottom, holdfast, free drift and regional habitats',()=>{
 const c=fresh();
 for(const id of ['sea-star','sea-nettle','seahorse','leafy-seadragon','clownfish']){
   const a=make(id,0);a.depthReady=false;c.animals=[a];tick(c,10);
   if(id==='sea-star')assert(a.alt< -24.8&&distance(a,loc)<.01);
   if(id==='sea-nettle')assert.equal(a.action,'deriva');
   if(id==='seahorse')assert.equal(a.action,'sujeción');
   if(id==='leafy-seadragon')assert.equal(a.action,'camuflaje');
   if(id==='clownfish')assert(distance(a,loc)<1);
 }
 assert(suitable(species['leafy-seadragon'],'coast','A',{lat:-35,lon:135}));
 assert(!suitable(species['leafy-seadragon'],'coast','S',{lat:-35,lon:-55}));
});

test('an established reef gains one local group once and empty saves stay empty',()=>{
 const p=cellAt(130,-14),env=()=>({realm:'A',biome:0});
 const c=seedCell(p,env(),0,25,false,utc);
 c.residents=1;c.marineSurvey=1;
 c.animals=[animal(species['clownfish'],'fish',p,utc,.4,0)];
 populate(c,p,env,ground,25,utc);
 const n=c.animals.length;
 assert(n>1&&c.animals.slice(1).every(a=>reefNames[a.kind]));
 populate(c,p,env,ground,25,utc);assert.equal(c.animals.length,n);
 c.animals=[];delete c.reefSurvey;
 populate(c,p,env,ground,25,utc);assert.equal(c.animals.length,0);
});
test('nearby jellies share drift, and a seahorse holds near the seabed',()=>{
 const c=fresh(),a=make('sea-nettle',0),b=make('sea-nettle',1),h=make('seahorse',0,5);
 h.depthReady=false;c.animals=[a,b,h];tick(c);
 assert.equal(a.flowX,b.flowX);assert.equal(a.flowY,b.flowY);
 assert(h.alt< -24&&h.action==='sujeción');
});
test('a predator cannot bite through several metres of water',()=>{
 const c=fresh(),a=make('cuttlefish',0),b=make('clownfish',0,.1);
 a.energy=.25;a.alt=-3;b.alt=-8;c.animals=[a,b];tick(c);
 assert.equal(a.huntId,b.id);assert(!a.biting);assert.equal(b.hp,1);
});
test('feeding tentacles extend and retract without breaking their hinges',()=>{
 for(const id of ['cuttlefish','longfin-squid']){
   const m=model(id),a=make(id,0),buf=new Float32Array(bones*12);
   const point=(i,j)=>[0,4,8].map(r=>{
     const p=12*i+r;
     return buf[p]*j.x+buf[p+1]*j.y+buf[p+2]*j.z+buf[p+3];
   });
   const dist=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));
   const lengths=[];
   for(let n=0;n<125;n++){
     a.biting=n>=45&&n<80;pose(species[id],m.rig,a,n/60,buf,0);
     let len=0;
     for(const [i,j] of m.rig.joints.entries()){
       if(j.name!=='club'||!j.index)continue;
       assert(dist(point(i,j),point(j.parent,j))<1e-5);
       len+=dist(point(i,j),point(j.parent,m.rig.joints[j.parent]));
     }
     lengths.push(len);
   }
   assert(lengths[49]>lengths[40]*2&&lengths[124]<lengths[49]*.6);
 }
});

// The grid is packed by material and joint. Check the actual deployed
// stream, including the lower detail geometry used in the world.
test('reef rigs have one connected rest mesh per LOD and stay within the block budget',()=>{
 for(const id in reefNames){
   const bytes=gunzipSync(readFileSync('web/fauna/models/'+id+'.bin'));
   const data=JSON.parse(bytes.subarray(8,8+bytes.readUInt32LE(4)));
   for(const boxes of data.boxes){
     assert(boxes.length<=500,id);
     const connected=new Set([boxes[0]]);
     // Allow for rounding the two half-extents to 1/10000 of the length.
     for(const a of connected)for(const b of boxes){
       if(connected.has(b))continue;
       if([0,1,2].every(k=>Math.abs(a[k]-b[k])<=(a[k+3]+b[k+3])/2+2))connected.add(b);
     }
     assert.equal(connected.size,boxes.length,id);
   }
 }
});
test('reef poses respond to motion, preserve inertia and freeze on pause without an animation clip',()=>{
 for(const id in reefNames){
   const {rig}=model(id),s=species[id];
   const sample=(speed,turn,flowX,hz,phase)=>{
     const a={...make(id,0),speed,turn,flowX,phase};
     const m=new Float32Array(bones*12);
     for(let i=0;i<hz;i++)pose(s,rig,a,0,m,0,1/hz);
     assert(m.every(Number.isFinite));
     const prev=m.slice(),t=a.soft.time;
     pose(s,rig,a,1000,m,0,0);
     assert.equal(a.soft.time,t);
     for(let i=0;i<m.length;i++)assert(Math.abs(m[i]-prev[i])<1e-5,id+' pause');
     a.speed=0;pose(s,rig,a,1000,m,0,1/120);
     if(speed>0)assert(a.soft.thrust>0,id);
     return {prev,angles:a.soft.angle};
   };
   const run=sample(s.size,.45,.4,60,1.5);
   const slow=sample(0,0,0,60,1.5);
   assert.notDeepEqual(run.prev,slow.prev,id);
   const other=sample(s.size,.45,.4,30,1.5);
   for(let i=0;i<run.angles.length;i++)
     assert(Math.abs(other.angles[i]-run.angles[i])<1e-6,id+' cadence');
 }
});
test('a change of current moves loose strands and leafy appendages without swimming',()=>{
 for(const id of ['sea-nettle','leafy-seadragon']){
   const {rig}=model(id);
   const run=flowX=>{
     const a={...make(id,0),speed:0,flowX,flowY:0};
     const m=new Float32Array(bones*12);
     for(let i=0;i<60;i++)pose(species[id],rig,a,0,m,0,1/60);
     return m;
   };
   assert.notDeepEqual(run(1),run(-1));
 }
});
