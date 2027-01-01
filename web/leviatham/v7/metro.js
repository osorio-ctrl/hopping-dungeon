import {railCurve,square} from './rail.js';
const {abs,sign,min,max,hypot,atan2,sin,cos,sqrt}=Math;
const unit=(a,b)=>{const x=b[0]-a[0],z=b[2]-a[2],l=hypot(x,z)||1;return [x/l,z/l]};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const heading=t=>atan2(t[0],-t[1]);
const shift=(p,t,d)=>[p[0]+d*t[0],p[1],p[2]+d*t[1]];
export function terminals(infra,plots){
 const stops=new Map(),edges=[],lines=[];
 for(const s of infra.stations){
   const market=s.id===square.station;
   const lots=plots.filter(p=>p.district===s.id);
   if(!market&&!lots.length)continue;
   const [x,y,z]=s.entry;
   const p=market?[square.x,square.y,square.z]:[x,Math.round(y*4)/4,z];
   stops.set(s.id,{id:'acceso-'+s.id,station:s.id,p,name:market?'Plaza Abisal':s.name,
     cave:s.environment==='cueva',exits:[],axis:market?[1,0]:null});
 }
 // Keep the V7 line order. The three disused survey shafts have no
 // neighbourhood. Transfer from Latido at the market instead of customs.
 for(const [i,line] of infra.lines.entries()){
   const ids=line.ids.map(id=>i===3&&id===41?square.station:id).filter(id=>stops.has(id));
   const span=ids.map(id=>stops.get(id));
   for(const [j,n] of span.entries()){
     const a=span[j-1],b=span[j+1];
     if(!n.axis){
       const u=unit(a?.p||n.p,n.p),v=unit(n.p,b?.p||n.p);
       const d=hypot(u[0]+v[0],u[1]+v[1]);
       n.axis=d>.02?[(u[0]+v[0])/d,(u[1]+v[1])/d]:v;
     }
   }
   lines.push(span);
   for(let j=1;j<span.length;j++){
     const a=span[j-1],b=span[j],u=unit(a.p,b.p);
     const side=n=>dot(n.axis,u)<0?-1:1;
     // Approach the M4 fork from opposite ends of the shared platform.
     const start=i===3&&a.station===square.station?1:side(a),end=side(b);
     const path=[a.p,shift(a.p,a.axis,65*start),shift(b.p,b.axis,-65*end),b.p];
     path.live=true;
     const id='M'+(i+1)+'-'+(line.ids.indexOf(a.station)+1||j);
     const edge={type:'Metro',line:i,id,a,b,path,start,end,get curve(){return railCurve(path)}};
     edges.push(edge);
     a.exits.push({edge,reverse:false,to:b,side:start});
     b.exits.push({edge,reverse:true,to:a,side:-end});
   }
 }
 const cells=new Map();
 for(const n of stops.values()){
   const [x,,z]=n.p;
   for(let i=Math.floor((x-48)/64);i<=Math.floor((x+48)/64);i++)
   for(let j=Math.floor((z-48)/64);j<=Math.floor((z+48)/64);j++){
     const k=i*4096+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(n);
   }
 }
 function nearby(x,y,z,margin=0){
   for(const n of cells.get(Math.floor(x/64)*4096+Math.floor(z/64))||[]){
     const [a,h,b]=n.p,[dx,dz]=n.axis,X=x-a,Z=z-b;
     if(abs(y-h)>6)continue;
     const u=X*dx+Z*dz,w=Z*dx-X*dz;
     const d=max(abs(u)-21,abs(w)-11);
     if(d<=margin)return {n,u,w,d,h};
   }
 }
 // Grade only the station approaches, never all floors over a helix.
 const beds=new Map();
 for(const e of edges){
   const {curve}=e;
   const flat=Math.round(e.a.p[1]/8)===Math.round(e.b.p[1]/8);
   for(let d=0;d<curve.length;d+=4){
     if(!flat&&min(d,curve.length-d)>135)continue;
     const [x,y,z]=curve.at(d),[a,h,b]=curve.at(min(curve.length,d+4));
     const u=a-x,w=b-z,l=u*u+w*w;
     if(l<.001)continue;
     const layer=Math.round((d<curve.length/2?e.a:e.b).p[1]/8)*8;
     if(abs(y-layer)>9)continue;
     const seg={x,y,z,u,w,l,dh:h-y,layer};
     for(let i=Math.floor((x-12)/16);i<=Math.floor((x+12)/16);i++)
     for(let j=Math.floor((z-12)/16);j<=Math.floor((z+12)/16);j++){
       const k=i*4096+j;if(!beds.has(k))beds.set(k,[]);beds.get(k).push(seg);
     }
   }
 }
 function bed(x,y,z){
   const row=beds.get(Math.floor(x/16)*4096+Math.floor(z/16));
   if(!row)return;
   let best=64,g;
   for(const p of row){
     if(p.layer!==y)continue;
     const a=x-p.x,b=z-p.z,t=min(1,max(0,(a*p.u+b*p.w)/p.l));
     const d=(a-t*p.u)**2+(b-t*p.w)**2;
     if(d<best){best=d;g={d:sqrt(d),h:p.y+p.dh*t-.16}}
   }
   return g;
 }
 return {stops,edges,lines,nearby,bed};
}
export function railExit(n,yaw){
 const forward=[sin(yaw),-cos(yaw)];
 let best=-Infinity,exit;
 for(const e of n.exits){
   const score=e.side*dot(forward,n.axis)+.3*dot(forward,unit(n.p,e.to.p));
   if(score>best){exit=e;best=score}
 }
 return exit;
}
export function platformFloor({u,w,h}){
 const x=abs(u),z=abs(w);
 if(z<3.45&&x<20||abs(z-9.25)<.91&&[0,8,16].some(k=>abs(x-k)<.82)||
    abs(z-8.5)<1.1&&abs(x-4)<2.56||abs(x-12)<2.37&&abs(z-8.4)<1.74)return {height:Infinity};
 return {height:h,ceiling:Infinity};
}
// Signed platform offset survives a change of line or direction.
export function parked(exit){
 const {edge,reverse}=exit;
 const n=reverse?edge.b:edge.a;
 const u=n.offset||0;
 return reverse?edge.curve.length+u*edge.end:u*edge.start;
}
export function vehicleRide(q,exit){
 const ride={vehicle:true,velocity:0,braking:false,odometer:0,
   attach(e,dir){
     this.edge=e.edge;this.curve=e.edge.curve;this.length=this.curve.length;
     this.facing=(e.reverse?-1:1)*dir;
     this.position=e.reverse?this.length:0;
   },
   platform(){
     const {edge,position,length}=this;
     return position<=18?edge.a:position>=length-18?edge.b:null;
   },
   step(dt,input){
     const raw=input?.climbAxis??input?.y??0;
     const power=this.braking||abs(raw)<.08?0:min(1,max(-1,raw));
     if(!raw)this.braking=false;
     for(let remaining=dt;remaining>1e-7;){
       const t=min(remaining,1/60);remaining-=t;
       const dir=sign(this.velocity||power);
       if(!dir)break;
       const travel=this.facing*dir>0;
       const left=max(0,travel?this.length-this.position:this.position);
       const node=travel?this.edge.b:this.edge.a;
       const side=travel?this.edge.end:-this.edge.start;
       const exits=node.exits.filter(e=>e.side===side&&e.edge!==this.edge);
       const onward=exits.find(e=>e.edge.line===this.edge.line)||exits[0];
       const cap=onward?40:min(40,sqrt(2*13*left));
       const target=power*cap;
       const change=(power*dir<=0||abs(target)<abs(this.velocity)?16:8)*t;
       const prev=this.velocity;
       this.velocity+=max(-change,min(change,target-prev));
       if(prev*this.velocity<0)this.velocity=0;
       const move=(prev+this.velocity)*.5*t;
       this.odometer+=abs(move);
       this.position+=this.facing*move;
       if(abs(move)>=left&&dir*move>0){
         if(!onward){this.position=travel?this.length:0;this.velocity=0;break}
         const extra=max(0,travel?this.position-this.length:-this.position);
         this.attach(onward,dir);
         this.position+=extra*this.facing*dir;
       }
     }
     const d=this.position,c=this.curve;
     [q.x,q.y,q.z]=c.at(d);
     const a=c.at(d-3*this.facing),b=c.at(d+3*this.facing);
     q.travel=heading(unit(a,b));
   }};
 ride.attach(exit,1);ride.position=parked(exit);
 delete (exit.reverse?exit.edge.b:exit.edge.a).offset;
 ride.step(0);return ride;
}
