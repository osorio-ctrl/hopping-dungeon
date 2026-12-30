import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {errantGlb} from '../web/mage/errant.js';
import {limbContacts} from '../web/audio/contacts.js';
import {pathFor,distanceGain,doppler} from '../web/audio/distance.js';
import {foley,swimSound} from '../web/audio/world.js';
import {capture} from '../web/fauna/contact.js';
import {point} from '../web/magic/coordinates.js';

const binary=errantGlb(readFileSync(new URL('../web/mage/maga.glb',import.meta.url)));
function simulate(action,speed,fps,depth=0){
 const step=pose(null,null,decode(binary)),dt=1/fps;
 const swim=action==='Swim',body={action,speed,swimming:swim,lift:0,vy:0,depth};
 const state={body,range:9,lon:0,lat:0,walkZ:0};
 const world={state,observer:state,boss:{}};
 let frame=0,previous;
 const events=[];
 const sample=limbContacts((type,local,power,id)=>{
   const p=world.pose;
   if(type==='step')assert.ok(p.contacts.some(q=>q.i===id&&q.y<=.159));
   else if(type!=='pull'){
     const sign=type==='entry'?1:-1;
     assert.ok(sign*(previous.joints[id][2]+previous.height)>0);
     assert.ok(sign*(p.joints[id][2]+p.height)<=0);
   }
   events.push({frame,type,power,id});
 });
 for(;frame<fps*4;frame++){
   world.pose=step(action,frame%fps/fps,dt,state,Math.PI/2,0,()=>0,{u:0,v:0},null,body);
   world.pose.height=swim?-.78-depth:.025;
   sample(world,dt);previous=world.pose;
 }
 return events;
}
test('Actual sole targets alternate at every frame rate and sprinting hits harder',()=>{
 for(const fps of [30,60,120]){
   const walk=simulate('Walk',2.45,fps),run=simulate('Run',6.4,fps);
   const mean=a=>a.reduce((sum,e)=>sum+e.power,0)/a.length;
   assert.ok(mean(run)>mean(walk));
   for(const [steps,count] of [[walk,9],[run,12]]){
     assert.ok(Math.abs(steps.length-count)<=1,JSON.stringify(steps));
     for(let i=1;i<steps.length;i++)assert.notEqual(steps[i].id,steps[i-1].id);
   }
 }
});
test('Each rendered hand sounds on the frame it crosses the surface',()=>{
 for(const fps of [30,60,120]){
   const events=simulate('Swim',2,fps);
   for(const id of [14,26]){
     const arm=events.filter(e=>e.id===id);
     assert.ok(arm.length>=5);
     for(let i=1;i<arm.length;i++)assert.notEqual(arm[i-1].type,arm[i].type);
   }
 }
});
test('Underwater swimming drives pressure pulses without surface splashes',()=>{
 const pulses=simulate('Swim',2,60,4);
 assert.ok(pulses.length>=3);
 assert.ok(pulses.every(e=>e.type==='pull'));
 assert.equal(simulate('Swim',0,60,4).length,0);
});
test('Strokes use soft water, with no whistles, pitched sweeps or submerged splash samples',()=>{
 for(const kind of ['entry','exit','pull']){
   const tones=[],clips=[];
   swimSound({clip:(...a)=>clips.push(a),tone:(...a)=>tones.push(a)},kind,1);
   assert.equal(tones.length,1);
   const [start,end,,power,,,type]=tones[0];
   assert.equal(type,'noise');
   assert.equal(start,end);
   assert.ok(power>0&&power<.13);
   assert.deepEqual(clips.map(c=>c[0]),kind==='pull'?[]:['water']);
 }
});
test('Swimming only admits passive marine calls from recently rendered animals, but still warns of attacks',()=>{
 const ctx={currentTime:1},audio=foley(ctx),tones=[];
 audio.bank.tone=(...args)=>tones.push(args);
 const state={body:{swimming:true},lat:0,lon:0,walkZ:-5,range:8};
 const animal=kind=>({actor:{},kind,lat:0,lon:0,g:{h:0,water:true},alt:-5});
 const dolphin=animal('bottlenose-dolphin'),octopus=animal('common-octopus');
 const w={state,observer:state,fauna:{visible:[dolphin,octopus]},field:{},boss:{},
   flora:{info:{},logs:[],trunks:[]},scree:{bodies:[]}};
 const tick=()=>{ctx.currentTime+=.3;audio.tick(w,0,1,true)};
 tick();tick();assert.equal(tones.length,0);
 capture(dolphin.actor);
 tick();assert.ok(tones.some(t=>t[6]==='sine'));
 tones.length=0;
 octopus.attack={time:.5,wind:.5};
 tick();tick();assert.equal(tones.length,6);
});
test('Moving water, submersion, jitter, pausing and one impact per landing',()=>{
 let wave=0;
 const events=[],sample=limbContacts((kind,p,v)=>events.push([kind,v]));
 const body={swimming:true,speed:1},state={body,walkZ:0,lat:0,lon:0};
 const world={state,observer:state,pose:{joints:{14:[.3,0,.2]},height:0},wave:()=>wave};
 const tick=()=>sample(world,1/60);
 for(wave of [0,.201,.199,.202,.4,.7,.8,.9,.1])tick();
 assert.deepEqual(events.map(e=>e[0]),['entry','exit']);
 world.paused=true;tick();world.paused=false;wave=.8;tick();
 body.depth=3;wave=0;tick();
 assert.equal(events.length,2);
 body.swimming=false;body.lift=1;tick();
 for(const speed of [2,10]){
   body.lift=0;body.landing={speed};tick();tick();tick();
 }
 assert.deepEqual(events.slice(2).map(e=>e[0]),['land','land']);
 assert.ok(events[2][1]<events[3][1]);
});
test('Camera-relative pressure, delay, occlusion, moving streets and Doppler',()=>{
 const state={lon:0,lat:0,walkZ:2},eye={...state,z:2},world={state,eye};
 const origin={...point(state,12,0),z:7};
 const path=pathFor(world,origin,60,9);
 assert.ok(Math.abs(path.d-13)<1e-6);
 assert.ok(path.pan>.9&&Math.abs(path.delay-13/343)<1e-6);
 assert.ok(pathFor({...world,sub:true},origin).delay<path.delay);
 const ridge=pathFor({...world,ground:()=>15},origin);
 assert.ok(ridge.gain<path.gain&&ridge.cutoff<path.cutoff);
 assert.ok(doppler(25)>1&&doppler(-25)<1);
 for(let d=1;d<=60;d++)assert.ok(distanceGain(d,60,9)<distanceGain(d-1,60,9));
 assert.equal(distanceGain(60,60,9),0);
 state.deck={x:4000,y:1400,z:0};
 world.deckEye={...state.deck,x:4012,y:1405};
 const onDeck=pathFor(world,{local:[0,0,0]},60,9);
 assert.ok(onDeck.pan<-.9&&Math.abs(onDeck.gain-path.gain)<1e-6);
});
test('Localized samples attenuate once, the ambient beds retain their levels',()=>{
 function mix(distance){
   const audio=foley({currentTime:3}),beds=[],clips=[];
   audio.bank.bed=(...a)=>beds.push(a);
   audio.bank.clip=(...a)=>clips.push(a);
   const state={lon:0,lat:0,walkZ:0,body:{},range:distance+9};
   const w={state,observer:state,eye:{...point(state,distance,0),z:1.4},fauna:{actors:[]},
     field:{},boss:{},scree:{bodies:[]},flora:{logs:[],trunks:[],info:{site:{cover:3}}}};
   audio.tick(w,.8,-.5,false);
   audio.cue('stone');
   return {beds,clips};
 }
 const near=mix(0),far=mix(33);
 assert.ok(near.beds.filter(a=>a[1]>0).length>=2);
 assert.deepEqual(near.beds,far.beds);
 assert.ok(Math.abs(far.clips[0][1]/near.clips[0][1]-distanceGain(33,85,9))<1e-6);
 assert.equal(mix(90).clips.length,0);
 assert.deepEqual(near.beds,mix(500).beds);
});
