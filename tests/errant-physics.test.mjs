import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advance,locomotion} from '../web/mage/motion.js';
import {knockdown} from '../web/mage/impact.js';
import {pose} from '../web/mage/procedural.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';
import {offset} from '../web/magic/coordinates.js';
import {timber,attachCanopy,advanceWood} from '../web/flora/timber.js';

const origin={lon:0,lat:0,range:10},north=p=>offset(origin,p)[1];
const bytes=errantGlb(new Uint8Array(readFileSync('web/mage/maga.glb')));
const level=()=>({terrain:true,height:0});
const wall=(height,width=20)=>(lon,lat)=>{
  const y=north({lon,lat});
  return {terrain:true,height:y>=.5&&y<.5+width?height:0};
};

test('reach for the lip, anchor both palms, transfer weight and stand up at different frame rates',()=>{
 for(const fps of [20,60,120]){
   const p={...origin},b=locomotion(),rig=decode(bytes),step=pose(null,null,rig);
   let reaching=false,gripped=false;
   for(let i=0;i<fps*2.4;i++){
     advance(b,p,{direction:0,strength:1,jump:i===0},1/fps,wall(3.75));
     reaching||=!!b.reach;
     const result=step(b.action,0,1/fps,p,Math.PI/2,b.lift,()=>0,{},null,b);
     if(b.ledge&&b.ledge.age>.19&&b.ledge.progress<.5){
       gripped=true;
       for(const hand of [14,26]){
         const [,forward,up]=result.joints[hand];
         assert.ok(Math.abs(b.lift+up-3.75)<.06);
         assert.ok(Math.abs(north(p)+forward-.555)<.06);
       }
     }
     assert.ok(rig.palette().every(Number.isFinite));
   }
   assert.ok(reaching&&gripped&&north(p)>1&&!b.ledge&&!b.lift);
 }
});
test('catch and pull up after horizontal speed drops to zero without a second jump',()=>{
 const p={...origin},b=locomotion(),sample=wall(2.5);
 let caught=false;
 for(let i=0;i<160;i++){
   advance(b,p,{direction:0,strength:i<20?1:0,jump:i===0},1/60,sample);
   if(i>=20&&b.ledge?.progress>0)caught=true;
 }
 assert.ok(caught&&!b.ledge&&north(p)>.75);
});
test('approach alone starts a direct grip or a measured jump, even on an oblique edge',()=>{
 for(const fps of [15,30,60,120])for(const height of [2.25,3.6,4.55])for(const slope of [-1,0,.6]){
   const p={...origin},b=locomotion();
   const sample=(lon,lat)=>{
     const [x,y]=offset(origin,{lon,lat});
     return {terrain:true,height:y+slope*x>=.5?height:0};
   };
   let hands=false,jumped=false,approach=true;
   for(let i=0;i<fps*2.5;i++){
     advance(b,p,{strength:+approach,direction:approach?0:Math.PI},1/fps,sample);
     if(b.vy>0)jumped=true;
     if(b.ledge)hands=true;
     if(hands||jumped)approach=false;
   }
   assert.equal(jumped,height>2.61);
   assert.ok(hands&&!b.ledge&&!b.lift&&sample(p.lon,p.lat).height===height);
 }
});
test('no assisted launch without a safe landing, two hands and space for the head',()=>{
 for(const obstacle of ['thin','roof','hand','wet','high','bed']){
   const p={...origin},b=locomotion();
   b.onBed=obstacle==='bed';
   const sample=(lon,lat)=>{
     const y=north({lon,lat});
     if(y<.5||obstacle==='thin'&&y>.73)return level();
     return {height:obstacle==='high'?5:3.6,terrain:true,water:obstacle==='wet',
       ceiling:obstacle==='roof'?5.7:Infinity};
   };
   for(let i=0;i<90;i++){
     advance(b,p,{direction:0,strength:1,canGrip:obstacle!=='hand'},1/60,sample);
     assert.ok(!b.ledge&&!b.vy&&!b.lift);
   }
 }
});
test('a narrow lip allows a hang but never a top-out, loss of grip and manual release both drop the body',()=>{
 for(const release of ['dodge','lost','broken']){
   const p={...origin},b=locomotion(),ledge=wall(3.6,.22);
   for(let i=0;i<105;i++)advance(b,p,{direction:0,strength:1,jump:i===0},1/60,ledge);
   assert.equal(b.ledge.progress,0);
   for(let i=0;i<90;i++)advance(b,p,{direction:0,strength:0,dodge:i===0&&release==='dodge',canGrip:release!=='lost'},1/60,release==='broken'?level:ledge);
   assert.ok(!b.ledge&&north(p)<.5&&!b.lift);
 }
});
test('cannot catch a wall beyond the combined jump and arm reach',()=>{
 const p={...origin},b=locomotion();
 for(let i=0;i<90;i++){
   advance(b,p,{direction:0,strength:1,jump:i===0},1/60,wall(5));
   assert.ok(!b.ledge);
 }
 assert.equal(b.lift,0);
});
test('only a severe impulse or a long dry fall causes a short ragdoll with a finite recovery',()=>{
 for(const mode of ['fall','hit','dive','step']){
   const p={...origin},b=locomotion(),rig=decode(bytes),step=pose(null,null,rig);
   assert.equal(knockdown(b,[4,1,2]),false);
   if(mode==='hit')assert.ok(knockdown(b,[14,0,5]));
   else b.lift=mode==='step'?2:12;
   let lean=0,water=false;
   for(let i=0;i<210;i++){
     advance(b,p,{direction:0,strength:0},1/60,()=>({height:0,water:mode==='dive'}));
     if(b.ragdoll){
       lean=Math.max(lean,b.ragdoll.lean);
       assert.ok(b.ragdoll.lean>=0&&b.ragdoll.lean<=Math.PI/2);
       assert.equal(b.ragdoll.spin,undefined);
       step(b.action,0,1/60,p,0,b.lift,()=>0,{},null,b);
       assert.equal(Object.keys(b.ragdoll.links).length,4);
       assert.ok(rig.palette().every(Number.isFinite));
     }
     water||=b.swimming;
   }
   assert.equal(lean>1,mode==='fall'||mode==='hit');
   assert.equal(water,mode==='dive');
   if(mode==='hit')assert.ok(offset(origin,p)[0]>2);
   assert.ok(!b.ragdoll&&!b.lift);
 }
});
test('game and inspector generate airborne and aquatic poses without sampling authored action tracks',()=>{
 const rig=decode(bytes),step=pose(null,null,rig);
 for(const name of ['Jump','Fall','Swim'])delete rig.clips[name];
 for(const action of ['Jump','Fall','Swim']){
   step(action,.3,.02,origin,0,0,()=>0,{});
   assert.ok(rig.palette().every(Number.isFinite));
 }
 const heights=[];
 for(const [depth,sink,speed] of [[0,0,0],[0,0,3],[6,0,0],[6,4,1],[6,-4,1]]){
   let j;
   for(let i=0;i<85;i++)j=step('Swim',0,1/60,origin,0,0,()=>0,{},null,
     {swimming:true,action:'Swim',speed,depth,sink}).joints;
   assert.ok(rig.palette().every(Number.isFinite));
   heights.push(j[4][2]-j[1][2]);
 }
 assert.ok(heights[0]>heights[1]&&heights[0]>heights[2]);
 assert.ok(heights[3]<0&&heights[4]>heights[2]);
});
test('fragile canopies slow the impact slightly and cannot hold the log above the ground',()=>{
 for(const fps of [30,60,120]){
   const make=()=>timber({radius:.28,height:10,z:0},0,[7,0,0]);
   const leafy=make(),bare=make();
   attachCanopy(leafy,[[0,0,.75,.6,.52,.36,1],[0,0,.9,.45,.45,.25,1]],10);
   let peak=0,difference=0,contacts=0;
   for(let i=0;i<fps*6;i++){
     contacts+=Number(advanceWood(leafy,1/fps,()=>0));
     advanceWood(bare,1/fps,()=>0);
     peak=Math.max(peak,leafy.crown.compression);
     difference=Math.max(difference,Math.abs(leafy.b[2]-bare.b[2]));
     assert.ok(Math.abs(Math.hypot(...leafy.a.map((v,k)=>v-leafy.b[k]))-leafy.length)<1e-5);
   }
   assert.equal(contacts,1);
   assert.ok(peak>0&&leafy.crown.compression<peak&&difference<.24);
   assert.ok(leafy.impactSpeed<bare.impactSpeed&&leafy.impactSpeed>bare.impactSpeed*.75);
   assert.ok(leafy.still>.65&&Math.abs(leafy.b[2]-leafy.r)<.01);
 }
});
