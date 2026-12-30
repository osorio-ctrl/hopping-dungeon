import test from 'node:test'
import assert from 'node:assert/strict'
import {seaGrid} from '../web/water/local.js'
import {simulateWater} from '../web/water/simulation.js'
import {deckSPH} from '../web/leviatham/deckSPH.js'
import {point} from '../web/magic/coordinates.js'

test('8 km ocean keeps the near budget and has a cheap altitude mesh',()=>{
 for(const mobile of [true,false]){
   for(const high of [true,false]){
     const {points,index}=seaGrid(mobile,high)
     assert.equal(points[0],-8000)
     assert.equal(points.at(-1),8000)
     const n=Math.sqrt(points.length/2)
     assert.ok(index.length/3 <= (high?4608:mobile?28800:73728))
     for(let i=2;i<2*n;i+=2)assert.ok(points[i]>points[i-2])
     if(!high)assert.ok(points[n+1]<.3)
   }
 }
})
test('Wet mask refresh stays on resident terrain and long zoom releases the solver',()=>{
 const air={u:4,v:0},state={lon:0,lat:0,range:11,air,windAt:()=>air}
 let samples=0
 const ocean=simulateWater({ground:()=>assert.fail('raycast'),residentHeight:()=>{samples++;return 0},
    lakes:{},shore:{},runoff:()=>({at:()=>null})})
 ocean.tick(state,0,0)
 ocean.tick(state,0,900)
 assert.equal(samples,2*33*33)
 state.range=2200
 ocean.tick(state,0,950)
 assert.equal(ocean.info.solving,false)
 assert.equal(ocean.output.weight,0)
 assert.ok(Number.isFinite(ocean.output.energy))
})
const bones=new Float32Array(73*16)
for(let i=0;i<73;i++){
 const k=i*16
 bones[k]=bones[k+5]=bones[k+10]=bones[k+15]=1
 bones[k+12]=i*200
}
const pose={lon:0,lat:0,z:3000,heading:0,pitch:0}
const near=(a,b)=>assert.ok(Math.abs(a-b)<.02,a+' vs '+b)
test('Detached spray keeps its world path through a moving and turning course',()=>{
 const d=deckSPH({landscape:[]}),dt=1/120
 const update=p=>d.update(dt,bones,p,[0,0],()=>assert.fail('impact'))
 d.free.put(30,3300,5,12,0,0)
 update(pose)
 let view=d.pack({x:0,y:1},[])
 near(view[1],-30.1)
 near(d.free.x[0],30)
 const moved={...pose,...point(pose,2,4),heading:Math.PI/2,z:3010}
 update(moved)
 view=d.pack({x:1,y:0},[])
 near(view[0]+2,-5)
 near(view[1]+4,-30.2)
 near(view[2]+3010,3300-530/3600)
 update(moved)
 near(d.pack({x:1,y:0},[])[1]+4,-30.3)
})
test('Release inherits the velocity of the moving deck exactly once',()=>{
 const d=deckSPH({landscape:[]})
 const update=p=>d.update(1/60,bones,p,[0,0],()=>assert.fail('impact'))
 update(pose)
 d.water.energy=0
 d.water.put(100,500,0,0,0,0)
 update({...pose,...point(pose,0,3)})
 assert.equal(d.free.n,1)
 near(d.free.u[0],-180)
 update({...pose,...point(pose,0,6)})
 near(d.free.x[0],100)
 near(d.free.u[0],-180)
})
