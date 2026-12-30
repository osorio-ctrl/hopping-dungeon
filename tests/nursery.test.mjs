import test from 'node:test';
import assert from 'node:assert/strict';
import {animal,simulate,day,cellAt,seedCell,delta,shift} from '../web/fauna/ecology.js';
import {approachSite,flocks} from '../web/fauna/airspace.js';
import {beach,growth,adultScale,wave} from '../web/fauna/nursery.js';
import {catalog,species} from '../web/fauna/species.js';
import {landscape} from '../web/magic/field.js';

const time=Date.UTC(2026,1,1),p=cellAt(105,-10);
const land=()=>({h:1,water:false,depth:0}),sea=()=>({h:0,depth:4,water:true});
const coast=q=>delta(p,q).dx>=0?sea():land();
const spawn=(kind,id='a',q=p)=>animal(species[kind],id,q,time,.51,0);
function cell(...animals){
 const c=seedCell(p,{biome:0,realm:'X'},1,0,false,time);
 c.animals=animals;return c;
}
function step(c,g,t=time){
 simulate([c],p,t,.1,g,shift(p,100,0));
}

test('all crab species cross the shoreline in both directions and stay on the bed',()=>{
 for(const s of catalog.filter(s=>s.body==='crab')){
   const a=spawn(s.id,'crab',shift(p,-.12,0)),c=cell(a);
   Object.assign(a,{z:1,heading:Math.PI/2,alt:0,panic:8,escape:Math.PI/2});
   for(let i=0;i<25;i++)step(c,coast);
   assert(coast(a).water&&a.alt===-4&&!a.dry,s.id);
   a.heading=a.escape=-Math.PI/2;a.panic=10;
   for(let i=0;i<42;i++)step(c,coast);
   assert(!coast(a).water&&a.alt===0&&a.dry,s.id);
 }
});
test('burrows conserve soil, expose a lower floor and restore both media',()=>{
 for(const wet of [false,true]){
   const field=landscape(),d=field.dens,a=spawn('mud-crab');
   let hole=false,roof=false;
   for(let i=0;i<260;i++){
     d.tick([a],p,0,.1,wet?sea:land);
     if(!a.den)continue;
     assert.equal(structuredClone(a).den,undefined);
     const n=a.den;
     const height=wet?d.delta(a,true):field.delta(a);
     assert.equal(d.delta(a,!wet),0);
     assert.equal(n.heights.reduce((v,t)=>v+Math.max(t,0),0),25*n.layers);
     if(n.layers===4&&!n.fill){assert(height<0);hole=true}
     if(n.covered){assert(height>0);roof=true}
   }
   assert(hole&&roof&&!a.den);
   assert.equal(field.delta(a),0);assert.equal(field.edits.length,0);
 }
});
test('tree and flower approaches settle on a real voxel and release on removal',()=>{
 for(const kind of ['woodpecker','sparrow','bee-hummer']){
   const a=spawn(kind),s=species[kind],b=[0,0,.45,.1,.1,.1];
   const tree={...shift(p,0,7),height:4,z:1,radius:.16,tree:true,id:'tree',canopy:b,flower:b};
   Object.assign(a,{heading:0,alt:2,z:1,airTime:17});
   for(let i=0;i<140;i++){
     const v=approachSite(a,s,land(),.1,()=>[tree],'explorar');
     if(!v)break;
     Object.assign(a,shift(a,...v));
     if(a.speed===0)break;
   }
   assert.equal(a.action,kind==='sparrow'?'posado en la copa':kind==='woodpecker'?'tamborileo':'libando');
   assert(a.alt>0&&a.speed===0);
   for(let i=0;i<10;i++)approachSite(a,s,land(),.1,()=>[],'explorar');
   assert(!a.site&&!a.perched);
 }
});
test('gull slots form two symmetric arms behind a moving leader',()=>{
 const rows=Array.from({length:7},(_,i)=>({a:{...spawn('kelp-gull','g'+i),heading:0,herd:'coast'}}));
 const orders=flocks(rows);
 assert.equal(orders.size,6);
 const angles=rows.slice(1).map(r=>orders.get(r.a).heading);
 for(let i=0;i<6;i+=2)assert(angles[i]>0&&angles[i]===-angles[i+1]);
});
test('eggs stay on the nest, hatch with parent IDs and grow toward stable individual sizes',()=>{
 const a=spawn('sparrow'),b=spawn('sparrow','b',shift(p,.8,0)),c=cell(a,b);
 Object.assign(a,{z:1,alt:0,dry:true,due:time+day,mate:b.id});
 step(c,land);
 assert(c.nests[0].eggs>0&&a.action==='incubar');
 step(c,land,time+day+1);
 const child=c.animals[2];
 assert(child.mother===a.id&&child.father===b.id);
 assert.equal(c.nests[0].eggs,0);
 for(const s of catalog){
   const q={...child,kind:s.id};
   assert(growth(q,q.born)<growth(q,q.born+10*day));
   assert.equal(growth(q,q.born+2500*day),growth(structuredClone(q),q.born+2600*day));
 }
 assert.notEqual(adultScale(a),adultScale(b));
});
test('turtle nests queue over a thousand hatchlings, respecting the active budget',()=>{
 const c=cell();beach(c,shift(p,-8,0),shift(p,8,0),coast,time);
 assert(c.rookery.nests.reduce((n,x)=>n+x.eggs,0)>1000);
 assert.equal(wave(c,p,time,5,animal,3),3);
 assert(c.animals.every(a=>a.dry&&!coast(a).water));
 for(let i=0;i<145;i++)step(c,coast);
 assert(c.animals.some(a=>a.hatch?.swam>0));
 assert(c.animals.filter(a=>a.hatch).length<=64);
});
test('crabs, gulls and predatory sharks intercept hatchlings only in reach',()=>{
 for(const id of ['mud-crab','kelp-gull','hammerhead-shark']){
   const wet=id.includes('shark'),a=spawn(id),b=spawn('green-turtle','b');
   Object.assign(a,{z:wet?0:1,alt:wet?-.16:0,energy:.4});
   Object.assign(b,{hatch:{entry:shift(p,3,0),heading:1.57,time:0},dry:!wet,z:a.z,alt:a.alt});
   step(cell(a,b),wet?sea:land);
   assert(b.dead,id);
 }
});
