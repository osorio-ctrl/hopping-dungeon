import test from 'node:test'
import assert from 'node:assert/strict'
import {interfaceDepth,waterline} from '../web/water/waterline.js'
import {seaGrid} from '../web/water/local.js'
import {bands} from '../web/water/coast.js'
import {mid,size} from '../web/water/waves.js'

test('A descent never exposes the dry pass under the surface, even in the deadband',()=>{
 let depth=0
 const states=[.1,.01,.003,-.007,-.5,.006,.03,.04].map(eye=>!!(depth=interfaceDepth(eye,0,depth)))
 assert.deepEqual(states,[false,false,true,true,true,true,true,false])
 assert.equal(interfaceDepth(21,24,0),3)
})

test('The waterline follows the two actual displaced triangles on desktop and mobile',()=>{
 for(const mobile of [false,true]){
   const sea=waterline(mobile),{points,index}=seaGrid(mobile)
   const s={seconds:0,energy:.91,weight:0,swell:{ox:1203,oy:-501}}
   // Forward-project triangle interiors independently of the inverse lookup.
   function at(i){
     const x=points[2*i],y=points[2*i+1]
     let X=x,Y=y,Z=-(x*x+y*y)/12742000
     for(const [a,b,k,omega,h] of bands){
       const phase=k*((x+s.swell.ox)*a+(y+s.swell.oy)*b)-s.seconds*omega
       X+=s.energy*.1875*a*Math.cos(phase)/k
       Y+=s.energy*.1875*b*Math.cos(phase)/k
       Z+=s.energy*h*Math.sin(phase)
     }
     return [X,Y,Z]
   }
   const n=Math.sqrt(points.length/2)-1
   for(let i=0;i<180;i++){
     s.seconds=i*.23
     const j=6*((n/2+i%35-17)*n+n/2+(i*7)%39-19)+3*(i%2)
     const a=at(index[j]),b=at(index[j+1]),c=at(index[j+2])
     const [x,y,h]=a.map((v,k)=>v*.2+b[k]*.45+c[k]*.35)
     assert.ok(Math.abs(sea(x,y,s)-h)<.00001)
   }
 }
})

test('Camera uses the uploaded particle mask and spin-up weight',()=>{
 const pixels=new Uint8Array(size*size*4)
 const k=4*(mid+size*mid),height=32768+9000
 pixels.set([height>>8,height&255,0,102],k)
 const s={seconds:0,energy:0,weight:.5,pixels,swell:{ox:0,oy:0}}
 assert.ok(Math.abs(waterline()(0,0,s)-.1)<1e-6)
})
