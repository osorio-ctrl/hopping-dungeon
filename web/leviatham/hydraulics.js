import {project} from '../water/density.js';
import {Basin,gravity,entry,submerged} from '../water/basin.js';
import {section} from './body.js';

const {min,max,abs,sqrt,sin,cos}=Math;
const clamp=(t,a=0,b=1)=>min(b,max(a,t));
const maxPackets=4800;
const width=209,height=81,dx=90,depth=170;
const midX=width>>1,midZ=height>>1;
const layouts={river:[249,5,48,24,12],lake:[27,27,12,12,9],pool:[13,9,8,9,9],sluice:[5,33,8,20,3]};
const sample=(spine,x,k)=>{
 const a=clamp(x/200,0,72),i=min(71,Math.floor(a))*16+k;
 return spine[i]+(spine[i+16]-spine[i])*(a-Math.floor(a)+(a===72?1:0));
};
// Transform a point of the bent deck into the same metre frame as the hull.
function attached(spine,pin,x,y,z){
 const p=pin<0?x:pin;
 return [0,1,2].map(k=>sample(spine,p,k+12)+(x-p)*sample(spine,p,k)+
   y*sample(spine,p,k+4)+z*sample(spine,p,k+8));
}
function dynamic(name,size,indices){
 return {name,x:7000,reach:20000,roots:new Float32Array([0,0,0,1,0,-1]),
    mesh:{points:new Float32Array(size*11),indices},dynamic:true,count:0};
}
function waterPatch(p){
 const [nx,ny,sx,sy,capacity]=layouts[p.name],src=p.mesh.points.slice(),pin=p.roots[5];
 const columns={river:1495,lake:53,pool:25,sluice:11}[p.name],rows=src.length/11/columns;
 const grid=new Basin(nx,ny,sx,sy);
 const base=new Float64Array(nx*ny),limit=base.slice(),level=base.slice(),map=new Uint16Array(src.length/11);
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++)
   map[j*columns+i]=Math.round(i*(nx-1)/(columns-1))+nx*Math.round(j*(ny-1)/(rows-1));
 const nodes=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const k=i+j*nx,t=11*(Math.round(j*(rows-1)/(ny-1))*columns+Math.round(i*(columns-1)/(nx-1)));
   const x=src[t],y=src[t+1],z=src[t+2];
   const d=capacity*(p.name==='lake'?src[t+10]:1);
   nodes.push({x,y,z});
   base[k]=y-d;limit[k]=d+(p.name==='pool'?3:1.8);grid.h[k]=d;
   grid.bed[k]=base[k]+(d===0?4:0);
 }
 p.dynamic=true;
 return {p,grid,nodes,base,limit,level,src,pin,map,capacity};
}

// The 3 imported meshes join at x=3000 and x=5600. Project onto one
// strip across the banks, then bind the original vertices back to it.
function chart(model){
 const sections=model.landscape.filter(p=>p.mesh.points[6]===4&&p.name!=='pool');
 const nx=227,ny=13,grid=new Basin(nx,ny,50,45),count=nx*ny;
 const nodes=[],base=new Float64Array(count),limit=base.slice(),level=base.slice();
 const bands=Array.from({length:nx},()=>({min:Infinity,max:-Infinity,y:-Infinity}));
 const station=x=>clamp(Math.round((x-1060)/50),0,nx-1);
 for(const p of sections){
   const src=p.mesh.points;
   for(let j=0;j<src.length;j+=11){
     const b=bands[station(src[j])];
     b.min=min(b.min,src[j+2]);b.max=max(b.max,src[j+2]);b.y=max(b.y,src[j+1]);
   }
 }
 for(let i=0;i<nx;i++)if(!Number.isFinite(bands[i].y))bands[i]={...bands[i-1]};
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const b=bands[i],k=j*nx+i,x=min(12350,1060+i*50),y=b.y,z=b.min+(b.max-b.min)*j/(ny-1);
   const ground=model.floor(x,z);
   const depth=clamp(y-(ground??(y-8)),2,24);
   nodes.push({x,y,z});base[k]=y-depth;limit[k]=depth+2.5;
   grid.h[k]=depth;grid.bed[k]=base[k];
 }
 const bindings=sections.map(p=>{
   const src=p.mesh.points.slice(),map=new Uint16Array(src.length/11);
   for(let j=0;j<src.length;j+=11){
     const i=station(src[j]),b=bands[i];
     map[j/11]=i+nx*Math.round((ny-1)*clamp((src[j+2]-b.min)/max(.1,b.max-b.min)));
   }
   p.dynamic=true;
   return {p,src,map};
 });
 return {grid,nodes,base,limit,level,bindings,pin:-1,p:{name:'river'}};
}

export function hydraulics(model,deck=null){
 const patches=deck?[]:model.landscape.filter(p=>layouts[p.name]).map(waterPatch);
 if(!deck&&model.floor)patches.push(chart(model));
 const find=name=>patches.find(a=>a.p.name===name);
 const river=find('river'),pool=find('pool');
 const outlets=patches.filter(p=>p.p.name==='sluice');
 const pipes=deck?[]:model.landscape.filter(p=>p.name==='jet'||p.name==='falls');
 for(const p of pipes){p.dynamic=true;p.count=0;p.template=p.mesh.points.slice()}
 const sea=new Basin(width,height,dx);
 sea.h.fill(depth);sea.bed.fill(-depth);
 const indices=new Uint32Array((width-1)*(height-1)*6);
 for(let y=0;y<height-1;y++)for(let x=0;x<width-1;x++){
   const i=x+width*y;
   indices.set([i,i+width,i+1,i+1,i+width,i+width+1],6*(y*(width-1)+x));
 }
 const waves=dynamic('displacement',width*height,indices),spray=dynamic('runoff',6*maxPackets);
 const sheets=dynamic('overflow',6*maxPackets);
 model.landscape.push(waves);
 if(!deck)model.landscape.push(spray,sheets);
 const parts=[],crossings=[];
 // Track the deep ocean separately from the thin layer resolved near the
 // surface. The enclosed hull changes the available space, not the mass.
 const parcel=30**3;
 const initial=parcel*(deck?.water.initial||0)+patches.reduce((v,a)=>v+a.grid.volume(),sea.volume());
 let reservoir=0;
 function exchange(i,total,surface=total){
   reservoir+=total-sea.add(i,surface);
 }
 function receive(x,z,m,u=0,v=0){
   if(!seaActive||!Number.isFinite(x+z+m+u+v)||abs(x-origin)>midX*dx||abs(z-center)>midZ*dx)return false;
   const i=seaIndex(x,z);
   const applied=sea.add(i,m,u,v);
   reservoir+=m-applied;
   return true;
 }
 function inventory(){
   let total=reservoir+sea.volume()+parcel*(deck?deck.water.n+deck.free.n:0);
   for(const p of parts)total+=p.m3;
   for(const a of patches)total+=a.grid.volume();
   for(const packet of returns)total+=packet.m;
   return total-initial-stats.generated;
 }
 // Height envelope of airborne seawater. This is an extra surface of
 // the parcels already in flight, never a second source of volume.
 const crest=new Float32Array(width*height);
 for(let x=100;x<13600;x+=200){
   const [w,h,c]=section(x);crossings.push({x,w,h,c,prev:null});
 }
 const stats={generated:0,displaced:0,spray:0,returned:0,exchange:0,discharge:0,maximum:0};
 let elapsed=0,serial=0,version=0,clock=0,priorHeight,origin=0,center=0;
 let windX=0,windZ=0,stress=0;
 let pitch=0,baseZ=0,spine,speed=0,view=false,seaActive=false,travel=0,drift=0;
 const elevation=(x,y)=>baseZ+y*cos(pitch)-x*sin(pitch);
 const seaIndex=(x,z)=>clamp(Math.round((x-origin)/dx)+midX,0,width-1)+width*clamp(Math.round((z-center)/dx)+midZ,0,height-1);
 function release(x,y,z,m3,u,v,w,kind,stream){
   if(!(m3>0))return;
   if(parts.length>=(kind?maxPackets:3200)){
     // Coalesce nearby droplets with the same origin, conserving momentum.
     for(let i=parts.length-1;i>=max(0,parts.length-96);i--){
       const a=parts[i];
       if(a.kind!==kind||a.stream!==stream||abs(x-a.x)>350||abs(z-a.z)>330||abs(y-a.y)>240)continue;
       a.m3+=m3;
       const t=m3/a.m3;
       a.x+=(x-a.x)*t;a.y+=(y-a.y)*t;a.z+=(z-a.z)*t;
       a.u+=(u-a.u)*t;a.v+=(v-a.v)*t;a.w+=(w-a.w)*t;
       return;
     }
     // Keep the volume in its own column when the spray budget is full.
     exchange(seaIndex(x,z),m3,kind?m3:m3*.055);stats.returned+=m3;return;
   }
   parts.push({x,y,z,m3,u,v,w,kind,stream,time:clock});
 }
 function drain(pos,m3,side,velocity=0,stream){
   const [x,y,z]=pos,e=elevation(x,y);
   if(e<=0){stats.returned+=m3;exchange(seaIndex(x,z),m3);return}
   stats.discharge+=m3;
   // Retain the deck's horizontal motion at separation. In the globe's
   // moving frame only the relative velocity is needed.
   release(x,e,z,m3,travel,-sqrt(2*gravity*min(3,e)),drift+side*(velocity+2),1,stream);
 }
 function hull(dt){
   stats.displaced=0;
   for(const s of crossings){
     const [x,y,z]=attached(spine,s.x,s.x,s.c,0),alt=elevation(x,y);
     const volume=submerged(alt,s.w,s.h,200);
     const change=s.prev===null?0:volume-s.prev;
     const incoming=s.prev===null?0:(s.alt-alt)/dt;
     s.prev=volume;s.alt=alt;stats.displaced+=volume;
     if(abs(change)<.01)continue;
     const beam=s.w*sqrt(max(0,1-(alt/s.h)**2));
     const impact=entry(change,incoming,speed);
     const launch=impact.launch;
     stats.maximum=max(stats.maximum,impact.height);
     for(const sign of [-1,1]){
       const side=z+beam*sign,k=seaIndex(x,side);
       // Couple the changing submerged section to the mobile sea layer.
       // Spread the source over the wetted beam, including on withdrawal.
       const span=max(10,Math.ceil(beam/dx));
       for(let j=0;j<span;j++){
         const i=seaIndex(x,side-sign*j*dx);
         // Couple the top layer to a deep-water reservoir.
         exchange(i,-impact.volume/(2*span),(change*.035-impact.volume*.055)/(2*span));
       }
       sea.foam[k]=min(1,sea.foam[k]+abs(change)/(dx*dx*60));
       sea.v[k]+=sign*clamp(change/(dx*dx*40),-4,4);
       if(!launch)continue;
       // Distribute the ejected volume along the wetted section.
       const n=clamp(Math.ceil(launch/60),1,3),m=impact.volume/(2*n);
       stats.spray+=impact.volume*.5;
       for(let j=0;j<n;j++){
         const a=sin(++serial*2.39996+s.x*.0031+side*.008+clock*6);
         const angle=.43+.24*a,velocity=launch*(.82-.17*a);
         release(x+200*((j+.5)/n-.5)+18*a,max(0,sea.h[k]-depth),side,m,
           (view?0:speed*.21)+launch*.09*a,velocity*cos(angle),sign*velocity*sin(angle),0);
       }
     }
   }
 }
 function integrate(a,dt){
   const {grid:g,nodes,base,limit,pin,p}=a;

   let wet=0;
   for(let i=0;i<nodes.length;i++){
     const node=nodes[i],{x,z}=node,joint=pin<0?x:pin;
     // Only the vertical projection of each bone is needed to compute
     // hydraulic head. Cache the two bone indices and interpolation weight.
     const j=node.j??=Math.min(71,Math.floor(joint/200))*16;
     const f=node.f??=joint/200-j/16;
     const up=altitudes[j+4]+f*(altitudes[j+20]-altitudes[j+4]);
     const e=altitudes[j+12]+f*(altitudes[j+28]-altitudes[j+12])
       +up*base[i]+(x-joint)*(altitudes[j]+f*(altitudes[j+16]-altitudes[j]))
       +z*(altitudes[j+8]+f*(altitudes[j+24]-altitudes[j+8]));
     g.bed[i]=e+(limit[i]===1.8?4:0);
     const rim=e+limit[i];
     if(rim<0){
       // Exchange until the rim clears the ocean. During ascent entrained
       // water lags behind the falling external level and spills over land.
       const target=limit[i]+min(9,-rim);
       const change=g.add(i,(target-g.h[i])*g.area*(1-Math.exp(-dt*2.4)));
       stats.exchange+=change;
       const at=attached(spine,pin,x,base[i],z);
       exchange(seaIndex(at[0],at[2]),-change);
       g.u[i]=g.v[i]=0;
     }else if(g.h[i]>.001){
       const over=max(0,g.h[i]-limit[i]);
       const rate=up<.12?g.h[i]/.42:over*sqrt(2*gravity*over)/max(1,g.dy*.32);
       if(rate>.0001){
         const m=-g.add(i,-dt*rate*g.area);
         const side=Math.floor(i/g.nx)<g.ny/2?-1:1;
         const edge=p.name==='river'?side*section(x)[0]*(model.floor?1.07:.6):z;
         const from=attached(spine,pin,x,base[i]+g.h[i],edge);
         // Aggregate runoff into packets the width of the local cells.
         const k=side*Math.ceil((i%g.nx+1)/11);
         const bucket=a.spills[k]??={m:0,pos:from,side,stream:p.name+":"+k};
         bucket.m+=m;bucket.pos=from;
       }
     }
     if(rim>=0&&g.h[i]>.018)wet++;
   }
   for(const bucket of Object.values(a.spills)){
     drain(bucket.pos,bucket.m,bucket.side,0,bucket.stream);bucket.m=0;
   }
   a.spills={};
   g.step(dt,windX*stress,windZ*stress);
   p.count=wet;
   for(let i=0;i<g.h.length;i++)a.level[i]=g.bed[i]+g.h[i];
 }
 // Gravity drives the two weirs. A recirculating pump takes liquid from
 // the fountain and returns it after its calculated time of flight.
 const jets=pipes.filter(p=>p.name==='jet'),falls=pipes.filter(p=>p.name==='falls');
 const returns=[];
 function plumbing(dt){
   for(let j=0;j<outlets.length;j++){
     const a=outlets[j],g=a.grid,src=river.grid;
     const i=src.nx*2+Math.round((a.p.x-451)/48);
     const head=max(0,river.level[i]-a.level[2]+.65);
     const m=-src.add(i,-dt*16*head*sqrt(2*gravity*head));
     for(let k=0;k<5;k++)g.add(k,m/5,0,sqrt(2*gravity*head));
     let flux=0;
     for(let k=g.h.length-5;k<g.h.length;k++){
       const h=g.h[k];flux-=g.add(k,-dt*g.dx*h*sqrt(gravity*h));
     }
     const p=falls[j],end=a.nodes.at(-3),from=attached(spine,a.pin,end.x,end.y,end.z);
     const v=sqrt(gravity*g.h.at(-3));
     p.count=flux>.01&&elevation(from[0],from[1])>0?p.mesh.indices.length:0;
     if(p.count){
       const points=p.mesh.points;
       const drop=min(220,elevation(from[0],from[1]));
       for(let k=0;k<points.length;k+=11){
         const t=points[k+8]*sqrt(2*drop/gravity);
         points[k+1]=a.base.at(-3)+g.h.at(-3)-.5*gravity*t*t;
         points[k+2]=end.z+v*t;
       }
     }
     drain(from,flux,1,v);
   }
   if(!outlets.length&&river&&falls.length){
     const g=river.grid,i=g.nx-1+Math.floor(g.ny/2)*g.nx;
     const h=g.h[i],v=sqrt(gravity*h);
     const m=g.bed[i]+h>0?-g.add(i,-dt*g.dy*h*v):0;
     for(let j=0;j<falls.length;j++){
       const p=falls[j],sign=j===0?-1:1,src=p.template,out=p.mesh.points;
       const y=river.base[i]+g.h[i],from=attached(spine,-1,12350,y,sign*16);
       const e=elevation(from[0],from[1]);
       p.count=m>.01&&e>0?p.mesh.indices.length:0;
       if(p.count)for(let k=0;k<out.length;k+=11){
         const t=src[k+8]*sqrt(2*min(e,335)/gravity);
         out[k]=12350+v*t;
         out[k+1]=y-.5*gravity*t*t;
         out[k+2]=sign*(1+30*src[k+7]+v*t*.63);
       }
       drain(from,m/falls.length,sign,v*.63);
     }
   }
   if(!pool||!jets.length)return;
   const g=pool.grid,i=g.h.length>>1;
   while(returns.length&&returns[0].time<=clock){
     const packet=returns.shift();g.add(packet.i,packet.m);
   }
   // The bestiary uses a height field. Supply its depleted fountain
   // from the same inexhaustible spring, accounting for external volume.
   if(sample(spine,pool.pin,5)>.22){
     for(let k=0;k<g.h.length;k++){
       const missing=max(0,pool.capacity-g.h[k]);
       if(missing>0)stats.generated+=g.add(k,missing*g.area*(1-Math.exp(-dt*2)));
     }
   }
   const pressure=g.h[i]*2.55;
   const v=sqrt(2*gravity*pressure);
   const root=pool.nodes[i];
   const powered=g.bed[i]+g.h[i]>0&&pool.p.count&&pressure>.05&&sample(spine,pool.pin,5)>.22;
   const flight=(v+sqrt(v*v+2*gravity*37))/gravity;
   const total=powered?-g.add(i,-dt*1.8*v):0;
   for(let j=0;j<jets.length;j++){
     const p=jets[j],a=j*Math.PI/6;
     p.count=total>0?p.mesh.indices.length:0;
     if(!p.count)continue;
     const points=p.mesh.points;
     for(let k=0;k<points.length;k+=11){
       const t=points[k+10]*flight;
       const r=11+4.1*t;
       points[k]=root.x+cos(a)*r+.73*points[k+7];
       points[k+1]=root.y+37+v*t-.5*gravity*t*t;
       points[k+2]=root.z+sin(a)*r*.86+.73*points[k+9];
     }
     returns.push({i:i+Math.round(cos(a)*4)+g.nx*Math.round(sin(a)*3),time:clock+flight,m:total/jets.length});
   }
 }
 // All forcing uses existing finite-volume cells or transfers existing SPH
 // parcels. The pressure wake is an equal withdrawal/deposit on each side.
 let force,trench;
 // Move each intersecting column once per substep, including oblique rays.
 // Deposit the exact displaced volume on the two banks, then leave the
 // finite-volume solver to close the channel once pressure falls.
 function splitSea(dt){
   if(!trench)return;
   const {a,x,y,w,l,f}=trench;
   const span=dx*2.3;
   const range=(a,b,origin,mid)=>[
     max(4-mid,Math.floor((min(a,b)-origin-span)/dx)),
     min(mid-4,Math.ceil((max(a,b)-origin+span)/dx))];
   const [left,right]=range(a[0],a[0]+x,origin,midX);
   const [top,bottom]=range(a[2],a[2]+w,center,midZ);
   const rx=w/l,rz=-x/l;
   for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
     const X=origin+i*dx,Z=center+j*dx,px=X-a[0],pz=Z-a[2];
     const u=clamp((px*x+pz*w)/(l*l));
     const r=Math.hypot(px-x*u,pz-w*u);
     if(r>=span)continue;
     const force=f*clamp(1-abs(a[1]+y*u)/540)*(1-(r/span)**2);
     if(!force)continue;
     const index=seaIndex(X,Z);
     const volume=-sea.add(index,-sea.area*sea.h[index]*(1-Math.exp(-dt*25*force)));
     for(const side of [-1,1]){
       const k=seaIndex(a[0]+x*u+side*rx*dx*3.32,a[2]+w*u+side*rz*dx*3.32);
       sea.add(k,volume*.5,side*rx*52,side*rz*52);
       sea.foam[k]=max(sea.foam[k],force);
     }
   }
 }
 function forcing(dt){
   trench=null;
   if(!force)return;
   const {id,f,beam,heading,z,beat}=force;
   const c=cos(heading),s=sin(heading);
   const toSea=([e,n,h])=>[-e*s-n*c,z+h,-e*c+n*s];
   const within=(x,y)=>abs(x-origin)<dx*(midX-5)&&abs(y-center)<dx*(midZ-5);
   const take=(i,m)=>-sea.add(i,-min(m,sea.h[i]*sea.area*.34));
   if(id==='vortex'&&seaActive){
     for(let row=-32;row<=32;row++)for(let col=-32;col<=32;col++){
       const r=Math.hypot(col,row);
       if(!r||r>32)continue;
       const i=midX+col+width*(midZ+row),k=dt*f*(1-r/32)*3.8;
       sea.u[i]+=k*((-row*42-col*6)/r-sea.u[i]);
       sea.v[i]+=k*((col*42-row*6)/r-sea.v[i]);
       sea.foam[i]=max(sea.foam[i],k);
       if(r<8){
         const j=seaIndex(origin+col*dx*1.54,center+row*dx*1.54);
         sea.add(j,take(i,dt*sea.area*23*f));
       }
     }
   }
   if(id==='surge'&&seaActive){
     for(let j=-16;j<=16;j++){
       const front=force.age==null?0:clamp(force.age/3);
       const x=origin-1780+1100*front+dx*1.5*cos(beat+j*.23),y=center+j*dx;
       const k=seaIndex(x,y),power=f*(.61+.39*sin(beat-.31*abs(j))**2);
       const n=take(k,sea.area*dt*31*power);
       // The updraft acts on free parcels until they reach the beating fins.
       release(x,2,y,n,-120,710+890*power,32*sin(beat+j),1,'tidal');
       sea.foam[k]=1;
     }
   }
   for(const pair of beam){
     const a=toSea(pair[0]),b=toSea(pair[1]);
     const x=b[0]-a[0],y=b[1]-a[1],w=b[2]-a[2],l=Math.hypot(x,w)||1;
     const span=Math.hypot(x,y,w)||1;
     const jet=id==='jet';
     const fromDeck=jet&&deck?.drawParcels?parcel*deck.drawParcels(Math.ceil(12*f)):0;
     const n=fromDeck||(force.wet!==false&&seaActive&&within(a[0],a[2])?
       take(seaIndex(a[0],a[2]),sea.area*dt*44*f):0);
     const packets=jet?22:12;
     if(n>0)for(let i=0;i<packets;i++){
       const v=4900,t=(i+.5)/packets*min(dt*v/span,1);
       const angle=++serial*2.4,dx=cos(angle),dz=sin(angle),r=13+22*(i%4)/3;
       release(a[0]+x*t+r*dx,a[1]+y*t+r*dz,a[2]+w*t+r*dz,n/packets,
         v*x/span-32*dz,v*y/span+18*dx,v*w/span+32*dx,1,'pressure');
     }
     if(jet&&seaActive&&force.wet!==false&&l>dx&&n>0)trench={a,x,y,w,l,f};
   }
 }
 function advance(dt){
   clock+=dt;
   hull(dt);forcing(dt);
   for(const a of patches)integrate(a,dt);
   if(!deck)plumbing(dt);
   project(parts,dt,30*1.85,1);
   let written=0;
   for(const p of parts){
     // Quadratic air drag decreases with the volume-to-area ratio.
     // A connected sheet retains more of its launch speed than fine spray.
     // Stop sustained thrust outside the current. Returning water remains
     // in the same packet array and goes back through the same exchange.
     if(p.stream==='tidal'){
       const lift=force?.id==='surge'?force.f:0;
       const goal=max(180,elevation(spine[12],spine[13]));
       const speed=clamp((goal-p.y)*2.4,0,goal*.82);
       const drive=lift*(.89+.11*cos((force?.beat||0)+p.z*.003));
       p.v+=dt*(drive*(speed-p.v)*5.2-470*(1-drive));
       if(p.y>goal*.9)p.v*=Math.exp(-dt*2.1);
     }
     if(p.stream==='pressure'){
       const age=clock-p.time;
       if(age>2.9)p.v-=dt*1850;
       if(p.v>0&&p.y>4250)p.v*=Math.exp(-dt*6);
     }
     const resistance=p.kind ? .011/max(1,Math.cbrt(p.m3)):.00085+.034/max(1,Math.cbrt(p.m3));
     // Coherent flow has much less exposed area than detached spray.
     const exposure=p.stream==='pressure'&&clock-p.time<1.4?.012:p.stream==='tidal'&&force?.id==='surge'?.04:1;
     const drag=1/(1+dt*resistance*exposure*Math.hypot(p.u-windX,p.v,p.w-windZ));
     p.u=windX+(p.u-windX)*drag;p.v*=drag;p.w=windZ+(p.w-windZ)*drag;
     p.x+=dt*p.u;p.z+=dt*p.w;
     p.y+=dt*(p.v-.5*gravity*dt);p.v-=dt*gravity;
     const k=seaIndex(p.x,p.z);
     if(p.y<=sea.h[k]-depth&&p.v<0||p.stream==='pressure'&&p.y< -depth){
       exchange(k,p.m3,p.kind?p.m3:p.m3*.055);sea.foam[k]=min(1,sea.foam[k]+p.m3/(dx*dx));
       stats.returned+=p.m3;
     }else parts[written++]=p;
   }
   parts.length=written;
   if(seaActive){sea.step(dt,windX*stress,windZ*stress);splitSea(dt)}
 }
 for(const a of patches)a.spills={};
 function geometry(){
   for(const a of patches)for(const {p,map,src} of a.bindings||[a]){
     const {grid:g,base,level,nodes}=a;
     p.count=a.p.count?p.mesh.indices.length:0;
     if(!p.count)continue;
     const out=p.mesh.points;
     for(let i=0;i<map.length;i++){
       const j=i*11,k=map[i];
       out[j+1]=src[j+1]+base[k]+g.h[k]-nodes[k].y;
       out[j+7]=windX+clamp(g.u[k],-4,4);out[j+8]=windZ+clamp(g.v[k],-4,4);
       out[j+9]=g.bed[k]+a.limit[k]>=0&&level[k]>.01?g.h[k]:0;
       out[j+10]=min(1,g.h[k]*.45)*(1-.85*g.foam[k]);
     }
   }
   function vertex(data,k,x,y,z,foam,kind){
     const c=cos(pitch),s=sin(pitch);
     data[k]=x;data[k+1]=(y-baseZ+x*s)/c;data[k+2]=z;
     data[k+3]=.08;data[k+4]=.46;data[k+5]=.61;data[k+6]=kind;
     data[k+7]=foam;data[k+8]=y;data[k+9]=0;data[k+10]=1;
   }
   waves.count=seaActive?indices.length:0;
   if(seaActive){
     const data=waves.mesh.points;
     crest.fill(0);
     for(const p of parts)if(!p.kind&&p.y>0&&abs(p.x-origin)<midX*dx&&abs(p.z-center)<midZ*dx){
       const i=seaIndex(p.x,p.z);
       const t=clamp(Math.cbrt(p.m3)/(dx*.56))*clamp(1+p.v/105);
       // Spray disperses above the dense crest. Do not stretch a high
       // airborne parcel into a solid vertical wall down to sea level.
       const lift=p.y*t/(1+p.y/(5*dx));
       crest[i]=max(crest[i],lift);
       sea.foam[i]=max(sea.foam[i],t);
     }
     for(let i=0;i<sea.h.length;i++){
       const x=i%width-midX,z=Math.floor(i/width)-midZ;
       const fade=clamp((midX-abs(x))/7)*clamp((midZ-abs(z))/5);
       const plume=crest[i]*.48+.13*((crest[i+1]||0)+(crest[i-1]||0)
          +(crest[i+width]||0)+(crest[i-width]||0));
       // Leave a flat guard ring before extending the horizon skirt.
       const weight=clamp(min(midX-abs(x)-3,midZ-abs(z)-3)/3);
       const y=(sea.h[i]-depth+plume)*weight;
       const skirt=view?1+12*clamp(1-min(midX-abs(x),midZ-abs(z))/3)**2:1;
       vertex(data,i*11,origin+x*dx*skirt,y,center+z*dx*skirt,sea.foam[i]*weight,30);
       data[i*11+10]=fade;
     }
   }
   if(deck)return;
   // Connect consecutive packets from the same overflow. Once packets
   // separate in space or time, only free spray continues downwards.
   const data=spray.mesh.points,film=sheets.mesh.points,previous=new Map();
   let n=0,m=0;
   for(const p of parts){
     if(p.stream){
       const a=previous.get(p.stream);
       previous.set(p.stream,p);
       if(a&&p.time-a.time<.19&&Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)<260){
         for(let k=0;k<6;k++){
           const t=k===2||k===3||k===5?p:a;
           const side=k===0||k===2||k===3?-1:1;
           const extent=min(250,5*Math.cbrt(t.m3));
           vertex(film,m*11,t.x+side*extent,t.y,t.z,side,32);
           film[m*11+9]=extent; m++;
         }
       }
     }
     const r=min(155,max(.7,Math.cbrt(p.m3)*(p.kind?1.13:.82)));
     const l=max(r*(p.kind?4.5:2.2),abs(p.v)*.26);
     for(let k=0;k<6;k++){
       const a=k===0||k===2||k===3?-1:1,b=k===2||k===3||k===5?1:-1;
       vertex(data,n*11,p.x,p.y,p.z,1,31);
       data[n*11+8]=a*r;data[n*11+9]=b*l;data[n*11+10]=a+2*b;n++;
     }
   }
   spray.count=n;sheets.count=m;
 }
 const altitudes=new Float64Array(73*16);
 // Keep the previous solved pose, since the rig reuses its typed array.
 // Sample at each fluid tick even if a 4x playback frame spans five ticks.
 const solved=new Float32Array(73*16),intermediate=new Float32Array(73*16);
 function update(dt,bones,pose,wind=[6,2]){
   [windX,windZ]=wind;
   stress=.00016*min(36,Math.hypot(windX,windZ));
   if(!bones)return;
   view=!pose;
   const angle=pose?.pitch||0,z=pose?.z||0;
   speed=pose?.speed||0;
   if(deck){
     const before=deck.stats.filled;
     deck.update(dt,bones,pose??{z:0,pitch:0},wind,(x,side)=>{
       // The detached solver uses horizontal distance. Transform the
       // sea impact back to the mesh station before exchanging volume.
       // Drain spring water into the deep reservoir, never a second
       // elevated water surface. Keep only local foam at the impact.
       const i=seaIndex(x*cos(angle)+z*sin(angle),side);
       reservoir+=parcel;
       sea.foam[i]=min(1,sea.foam[i]+.12);
       stats.returned+=parcel;
     });
     reservoir-=(deck.stats.filled-before)*parcel;
     stats.generated=deck.stats.generated*parcel;
     stats.sph=deck.stats;
   }
   elapsed+=min(.48,max(0,dt));
   if(version&&elapsed+1e-9<.08)return;
   const n=version?Math.floor((elapsed+1e-9)/.08):1;
   const span=elapsed;
   elapsed=version?elapsed-n*.08:0;
   const h=z+sample(bones,6800,13)*cos(angle)-sample(bones,6800,12)*sin(angle);
   const reset=priorHeight!=null&&abs(h-priorHeight)>max(600,span*3000);
   if(reset){
     for(const p of parts){reservoir+=p.m3;stats.returned+=p.m3}
     parts.length=0;
     for(const c of crossings)c.prev=null;
     reservoir+=sea.volume()-sea.h.length*depth*sea.area;
     sea.h.fill(depth);sea.u.fill(0);sea.v.fill(0);sea.foam.fill(0);
   }
   priorHeight=h;
   const startZ=baseZ,startPitch=pitch;
   for(let tick=1;tick<=n;tick++){ 
     const t=reset||!version?1:min(1,tick*.08/span);
     for(let i=0;i<solved.length;i++)intermediate[i]=solved[i]+t*(bones[i]-solved[i]);
     spine=intermediate;pitch=startPitch+(angle-startPitch)*t;baseZ=startZ+(z-startZ)*t;
     const c=cos(pitch),s=sin(pitch);
     origin=sample(spine,6800,12);center=sample(spine,6800,14);
     travel=view&&version&&!reset?(spine[12]-solved[12])/(tick*.08):0;
     drift=view&&version&&!reset?(spine[14]-solved[14])/(tick*.08):0;
     const middle=elevation(origin,sample(spine,6800,13));
     seaActive=view?abs(middle)<4800||abs(spine[13])<3150||abs(spine[72*16+13])<2400:
       min(abs(middle),abs(elevation(spine[12],spine[13])),abs(elevation(spine[72*16+12],spine[72*16+13])))<3200;
     if(force&&force.id!=='jet')seaActive=true;
     for(let i=0;i<spine.length;i+=4)altitudes[i]=spine[i+1]*c-spine[i]*s+(i%16===12?baseZ:0);
     advance(.08);
   }
   solved.set(spine);
   geometry();version++;
 }
 // Sample the rendered sea surface and the flow below it, excluding free spray.
 function vehicleWake(x,z,u,v,energy){
   if(!seaActive||Math.abs(x-origin)>midX*dx||Math.abs(z-center)>midZ*dx)return
   const i=seaIndex(x,z),gain=clamp(energy,0,1)
   sea.u[i]+=clamp(u*.018,-.22,.22)*gain
   sea.v[i]+=clamp(v*.018,-.22,.22)*gain
   sea.foam[i]=min(1,sea.foam[i]+.36*gain)
 }
 function seaAt(x,z){
   if(!seaActive||abs(x-origin)>midX*dx||abs(z-center)>midZ*dx)return [0,0,0];
   const u=midX+(x-origin)/dx,v=midZ+(z-center)/dx;
   const i=min(width-2,Math.floor(u)),j=min(height-2,Math.floor(v)),k=j*width+i;
   const blend=a=>(a[k]*(i+1-u)+a[k+1]*(u-i))*(j+1-v)+(a[k+width]*(i+1-u)+a[k+width+1]*(u-i))*(v-j);
   const y=i=>waves.mesh.points[11*i+8];
   // Match the two triangles used by the water mesh at a steep crest.
   const a=u-i,b=v-j;
   const level=a+b<=1?y(k)*(1-a-b)+a*y(k+1)+b*y(k+width):
     y(k+width+1)*(a+b-1)+(1-b)*y(k+1)+(1-a)*y(k+width);
   return [level,blend(sea.u),blend(sea.v)];
 }
 return {update,receive,inventory,stats,deck,patches,parts,sea,seaAt,vehicleWake,get remainder(){return max(0,elapsed)},set force(v){force=v},get version(){return version}};
}
