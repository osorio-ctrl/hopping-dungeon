import {pressureHeight} from './pressure.js'
import {bands,surfaceLift} from './coast.js'
import {cell,mid,size} from './waves.js'
import {gridCoordinate} from './local.js'

function fade(a,b,x){
 const u=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return 1-u*u*(3-2*u)
}

// Match the linearly filtered RG height and alpha of the uploaded texture,
// including spin-up. The physics field can be a tick ahead of this image.
function parcel(pixels,x,y){
 const u=mid+x/cell,v=mid+y/cell
 const i=Math.floor(u),j=Math.floor(v)
 if(!pixels||i<0||j<0||i>=size-1||j>=size-1)return 0
 let height=0,mask=0
 for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
   const k=4*(i+dx+size*(j+dy))
   const w=(dx?u-i:1-u+i)*(dy?v-j:1-v+j)
   height+=w*(256*pixels[k]+pixels[k+1]-32768)
   mask+=w*pixels[k+3]
 }
 return height*mask/(18000*255)
}

function vertex(x,y,state){
 const {seconds,swell,energy,pixels,weight}=state
 const roll=energy*fade(15,58,Math.hypot(x,y))
 let dx=0,dy=0,h=0
 for(const [u,v,k,omega,a] of bands){
   const p=((x+swell.ox)*u+(y+swell.oy)*v)*k-seconds*omega
   const offset=.1875/k*Math.cos(p)
   dx+=offset*u;dy+=offset*v;h+=a*Math.sin(p)
 }
 const gain=weight*fade(13,16,Math.max(Math.abs(x),Math.abs(y)))
 return [x+dx*roll,y+dy*roll,pressureHeight(state.pressure,x,y)+h*roll+gain*parcel(pixels,x,y)-(x*x+y*y)/12742000]
}

// Locate the eye in the displaced triangles, not in the undisplaced grid.
// Start at the inverse Gerstner estimate and walk across any missed edges.
export function waterline(mobile=false){
 const n=mobile?120:192
 const axis=Float32Array.from({length:n+1},(_,i)=>gridCoordinate(Math.fround((2*i-n)/n)))
 function cellAt(x){
   let a=0,b=n
   while(b-a>1){const m=(a+b)>>1;if(axis[m]>x)b=m;else a=m}
   return a
 }
 return (x,y,state)=>{
   const {swell,seconds,energy}=state
   const roll=energy*fade(15,58,Math.hypot(x,y))
   let u=x,v=y
   for(let k=0;k<2;k++){
     let dx=0,dy=0
     for(const [a,b,f,omega] of bands){
       const s=.1875/f*Math.cos(((u+swell.ox)*a+(v+swell.oy)*b)*f-seconds*omega)
       dx+=a*s;dy+=b*s
     }
     u=x-roll*dx;v=y-roll*dy
   }
   let i=cellAt(u),j=cellAt(v)
   for(let attempt=0;attempt<10&&i>=0&&j>=0&&i<n&&j<n;attempt++){
     const a=vertex(axis[i],axis[j],state),c=vertex(axis[i+1],axis[j+1],state)
     const X=x-a[0],Y=y-a[1],cx=c[0]-a[0],cy=c[1]-a[1]
     const lower=X*cy-Y*cx>=0
     const b=lower?vertex(axis[i+1],axis[j],state):vertex(axis[i],axis[j+1],state)
     const bx=b[0]-a[0],by=b[1]-a[1],det=bx*cy-by*cx
     if(Math.abs(det)<1e-10)break
     const wb=(X*cy-Y*cx)/det,wc=(bx*Y-by*X)/det,wa=1-wb-wc
     if(wa< -1e-6){if(lower)i++;else j++}
     else if(wc< -1e-6){if(lower)j--;else i--}
     else return wa*a[2]+wb*b[2]+wc*c[2]
   }
   return surfaceLift(x+swell.ox,y+swell.oy,seconds,roll)+state.weight*parcel(state.pixels,u,v)
 }
}

// Keep the entire hysteresis band on the wet side of the renderer switch:
// the dry pass must never be visible from below the mesh.
export function interfaceDepth(eye,surface,previous){
 const depth=surface-eye
 return depth>=-(previous>.001?.032:.004)?Math.max(.002,depth):0
}
