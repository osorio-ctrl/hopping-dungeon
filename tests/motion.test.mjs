import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,locomotion} from '../web/mage/motion.js';
import {offset} from '../web/magic/field.js';
import {decode} from '../web/mage/skin.js';
import {pose} from '../web/mage/procedural.js';
import {readFileSync} from 'node:fs';

const origin={lon:6.911,lat:45.926};
const land=()=>({height:800,water:false});
function setup(sample=land){
  const body=locomotion(),place={...origin};
  const step=(input={},dt=1/60)=>advance(body,place,{direction:0,strength:0,...input},dt,sample);
  const metres=()=>Math.hypot(...offset(origin,place));
  return {body,place,step,metres};
}

test('Walking and sprinting cover the same distance at all camera zooms and frame rates',()=>{
  for(const fps of [15,60,120])for(const run of [false,true]){
    const {body,place,step,metres}=setup();
    place.range=fps;
    for(let i=0;i<fps;i++)step({strength:Math.SQRT2,direction:Math.PI/4,run},1/fps);
    assert.ok(Math.abs(metres()-(run?6.4:2.45))<.001);
    assert.equal(body.action,run?'Run':'Walk');
    step();assert.equal(body.action,'Idle');
  }
});

test('Jump follows a single ballistic arc while moving and cannot be repeated in the air',()=>{
  const {body,step,metres}=setup();
  let peak=0;const actions=new Set();
  for(let i=0;i<80;i++){
    step({jump:i===0||i===22,strength:1});
    peak=Math.max(peak,body.lift);actions.add(body.action);
  }
  assert.ok(Math.abs(peak-8*8/(2*15))<.01);
  assert.deepEqual([...actions],['Jump','Fall','Walk']);
  assert.equal(body.lift,0);assert.ok(metres()>3);
});

test('Falls from a ledge, lands in water, swims, boosts, then walks on ice',()=>{
  let ice=false;
  const {body,step,metres}=setup((x,y)=>y<=origin.lat?{height:4,water:false}:{height:0,water:!ice});
  step({strength:1});assert.equal(body.action,'Fall');
  for(let i=0;i<55;i++)step({strength:1});
  assert.equal(body.action,'Swim');
  assert.ok(body.speed>2.05&&body.speed<2.45);
  for(let i=0;i<105;i++)step({strength:1});
  assert.equal(body.speed,2.05);
  const start=metres();
  step({jump:true});
  for(let i=0;i<18;i++)step();
  assert.ok(metres()>start+1.9);assert.equal(body.lift,0);
  ice=true;step({strength:1});
  assert.equal(body.action,'Walk');assert.equal(body.swimming,false);
});

test('A vertical face stops walking. Jump clears a low step. Unloaded samples never move the mage',()=>{
  const obstacle=(x,y)=>({height:y>origin.lat?801:800,water:false});
  const {body,step,place}=setup(obstacle);
  assert.equal(step({strength:1}),false);
  assert.equal(place.lat,origin.lat);
  for(let i=0;i<80;i++)step({strength:1,jump:i===0});
  assert.equal(body.lift,0);assert.ok(place.lat>origin.lat);
  const pending=setup(()=>({height:undefined,water:false}));
  assert.equal(pending.step({strength:1}),false);
  assert.equal(pending.metres(),0);
});

test('Backstep displaces the actor once and retains facing',()=>{
  const {step,body,place}=setup();
  step({dodge:true});assert.equal(body.action,'Dodge');
  assert.ok(place.lat<origin.lat);assert.equal(place.travel,0);
  for(let i=0;i<36;i++)step();
  const last=place.lat;
  step({dodge:true});assert.equal(place.lat,last);
  assert.equal(body.action,'Idle');
});

test('Physical jump removes the baked vertical displacement only in gameplay',()=>{
  const rig=decode(readFileSync('web/mage/maga.glb'));
  const actor={getNode:()=>({})};
  const animate=pose({Matrix4:{fromArray:m=>m}},actor,rig);
  const height=body=>{
    animate('Jump',.5,.017,origin,0,800,()=>800,null,null,body);
    return rig.bones[1].local[13];
  };
  assert.ok(height(null)-height({action:'Jump'})>.5);
});

test('A charge attaches a light to the animated aura and idle removes it',()=>{
  const rig=decode(readFileSync('web/mage/maga.glb'));
  const animate=pose({Matrix4:{fromArray:m=>m}},{getNode:()=>({})},rig);
  const frame=name=>animate(name,.45,.016,origin,0,800,()=>800).emitters;
  assert.equal(frame('Idle').length,0);
  const aura=frame('Charge').find(x=>x.aura);
  assert.ok(aura.power>.5&&Number.isFinite(aura.q.h)&&Number.isFinite(aura.q.lon));
  assert.equal(frame('Idle').length,0);
});
