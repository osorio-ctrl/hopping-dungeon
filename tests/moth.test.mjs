import test from 'node:test';
import assert from 'node:assert/strict';
import {length} from '../web/leviatham/motion.js';
import {buildMoth,moth,varieties,boxes,dressLeg} from '../web/moth/model.js';
import {legs,castBoxes,terrain,traverse,minus,norm,plus,rotate} from '../web/moth/steps.js';

test('Six different wing maps, four wings and the whale span in metres',()=>{
 const maps=new Set();
 for(let k=0;k<varieties.length;k++){
   const data=buildMoth(k);
   assert.ok(data.every(Number.isFinite));
   let left=0,right=0,hairs=0;
   const map=[],wings=new Set();
   for(let i=0;i<data.length;i+=16){
     const id=data[i+15];
     if(id===3||id===7)hairs++;
     if(id!==1&&id!==2)continue;
     const x=data[i],w=data[i+3];
     left=Math.min(left,x-w/2);right=Math.max(right,x+w/2);
     wings.add(id*Math.sign(x));map.push(x,w,data[i+2]);
   }
   assert.equal((right-left)*moth.metresPerUnit,length);
   assert.equal(wings.size,4);assert.ok(hairs>1800);
   maps.add(JSON.stringify(map));
 }
 assert.equal(maps.size,6);
 assert.equal(moth.predator,'leviatham-lechuza');
});

for(const wall of [false,true])test(wall?'Corner, ascent and descent':'Stepped ground',()=>{
 const rocks=terrain(wall),pose=legs();
 const cast=(...args)=>castBoxes(rocks,...args);
 let previous,mixed=false,vertical=false;
 for(let i=0;i<1500;i++){
   const t=i/30,{body,angle}=traverse(t,wall);
   const f=pose(1/30,plus(body,rotate([0,.24*Math.sin(t*2.6),0],angle)),angle,cast,t);
   const contacts=f.filter(a=>a.contact);
   assert.ok(contacts.length>=3);
   if(contacts.some(a=>a.n[2]<0)&&contacts.some(a=>a.n[1]>0))mixed=true;
   if(contacts.every(a=>a.n[2]<0))vertical=true;
   for(const [j,a] of f.entries()){
     assert.ok(Math.abs(norm(minus(a.hip,a.knee))-11.5)<1e-6);
     assert.ok(Math.abs(norm(minus(a.knee,a.foot))-16.5)<1e-6);
     if(!a.contact)continue;
     if(previous?.[j].contact)assert.ok(norm(minus(a.foot,previous[j].foot))<1e-6);
     const hit=cast(plus(a.foot,a.n,.01),a.n.map(x=>-x),.02);
     assert.ok(hit&&norm(minus(hit.point,a.foot))<1e-6);
   }
   previous=f;
 }
 if(wall)assert.ok(mixed&&vertical);
});

test('No fictitious support in free flight',()=>{
 const f=legs()(.01,[0,0,0],0,()=>null,0);
 assert.equal(f.length,6);assert.ok(f.every(a=>!a.contact));
});

test('Both convex eyes face outwards and forward',()=>{
 const data=buildMoth(0);
 const eyes=[[],[]];
 for(let i=0;i<data.length;i+=16){
   if(data[i+15]!==4||data[i+12]>.225||Math.abs(data[i])<2)continue;
   const x=data[i+9],z=data[i+11];
   assert.ok(x*data[i]>0&&z>0);
   eyes[+(x>0)].push([Math.abs(data[i]),Math.hypot(x,z)]);
 }
 for(const cells of eyes){
   assert.ok(cells.length>50);
   assert.ok(cells.reduce((n,[x])=>n+x,0)/cells.length>6);
   assert.ok(new Set(cells.map(([,z])=>z.toFixed(2))).size>=4);
 }
});

test('Each of the six coats moves rigidly with its leg and ends before the foot',()=>{
 const rocks=terrain(false);
 const feet=legs()(.02,[0,13,0],0,(...args)=>castBoxes(rocks,...args),0);
 for(const {hip,knee,foot,n} of feet){
   const g=boxes(),shifted=boxes(),C=varieties[0].palette;
   dressLeg(g,hip,knee,foot,n,C);
   const d=[2,4,-3];
   dressLeg(shifted,plus(hip,d),plus(knee,d),plus(foot,d),n,C);
   let tufts=0;
   for(let i=0;i<g.data.length;i+=16){
     for(let j=0;j<3;j++)assert.ok(Math.abs(shifted.data[i+j]-g.data[i+j]-d[j])<1e-6);
     if(g.data[i+12]>.85){
       assert.ok(norm(minus(g.data.slice(i,i+3),foot))>2);
       tufts++;
     }
   }
   assert.ok(tufts>150);
 }
});
