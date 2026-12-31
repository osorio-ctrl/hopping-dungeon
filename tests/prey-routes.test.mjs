import test from 'node:test';
import assert from 'node:assert/strict';
import {delta,shift,distance} from '../web/fauna/ecology.js';
import {territory,seedNext,regions,step,bodyBase,size} from '../web/moth/range.js';
import {plan,followRoute} from '../web/moth/routes.js';
import {habitatAt,restoreHerd} from '../web/moth/habitat.js';
import {flightStep,scoutWater} from '../web/mage/giyerno.js';
import {demoFlight} from '../web/mage/giyerno-viewer.js';
const origin={lon:0,lat:0};
const dry=()=>({h:16,wet:false,top:16});
const sea=()=>({h:0,wet:true,depth:180,top:0});
function setup(rabbit){
 const c=territory(regions(origin)[0]);
 for(let i=0;i<132&&c.animals.length<2;i++)seedNext(c,origin,dry,()=>true,c.animals);
 const a=c.animals.find(a=>a.rabbit===rabbit);
 Object.assign(a,origin,{genes:1,course:0,heading:0,hunger:.1,fatigue:.1,refuge:{...origin},mealIn:500});
 c.animals=[a];
 const ctx={cache:new WeakMap(),land:dry,food:()=>true,utc:Date.UTC(2026,5,20,12),others:c.animals};
 return {a,c,ctx};
}
test('Offshore chart overrides a coarse triangle, lake overrides a dry atlas and old offshore spawns are cleared',()=>{
 const data=new Uint8Array(4*3600*1800);
 const water=p=>habitatAt(data,p,65,false);
 const c=territory(regions(origin)[0]);
 for(let i=0;i<132;i++)seedNext(c,origin,water,()=>true,c.animals);
 assert.equal(c.animals.length,0);
 c.animals=[{...origin,rabbit:true},{...origin,rabbit:false}];
 restoreHerd(c,water);
 assert.equal(c.animals.length,1);assert.equal(c.animals[0].rabbit,false);
 assert.equal(c.attempt,0);
 assert.ok(habitatAt(null,origin,50,true).wet);
});
test('Rabbit runs at half normal scout speed, jumps about 210 m, and lands',()=>{
 const {a,c,ctx}=setup(true);let peak=0,max=0,landed=false;
 const scout=demoFlight('hover');
 for(let i=0;i<800;i++){
   step(c,a,ctx,.04);flightStep(scout,.04,{y:1},()=>0);
   peak=Math.max(peak,bodyBase(a)-a.z);max=Math.max(max,a.speed);
   if(peak>190&&!a.leap)landed=true;
 }
 assert.ok(Math.abs(max-scout.speed/2)<.1);
 assert.ok(landed&&peak>209&&peak<=210);
 assert.equal(30*size(a),150);
});
test('The rabbit takes the dry way around a lake while a flying moth can cross',()=>{
 for(const rabbit of [true,false]){
   const {a,ctx}=setup(rabbit),v={};
   const target=shift(a,0,1500);
   ctx.land=p=>{
     const {dx,dy}=delta(origin,p);
     return Math.abs(dx)<275&&dy>400&&dy<860?sea():dry();
   };
   plan(a,ctx,v,target,175);
   for(let i=0;i<80&&v.search;i++)followRoute(a,ctx,v,175);
   assert.ok(v.path.length>0&&distance(v.path.at(-1),target)<200);
   assert.equal(v.path.some(p=>ctx.land(p).wet),!rabbit);
 }
});
test('Foraging and return to a fixed shelter work for both species',()=>{
 for(const rabbit of [true,false]){
   const {a,c,ctx}=setup(rabbit);
   a.hunger=.78;
   ctx.food=p=>delta(origin,p).dy>300;
   let ate=false,rest=false;
   for(let i=0;i<4000;i++){
     step(c,a,ctx,.04);
     if(!ate&&a.mode===(rabbit?'graze':'nectar')&&a.hunger<.15){
       ate=true;a.fatigue=rabbit?.87:.75;
     }
     if(ate&&a.mode==='sleep'&&a.air<.05){rest=true;break}
   }
   assert.ok(ate&&rest,JSON.stringify([rabbit,a.mode,a.intent,delta(a,origin),a.fatigue]));
   assert.ok(distance(origin,a)<220);
   assert.deepEqual(a.refuge,origin);
 }
});
test('Flooded rabbit and moth sink to a bounded depth without phantom surface support',()=>{
 for(const rabbit of [true,false]){
   const {a,c,ctx}=setup(rabbit);
   ctx.land=sea;a.z=rabbit?0:13*size(a);a.air=0;
   for(let i=0;i<400;i++)step(c,a,ctx,.04);
   assert.ok(a.z<0&&a.z>=-180&&a.swimming);
   assert.ok(ctx.cache.get(a).s.grid[40]<0);
   ctx.land=dry;
   for(let i=0;i<500;i++)step(c,a,ctx,.04);
   assert.ok(!a.swimming&&a.z>0);
 }
});
test('Giyerno can enter, sink, stop at the seabed and climb out of lakes or ocean',()=>{
 for(const lake of [true,false]){
   const h=lake?57:0,a={...demoFlight('hover'),altitude:h+2};
   const water=(lon,lat,z)=>scoutWater({waterDepth:()=>14},()=>lake,lon,lat,z);
   const go=(n,input)=>{for(let i=0;i<n;i++)flightStep(a,.02,input,()=>h,null,water)};
   go(25,{dive:true});
   assert.ok(a.submerged&&!a.walking);
   const z=a.altitude;go(25,{});assert.ok(a.altitude<z);
   go(200,{land:true});assert.ok(a.altitude>h-14&&a.altitude<h-13);
   go(130,{rise:true});assert.ok(!a.submerged&&a.altitude>h);
 }
});
test('Flooded giants can swim back and step onto a dry shoreline',()=>{
 for(const rabbit of [true,false]){
   const {a,c,ctx}=setup(rabbit);
   ctx.land=p=>delta(origin,p).dy>65?dry():sea();
   a.z=rabbit?0:13*size(a);a.air=0;
   a.refuge=shift(a,0,340);
   let wentUnder=false;
   for(let i=0;i<1200;i++){
     step(c,a,ctx,.04);
     if(a.z<0)wentUnder=true;
     if(wentUnder&&!a.swimming)break;
   }
   assert.ok(wentUnder&&!a.swimming&&!ctx.land(a).wet);
 }
});
test('Night return follows the detour to the actual shelter without walking on water',()=>{
 const {a,c,ctx}=setup(true);
 a.refuge=shift(origin,0,1500);
 ctx.utc=Date.UTC(2026,5,20,1);
 ctx.land=p=>{
   const {dx,dy}=delta(origin,p);
   return Math.abs(dx)<275&&dy>400&&dy<860?sea():dry();
 };
 for(let i=0;i<4500&&a.mode!=='sleep';i++){
   ctx.budget=3;
   step(c,a,ctx,.04);
   assert.ok(!ctx.land(a).wet);
 }
 assert.equal(a.mode,'sleep');assert.ok(distance(a,a.refuge)<175);
});
