import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadDorsal} from '../web/leviatham/dorsal.js';
import {build} from '../web/leviatham/geometry.js';

const model=build(await loadDorsal(async path=>new Blob([await readFile('web/'+path)]).stream()));
import {streetMap,passenger} from '../web/leviatham/footing.js';
import {X,Z,front,N,neighbour,H} from '../web/leviatham/homes.js';
const {sample,damage,homes}=streetMap(model);
const map=model.city.blocks;

import {scars} from '../web/leviatham/scars.js';
import {cityDamage} from '../web/leviatham/damage.js';
import {locomotion} from '../web/mage/motion.js';
import {strideOnDeck} from '../web/leviatham/footing.js';
import {balls} from './fixtures/elemental/book.js';

test('Every address has a plan and its ground-floor routes clear the player',()=>{
 let furnished=0;
 for(const p of homes.plots.slice(1)){
   const plan=homes.plan(p,0);
   assert.equal(plan.cells.size,p.cells.length);
   for(const [i,f] of plan.cells){
     if(f.kind!=='aisle')furnished++;
     if(map.stairs.has(i))assert.equal(f.kind,'aisle');
     assert(Number.isFinite(sample(X(i),Z(i),p.base,.48).height));
     for(const d of [1,N]){
       const k=neighbour(i,d);
       if(!plan.cells.has(k)||plan.wall(i,k)===2||map.stairs.has(i)||map.stairs.has(k))continue;
       for(let m=1;m<5;m++)assert(Number.isFinite(sample(X(i)+m*(d===1),Z(i)+m*(d===N),p.base,.46).height));
     }
   }
 }
 assert(furnished>10000);
});
test('A breach through a partition changes collision, persists, and does not affect the next storey',()=>{
 const p=homes.plots[3332],plan=homes.plan(p,0);
 const i=p.cells.find(i=>plan.cells.has(i+1)&&plan.wall(i,i+1)===2);
 const x=X(i)+2.5,z=Z(i),y=p.base;
 assert.equal(sample(x,z,y).height,Infinity);
 assert(damage.breakAt(x,y+2,z,2.65));
 assert(damage.bits.length>0);
 assert(Number.isFinite(sample(x,z,y).height));
 assert(!damage.contact(x,y+2,z));
 assert(!damage.missing(x,y+H+2,z));
 for(let i=0;i<85;i++)damage.step(.1);
 assert.equal(damage.bits.length,0);
 assert(damage.missing(x,y+2,z));
});
test('Breaking a supporting floor initiates a fall and retains the lower slab',()=>{
 const p=homes.plots[3333],q={...front(p),y:p.base+H},body=locomotion();
 assert(damage.breakAt(q.x,q.y-.12,q.z,1.35));
 const tick=()=>strideOnDeck({sample},q,body,{strength:0,direction:0},.04);
 tick();assert(body.lift>7&&q.y===p.base);
 for(let i=0;i<55;i++)tick();
 assert.equal(body.lift,0);assert.equal(q.y,p.base);
});
test('Rock extraction uses the bridge material and an upward cast is not grounded',()=>{
 const q=passenger(),mine=damage.quarry(q,0,1.2);
 assert(mine&&Number.isInteger(mine.color));
 assert(damage.missing(mine.x,mine.y,mine.z));
 const city=cityDamage({city:{pavement:()=>1110}},new Map());
 city.launch({mine,spell:balls[2],dir:0,pitch:.8,area:1,level:1,radius:2},q,0);
 city.step(.3,q);
 assert(city.shots[0].y>q.y+6);assert.equal(city.shots[0].color,mine.color);
 assert.equal(city.version,0);
});
test('Light fragments float while dense fragments sink, then both expire',()=>{
 const city=cityDamage({city:{pavement:()=>1097}},{});
 for(const light of [true,false])city.bits.push({x:4300,y:1109.5,z:1,u:0,v:0,w:0,size:.28,angle:0,life:5,light});
 for(let i=0;i<90;i++)city.step(.03);
 assert(Math.abs(city.bits[0].y-1110)<.24);
 assert(city.bits[1].y<1108);
 for(let i=0;i<90;i++)city.step(.03);
 assert(!city.bits.length);
});
test('Damage survives reload across negative coordinates, half metres and hash collisions',()=>{
 const db={setItem(k,v){this[k]=v},getItem(k){return this[k]}};
 const a=scars(db);
 for(let i=0;i<47;i++)a.carve(3300+40*i,1120+i,-1200+32*i,2.7);
 const b=scars(db);
 assert.equal(b.version,47);
 let bytes;
 b.sync({Texture:class{constructor({source}){bytes=source.arrayBufferView}},Sampler:{}},{});
 function gpu(x,y,z){
   const key=((Math.floor(x/4)+400)*1024+Math.floor(z/4)+512)*1024+Math.floor(y/4)+128;
   const mask=bytes.length/128-1,view=new DataView(bytes.buffer);
   for(let n=Math.imul(key^(key>>>16),0x45d9f3b)&mask,j=0;j<16;j++,n=(n+1)&mask){
     if(view.getUint32(n*128,true)===key)
       return !!(bytes[n*128+4+(Math.floor(x*2)&7)+(Math.floor(z*2)&7)*8]&1<<(Math.floor(y*2)&7));
   }
   return false;
 }
 for(let i=0;i<47;i++)for(let k=-4;k<=4;k+=.25){
   const q=[3300+40*i+k,1120+i+k/3,-1200+32*i-k*.5];
   assert.equal(a.missing(...q),b.missing(...q));
   assert.equal(gpu(...q),b.missing(...q));
 }
});
test('Destroying a solid fixture removes its walkable top without deleting the whole room',()=>{
 const p=homes.plots[3334],plan=homes.plan(p,0);
 for(const [i,f] of plan.cells){
   if(f.kind==='aisle')continue;
   const x=X(i)+(Math.abs(f.d)===1?Math.sign(f.d)*1.9:0);
   const z=Z(i)+(Math.abs(f.d)===N?Math.sign(f.d)*1.9:0);
   const top=sample(x,z,p.base).height;
   if(!Number.isFinite(top)||top<=p.base||top>=p.base+H)continue;
   const hit=damage.contact(x,p.base+1,z,.35);
   if(!hit)continue;
   assert(damage.breakAt(x,p.base+1,z,3,hit));
   const after=sample(x,z,p.base).height;
   assert.ok(Number.isFinite(after)&&after<top);
   assert(!damage.contact(x,p.base+1,z,.35));
   assert(!damage.missing(x,p.base+H,z));return;
 }
 assert.fail('no solid furniture found');
});
test('A direct hit follows a floating vehicle and leaves the street untouched',()=>{
 const car={state:'float',spec:{w:2,h:3,l:5},pos:[12,30,6],up:[0,1,0],forward:[1,0,0],paint:[0xfa6700]};
 const city=cityDamage({city:{pavement:()=>1097},traffic:{cars:[car]}},{});
 city.setPosition((x,y,z)=>[x-4100,y-1080,z]);
 assert(city.breakAt(4112,1111,6,2));
 assert(car.destroyed);assert.equal(city.version,0);
 assert.equal(city.bits[0].color,car.paint[0]);
});
