import test from 'node:test';
import assert from 'node:assert/strict';
import {movementBearing,steering} from '../web/mage/controls.js';
import {locomotion,advance} from '../web/mage/motion.js';
import {buoyancy} from '../web/anywater/depth.js';
import {passenger,deckImmersion,strideOnDeck} from '../web/leviatham/footing.js';

const sea=()=>({height:0,water:true});
test('Orbiting with a held stick leaves the course alone until a new gesture',()=>{
 for(const mode of ['swimming','onBed']){
   const s={heading:.3,body:{...locomotion(),[mode]:true},travel:.3};
   const stick=steering(0,-50,50,300,false);
   assert.equal(movementBearing(s,stick.x,stick.y),.3);
   s.heading=4;
   assert.equal(movementBearing(s,0,1),.3);
   assert.equal(movementBearing(s,1,1),.3+Math.PI/4);
   assert.equal(movementBearing(s,0,0),.3);
   assert.equal(movementBearing(s,0,1),4);
   s.tool={id:'bow',focused:false,down:true,aimBearing:1};
   assert.equal(movementBearing(s,0,1),4,'drawing must not redirect the swimmer');
   s.tool.focused=true;
   assert.equal(movementBearing(s,0,1),1);
   s.tool.down=false;
   assert.equal(movementBearing(s,0,1),1,'the lock survives release');
   s.tool.focused=false;
   assert.equal(movementBearing(s,0,1),4);
 }
 const dry={heading:.5,body:locomotion()};
 assert.equal(movementBearing(dry,0,1),.5);
 dry.heading=1.3;
 assert.equal(movementBearing(dry,0,1),1.3);
});

test('Shift + Space and dive without steering keep XY and bearing at 30/60/120 Hz',()=>{
 for(const hz of [30,60,120])for(const rise of [true,false]){
   const body={...locomotion(),swimming:true,depth:30};
   const s={heading:.45,lon:0,lat:0,body};
   const dt=1/hz;
   const direction=movementBearing(s,1,0);
   advance(body,s,{direction,strength:1,run:true},dt,sea);
   const {lon,lat}=s;
   for(let i=0;i<hz;i++){
     s.heading+=dt*2;
     if(i===0)body.entry={x:3,y:2,age:0};
     if(i===2)body.stroke=.48;
     advance(body,s,{direction:movementBearing(s,0,0),strength:0,run:true,rise,dive:!rise},dt,sea);
     buoyancy(body,rise?-1:1,100,dt,true);
     assert.equal(s.lon,lon);assert.equal(s.lat,lat);
     assert.equal(body.speed,0);assert.equal(body.direction,direction);
     assert.equal(s.travel,direction);
   }
   assert.ok(rise?body.depth<24:body.depth>36);
 }
});

test('No horizontal burst on a submerged street when releasing direction during ascent',()=>{
 const q=passenger(),b=locomotion(),dt=1/60;
 const map={sample:()=>({height:q.y,ceiling:Infinity})};
 deckImmersion(q,b,0,-16,dt);
 strideOnDeck(map,q,b,{strength:1,direction:1.3},dt);
 const {x,z}=q;
 for(let i=0;i<60;i++){
   strideOnDeck(map,q,b,{strength:0,direction:0,run:true,rise:true,jump:i===0},dt);
   assert.equal(b.direction,1.3);assert.equal(b.stroke,0);
   assert.equal(q.x,x);assert.equal(q.z,z);
 }
});
