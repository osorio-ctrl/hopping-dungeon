import test from 'node:test';
import assert from 'node:assert/strict';
import {GiyernoRig,rabbit,flightStep} from '../web/mage/giyerno.js';
import {turboTrail} from '../web/mage/turbo-trail.js';

test('The last tail link stays articulated across banking turns',()=>{
 const rig=new GiyernoRig(0);
 let last;
 for(let n=0;n<45;n++){
   rig.step(1/60,n/25,.6,-.52,1,155);
   const tip=rabbit({segment:(_,b)=>{last=b}},[0,0,.05],rig.yaw,n*.29,0,-.52,.6,1,rig);
   assert.deepEqual(tip,last);
   assert.ok(tip.every(Number.isFinite));
 }
});

test('Strokes peak on acceleration, settle at speed and disappear at cruise, hover and landing',()=>{
 for(const hz of [15,30,60,120,240]){
   const a={lon:0,lat:0,altitude:160,floor:0,heading:0,pitch:0,beat:0,cloud:0,bank:0,speed:35,moving:true};
   const tick=keys=>flightStep(a,1/hz,{y:1,...keys},()=>0);
   tick({});assert.equal(a.rush,0);
   let peak=0;
   for(let i=0;i<hz*2;i++){tick({boost:true});peak=Math.max(peak,a.rush)}
   assert.ok(peak>.8&&peak<=1);
   assert.ok(a.rush>.55&&a.rush<.57);
   assert.ok(a.rushPhase>3&&a.rushPhase<3.4);
   for(let i=0;i<hz*2;i++)tick({});
   assert.ok(a.rush<.01);
   tick({boost:true,stop:true});assert.equal(a.rush,0);
   a.walking=true;
   tick({boost:true,x:1});assert.equal(a.rush,0);
 }
});

test('The wind cone follows turns, protects the scout and disables on exit or lost projection',()=>{
 let stage;
 class Vector {
   static fromElements(...args){args.pop().v=args}
 }
 const C={Cartesian3:Vector,Cartesian4:Vector,PostProcessStage:class{constructor(options){Object.assign(this,options)}}};
 const wind=turboTrail(C,{canvas:{clientWidth:800,clientHeight:400},postProcessStages:{add:s=>stage=s}});
 const a={rush:.8,rushPhase:.2},center={x:400,y:200};
 assert.equal(stage.enabled,false);
 wind.draw(a,center,{x:600,y:120},.1);
 assert.equal(stage.enabled,true);
 assert.deepEqual(stage.uniforms.flightCone().v,[.75,.7,.2,.8]);
 assert.deepEqual(stage.uniforms.scout().v,[.5,.5,.148]);
 wind.draw(a,center,{x:-999,y:500},.1);
 assert.deepEqual(stage.uniforms.flightCone().v,[.22,.22,.2,.8]);
 wind.draw(a,center,null,.1);
 assert.equal(stage.enabled,false);
 wind.draw(a,center,center,.1);wind.clear();assert.equal(stage.enabled,false);
});
