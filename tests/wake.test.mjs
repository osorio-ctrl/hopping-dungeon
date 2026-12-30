import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateWater} from '../web/water/simulation.js';
import {surfaceWake} from '../web/water/wake.js';
import {size,mid,cell} from '../web/water/waves.js';
import {point,offset} from '../web/magic/coordinates.js';

const origin={lon:-70,lat:16},air={u:0,v:0};
const index=(x,y)=>mid+Math.round(x/cell)+size*(mid+Math.round(y/cell));
const ocean=()=>simulateWater({
 ground:()=>0,lakes:{contains:()=>false},shore:{shoreDistance:()=>50},
 runoff:()=>({at:()=>null}),flags:{bubbles:false}
});

test('Both sides of the rendered wake follow the swimmer or animal across grid shifts',()=>{
 for(const animal of [false,true]){
   const water=ocean(),id={};
   for(let i=0;i<=120;i++){
     const q=point(origin,i/24,0);
     water.tick({...(animal?origin:q),body:{swimming:true,depth:0},range:10,walkZ:0,air,windAt:()=>air},0,i*1000/60);
     if(animal)water.contact.move(id,q,.1,.45,'animal');
   }
   const {pixels,anchor}=water.output;
   const [x,y]=offset(anchor,point(origin,3,0));
   for(const side of [-1,1]){
     let peak=0,foam=0;
     for(let j=3;j<11;j++){
       const k=index(x,y+side*j*cell)*4;
       peak=Math.max(peak,(pixels[k]*256+pixels[k+1]-32768)/18000);
       foam=Math.max(foam,pixels[k+2]);
     }
     assert.ok(peak>.035&&peak<.17,peak);
     assert.ok(foam>85,foam);
   }
 }
});

test('An entry ring expands, stays world anchored and expires. Deep motion makes no surface crest',()=>{
 const w=surfaceWake(size,cell);
 w.emit({},origin,0,0,0,4,0,.65,true,true);
 w.draw(origin,.2);
 assert.ok(w.lift[index(.75,0)]>.08);
 w.draw(point(origin,3,0),1);
 assert.ok(w.lift[index(-3,1.5)]>.047);
 assert.equal(w.froth[index(-3,.75)],0);
 w.emit({},origin,3,4,0,0,8,.65,false,true);
 w.draw(origin,3.1);
 assert.ok(!w.lift.some(Boolean)&&!w.froth.some(Boolean));
});

test('Crowded schools cannot drown out the player or amplify a crest beyond its cap',()=>{
 for(const fps of [30,60,120]){
   const w=surfaceWake(size,cell),id={};
   for(let i=0;i<fps;i++)w.emit(id,point(origin,3*i/fps,0),i/fps,3,0,0,0,.65,false,true);
   for(let i=0;i<150;i++)w.emit({},point(origin,-8,-8),1,6,0,0,0,3,true);
   w.draw(origin,1);
   assert.ok(w.froth[index(2,1)]>.45);
   assert.ok(w.lift.every(h=>Math.abs(h)<.161));
   w.reset();w.draw(origin,1.2);
   assert.ok(!w.froth.some(Boolean));
 }
});
