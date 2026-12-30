import test from 'node:test';
import assert from 'node:assert/strict';
import {city,places,road,plot} from '../web/london/city.js';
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
 for(const [i,[name,x,z,,,h]] of places.entries()){
   if(h)continue;
   const p=sample(x,z,i===5?4.17:road(x,i===8?23:0)+.16);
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
