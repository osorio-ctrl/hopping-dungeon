import test from 'node:test';
import assert from 'node:assert/strict';
import {city,places,road,plot} from '../web/london/city.js';
import {streets} from '../web/london/streets.js';
import {crown,eye} from '../web/london/survey.js';
const mock={rnd:()=>.5,sign:()=>9,tiles:[],clock:8,poster:10};
const {sample,stats}=city(mock);
function path(x,z,y,dx,dz,n){
 for(let i=0;i<n;i++){
   const q=sample(x,z,y,.265);
   if(!Number.isFinite(q.height)||q.ceiling<Math.max(q.height,y)+1.7||Math.abs(q.height-y)>.275)
     throw Error(JSON.stringify({x,z,y,q,i}));
   x+=dx;z+=dz;y=q.height;
 }
 return y;
}
test('Human scale, landmark arrivals and window clearance',()=>{
 assert.ok(stats.buildings>=60&&stats.voxels>50000);
 assert.ok(1.7*eye/crown>1.2&&1.7*eye/crown<1.35);
 for(const [name,x,z,,,h,feet] of places){
   if(h)continue;
   const p=sample(x,z,feet??road(x)+.16);
   assert.ok(Number.isFinite(p.height)&&p.ceiling-p.height>1.7,name);
 }
});
test('walk the entire avenue, including the changes of elevation',()=>{
 path(.45,-1,road(.45),.049,0,7330);
});
test('walk through every shop entrance on the three streets',()=>{
 const errors=[];
 for(const s of [-1,1])for(const lane of [0,s*23])for(let i=0;i<(lane?11:36);i++){
   const x=10*i+5;if(!lane&&!plot(x,s))continue;
   try{path(x,lane+s*5.33,road(x,lane)+.12,0,s*.03,61)}
   catch(e){errors.push(e.message)}
 }
 assert.deepEqual(errors,[]);
});
test('reach a first floor, Big Ben, the palace and cathedral via the steps',()=>{
 const rise=path(48.97,-7.3,road(45)+.125,0,-.031,207);
 assert.ok(Math.abs(rise-road(45)-3.545)<.025);
 path(165,-1.9,2,0,-.041,147);
 path(183,-1.9,2,0,-.041,270);
 path(296,-4.9,road(296)+.12,0,-.041,480);
});

test('round trip from pavement to every bedroom, bath and attic, then back down',()=>{
 let flats=0,houses=0;
 for(const s of [-1,1])for(const lane of [0,s*23])for(let i=0;i<(lane?11:36);i++){
   const x=i*10+5;if(!lane&&!plot(x,s))continue;
   const theatre=!lane&&((s<0&&i===27)||(s>0&&i===28));
   const levels=theatre?3:lane?5:3+i%3;
   const base=road(x,lane)+.125,points=[[0,-.67],[0,1.2],[3.94,1.2]];
   for(let k=1;k<levels;k++){
     points.push([3.94,7.98,k],[2.14,7.98],[2.14,3.52],[-1.72,3.52],
       [-1.72,5.67,k],[-1.72,3.52],[.36,3.52],[.36,7.35,k],[.36,3.52],
       [2.14,3.52],[2.14,1.2],[3.94,1.2]);
     flats++;
   }
   houses++;
   let y=base,[u,v]=points[0];
   for(const [a,b,k] of [...points.slice(1),...points.reverse().slice(1)]){
     const n=Math.ceil(Math.hypot(a-u,b-v)/.045);
     y=path(x+u,lane+s*(6.07+v),y,(a-u)/n,s*(b-v)/n,n+1);
     if(k)assert.ok(Math.abs(y-base-k*3.42)<.02,JSON.stringify({x,lane,s,k,y,base,a,b}));
     u=a;v=b;
   }
   assert.ok(Math.abs(y-base)<.02);
 }
 assert.equal(houses,57);
 assert.equal(flats,195);
});
test('crossings and both pedestrian links run in both directions',()=>{
 for(const x of [15,95,153,255,333])for(const s of [-1,1])
    path(x,s*4.75,road(x)+.12,0,-s*.05,191);
 const garden=path(333,-4.75,road(333)+.12,0,-.04,166);
 path(333,-11.35,garden,0,.04,166);
 for(const s of [-1,1]){
    path(95,s*4.75,road(95)+.12,0,s*.05,366);
    path(95,s*23,road(95,s*23)+.12,0,-s*.05,366);
 }
});

test('both edges of every painted stripe and all bench feet touch their support',()=>{
 let stripes=0,feet=0;
 function block(x,y,z,w,h,d,col,mat,solid,yaw,pitch=0){
   if(d===.36&&h===.006){
     stripes++;
     for(const sign of [-1,1]){
       const a=x+sign*w*Math.cos(pitch)/2-h*Math.sin(pitch)/2;
       const top=y+sign*w*Math.sin(pitch)/2+h*Math.cos(pitch)/2;
       assert.ok(Math.abs(top-road(a)-.005)<1e-6);
     }
   }
   if(w===.131&&h===.044&&d===.142){
     feet++;
     assert.ok(Math.abs(y-h/2-road(x)-.12)<1e-6);
   }
 }
 const local=(x,y,z,s=1)=>(a,b,c,...rest)=>block(x+a,y+b,z+s*c,...rest);
 streets({...mock,block,local,beam(){}});
 assert.equal(stripes,35);
 assert.equal(feet,36);
});
