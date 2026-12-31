import test from 'node:test';
import assert from 'node:assert/strict';
import {carrots} from '../web/mage/carrots.js';
import {point,offset} from '../web/magic/coordinates.js';
import {socket,surface} from '../web/mage/taproot.js';
import {cable} from '../web/mage/line.js';

function slope(rate){
 const at={lon:4,lat:6},ground=(lon,lat)=>100-offset(at,{lon,lat})[0]*.28;
 let trees=0,grass=0;
 const c=carrots(ground,()=>false,{grassStrike(){grass++}},{dust(){}},{knockDown(){trees++}});
 const a={...at,angle:0,tilt:1.4,roll:0,out:1,vx:0,vy:0,vz:0,pitchRate:0,yawRate:0,z:103.3,dust:0};
 c.roots.set('test',a);
 const p=socket(a,[0,0,-6]);
 const state={...p,body:{lift:0},walkZ:surface(a,p)};
 const h=state.walkZ;
 let paths=0;
 for(let i=0;i<3*rate;i++){
   c.step(state,1/rate);paths+=c.paths.length;
 }
 assert.ok(paths>0&&trees>0&&grass>0);
 assert.ok(Math.abs(a.roll)>1&&a.z<103&&state.walkZ<h);
 assert.ok(Math.abs(offset(state,a)[0])<.2);
 assert.equal(state.walkZ,c.top(state,ground(state.lon,state.lat)));
 return offset(at,a)[0];
}
test('a rolling root carries a rider downhill, bends grass and reaches trunk collisions',()=>{
 const d=slope(60);
 assert.ok(d>5&&Math.abs(slope(30)-slope(120))<.5);
});
test('removing solid cells opens holes through the same rotating surface and releases the anchor',()=>{
 const a={lon:0,lat:0,z:50,angle:.6,tilt:1.4,roll:-.42,out:1,key:'test'};
 const c=carrots(()=>40,()=>false);
 c.roots.set(a.key,a);
 const p=socket(a,[0,0,-5]);
 const anchor=c.anchor(p);
 assert.equal(anchor.carrot,a);
 a.roll+=.5;
 const at=anchor.point();
 assert.ok(c.damage(at,1.8));
 assert.equal(c.hit(at),undefined);assert.equal(anchor.point(),undefined);
 assert.equal(c.hit(socket(a,[0,0,-10])),a);
 assert.ok(c.damage(socket(a,[0,0,-10]),24));assert.ok(a.eaten);
 assert.equal(c.food(a),undefined);
});
test('cable deflection follows mass and releases gradually at 30, 60 and 120 Hz',()=>{
 function trial(rate,mass){
   const rope=cable(30),z=[];
   for(let i=0;i<rate*7;i++){
     rope.update([0,0,10],[30,0,10],1/rate,i>0&&i<4*rate?.5:-1,0,{mass});
     z.push(rope.sample(.5)[2]);
   }
   assert.ok(z[1]<z[0]&&z[1]>z[0]-.01);
   assert.ok(Math.abs(z.at(-1)-z[0])<.05);
   return z[0]-Math.min(...z);
 }
 const d=trial(60,67);
 assert.ok(Math.abs(trial(30,67)-trial(120,67))<.02);
 assert.ok(trial(60,45)<d&&trial(60,95)>d);
});
