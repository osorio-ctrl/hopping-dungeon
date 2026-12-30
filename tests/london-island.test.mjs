import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cityDamage} from '../web/leviatham/damage.js';
import {district,passenger} from '../web/london/island.js';
import {strideOnDeck} from '../web/leviatham/footing.js';
import {locomotion} from '../web/mage/motion.js';

// Exercise the separate London generator on a level chart without installing it on the live whale.
const model={city:{}};
const damage=cityDamage(model);
const geometry={
 group(){},
 oriented(p,x,y,z,c){damage.addBlock([...p,...x,...y,...z,(c>>16)/255,((c>>8)&255)/255,(c&255)/255],0)}
};
Object.assign(model.city,district(geometry,{ground:()=>1110},{floor:()=>1110}));
const map={...model.city,damage,sample:(x,z,y)=>model.city.sample(x,z,y,damage)};
const {sample,directory:d}=map,S=d.scale;
function walk(x,z,a,b,y){
 const n=Math.ceil(Math.hypot(a-x,b-z)/.125);
 for(let k=0;k<=n;k++){
   const u=x+(a-x)*k/n,v=z+(b-z)*k/n;
   const q=sample(u,v,y);
   if(!Number.isFinite(q.height)||Math.abs(q.height-y)>.55||q.ceiling-Math.max(y,q.height)<3.52)
     throw Error(JSON.stringify({u,v,y,q,x,z,a,b}));
   y=q.height;
 }
 return y;
}
test('independent London retains both bridges, all addresses and four squares',()=>{
 assert.equal(d.plots.length-1,93);
 assert.equal(model.city.stats.bridges,2);
 assert.equal(model.city.stats.squares,4);
 for(const o of d.stops)assert.ok(Number.isFinite(o.y)&&sample(o.x,o.z,o.y).ceiling-o.y>3.52,o.name);
});
test('every inhabited address on both banks fits the actual avatar on all floors',()=>{
 for(const p of d.plots.slice(1)){
   let x=p.x,z=p.z-p.s*.74*S,y=p.base;
   const to=(a,b)=>{
     const x1=p.x+a*S,z1=p.z+p.s*b*S;
     y=walk(x,z,x1,z1,y);x=x1;z=z1;
   };
   to(0,1.2);to(3.94,1.2);
   for(let j=1;j<p.L;j++){
     to(3.94,7.99);to(2.14,7.99);to(2.14,3.52);to(-1.72,3.52);
     to(-1.72,5.67);to(-1.72,3.52);to(.36,3.52);to(.36,7.35);
     assert.ok(Math.abs(y-p.base-j*3.42*S)<.02);
     to(.36,3.52);to(2.14,3.52);to(2.14,1.2);to(3.94,1.2);
   }
 }
});
test('continuous walking circuit over both bridges and all four squares',()=>{
 const p=passenger();
 assert.ok(Math.abs(sample(p.x,p.z,p.y).height-p.y)<.01);
 let y=walk(p.x,p.z,p.x,-660,p.y);
 y=walk(p.x,-660,3800,-660,y);
 y=walk(3800,-660,3800,280,y);
 y=walk(3800,280,4670,280,y);
 y=walk(4670,280,4670,-660,y);
 walk(4670,-660,p.x,-660,y);
 for(const o of d.stops.slice(4))walk(o.x,o.z,o.x,280,o.y);
});
test('walking uses the real movement solver',()=>{
 const q=passenger(),body=locomotion(),x=q.x;
 for(let i=0;i<60;i++)strideOnDeck(map,q,body,{strength:1,direction:Math.PI/2},1/60);
 assert.ok(q.x>x+2);
});
test('rear gates connect to both parks',()=>{
 for(const o of d.stops.slice(4)){
   const s=Math.sign(o.z-280),a=280+s*21.6*S,b=280+s*37.3*S;
   const y=walk(o.x,a,o.x,b,o.y);
   walk(o.x,b,o.x,a,y);
 }
});
test('damage clears the new furniture collision without removing its upstairs neighbour',()=>{
 const p=d.plots[1],x=p.x-3.992*S,z=p.z+p.s*1.57*S,y=p.base+3.42*S;
 const hit=map.damage.contact(x,y+.7,z,.21,false);
 assert.ok(hit);
 assert.ok(sample(x,z,y).ceiling<y+2);
 assert.ok(map.damage.breakAt(x,y+.7,z,2,hit));
 assert.ok(sample(x,z,y).ceiling>y+3.52);
 assert.ok(!map.damage.missing(x,y+3.42*S,z));
});
