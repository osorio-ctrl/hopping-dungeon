import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseAttack,sheltered,indirect,turnLimit,turnSpeed} from '../web/leviatham/tactics.js';
import {start,steer,geo,stepArena,encounter,resolve,advance,changeArena} from '../web/leviatham/battle.js';
import {migratingSpine} from '../web/leviatham/motion.js';
import {paint} from '../web/leviatham/manifestations.js';

const p={lon:0,lat:0,z:2500,heading:0,pitch:0};
const front={...geo(p,[0,10400,0]),walkZ:p.z,body:{}};
const behind={...front,...geo(p,[0,-10400,0])};
const surface=()=>({wet:true,z:0,depth:5000});
test('Legal attacks rotate without repeating, even with constant randomness',()=>{
 for(const [player,safe] of [[front,false],[behind,false],[front,true]]){
   const e=encounter(),moves=Array.from({length:24},()=>chooseAttack(e,p,player,safe,()=>0));
   for(let i=1;i<moves.length;i++)assert.notEqual(moves[i-1],moves[i]);
   if(safe)assert.deepEqual(new Set(moves),new Set(indirect));
   else{
     assert.ok(new Set(moves).size>=5);
     for(const id of ['beam','ram','cry'])assert.equal(moves.includes(id),player===front);
   }
 }
 assert.ok(sheltered(front,{x:6400,y:10,z:0}));
 assert.ok(!sheltered(front,{x:6400,y:10,z:2500}));
});
test('Boarding releases escorts and clears hazards without teleporting the whale',()=>{
 const e=encounter(),run=e.run={heading:.4},spirit={mode:'chase',hp:1,summoned:true};
 changeArena(e,null,'world');
 e.entities.push({kind:'spirit',spirit,borrow:true},{kind:'spire'},{kind:'funnel'});
 assert.ok(changeArena(e,{id:'beam'},'aboard'));
 assert.equal(e.entities.length,0);assert.equal(spirit.mode,'return');assert.equal(e.run,run);
 assert.equal(changeArena(e,null,'aboard'),false);
 for(const id of ['beam','ram','cry','pillars','veil','vortex']){
   const cast=start(id,p,front);
   assert.equal(steer(cast,{...p},{...front,deck:{inside:true}},1/60),false);
 }
});
for(const hz of [15,60,120])test('Limited heading and fixed release at '+hz+' Hz',()=>{
 const dt=1/hz;
 for(const id of ['ram','cry','beam']){
   const a=start(id,p,behind),s=migratingSpine();
   let last=0,direction;
   for(let i=0;i<12*hz;i++){
     const frame={...p},player=a.age>=-.4?front:behind;
     if(!steer(a,frame,player,dt))break;
     assert.ok(Math.abs(frame.heading)<=turnLimit+1e-6);
     if(a.age<=a.duration)assert.ok(Math.abs(frame.heading-last)<=turnSpeed*dt+1e-6);
     last=frame.heading;
     if(id==='beam'&&a.strength>0){
       resolve(a,frame,s(i*dt,frame.pitch,frame),player,dt,{surface});
       direction??=a.direction;
       assert.deepEqual(a.direction,direction);
     }
   }
 }
});
for(const inside of [false,true])for(const id of indirect)test(id+' on moving '+(inside?'interior':'deck'),()=>{
 for(const dodge of [false,true])for(const hz of [15,60,120]){
   const dt=1/hz,deck={x:6500,z:-220,y:inside?350:1110,inside};
   const player={...front,deck,body:{}},e=encounter(),s=migratingSpine();
   const a=start(id,p,player,false,e,()=>.31);
   a.sheltered=true;
   let hits=0,seen=false,notice=0,renders=0,active=true;
   const env={deckChart:{interior:()=>({height:100,ceiling:400})},
     hurt:power=>{assert.ok(power<=.2);hits++},impact:()=>assert.fail('hit Earth'),
     surface:()=>assert.fail('used Earth terrain')};
   for(let i=0;i<19*hz;i++){
     const t=i*dt,frame={...p,...geo(p,[750*t,210*t,10*t]),heading:.15*t};
     env.onDeck=xyz=>geo(frame,xyz);player.danger=null;
     stepArena(e,dt);
     if(active){
       active=steer(a,frame,player,dt);
       assert.equal(frame.heading,.15*t);assert.equal(frame.pitch,0);
       if(active)resolve(a,frame,s(t,0,frame),player,dt,env);
     }
     advance(e,player,dt,env);
     if(player.danger&&a.age>=0)notice=Math.max(notice,player.danger.left);
     if(dodge&&notice>0)deck.x+=dt*6;
     for(const b of e.entities){
       if(b.age<0)continue;
       assert.ok(Number.isFinite(b.at.lon+b.at.lat+b.at.z));
       seen=true;
       if(i%hz===0&&b.kind!=='spirit'){
         paint(null,e,frame,null,points=>{assert.ok(points.flat().every(Number.isFinite));renders++},()=>{});
         break;
       }
     }
   }
   assert.ok(seen&&notice>1);
   if(id!=='legion')assert.ok(renders);
   assert.equal(hits,dodge?0:1);
   assert.equal(e.entities.length,0);
 }
});
test('A held beam damages once and a timed dodge avoids the whole pulse',()=>{
 for(const roll of [0,.4]){
   const player={...front,body:{roll}},e=encounter(),s=migratingSpine();
   const a=start('beam',p,front,false,e);
   let hits=0;
   for(let i=0;i<210;i++){
     const frame={...p};
     stepArena(e,.04);
     if(!steer(a,frame,player,.04))break;
     resolve(a,frame,s(i*.04,frame.pitch,frame),player,.04,{surface,hurt:()=>hits++});
     if(a.age>.55)player.body.roll=0;
   }
   assert.equal(hits,roll?0:1);
 }
});
