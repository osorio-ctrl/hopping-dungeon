import test from 'node:test'
import assert from 'node:assert/strict'
import {grid} from '../web/water/mesh.js'
import {waterFlags} from '../web/water/coast.js'
import {contacts} from '../web/water/contact.js'
import {aeration} from '../web/water/aeration.js'
import {reconstruct} from '../web/water/isosurface.js'
import {point} from '../web/magic/coordinates.js'
const q={lon:179.99999,lat:7}
test('Indexed ocean tiles have continuous shared edges',()=>{
 for(const n of [65,129]){
   const {points,index}=grid(n)
   assert.equal(index.length,6*(n-1)**2)
   assert.ok(index.every(i=>i<n*n))
   const seen=new Set(index)
   assert.equal(seen.size,n*n)
   assert.equal(points.at(-1)-points[1],32)
 }
})
test('Independent underwater and bubble controls',()=>{
 for(const i of [0,1])for(const j of [0,1])
   assert.deepEqual(waterFlags(new URLSearchParams({inmersion:i,burbujas:j})),{immersion:!!i,bubbles:!!j})
})
test('A dive and exit at the dateline produce two crossings, no impulses on teleport',()=>{
 const hits=[],c=contacts((...args)=>hits.push(args)),body={}
 for(const [i,d] of [-1,1,1,-1].entries()){
  c.begin(q,100*i);c.move(body,point(q,i,0),d,.7)
 }
 assert.equal(c.info.crossings,2);assert.equal(hits.length,3)
 c.begin(q,500);c.move(body,point(q,500,0),0)
 assert.equal(hits.length,3)
 assert.ok(hits[0][4]<0&&hits[2][4]>0)
})
test('Bubbles rise to the moving interface, turn into foam, then expire',()=>{
 const a=aeration(()=>.45,32)
 a.entrain(q,0,2,.22,1,0,-3)
 const first=a.particles[0],z=first.z
 for(let j=0;j<60;j++)a.tick(.02,q,{u:0,v:0},()=>.1)
 assert.ok(first.z>z)
 for(let j=0;j<400;j++)a.tick(.02,q,{u:0,v:0},()=>.1)
 assert.ok(!first.air);assert.equal(a.particles.length,0)
})
test('Rest and airborne particle sheets form finite connected triangles without filling the void',()=>{
 const mesh=reconstruct(),p=[]
 for(const x of [-5000,5000])for(let i=0;i<8;i++)for(let j=0;j<5;j++)p.push(x+i*26,0,j*31,34,.3)
 const {points,indices}=mesh(p,p.length/2,p.length)
 assert.ok(indices.length>90&&indices.length%3===0)
 assert.ok(points.every(Number.isFinite))
 assert.ok(indices.every(i=>3*i<points.length))
 for(let i=0;i<indices.length;i+=3)assert.equal(Math.sign(points[3*indices[i]]),Math.sign(points[3*indices[i+1]]))
 assert.equal(mesh([],0,0).indices.length,0)
})

import {offshore} from '../web/water/offshore.js'
import {frameBudget} from '../web/water/budget.js'
test('Offshore LOD covers each cell once and retains every border and skirt index',()=>{
 for(const z of [10,11,13]){
  const mesh={vertexCountWithoutSkirts:4225,indexCountWithoutSkirts:24576,indices:new Uint16Array(24579),minimumHeight:0,maximumHeight:0}
  mesh.indices.set([4224,4250,4225],24576)
  const original=mesh.indices
  mesh.maximumHeight=1
  assert.equal(offshore(mesh,z).indices,original)
  mesh.maximumHeight=0
  const {indices,indexCountWithoutSkirts:n}=offshore(mesh,z)
  assert.deepEqual([...indices.slice(n)],[4224,4250,4225])
  const seen=new Set(indices.slice(0,n))
  for(let i=0;i<=64;i++)for(const v of [i,4160+i,65*i,65*i+64])assert.ok(seen.has(v))
  let area=0
  for(let i=0;i<n;i+=3){
   const [a,b,c]=indices.slice(i,i+3)
   const cross=(b%65-a%65)*(Math.floor(c/65)-Math.floor(a/65))-(c%65-a%65)*(Math.floor(b/65)-Math.floor(a/65))
   assert.ok(cross<0);area-=cross*.5
  }
  assert.equal(area,4096)
 }
})
test('Adaptive cost ignores isolated stalls and recovers after sustained fast frames',()=>{
 const b=frameBudget()
 let t=0;b.update(t,true)
 for(let i=0;i<120;i++)b.update(t+=i===7?145:8,true)
 assert.equal(b.stats.level,0)
 for(let i=0;i<65;i++)b.update(t+=33,true)
 assert.equal(b.stats.level,2)
 for(let i=0;i<900;i++)b.update(t+=8,true)
 assert.equal(b.stats.level,0)
})
test('The moving belly and back cross independently in both directions',()=>{
 const hits=[],c=contacts((...args)=>hits.push(args))
 const spine=new Float32Array(16)
 spine[0]=spine[5]=spine[10]=spine[15]=1
 for(let i=0;i<=48;i++){
   c.begin(q,100*i)
   c.whale({...q,heading:0,pitch:0,z:115+Math.abs(i-24)*10-120},spine)
 }
 assert.equal(c.info.crossings,4)
 assert.ok(hits.some(h=>h[4]>0)&&hits.some(h=>h[4]<0))
})
