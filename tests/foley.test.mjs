import test from 'node:test';
import assert from 'node:assert/strict';
import {swingStrength,drawStage} from '../web/mage/play-tools.js';
import {stoneBody,moveStone} from '../web/rocks/dynamics.js';
import {species,catalog} from '../web/fauna/species.js';
import {profile,animal,inWater} from '../web/audio/fauna.js';
import {beginAttack,attackStep} from '../web/fauna/attacks.js';
import {foley,stoneSound,rollingTimberSound,bowSlice} from '../web/audio/world.js';
import {motors,samples} from '../web/audio/bank.js';
import {fleet} from '../web/leviatham/vehicles.js';
import {impact} from '../web/leviatham/traffic.js';

function trafficMix(){
 const ctx={currentTime:0},audio=foley(ctx),loops=new Map(),clips=[];
 const state={body:{},range:8,deck:{x:0,y:0,z:0}};
 const world={state,observer:state,boss:{cars:[]},flora:{info:{}},field:{},fauna:{}};
 audio.bank.bed=(key,gain,rate,pan,owner=key)=>{
   if(gain)loops.set(owner,{key,gain,rate,pan});else loops.delete(owner);
 };
 audio.bank.clip=(...args)=>clips.push(args);
 audio.bank.tone=()=>assert.fail('unexpected synthesized vehicle layer');
 const tick=()=>{ctx.currentTime+=.09;audio.tick(world,0,1,false)};
 return {world,tick,loops,clips};
}
test('Every fleet model uses a separate recording and each car has its own loop',()=>{
 const {world,tick,loops}=trafficMix(),names=new Set();
 const car={x:6,y:0,z:0,fx:0,fz:1,speed:0,state:'road'};
 for(const spec of fleet){
   const c={...car,type:spec.type};world.boss.cars=[c];tick();
   const {key,rate}=loops.get(c);
   assert.equal(key,motors[spec.type]);
   names.add(samples[key][0]);
   c.speed=12;tick();assert.ok(loops.get(c).rate>rate);
 }
 assert.equal(names.size,fleet.length);
 const left={...car,type:0,x:-6},right={...car,type:0};
 world.boss.cars=[left,right];tick();
 assert.equal(loops.size,2);assert.ok(loops.get(left).pan<0&&loops.get(right).pan>0);
 world.paused=true;tick();assert.equal(loops.size,0);
});
test('A collision away from the nearest engine plays one exterior impact',()=>{
 const {world,tick,clips}=trafficMix();
 const lane={sample:d=>({x:15,y:0,z:d,yaw:0,slope:0})};
 const car=d=>({type:0,spec:fleet[0],lane,d,x:15,y:0,z:d,fx:0,fz:1,slip:0,offset:0,speed:0,stun:0,state:'road'});
 const a=car(0),b=car(fleet[0].l-.2);a.speed=14;
 const nearest={...car(0),x:2,stun:.8};
 world.boss.cars=[nearest,a,b];tick();assert.equal(clips.length,0);
 assert.ok(impact(a,b));assert.equal(a.collision,b.collision);
 tick();tick();tick();
 assert.deepEqual(clips.map(c=>c[0]),['crash']);
 assert.ok(clips[0][3]>.5);
});
test('High speed uses the recorded open window without synthetic tones',()=>{
 const {world,tick,loops}=trafficMix();
 world.state.scout={speed:85};tick();
 assert.equal(samples.window[0],'highway_window');
 assert.ok(loops.get('window').gain>0);
 world.state.scout.speed=0;
 for(let i=0;i<12;i++)tick();
 assert.ok(!loops.has('window'));
});

test('Sword whoosh requires both input and 6.5 m/s of tip movement, independently of frame rate',()=>{
 for(const hz of [24,30,60,120]){
   const swing=(v,pointer=4)=>swingStrength({tip:[0,0,0]},{tip:[v/hz,0,0]},1/hz,pointer);
   assert.equal(swing(6.4),0);
   assert.equal(swing(14,.9),0);
   assert.ok(swing(7)>0&&swing(7)<swing(14));
   assert.equal(swing(40),1);
 }
});
test('Sword expressions never request a male battle cry',()=>{
 const ctx={currentTime:2},state={body:{speed:0,lift:0},tool:{id:'sword'},range:8};
 const world={state,observer:state,face:{anger:.98},fauna:{actors:[]},field:{},flora:{info:{},trunks:[],logs:[]},
    scree:{bodies:[]},boss:{}};
 const saved=globalThis.fetch;
 const requests=[];
 globalThis.fetch=async url=>{requests.push(url);return {ok:false}};
 try{
   foley(ctx).tick(world,0,1,false);
   assert.deepEqual(requests,[]);
 }finally{globalThis.fetch=saved}
});
test('A tap, a guard and a held full draw do not repeat the string sound',()=>{
 const tool={id:'bow',down:true,held:0,pull:.23};
 const stages=[];
 for(let frame=0;frame<180;frame++){
   tool.held=frame/60;tool.pull=Math.min(1,.23+tool.held*1.55);
   const stage=drawStage(tool);
   if(stage!==stages.at(-1))stages.push(stage);
   if(frame===3)assert.equal(stage,0);
 }
 assert.deepEqual(stages,[0,1,2,3,4]);
 assert.equal(drawStage({...tool,block:true}),0);
 assert.equal(drawStage({...tool,down:false}),0);
});
test('Bow slices exclude the delayed metallic tail at every draw strength',()=>{
 for(const strength of [.24,.6,1]){
   const draw=bowSlice(true,strength),shot=bowSlice(false,strength);
   assert.ok(draw.offset+draw.rate*draw.length<1.20);
   assert.ok(shot.offset>=1.24&&shot.offset<1.26);
   assert.ok(shot.offset+shot.rate*shot.length<1.57);
 }
});
test('Airborne rocks do not advance roll distance, landing captures the speed before bounce',()=>{
 const b=stoneBody({lon:0,lat:0},.6,0,3),q={lon:.01,lat:0,walkZ:0};
 b.u=4;b.moved=true;
 for(let i=0;i<20;i++)moveStone(b,1/60,()=>0,q);
 assert.equal(b.travelled,0);assert.equal(b.hitSpeed,0);assert.equal(b.grounded,false);
 for(let i=0;i<50&&!b.hitSpeed;i++)moveStone(b,1/60,()=>0,q);
 assert.ok(b.hitSpeed>8&&b.w>0);
 for(let i=0;i<50;i++)moveStone(b,1/60,()=>0,q);
 assert.ok(b.travelled>.1);
});
test('Larger rocks sound lower and fast logs use the former impact with its debris tail',()=>{
 function take(r,timber){
   const clips=[],tones=[];
   const bank={clip:(...a)=>clips.push(a),tone:(...a)=>tones.push(a)};
   if(timber)rollingTimberSound(bank,r,7,1,.4);
   else stoneSound(bank,r,1,.4);
   return {clips,tones};
 }
 const small=take(.2,false),big=take(1.3,false),impact=take(1,true);
 assert.ok(small.clips[0][2]>big.clips[0][2]);
 assert.deepEqual(big.clips.map(c=>c[0]),['wood']);
 assert.deepEqual(impact.clips.map(c=>c[0]),['rubble','pebble','pebble']);
 assert.ok(impact.clips[0][5]>=1.67&&impact.clips[0][5]<2.23);
 assert.ok(impact.clips[2][4]>.08);
});
test('Both rock events and rolling logs use the same samples in the game and sound viewer',()=>{
 function samples(key,preview){
   const audio=foley({currentTime:1}),keys=new Set();
   audio.bank.clip=k=>keys.add(k);
   audio.bank.tone=()=>{};
   if(preview)audio.cue(key);
   else{
     const at={lon:0,lat:0},state={...at,body:{},range:8,walkZ:0};
     const log={...at,grounded:true,r:.52,a:[0,0,0],b:[2,0,0],va:[5,0,0],vb:[5,0,0],spin:0};
     const rock={...at,z:0,r:.72,moved:true,grounded:true,travelled:1,u:5,v:0,
       hitSpeed:key==='dropDemo'?9:0,hitAge:0};
     audio.tick({state,observer:state,boss:{},field:{},fauna:{actors:[]},
       flora:{info:{},trunks:[],logs:key==='timber'?[log]:[]},
       scree:{bodies:key==='timber'?[]:[rock]}},0,1,false);
   }
   return [...keys];
 }
 for(const preview of [true,false]){
   assert.deepEqual(samples('dropDemo',preview),['wood']);
   assert.deepEqual(samples('rollDemo',preview),['wood']);
   assert.deepEqual(samples('timber',preview),['rubble','pebble']);
 }
});
test('Sharks and all ten profiles from leafy seadragon to Mediterranean spider crab share the octopus bubbles',()=>{
 const from=catalog.indexOf(species['leafy-seadragon']),to=catalog.indexOf(species['med-spider']);
 const group=catalog.slice(from,to+1);
 assert.equal(group.length,10);
 const sharks=catalog.filter(s=>s.id.endsWith('-shark'));
 assert.equal(sharks.length,3);
 for(const s of [species['common-octopus'],...sharks,...group]){
   assert.equal(profile(s).kind,'bubbles',s.id);
   for(const ghost of [false,true]){
     const tones=[];
     animal({tone:(...args)=>tones.push(args)},s,1,0,ghost);
     assert.equal(tones.length,6);
     assert.equal(tones.filter(t=>t[6]==='noise').length,2);
     assert.equal(tones.filter(t=>t[2]===.083).length,4);
   }
 }
 assert.equal(profile(species.narwhal).kind,'beluga');
 assert.equal(profile(species.walrus).kind,'seal');
});
test('The same species can strike in water or on land',()=>{
 const s=species.walrus;
 assert.ok(inWater({g:{water:true},alt:-1},s));
 assert.ok(!inWater({dry:true},s));
 assert.ok(!inWater({g:{water:false}},s));
 assert.ok(!inWater({},species['coconut-crab']));
 assert.ok(!inWater({alt:4,g:{water:true}},species.albatross));
 assert.ok(inWater({afloat:true},species.mallard));
});
test('Ambient calls leave space between birds, shared recordings and repeated actors',()=>{
 const ctx={currentTime:1},audio=foley(ctx),state={body:{speed:0},lat:0,lon:0,walkZ:4,range:8};
 const world={state,observer:state,fauna:{},field:{},flora:{info:{},trunks:[],logs:[]},scree:{bodies:[]},boss:{}};
 const calls=[];
 audio.bank.clip=key=>calls.push(key);
 const tick=(t,kind,actor={})=>{
   ctx.currentTime=t;
   world.fauna.visible=[{kind,actor,lat:0,lon:0,g:{h:4},alt:0}];
   audio.tick(world,0,1,false);
 };
 const pigeon={},duck=profile(species.mallard).kind,coo=profile(species['rock-pigeon']).kind;
 tick(1,'mallard');
 tick(4,'rock-pigeon',pigeon);
 tick(8,'pekin'); // Same recording as the mallard, even on a different actor.
 assert.deepEqual(calls,[duck]);
 tick(8.5,'rock-pigeon',pigeon);
 tick(16,'pekin');
 assert.deepEqual(calls,[duck,coo,duck]);
 for(let t=33;t<=129;t+=24){
   const before=calls.length;
   tick(t,'rock-pigeon',pigeon);
   tick(t+12,'rock-pigeon',pigeon);
   assert.equal(calls.length,before+1);
   assert.equal(calls.at(-1),coo);
 }
});
test('A strike bypasses the ambient cooldown and sounds once, even if blocked or missed',()=>{
 const ctx={currentTime:1},audio=foley(ctx),state={body:{speed:0,lift:0},lat:0,lon:0,walkZ:-6,range:8};
 const a={kind:'hammerhead-shark',lat:0,lon:0,g:{h:0,water:true},alt:-6};
 const world={state,observer:state,fauna:{visible:[a]},field:{},flora:{info:{},trunks:[],logs:[]},scree:{bodies:[]},boss:{}};
 const types=[];
 audio.bank.tone=(...args)=>types.push(args[6]);
 const tick=()=>{ctx.currentTime+=.08;audio.tick(world,0,1,true)};
 tick();assert.equal(types.length,6);
 const p=beginAttack(a,species[a.kind]);
 attackStep(a,p.wind-.18);tick();assert.equal(types.length,6);
 attackStep(a,.19);tick();tick();assert.equal(types.length,12);
 a.g={h:90,water:false};state.walkZ=90;a.alt=0;
 const second=beginAttack(a,species[a.kind],1);attackStep(a,second.wind);tick();tick();
 assert.deepEqual(types.slice(12),['noise','noise','noise']);
});
