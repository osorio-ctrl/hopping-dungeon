import test from 'node:test'
import assert from 'node:assert/strict'
import {simulateWater} from '../web/water/simulation.js'
import {seaGrid,vertex,fragment} from '../web/water/local.js'
import {cascade} from '../web/water/cascade.js'
import {surfaceLift} from '../web/water/coast.js'
import {createSea} from '../web/water/renderer.js'

test('Local surface, pressure and immersion work without scene objects',()=>{
 const air={u:4,v:-2},state={lon:0,lat:0,range:9,air,windAt:()=>air}
 const water=simulateWater({ground:()=>0,lakes:{contains:()=>false},shore:{shoreDistance:()=>Infinity},runoff:()=>({at:()=>null})})
 water.tick(state,0,500)
 const frame=water.output
 assert.equal(frame.revision,1)
 assert.equal(frame.pixels.length,129*129*4)
 assert.equal(water.height(state),surfaceLift(0,0,.5,frame.energy))
 water.disturb(state,.5,2,0,-4,1)
 assert.ok(water.air.particles.length>0)
 water.tick(state,0,550,3)
 assert.equal(frame.visible,false)
 assert.equal(frame.revision,1)
 water.tick(state,0,600)
 assert.equal(frame.visible,true)
 assert.equal(frame.revision,2)
 assert.ok(Number.isFinite(water.height(state)))
})
test('A high lake is confined to its basin and the ocean clears its mask',()=>{
 const state={lon:0,lat:0,range:11,lake:true,air:{u:1,v:1},windAt:()=>state.air}
 const water=simulateWater({ground:()=>state.lake?100:0,lakes:{contains:x=>x<=0},shore:{},runoff:()=>({at:()=>null})})
 water.tick(state,100,0)
 const o=water.output
 assert.equal(o.surface,100)
 assert.equal(o.mask[0],255);assert.equal(o.mask[64],0)
 state.lake=false;water.tick(state,0,50)
 assert.equal(o.mask,null)
})
test('Continuous near grid and shaders need only a WebGL 2 host',()=>{
 assert.equal(typeof createSea,'function')
 assert.doesNotMatch(vertex+fragment,/czm_|Cesium/)
 for(const mobile of [true,false]){
   const {points,index}=seaGrid(mobile)
   assert.ok(index.every(i=>i<points.length/2))
   assert.ok(points[0]<-62&&points.at(-1)>62)
   for(let i=0;i<index.length;i+=3){
     const a=2*index[i],b=2*index[i+1],c=2*index[i+2]
     assert.ok((points[b]-points[a])*(points[c+1]-points[a+1])>(points[b+1]-points[a+1])*(points[c]-points[a]))
   }
 }
})
test('Surface nets replace only wet parcels and expire when the worker falls behind',()=>{
 let first=true
 const jet=cascade({update(){if(first){first=false;return {t:1,m:{indices:[0,1,2]}}}},stop(){}})
 const input=()=>Float32Array.from([0,0,0,2,1,0,0,0,2,-1,2,3,4,1,1])
 const deck={end:10,water:{time:1}}
 const a=jet.prepare(input(),deck)
 assert.equal(a.count,3);assert.equal(a.spray.length,10)
 deck.water.time=2
 const b=jet.prepare(input(),deck)
 assert.equal(b.count,0);assert.equal(b.spray.length,15)
})