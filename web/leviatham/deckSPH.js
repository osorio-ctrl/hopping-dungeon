import {streetWater} from './streetWater.js';
// Run the very same solver as leviatham-ink.html in the chart of the
// moving back. Never sample the ribbons/overflow geometry as water.
import {offset} from '../magic/coordinates.js';
import {backgroundWater} from './waterThread.js';
import {chart,restoreChart} from '../ink/fluid.js';
import {SPH} from '../ink/sph.js';

const step=1/60;
const {min,max,floor,abs,sin,cos}=Math;
const fields=['x','y','z','u','v','w','life','foam'];
function erase(s,i){
 const end=--s.n;
 for(const f of fields)s[f][i]=s[f][end];
 s.lost++;
}
function sample(b,x,j){
 const f=min(72,max(0,x*.005)),i=min(71,floor(f)),k=16*i+j;
 return b[k]+(b[k+16]-b[k])*(f-i);
}
// Convert from the dorsal chart to the horizontal course frame in metres.
// The third coordinate is across the whale. The second is sea-relative.
function place(out,b,x,y,z,base,c,s){
 const f=min(72,max(0,x*.005)),i=min(71,floor(f))*16,t=f-i/16;
 const ax=b[i+12]+b[i+4]*y+b[i+8]*z,ay=b[i+13]+b[i+5]*y+b[i+9]*z,az=b[i+14]+b[i+6]*y+b[i+10]*z;
 const a=ax+t*(b[i+28]+b[i+20]*y+b[i+24]*z-ax);
 const h=ay+t*(b[i+29]+b[i+21]*y+b[i+25]*z-ay);
 out[0]=a*c+h*s;out[1]=base+h*c-a*s;
 out[2]=az+t*(b[i+30]+b[i+22]*y+b[i+26]*z-az);
}
export function deckSPH(model,asyncMode=false,prepared=null){
 const map=prepared?restoreChart(prepared):chart(model);
 const water=new SPH(map),free=new SPH({seed:[]});
 // Secondary foam is cosmetic. Bound its neighbour searches separately
 // from the conserved liquid, which keeps its full resolution.
 water.whiteBudget=1250;free.whiteBudget=480;
 const at=new Float64Array(3),next=new Float64Array(3);
 const wet=new Uint8Array(water.initial);
 const data=new Float32Array((30000)*5);
 const stats={engine:'ink/SPH',particles:0,airborne:0,white:0,returned:0,filled:0,generated:0,recycled:0,jets:0};
 let carry=0,count=0,base=0,c=1,s=0,spine;
 const layers=model.landscape.filter(p=>[4,5].includes(p.mesh.points[6])||['falls','jet'].includes(p.name));
 for(const p of layers)p.count=0;
 function frame(x,y,z){place(at,spine,x,y,z,base,c,s)}
 function recharge(){
   // Capture sea water once on emersion, independently of the spring.
   const p=map.seed;
   for(let i=0;i<wet.length;i++){
     const j=i*3;
     frame(p[j],p[j+1],p[j+2]);
     if(at[1]<-30)wet[i]=1;
     else if(wet[i]&&at[1]>4&&water.n+free.n<water.x.length){
       wet[i]=0;
       water.put(p[j],p[j+1],p[j+2],13,0,0);stats.filled++;
     }
   }
 }
 // The lake fountain has an inexhaustible supply, not an unbounded
 // particle buffer. Its outlets use the model's actual nozzle positions.
 const jets=prepared?.jets??model.landscape.filter(p=>p.name==='jet').map(p=>{
   const [x,y,z]=p.mesh.points;
   const dx=p.mesh.points[32*11]-x,dz=p.mesh.points[32*11+2]-z;
   const span=Math.hypot(dx,dz)||1;
   return {x,y,z,dx:dx/span,dz:dz/span};
 });
 const thread=asyncMode?backgroundWater(map,jets,water,free,stats):null;
 const occupied=new Uint16Array(420*150);
 const cell=(x,z)=>Math.round(x/30)+420*(75+Math.round(z/30));
 let nozzle=0,cursor=0,pulse=0;
 function spring(){
   if(!jets.length)return;
   const jet=jets[nozzle%jets.length];
   frame(jet.x,jet.y,jet.z);
   if(at[1]<=0)return;
   // With a full lake draw from the intake, leaving the pump running.
   // Otherwise new mass comes from the spring, including after spills.
   if(++pulse%3===0){
     if(water.n>=water.initial+120||water.n+free.n>=water.x.length){
       let best=Infinity,inlet=-1;
       for(let i=0;i<water.n;i++){
         if(water.life[i]>.23)continue;
         const d=(water.x[i]-jet.x)**2+(water.z[i]-jet.z)**2;
         if(d<best){best=d;inlet=i}
       }
       if(inlet<0)return;
       erase(water,inlet);stats.recycled++;
     }else stats.generated++;
     water.put(jet.x,jet.y,jet.z,jet.dx*94,330,jet.dz*94);
     nozzle+=5;stats.jets++;
   }
   // A submerged distribution pipe feeds the original wet bed. Check
   // only empty cells, never pin a wave or lift an escaping particle.
   if(pulse%6||!wet.length)return;
   occupied.fill(0);
   for(let i=0;i<water.n;i++)if(water.life[i]<.24)occupied[cell(water.x[i],water.z[i])]++;
   // On steep descents the low end can contain the entire inventory.
   // Draw excess from flooded bed cells, keeping their last layer intact.
   // Scan backwards so swaps during removal never invalidate the next index.
   const p=map.seed,budget=water.n<water.initial?120:70;
   let added=0,intake=water.n;
   for(let n=0;n<wet.length&&added<budget;n++){
     const j=3*cursor;cursor=(cursor+1)%wet.length;
     const x=p[j],y=p[j+1],z=p[j+2];
     if(occupied[cell(x,z)])continue;
     frame(x,y,z);
     if(at[1]<=0)continue;
     if(water.n>=water.initial||water.n+free.n>=water.x.length){
       while(--intake>=0){
         const k=cell(water.x[intake],water.z[intake]);
         if(water.life[intake]!==0||occupied[k]<2)continue;
         occupied[k]--;erase(water,intake);stats.recycled++;break;
       }
       if(intake<0)break;
     }else stats.generated++;
     water.put(x,y,z,13,18,0);added++;
   }
 }
 // The rig reuses its bone buffer. Save a copy for the velocity of the
 // actual release point (including bending, pitch and roll). Free parcels
 // use horizontal inertial velocities expressed in the current course axes.
 const lastBones=new Float32Array(73*16),old=new Float64Array(3);
 let previous,turnC=1,turnS=0,mx=0,mz=0,invDt=0;
 function moveFrame(pose,dt,hit){
   invDt=0;
   if(!previous||dt<=0)return;
   const dir=pose.heading||0;
   const [east,north]=Number.isFinite(pose.lon+pose.lat+previous.lon+previous.lat)?
      offset(previous,pose):[0,0];
   mx=sin(dir)*east+cos(dir)*north;
   mz=cos(dir)*east-sin(dir)*north;
   turnC=cos(dir-previous.heading);turnS=sin(dir-previous.heading);
   // A seek, teleport or re-entry into the simulation is not an impulse.
   if(Math.hypot(mx,mz,base-previous.z)>80+dt*9000||dt>.2){
     for(let i=0;i<free.n;i++){hit(free.x[i],free.z[i]);stats.returned++}
     free.n=free.whiteN=0;
     return;
   }
   invDt=1/dt;
   for(let i=0;i<free.n;i++){
     const x=free.x[i],z=free.z[i],u=free.u[i],w=free.w[i];
     free.x[i]=turnC*x+turnS*z+mx;free.z[i]=turnC*z-turnS*x+mz;
     free.u[i]=turnC*u+turnS*w;free.w[i]=turnC*w-turnS*u;
   }
   const a=free.white;
   for(let i=0;i<8*free.whiteN;i+=8){
     const x=a[i],z=a[i+2],u=a[i+3],w=a[i+5];
     a[i]=turnC*x+turnS*z+mx;a[i+2]=turnC*z-turnS*x+mz;
     a[i+3]=turnC*u+turnS*w;a[i+5]=turnC*w-turnS*u;
   }
 }
 function detach(i){
   const a=water;
   place(next,spine,a.x[i]+a.u[i]*step,a.y[i]+a.v[i]*step,a.z[i]+a.w[i]*step,base,c,s);
   let u=0,v=0,w=0;
   if(invDt){
     place(old,lastBones,a.x[i],a.y[i],a.z[i],previous.z,previous.c,previous.s);
     u=(at[0]-turnC*old[0]-turnS*old[2]-mx)*invDt;
     v=(at[1]-old[1])*invDt;
     w=(at[2]-turnC*old[2]+turnS*old[0]-mz)*invDt;
     const limit=min(1,9500/max(1,Math.hypot(u,v,w)));
     u*=limit;v*=limit;w*=limit;
   }
   // A slow display frame can span several fixed steps. Back up only
   // the inherited motion to the instant of release, so the remaining
   // steps do not advance the same deck translation a second time.
   const age=max(0,carry-step);
   free.put(at[0]-u*age,at[1]-v*age,at[2]-w*age,u+(next[0]-at[0])/step,v+(next[1]-at[1])/step,w+(next[2]-at[2])/step);
   free.foam[free.n-1]=a.foam[i];
   erase(a,i);
 }
 let wx=0,wz=0,phase=0;
 const projected=new Float64Array(73*3);
 function gravityAt(x,axis){
   const f=min(72,max(0,x*.005)),n=min(71,floor(f)),i=n*3+axis;
   return projected[i]+(projected[i+3]-projected[i])*(f-n);
 }
 function projectGravity(){
   for(let i=0;i<73;i++){
     const j=i*16,k=i*3;
     projected[k]=spine[j+1]*c-spine[j]*s;
     projected[k+1]=spine[j+9]*c-spine[j+8]*s;
     projected[k+2]=spine[j+5]*c-spine[j+4]*s;
   }
 }
 function tick(hit){
   // Once clear of the deck, solve in the sea frame. A tail movement
   // must not pull a falling drop back toward the spine.
   if(free.n||free.whiteN){
     free.contacts(step);
     for(let i=free.n-1;i>=0;i--){
       free.v[i]-=530*step;
       free.x[i]+=free.u[i]*step;free.y[i]+=free.v[i]*step;free.z[i]+=free.w[i]*step;
       if(free.y[i]<=0){hit(free.x[i],free.z[i]);erase(free,i);stats.returned++}
     }
   }
   spring();
   // Continuous wind pressure. A timed lateral impulse was kicking the
   // lake across the deck every seven seconds, even on a steady course.
   const speed=Math.hypot(wx,wz),power=min(1,speed/12);
   const dx=wx/max(.01,speed),dz=wz/max(.01,speed);
   phase=(phase+step*(1.15+1.3*power))%(2*Math.PI);
   // Tangential gravity from the moving spine. The solver integrates
   // the normal component, contacts, pressure, viscosity and white water.
   for(let i=0;i<water.n;i++){
     const x=water.x[i],slope=gravityAt(x,0);
     if(power>0&&water.life[i]<.23){
       const angle=((x-7240)*dx+water.z[i]*dz)*.0112-phase;
       const pressure=power*(Math.sin(angle)+.23*Math.sin(2*angle+.4));
       water.u[i]+=step*105*pressure*dx;
       water.w[i]+=step*105*pressure*dz;
       water.v[i]+=step*245*pressure;
     }
     // Project gravity onto the rolled lateral axis too. Otherwise a
     // sideways lake keeps clinging to the street at ninety degrees.
     water.w[i]-=530*step*gravityAt(x,1);
     water.u[i]-=530*step*slope;
     water.v[i]+=530*step*(1-gravityAt(x,2));
   }
   water.step(step);
   for(let i=water.n-1;i>=0;i--){
     const x=water.x[i],y=water.y[i],z=water.z[i];
     const inverted=gravityAt(x,2)<0;
     // Detach at the edge, not after a long fall in the bending chart.
     // Keep the spring and short hops above real terrain in the solver.
     const floorY=water.life[i]>.1?map.height(x,z):y;
     const clear=(floorY< -4000&&water.v[i]<0)||
       (inverted&&water.life[i]>.23&&y>floorY+55);
     const spill=clear||y<175||abs(z)>=2100||x<=220||x>=12400;
     if(!spill&&base>4600+7600*abs(s))continue;
     frame(x,y,z);
     if(at[1]<=0){
       hit(at[0],at[2]);erase(water,i);stats.returned++;
     }else if(spill)detach(i);
   }
 }
 function update(dt,bones,pose,wind,hit){
   spine=bones;base=pose.z;c=cos(pose.pitch);s=sin(pose.pitch);
   if(thread?.tick(dt,bones,pose,wind,hit)){carry=stats.prediction;return}
   projectGravity();
   moveFrame(pose,dt,hit);
   const gain=1-Math.exp(-1.65*dt);
   wx+=(wind[0]-wx)*gain;wz+=(wind[1]-wz)*gain;
   water.wind=max(-1,min(1,wz/35));
   carry=min(.1,carry+dt);
   if(base<5000||wet.includes(1))recharge();
   while(carry+1e-10>=step){tick(hit);carry-=step}
   lastBones.set(bones);
   previous={z:base,c,s,heading:pose.heading||0,lon:pose.lon,lat:pose.lat};
   stats.particles=water.n+free.n;
   stats.airborne=free.n;
   stats.white=water.whiteN+free.whiteN;
 }
 // Street detail is a one-way refinement. Bulk dynamics and transfers
 // keep running once at whale scale even as passengers board or leave.
 let detail;
 function visit(q,streets,elapsed){
   if(!q){detail?.update(null);return}
   detail??=streetWater(streets);
   const gravity=j=>-9.81*(sample(spine,q.x,j+1)*c-sample(spine,q.x,j)*s);
   detail.update(q,water,elapsed,gravity(0),gravity(8),gravity(4));
   return detail.stats;
 }
 // ENU data for the globe, including the separate displaced ocean spray.
 let freeIndex=0,end=0;
 function pack(course,spray,remainder=0,includeDeck=true){
   count=freeIndex=0;
   const focus=detail?.focus;
   function write(x,y,z,r,f){
     if(y<0||count>=30000)return;
     const j=count++*5;
     data[j]=-course.x*x-course.y*z;data[j+1]=-course.y*x+course.x*z;
     data[j+2]=y-base;data[j+3]=r;data[j+4]=f;
   }
   if(includeDeck&&focus)detail.draw((x,y,z,r,f)=>{
     frame(x,y,z);write(at[0],at[1],at[2],r,f);
   });
   for(const sim of includeDeck?[water,free]:[]){
     if(sim===free)freeIndex=count*5;
     const a=sim.pack();
     for(let j=0;j<a.length;j+=4){
       const f=a[j+3],r=f<0?-6.8*f:34;
       // Predict only the fractional tick; never feed this presentation
       // sample into pressure, volume accounting or bed collisions.
       const i=j/4,k=8*(i-sim.n),b=sim.white;
       const x=a[j]+carry*(k<0?sim.u[i]:b[k+3]);
       const y=a[j+1]+carry*(k<0?sim.v[i]:b[k+4]);
       const z=a[j+2]+carry*(k<0?sim.w[i]:b[k+5]);
       if(sim===water){
         // Cross-fade in the same chart used by the passenger and buildings.
         const d=focus?max(abs(x-focus.x),abs(z-focus.z)):Infinity;
         if(d<76)continue;
         const radius=r*min(1,(d-76)/52);
         frame(x,y,z);write(at[0],at[1],at[2],radius,f);
       }else write(x,y,z,r,f);
     }
   }
   end=count*5;
   // Pressure jets and the lifted sea sheet already use horizontal metres.
   for(const p of spray){
     const jet=p.stream==='pressure',wave=p.stream==='tidal';
     const px=p.x+remainder*p.u,py=p.y+remainder*p.v,pz=p.z+remainder*p.w;
     const x=jet||wave?px:(px+(py-base)*s)/(abs(c)<.001?(c<0?-.001:.001):c);
     const r=min(125,max(6,Math.cbrt(p.m3)*(jet?2.35:wave?1.52:.82)));
     write(x,py,pz,r,.8);
   }
   // Reconstruct the swept surface between successive 80 ms launches.
   // Interpolate only connected rising sheets, never a falling splash.
   const limit=min(30000,data.length/5);
   for(const p of spray){
     if(p.stream!=='tidal'||p.v<600||p.y>8500)continue;
     const r=min(125,Math.cbrt(p.m3)*1.52);
     const n=min(6,Math.ceil(.08*p.v/max(15,r*1.3)));
     for(let j=1;j<n&&count<limit;j++){
       const h=.08*j/n-remainder;
       write(p.x-h*p.u,p.y-h*p.v,p.z-h*p.w,r,.42);
     }
   }
   return data.subarray(0,count*5);
 }
 function drawParcels(n){
   const used=min(water.n,n);
   thread?.debit(used);
   for(let i=0;i<used;i++)erase(water,water.n-1);
   return used;
 }
 return {water,free,stats,visit,update,pack,drawParcels,destroy:()=>thread?.stop(),get residual(){return carry},get freeIndex(){return freeIndex},get end(){return end}};
}
