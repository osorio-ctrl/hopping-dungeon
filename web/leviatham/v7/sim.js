import {passages} from './passages.js';
import {cityDamage} from '../damage.js';
import {locomotion} from '../../mage/motion.js';
import {strideOnDeck} from '../footing.js';
import {orbitCamera,follow} from '../../mage/camera.js';
const HD={cityDamage,locomotion,strideOnDeck,orbitCamera,follow};
const Trial=(()=>{
const G=HD
const {min,max,abs,hypot,cos,sin,PI,atan2,ceil,floor}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
function wall(f,fn){
 let openings=new Map(f.openings.map(t=>[t.id,t]))
 for(let w of f.walls){
 let [x,z]=w.a,u=w.b[0]-x,v=w.b[1]-z,L=hypot(u,v),a=atan2(v,u)
 if(L<.001)continue
 function section(l,r,y,h,type){
 if(r-l<=.001||h<=.001)return
 let t=(l+r)*.5/L
 fn({x:x+t*u,z:z+t*v,y,h,w:r-l,d:w.thickness,a,skin:w.skin,type})
 }
 let o=openings.get(w.openings[0])
 if(o){
 let l=o.at-o.width/2,r=o.at+o.width/2
 section(0,l,0,w.height,'muro');section(r,L,0,w.height,'muro')
 section(l,r,0,o.sill,'antepecho');section(l,r,o.sill+o.height,w.height-o.sill-o.height,'dintel')
 }else section(0,L,0,w.height,'muro')
 }}
function hit(b,x,z,r){
 if(b.retracted||b.displayOnly)return false
 let dx=x-b.x,dz=z-b.z
 if(abs(dx)>b.bound+r||abs(dz)>b.bound+r)return false
 let u=max(0,abs(dx*b.c+dz*b.s)-b.w/2),v=max(0,abs(dz*b.c-dx*b.s)-b.d/2)
 return u*u+v*v<r*r
}
function coll(b){b.c=cos(b.a||0);b.s=sin(b.a||0);b.bound=(b.w+b.d)*.5;return b}
function inside(x,z,q){let ok=false
 for(let i=0,j=q.length-1;i<q.length;j=i++){let [a,b]=q[i],[c,d]=q[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)ok=!ok}return ok}
function scene(m,f,station=0){
 let net=!!m.parts,blocks=[],solids=[],things=[],doors=[],supports=[]
 const openings=[]
 let clear=net?m.h:m.clear
 if(!net){
 const cuts=passages[m.plotId];
 // Recess only the partition at a surveyed pinch point. Preserve the
 // lintel, the outside skin and every functional door in the building.
 function partition(b,i=0){
  if(cuts&&!b.skin&&b.y===0)for(;i<cuts.length;i++){
   const [x,z]=cuts[i],u=x-b.x,v=z-b.z,c=cos(b.a),s=sin(b.a);
   if(abs(v*c-u*s)>1.43)continue;
   const d=u*c+v*s,l=max(-b.w/2,d-1.95),r=min(b.w/2,d+1.95);
   if(r<=l)continue;
   const piece=(a,e,y,h)=>{if(e-a>.001&&h>.001)partition({...b,x:b.x+c*(a+e)/2,z:b.z+s*(a+e)/2,w:e-a,y,h},i+1)};
   piece(-b.w/2,l,0,b.h);piece(r,b.w/2,0,b.h);piece(l,r,5.246,b.h-5.246);
   openings.push({x:b.x+c*(l+r)/2,z:b.z+s*(l+r)/2,c,s,w:r-l+.06,y:0,h:5.246});
   return;
  }
  b.material=b.skin?'ladrillo':'yeso';b.isWall=true;b.id='W'+blocks.length
 blocks.push(coll(b));solids.push(b);if(b.skin&&b.y===0&&b.h>=clear-.05)supports.push(b)
 }
 wall(f,partition)
 doors=f.openings.filter(o=>o.kind!=='ventana')
 for(const o of doors){
  const [x,z]=o.center,[u,v]=o.axis
  const bar=o.bar=coll({x,z,a:atan2(v,u),w:o.width,d:o.kind==='entrada'?.645:.24,h:o.height,y:0,id:o.id,leaf:true,material:'madera'})
  solids.push(bar);blocks.push(bar)
 }
 // Resolve the fixture relation before building bodies. The same food on
 // an ordinary kitchen table is still a normal physical prop.
 const displays=new Map()
 for(const o of f.objects){
  if(o.stock||o.name==='Expositor'||o.name==='Perchero')displays.set(o.id,'stock')
  if(o.name==='Caja de venta'||o.name==='Vitrina')displays.set(o.id,'checkout')
 }
 for(let o of f.objects){
 const stored=o.rel==='dentro'
 // Furniture supports loose props and remains destructible. Only loose
 // items and chairs receive impulses, never a player-sized navigation hull.
 const loose=/^(Silla|Taburete)\b/.test(o.name)||max(o.w,o.d)<=1.8&&o.h<=2.1&&!/^(Mesa|Mesilla|Estante|Armario|Mostrador)/.test(o.name)
 let b=coll({...o,walkThrough:true,loose,stored,home:[o.x,o.y,o.z],a:o.assembly?o.angle:0,mobile:loose&&(o.meta.movable||o.meta.body==='dinámico'),isObject:true,color:o.meta.color,material:o.meta.material})
 if(displays.has(o.id)||displays.has(o.parent)){
  b.displayOnly=true;b.mobile=false
  b.forSale=displays.get(o.parent)==='stock'&&o.rel==='sobre'
 }
 // Keep a clear landing strip around the elevator by making the landing walkable.
 if(o.name==='Ascensor'&&doors.some(d=>hit(b,...d.center,2.55)))b.landing=true
 blocks.push(b);things.push(b);if(!b.displayOnly&&!stored&&!b.landing&&o.meta.collision&&o.y<3.55&&o.h>.18)solids.push(b)
 }
 }else{
 for(let o of m.parts)if(o.role!=='planta alta'&&o.role!=='enlace'&&abs(o.s-station)<95){
 let b=coll({...o,x:o.s,a:0,material:o.mat,mobile:o.role==='móvil',isWall:o.role==='muro'})
 blocks.push(b);if(b.role!=='piso'&&b.y+b.h>.45&&b.y<3.5&&b.role!=='detalle')solids.push(b)
 if(b.mobile)things.push(b)
 }
 }
 function valid(x,z,r=.96,y=0,skip=null){
 if(net?(x<r||x>m.L-r||abs(z)>m.w/2-r):!inside(x,z,m.footprint))return false
 for(let b of solids)if(!b.walkThrough&&!b.dead&&!b.stored&&!b.held&&b!==skip&&y<b.y+b.h-.1&&y+3.511>b.y+.05&&hit(b,x,z,r))return false
 return true
 }
 function sample(x,z,y){return {height:valid(x,z,.96,y)?0:Infinity,ceiling:clear}}
 function spawn(room){
 if(net)return [clamp(station,1,m.L-1),m.walkway]
 let {x,z}=room
 let good=(a,b)=>{
 if(!inside(a,b,room.polygon)||!valid(a,b,1.5))return false
 for(let i=0;i<8;i++){
 let u=i*PI/4
 if(!inside(a+cos(u)*1.5,b+sin(u)*1.5,room.polygon))return false
 }
 return true
 }
 if(good(x,z))return [x,z]
 for(let k=1;k<=10;k++)for(let j=0;j<16;j++){
 let a=x+.45*k*cos(j*PI/8),b=z+.45*k*sin(j*PI/8)
 if(good(a,b)&&openingView({m,f,blocks},agent(a,b),room).dist>=6.98)return [a,b]
 }
 let xs=room.polygon.map(p=>p[0]),zs=room.polygon.map(p=>p[1]),highX=max(...xs)-1.49,highZ=max(...zs)-1.49
 for(let a=min(...xs)+1.5;a<highX;a+=.26)for(let b=min(...zs)+1.5;b<highZ;b+=.26){
 if(good(a,b)&&openingView({m,f,blocks},agent(a,b),room).dist>=6.98)return [a,b]
 }
 if(inside(x,z,room.polygon)&&valid(x,z))return [x,z]
 for(let r=.25;r<max(room.w,room.d);r+=.32)for(let u=0;u<6.28;u+=.38){
 let a=x+r*cos(u),b=z+r*sin(u)
 if(inside(a,b,room.polygon)&&valid(a,b))return [a,b]
 }
 return null
 }
 return {m,f,net,station,clear,openings,blocks,things,solids,doors,supports,valid,sample,spawn}
}
function agent(x,z){return {x,z,y:0,travel:0,body:G.locomotion()}}
function walk(s,q,a,dt,power=1,run=false,jump=false){
 let x=q.x,z=q.z
 G.strideOnDeck(s,q,q.body,{direction:a,strength:power,run,jump,canGrip:false},dt)
 if(!isFinite(q.x+q.y+q.z)||!s.valid(q.x,q.z,.96,q.body.lift)&&!s.valid(q.x,q.z)){
 Object.assign(q,agent(x,z));return 0
 }
 return hypot(q.x-x,q.z-z)
}
function camera(s,q,rig,yaw,pitch,zoom,dt,overview=false){
 // Keep the requested boom. Only the geometry in front of the avatar can fade.
 let out=G.orbitCamera(rig,dt,2.06+q.body.lift,zoom,pitch,()=>({height:0,ceiling:Infinity,solid:false}),false)
 let r=out.range,dy=sin(out.angle),dx=sin(yaw)*cos(out.angle),dz=cos(yaw)*cos(out.angle)
 let start=[q.x,out.pivot,q.z],eye=[q.x+dx*r,out.pivot+dy*r,q.z+dz*r],first=r
 for(let b of s.blocks){
 if(b.walkThrough||b.stored||b.retracted||b.displayOnly||b.dead||b.h<.18||b.role==='piso')continue
 let u=q.x-b.x,v=q.z-b.z
 if(abs(u)>r+b.bound||abs(v)>r+b.bound)continue
 let lo=.01,hi=first
 function clip(a,k,w){
 if(abs(k)<1e-7)return abs(a)<=w
 let a1=(-w-a)/k,a2=(w-a)/k
 lo=max(lo,min(a1,a2));hi=min(hi,max(a1,a2));return lo<=hi
 }
 if(clip(u*b.c+v*b.s,dx*b.c+dz*b.s,b.w/2+.11)&&clip(v*b.c-u*b.s,dz*b.c-dx*b.s,b.d/2+.11)&&clip(out.pivot-b.y-b.h/2,dy,b.h/2+.18))first=min(first,lo)
 }
 let blocked=!overview&&first<r-.03
 rig.fade=clamp(G.follow(rig,'mask',blocked?1:0,dt,38),0,1)
 return {start,eye,first,blocked,fade:rig.fade,range:r}
}
function openingView(s,q,room){
 let a0=(room?.camera?.yawDegrees?.[0]||0)*PI/180
 let view
 for(let i=0;i<16;i++){
 let yaw=a0+i*PI/8, c=camera(s,q,{},yaw,.31,7,.016)
 let dist=min(c.first,7)
 if(!view||dist>view.dist)view={yaw,dist}
 if(dist>6.98)break
 }
 return view
}
function contact(s,q,phys,dir){
 for(let b of s.things)if(b.mobile&&!b.stored&&!b.held&&!b.dead&&b.meta?.collision!==false&&b.y<3.4&&hit(b,q.x,q.z,1.08)){
 let a=sin(dir),d=-cos(dir)
 if((b.x-q.x)*a+(b.z-q.z)*d<=0)continue
 return phys.push(b,a,d,1.7)?b:null
 }
}
function physical(s){
 // cityDamage uses a bounded London chart. Centre each streamed rail window
 // in that chart, and query the live bodies rather than stale rest boxes.
 const origin=s.net?s.station:0
 const city={pavement:()=>1300,contact(x,y,z,r){
   x+=origin-4000;y-=1300
   const part=s.blocks.find(b=>!b.dead&&!b.stored&&!b.held&&b.y<y+r&&b.y+b.h>y-r&&hit(b,x,z,r))
   if(part)return {color:tint(part),light:part.meta?.massKg<1||part.material==='madera'}
 }}
 const engine=G.cityDamage({city},Object.create(null))
 const tint=b=>typeof b.color==='string'?parseInt(b.color.slice(1),16):b.color??(b.skin?0xa25c43:b.isWall?0xd6bf98:0x986b43)
 if(s.net){
  const water=s.blocks.find(b=>b.role==='canal')
  if(water)engine.setSea((x,z)=>abs(z-water.z)<water.d/2?1300.08:-Infinity)
 }
 let moving=[],lost=0,steps=0,revision=0
 const weight=s.supports.reduce((n,b)=>n+b.w,0)
 for(const b of s.supports)b.structural=true
 s.scars??=[]
  function push(o,dx,dz,power=4){
 if(!o||o.dead||o.held||o.stored||!o.mobile)return false
 if(!moving.includes(o)){o.vx=0;o.vz=0;o.vy=0;moving.push(o)}
 o.vx+=dx*power;o.vz+=dz*power;o.vy+=min(2,power*.29)
 if(!o.freed){
 o.freed=true
 for(let c of s.things)if(c.parent===o.id&&c.mobile&&!c.dead&&!c.freed)push(c,dx,dz,power*.52)
 }
 revision++;return true
 }
 function strike(b,radius=2.35,px=b?.x,py=b?.y+min(2,b?.h*.5),pz=b?.z){
 if(!b||b.dead)return false
 if(b.displayOnly||b.stored||b.held)return false
 radius=min(12,max(.62,radius))
 // Small contacts shove the prop. A repeated blow or a heavy impact
 // goes through the city's existing fracture and fragment pipeline.
 if(b.mobile&&radius<1.1&&!b.bruised){
  b.bruised=true
  const d=max(.05,hypot(b.x-px,b.z-pz))
  return push(b,(b.x-px)/d,(b.z-pz)/d,min(8,3+radius))
 }
 const ok=engine.breakAt(4000+px-origin,1300+py,pz,radius,{color:tint(b)})
 if(!ok)return false
 for(let o of s.blocks.slice()){
 if(o.dead||o.held||o.stored||o.role==='piso'||o.role==='bóveda')continue
 let near=hit(o,px,pz,radius)&&o.y<=py+radius&&o.y+o.h>=py-radius
 if(!near)continue
 if(o.mobile&&o!==b&&radius<1.1){push(o,(o.x-px)/radius,(o.z-pz)/radius);continue}
 if(o.isWall){
 const cut=(px-o.x)*o.c+(pz-o.z)*o.s
 const left=max(-o.w/2,cut-radius),right=min(o.w/2,cut+radius)
 const low=max(o.y,py-radius),high=min(o.y+o.h,py+radius)
 if(right<=left||high<=low)continue
 s.scars.push({x:o.x+o.c*(left+right)/2,z:o.z+o.s*(left+right)/2,y:low,h:high-low,w:right-left,c:o.c,s:o.s,skin:o.skin})
 function retain(l,r,y,h){
 if(r-l<.02||h<.02)return
 const part=coll({...o,y,h,w:r-l,x:o.x+o.c*(l+r)/2,z:o.z+o.s*(l+r)/2,id:o.id+'-'+s.blocks.length})
 s.solids.push(part);s.blocks.push(part)
 }
 retain(-o.w/2,left,o.y,o.h)
 retain(right,o.w/2,o.y,o.h)
 retain(left,right,o.y,low-o.y)
 retain(left,right,high,o.y+o.h-high)
 }
 o.dead=true
 s.onBreak?.(o)
 }
 for(const o of s.things)if(!o.displayOnly&&o.parent&&!o.dead&&!o.freed&&s.things.some(t=>t.id===o.parent&&t.dead)){
  o.stored=false;o.mobile=o.loose!==false;push(o,.4,.1,1)
 }
 // Only count the missing cross section, never the entire original wall.
 lost=weight-s.blocks.reduce((n,b)=>n+(b.structural&&!b.dead&&b.y<=1.6&&b.y+b.h>1.6?b.w:0),0)
 revision++
 return true
 }
 function step(dt){
 steps++
 if(engine.bits.length)engine.step(dt,null)
 for(let i=moving.length-1;i>=0;i--){
 let o=moving[i];if(o.dead||o.held){moving.splice(i,1);continue}
 let drag=Math.exp(-dt*2.85);o.vx*=drag;o.vz*=drag;o.vy-=15*dt
 let r=min(.95,max(.1,min(o.w,o.d)/2)),x=o.x+o.vx*dt,z=o.z+o.vz*dt
 let allow=s.net?x>r&&x<s.m.L-r&&abs(z)<s.m.w*.5-r:inside(x,z,s.m.footprint)
 let floorY=0
 if(allow)for(let b of s.solids)if(b!==o&&!b.dead&&hit(b,x,z,r)){
 if(o.y>=b.y+b.h-.12){floorY=max(floorY,b.y+b.h);continue}
 if(o.y+o.h>b.y){allow=false;break}
 }
 if(allow){o.x=x;o.z=z}else{o.vx*=-.35;o.vz*=-.35}
 o.y+=o.vy*dt;if(o.y<=floorY){o.y=floorY;o.vy=o.vy< -1?-o.vy*.24:0}
 if(o.vy===0&&abs(o.vx)+abs(o.vz)<.12){moving.splice(i,1);revision++}
 }
 }
 return {origin,engine,step,moving,push,strike,get revision(){return revision},get collapse(){return weight>0&&lost/weight>.6}}
}
function collapse(m){
 let supports=m.floors.map(f=>{let points=[];wall(f,b=>{if(b.skin&&b.y===0&&b.h>m.clear-.1)points.push(b)});return points})
 let floors=supports.map((a,i)=>({i,y:i*m.pitch,v:0,state:'en pie',supports:a,alive:a.length,roll:0}))
 function remove(k,n=1){
 let f=floors[k];f.alive=max(0,f.alive-n)
 for(let j=k;j<floors.length;j++){
 let t=floors[j];if(j===k&&t.alive>t.supports.length*.36)break
 t.state='caída'
 }
 }
 function step(dt){for(let f of floors)if(f.state==='caída'){
 f.v+=15*dt;f.y-=f.v*dt
 let stop=f.i*.52
 f.roll=min(.19,f.roll+dt*.115)
 if(f.y<=stop){f.y=stop;f.state='escombro';f.v=0}
 }}
 return {floors,remove,step}
}
return {openingView,contact,scene,agent,inside,wall,hit,walk,camera,physical,collapse}
})()


export {Trial};
