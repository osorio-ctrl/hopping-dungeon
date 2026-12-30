import {section} from '../leviatham/body.js';
import {offset,point} from '../magic/coordinates.js';
// Contact sources keep no ownership of fluid parcels. Resolve crossing or
// travel in metres and cap the work per tick even in very dense schools.
export function contacts(disturb,trail){
 const history=new WeakMap()
 let budget=0,now=0,focus
 const info={impulses:0,crossings:0,whale:0}
 function begin(q,t){focus=q;now=t*.001;budget=20}
 function move(id,q,depth,radius=1,category='body'){
   if(!focus||!id||!Number.isFinite(q.lon+q.lat+depth+radius)||!budget)return
   const [dx,dy]=offset(focus,q)
   if(dx*dx+dy*dy>39*39)return
   let a=history.get(id)
   if(!a){history.set(id,{lon:q.lon,lat:q.lat,d:depth,t:now});return}
   const dt=now-a.t
   if(dt<.055)return
   const [x,y]=offset(a,q),v=(a.d-depth)/dt
   const crossing=(a.d>=0)!==(depth>=0),touch=Math.max(a.d,depth)>-radius
   a.lon=q.lon;a.lat=q.lat;a.d=depth;a.t=now
   const speed=Math.hypot(x/dt,y/dt,v)
   if(!touch||dt>.45||speed<.045||speed>(category==='whale'?950:140))return
   budget--;info.impulses++;if(crossing)info.crossings++;if(category==='whale')info.whale++
   const volume=Math.min(2.5,(crossing?.25:.042)*Math.min(12,speed)*Math.min(9,radius*radius+.12))
   if(category==='whale'&&(crossing||Math.abs(depth)<radius))
     info.wake={lon:q.lon,lat:q.lat,z:0,volume,speed,crossing}
   if(category==='animal'||category==='whale')
     trail?.(a,q,now,x/dt,y/dt,v,crossing?0:Math.max(0,depth-.4*radius),radius,crossing)
   disturb(q,volume,x/dt,y/dt,v,crossing?0:Math.max(0,depth-.4*radius),category==='animal'?.018:category==='whale'?.65:.11)
 }
 // Sample the moving hull at the station nearest the observer. The large
 // scale wake and displacement are simulated separately in hydraulics.js.
 const stations=Array.from({length:69},(_,i)=>section(i*200))
 const hull=[{},{}]
 function whale(p,spine){
   if(!focus||!spine||!p)return
   const [e,n]=offset(focus,p)
   if(e*e+n*n>18000**2)return
   const u=Math.sin(p.heading),v=Math.cos(p.heading),c=Math.cos(p.pitch),s=Math.sin(p.pitch)
   let x=0,y=0,h=0,d=Infinity,half=0
   for(let j=0;j<stations.length&&j*16+15<spine.length;j++){
     const i=j*16,[width,height,center]=stations[j]
     const along=spine[i+12]+center*spine[i+4],up=spine[i+13]+center*spine[i+5]
     const a=along*c+up*s,b=spine[i+14]+center*spine[i+6]
     const X=e-u*a-v*b,Y=n-v*a+u*b,D=X*X+Y*Y
     if(D>=d)continue
     // Elliptical cross-section projected onto the horizontal and vertical
     // axes after the procedural spine rotation and the global dive pitch.
     const hy=spine[i+5]*c-spine[i+4]*s,hz=spine[i+9]*c-spine[i+8]*s
     const radius=Math.hypot(width*hy,height*hz)
     if(D>(radius+105)**2)continue
     const lateral=Math.max(0,Math.sqrt(D)-100)/Math.max(1,radius)
     half=Math.hypot(height*hy,width*hz)*Math.sqrt(Math.max(0,1-lateral*lateral))
     x=X;y=Y;d=D;h=p.z+up*c-along*s
   }
   if(!Number.isFinite(d))return
   const r=5/Math.max(5,Math.sqrt(d)),q=point(focus,x*r,y*r)
   move(hull[0],q,half-h,4,'whale')
   move(hull[1],q,-half-h,4,'whale')
 }
 return {begin,move,whale,info}
}
