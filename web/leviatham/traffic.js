import {fleet,vehicleMesh,paintShop} from './vehicles.js';
import {random} from './body.js';
import {gravity} from '../water/basin.js';
import {add,sub,mul,cross,dot,unit} from './geometry.js';
import {worldScale} from '../fauna/species.js';

const {min,max,hypot,sin,cos,abs,exp,floor}=Math;
const clamp=(v,a,b)=>max(a,min(v,b));
const up=[0,1,0],G=gravity*worldScale;
const types=[0,1,0,1,2,3,4,5,6,2,0,1,6,7,8,0,2,1];
const green=t=>t%16<9.5;
const speed=type=>[24,28,23,32,18,27,21,19,15][type];
const poseAt=(spine,x)=>{
 const f=x/200,i=floor(f)*16,t=f-floor(f);
 const col=j=>[0,1,2].map(k=>spine[i+j+k]*(1-t)+spine[i+16+j+k]*t);
 const X=unit(col(0)),Z=unit(cross(X,col(4)));
 return {X,Y:cross(Z,X),Z,P:col(12)};
};
function locate(c){
 const q=c.lane.sample(c.d);
 c.x=q.x+cos(q.yaw)*c.offset;c.z=q.z-sin(q.yaw)*c.offset;
 c.y=q.y;c.yaw=q.yaw;c.slope=q.slope;
 c.fx=sin(q.yaw);c.fz=cos(q.yaw);
}
function mount(c,spine){
 const {X,Y,Z,P}=poseAt(spine,c.x);
 c.pos=add(add(P,Y,c.y),Z,c.z);
 const right=add(mul(X,c.fz),Z,-c.fx);
 c.forward=unit(add(add(mul(X,c.fx),Z,c.fz),Y,c.slope));
 c.up=cross(c.forward,right);
}

// Horizontal oriented rectangles, with separate elevations for overpasses.
// Return the minimum separating axis from a to b, or null for clear lanes.
export function contact(a,b){
 if(abs(a.y-b.y)>max(a.spec.h,b.spec.h))return null;
 const dx=b.x-a.x,dz=b.z-a.z;
 let depth=Infinity,nx=0,nz=0;
 for(const c of [a,b])for(const lateral of [false,true]){
   const x=lateral?c.fz:c.fx,z=lateral?-c.fx:c.fz;
   const radius=v=>(abs(x*v.fx+z*v.fz)*v.spec.l+abs(x*v.fz-z*v.fx)*v.spec.w)*.5;
   const gap=dx*x+dz*z,overlap=radius(a)+radius(b)-abs(gap);
   if(overlap<=0)return null;
   if(overlap<depth){depth=overlap;nx=gap<0?-x:x;nz=gap<0?-z:z}
 }
 return {depth,nx,nz};
}
export function impact(a,b,clock=0){
 const hit=contact(a,b);if(!hit)return false;
 const {nx,nz,depth}=hit;
 const normal=c=>c.fx*nx+c.fz*nz,side=c=>c.fz*nx-c.fx*nz;
 const approach=c=>normal(c)*c.speed+side(c)*c.slip;
 const impulse=1.12*max(0,approach(a)-approach(b))/(1/a.spec.mass+1/b.spec.mass);
 // One contact shared by the two cars. Keep its position and impulse
 // through physics substeps, even if cars have already separated at mix time.
 if(impulse>1){
   a.collision=b.collision={x:(a.x+b.x)*.5,y:(a.y+b.y)*.5+.7,z:(a.z+b.z)*.5,
     impulse,until:clock+.32};
 }
 for(const c of [a,b]){
   const sign=c===a?-1:1,j=sign*impulse/c.spec.mass;
   const push=sign*(depth+.02)*(c===a?b:a).spec.mass/(a.spec.mass+b.spec.mass);
   c.speed=clamp(c.speed+j*normal(c),-4,42);c.slip=clamp(c.slip+j*side(c),-7,7);
   c.d+=push*normal(c);c.offset=clamp(c.offset+push*side(c),-2,2);
   if(impulse>1)c.stun=max(c.stun,c===a?.46:.94);
   locate(c);
 }
 return impulse>1;
}

export function traffic(lanes,flow,capacity=224){
 const choosePaint=paintShop();
 const cars=[],rand=random(91738),stats={contacts:0,falls:0,floats:0,removed:0,spawned:0,waiting:0};
 let clock=0,next=0,serial=0,version=0,spine,pose;
 const lights=[[876,306],[275,874],[455,178],[302,719],[910,169],[718,830]];
 const junctions=lights.map(([u,v])=>({x:3000+2.5*u,z:v*2.5-1300,owner:null}));
 for(const lane of lanes){
   lane.stops=[];
   for(const [i,[u,v]] of lights.entries()){
     const x=3000+u*2.5,z=v*2.5-1300,node=lane.nearest(x,z);
     if(hypot(node.x-x,node.z-z)<24&&node.d>40&&node.d<lane.length-40){
       const east=abs(node.u)>abs(node.v),junction=junctions[i];
       lane.stops.push({d:node.d-33,junction,red:t=>((t+i*3)%20<10)===east});
     }
   }
   if(lane.line===0||lane.line===7){
     const z=(lane.direction?1:-1)*250;
     const stop=lane.nearest(5092-.19*z,z);
     lane.stops.push({d:stop.d-30,red:t=>!green(t)});
   }
 }
 function spawn(lane,d,type){
   const c={lane,d,type,spec:fleet[type],id:++serial,offset:0,slip:0,speed:0,stun:0,age:0,
     state:'road',wheel:0,braking:false,want:speed(type)*(.83+rand()*.26)};
   locate(c);c.speed=c.want*.67;
   const nearby=[];
   for(const a of cars){
     if(a.state!=='road')continue;
     const distance=hypot(c.x-a.x,c.z-a.z);
     if(distance<(c.spec.l+a.spec.l)/2+8)return;
     if(distance<145)nearby.push(a.paint[0]);
   }
   if(spine){
     mount(c,spine);
     if(altitude(c.pos)<sea(c.pos)[0]+c.spec.h||dot(c.up,vertical())<.84)return;
   }
   c.paint=choosePaint(type,nearby);
   cars.push(c);stats.spawned++;return c;
 }
 // Start with a full working rush hour, including all nine silhouettes.
 for(const [i,type] of [4,0,1,2,3,5,6,7,8].entries()){
   if(cars.length>=capacity)break;
   const lane=lanes[i%2],z=[32,78,-12,-57,-91,4,107,-111,-231][i];
   const node=lane.nearest(5092-.19*z,z);
   spawn(lane,node.d,type);
 }
 for(let i=0;cars.length<capacity&&i<capacity*6;i++){
   const lane=lanes[i%lanes.length];
   spawn(lane,24+rand()*(lane.length-48),types[floor(rand()*types.length)]);
 }
 function vertical(){return pose?[-sin(pose.pitch),cos(pose.pitch),0]:up}
 function altitude(p){return (pose?.z||0)+dot(p,vertical())}
 function sea(p){return flow?.seaAt(p[0],p[2])??[0,0,0]}
 function detach(c,wet){
   c.state=wet?'float':'fall';c.age=0;c.ttl=9+rand()*8;
   c.velocity=mul(c.forward,c.speed);
   if(!wet&&c.deckVelocity){
     // Carry the horizontal motion, but limit the catapult effect of a
     // kilometre-wide rotating deck at the instant the tyres lose grip.
     const verticalSpeed=dot(c.deckVelocity,up);
     c.velocity=add(add(c.velocity,c.deckVelocity),up,clamp(verticalSpeed,-64,64)-verticalSpeed);
   }
   c.spin=(.55+rand())*(rand()<.5?1:-1);
   if(wet)stats.floats++;else stats.falls++;
 }
 function free(c,dt){
   const Y=vertical();
   const [level,u,v]=sea(c.pos);
   const immersion=level-altitude(c.pos);
   if(immersion>0&&c.state==='fall'||c.state==='float'){
     const [x,,z]=c.pos,[vx,vy,vz]=c.velocity
     const energy=c.state==='fall'?Math.abs(vy)*.15:dt*hypot(vx-u,vz-v)*.13
     flow?.vehicleWake?.(x,z,vx,vz,energy)
   }
   if(c.state==='fall'&&immersion>0){
     c.state='float';stats.floats++;
     c.velocity=mul(c.velocity,min(1,24/(hypot(...c.velocity)||1)));
   }
   if(c.state==='float'){
     // A fast dive can carry the deck many metres below sea level within
     // a single frame. Resolve that penetration before the buoyancy step.
     const draft=c.spec.h*(c.type>=7?.54:.34);
     if(immersion>c.spec.h||immersion< -c.spec.h){
       c.pos=add(c.pos,Y,immersion-draft);
       c.velocity=add(c.velocity,Y,-dot(c.velocity,Y));
     }
     const submerged=clamp((level-altitude(c.pos))/draft,0,2);
     const drag=1-exp(-dt*1.85*submerged);
     c.velocity=add(c.velocity,Y,G*(submerged-1)*dt);
     c.velocity=add(mul(c.velocity,1-drag),[u,0,v],drag);
     c.up=unit(add(c.up,sub(Y,c.up),min(1,dt*2.7)));
     const right=unit(cross(c.up,c.forward));
     c.forward=unit(cross(right,c.up));
   }else{
     c.velocity=add(mul(c.velocity,exp(-dt*.09)),Y,-G*dt);
     const t=dt*c.spin,f=c.forward;
     c.forward=add(mul(f,cos(t)),c.up,sin(t));
     c.up=add(mul(c.up,cos(t)),f,-sin(t));
   }
   c.pos=add(c.pos,c.velocity,dt);
   c.age+=dt;
 }
 function step(dt){
   clock+=dt;
   const buckets=new Map(),key=(i,j)=>i*1024+j;
   const driving=[];
   for(const c of cars){
     if(c.collision&&clock>c.collision.until)c.collision=null;
     if(c.state!=='road'){free(c,dt);continue}
     const i=floor(c.x/64),j=floor(c.z/64),k=key(i,j);
     c.i=i;c.j=j;
     if(!buckets.has(k))buckets.set(k,[]);
     buckets.get(k).push(c);driving.push(c);
   }
   // Clear the entire rear axle before admitting another direction.
   // A green light is permission to enter only if the junction is free.
   for(const j of junctions){
     const c=j.owner;
     if(c&&(c.state!=='road'||c.d>c.release||c.d>c.lane.length||c.stall>12))j.owner=null;
   }
   const pairs=[];
   stats.waiting=0;
   for(const c of driving){
     let goal=c.want;
     for(const s of c.lane.stops){
       const gap=s.d-c.d-c.spec.l/2;
       if(gap<-.5||gap>100)continue;
       const j=s.junction;
       if(j&&j.owner===c)continue;
       if(s.red(clock)||j?.owner){
         goal=min(goal,Math.sqrt(max(0,gap)*13));
       }else if(j&&gap<max(3,c.speed*c.speed/25+1)){
         j.owner=c;c.release=s.d+64+c.spec.l/2;
       }
     }
     for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
       const group=buckets.get(key(i,j));if(!group)continue;
       for(const a of group){
         if(a===c||abs(a.y-c.y)>8)continue;
         const dx=a.x-c.x,dz=a.z-c.z;
         if(c.id<a.id&&abs(dx)<28&&abs(dz)<28)pairs.push(c,a);
         const ahead=c.fx*dx+c.fz*dz,across=abs(c.fz*dx-c.fx*dz);
         const align=a.fx*c.fx+a.fz*c.fz;
         if(ahead<=0||ahead>62||align<-.3||across>(a.spec.w+c.spec.w)*.5+1.22)continue;
         if(align<.65&&a.id>c.id)continue;
         const gap=ahead-(a.spec.l+c.spec.l)/2-3.3;
         goal=min(goal,max(0,min(gap*1.16,a.speed*max(0,align)+.7*(gap-c.speed*.64))));
       }
     }
     if(c.stun>0)goal=0;
     c.stun=max(0,c.stun-dt);c.braking=goal<c.speed-.35||goal<.55;
     c.speed+=clamp(goal-c.speed,-14*dt,(c.type>=7||c.type===4?2.6:5.3)*dt);
     if(c.speed<.55)stats.waiting++;
     // A damaged or boxed-in vehicle must not lock an entire route.
     if(c.lastProgress==null||c.d>c.lastProgress+4){c.lastProgress=c.d;c.stall=0}
     else c.stall+=dt;
     c.d+=c.speed*dt;c.wheel+=c.speed*dt/c.spec.r;
     c.slip*=exp(-dt*4);c.offset=clamp((c.offset+c.slip*dt)*exp(-dt*1.8),-2,2);
     locate(c);
   }
   for(let i=0;i<pairs.length;i+=2)if(impact(pairs[i],pairs[i+1],clock))stats.contacts++;
   for(let i=cars.length-1;i>=0;i--){
     const c=cars[i];
     if(c.destroyed||(c.state==='road'?c.d>c.lane.length||c.stall>34+c.id%11:c.age>=c.ttl)){
       for(const j of junctions)if(j.owner===c)j.owner=null;
       cars.splice(i,1);stats.removed++;
     }
   }
   if(cars.length<capacity&&clock>=next){
     next=clock+.095;
     for(let j=0;j<5;j++){
       const lane=lanes[floor(rand()*lanes.length)];
       // After a mass evacuation replenish from different streets, including
       // the bridge approaches. A blocked or flooded entry is skipped.
       const depleted=driving.length<capacity*.84;
       const entry=depleted?24+rand()*(lane.length-48):16;
       if(spawn(lane,entry,types[floor(rand()*types.length)]))break;
     }
   }
 }
 function update(dt,bones,location){
   spine=bones;pose=location;
   dt=clamp(dt,0,.48);
   const Y=vertical();
   for(const c of cars){
     if(c.state==='road'){
       const last=c.pos;
       mount(c,spine);
       if(!pose&&last&&dt>0)c.deckVelocity=mul(sub(c.pos,last),1/dt);
       if(altitude(c.pos)<sea(c.pos)[0]-c.spec.h*.18)detach(c,true);
       else if(dot(c.up,Y)<.35)detach(c,false);
     }else if(pose){
       c.pos[0]+=pose.speed*dt;c.pos=add(c.pos,Y,-pose.vertical*dt);
     }
   }
   const steps=Math.ceil(dt*30);
   for(let k=0;k<steps;k++)step(dt/steps);
   for(const c of cars)if(c.state==='road')mount(c,spine);
   version++;
 }
 return {cars,stats,update,capacity,get clock(){return clock},get version(){return version}};
}

// XYZ, wheel phase, brake, clock, body RGB24, roof RGB24, forward and up.
export const motorStride=14;
// Shared immutable body meshes. Rigid frames, wheels, paint and lights
// are streamed, in two resolutions, to both renderers.
export function addTraffic(model,flow){
 if(!model.city?.lanes)return;
 const sim=model.traffic=traffic(model.city.lanes,flow,model.city.walkable?23:224);
 const groups=[];
 for(const {type,name} of fleet)for(const far of [false,true]){
   const patch={name:'Tráfico · '+name,x:4300,reach:1400,motor:true,mesh:vehicleMesh(type,far),
     roots:new Float32Array(motorStride*sim.capacity),until:far?6500:1500,from:far?1500:0,instances:0};
   groups.push(patch);model.landscape.push(patch);
 }
 const signals={name:'Semáforos · London Bridge',x:5092,reach:140,motor:true,mesh:vehicleMesh(9),
   roots:new Float32Array(2*motorStride),until:2400,instances:2};
 if(!model.city.walkable)model.landscape.push(signals);
 const advance=sim.update;
 sim.update=(dt,spine,pose,eye)=>{
   advance(dt,spine,pose);
   const a=-Math.atan(.19);
   signals.instances=0;
   if(!model.city.walkable)for(const t of [-1,1]){
     const x=5092+t*(26*cos(a)+270*sin(a)),z=t*(270*cos(a)-26*sin(a));
     if(model.damage?.missing(x,1166,z))continue;
     const {P,X,Y,Z}=poseAt(spine,x);
     const pos=add(add(P,Y,1161),Z,z);
     signals.roots.set([...pos,0,0,sim.clock,0,0,...add(mul(X,sin(a)),Z,cos(a)),...Y],signals.instances++*motorStride);
   }
   for(const g of groups)g.instances=0;
   for(const c of sim.cars){
     const d2=eye?(c.pos[0]-eye[0])**2+(c.pos[1]-eye[1])**2+(c.pos[2]-eye[2])**2:0;
     if(d2>820**2)continue;
     const data=[...c.pos,c.wheel,c.braking?1:0,sim.clock+c.id*.03,...c.paint,...c.forward,...c.up];
     for(let i=2*c.type;i<2*c.type+2;i++){
       if(eye&&Boolean(i%2)!==(d2>145**2))continue;
       const g=groups[i];g.roots.set(data,g.instances++*motorStride);
     }
   }
 };
 return sim;
}
