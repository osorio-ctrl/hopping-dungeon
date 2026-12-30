import test from 'node:test';
import assert from 'node:assert/strict';
import {swingStrength,drawStage} from '../web/mage/play-tools.js';
import {stoneBody,moveStone} from '../web/rocks/dynamics.js';
import {species,catalog} from '../web/fauna/species.js';
import {profile,animal,inWater} from '../web/audio/fauna.js';
import {beginAttack,attackStep} from '../web/fauna/attacks.js';
import {foley,stoneSound,bowSlice} from '../web/audio/world.js';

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
test('Larger boulders sound lower, impacts have a separate bass and a debris tail',()=>{
 function take(r,hit){
   const clips=[],tones=[];
   stoneSound({clip:(...a)=>clips.push(a),tone:(...a)=>tones.push(a)},r,7,1,.4,hit);
   return {clips,tones};
 }
 const small=take(.2,false),big=take(1.3,false),impact=take(1,true);
 assert.ok(small.clips[0][2]>big.clips[0][2]);
 assert.ok(big.clips[0][5]>3&&impact.clips[0][5]<3);
 assert.equal(impact.clips.length,3);assert.ok(impact.clips[2][4]>.08);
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
