import test from 'node:test';
import assert from 'node:assert/strict';
import {sandClouds,sandContacts} from '../web/magic/sand.js';
import {burrows} from '../web/fauna/burrows.js';
import {point} from '../web/magic/coordinates.js';

function plume(u,v,wet){
 const clouds=sandClouds(),q={lon:0,lat:0,air:{u:0,v:0},windAt:()=>({u,v})};
 clouds.disturb(q,0,wet,.8,1);
 for(let i=0;i<24;i++)clouds.tick(1/30,q);
 const cells=clouds.volumes[+wet].visible;
 assert.ok(cells.length>0&&cells.every(c=>c.n===3));
 const weight=cells.reduce((s,c)=>s+c.value,0);
 return ['x','y'].map(k=>cells.reduce((s,c)=>s+c[k]*c.value,0)/weight);
}
test('TERRA follows wind magnitude and bearing in air only',()=>{
 const slow=plume(4,0,false),fast=plume(12,0,false);
 assert.ok(slow[0]>.05&&fast[0]>slow[0]*2);
 assert.ok(plume(-12,0,false)[0]<-.5);
 assert.ok(plume(0,12,false)[1]>.5);
 assert.deepEqual(plume(-12,25,true),plume(12,-25,true));
});
for(const wet of [true,false])test('Walking and excavating on '+(wet?'submerged':'dry')+' sand',()=>{
 const scene={waterDepth:()=>4},field={edits:[],dens:burrows()};
 const state={lon:0,lat:0,range:8,body:{speed:2},walkZ:wet?-4:2};
 const g={water:wet,h:wet?0:2,depth:wet?4:0};
 const tick=sandContacts(scene,field,{shoreDistance:()=>4},{info:{},top:(x,y,h)=>h},
   ()=>g.h,null,{contains:()=>false},()=>null);
 const {stats}=scene.sand;
 const pose={joints:{9:[0,0,.55]},contacts:[{i:7,y:.25,weight:.9}]};
 const a={kind:'mud-crab',lon:0,lat:0,alt:-g.depth,g,variation:0};
 const step=()=>tick(state,state,pose,[a],1/30,false);
 step();pose.contacts[0].y=.1;pose.joints[9][2]=.34;step();step();
 assert.equal(stats.steps,1);
 Object.assign(a,point(a,.8,0));step();
 assert.equal(stats.tracks,1);
 a.alt+=2;Object.assign(a,point(a,.8,0));step();
 assert.equal(stats.tracks,1);
 a.alt=-g.depth;
 field.dens.tick([a],state,g.depth,5,()=>g);step();
 field.dens.tick([a],state,g.depth,.6,()=>g);step();step();
 assert.equal(stats.digs,1);
 assert.equal(stats[wet?'wet':'dry'],3);
 assert.equal(stats[wet?'dry':'wet'],0);
 assert.ok(scene.sand.volumes[+wet].visible.length>0);
});
