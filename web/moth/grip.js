import {plus,minus,times,normal,norm,dot,cross,rotate} from './steps.js';
import {warp,bendMoth} from './steering.js';
import {mix,smooth,unit} from './pilot.js';
const {sin,cos,abs,sign}=Math;
const corners=Array.from({length:8},(_,i)=>[i&1,(i>>1)&1,i>>2].map(k=>k-.5));
const faces=[];
for(let i=0;i<3;i++)for(let s=0;s<=1;s++){
 const a=s<<i,b=1<<((i+1)%3),c=1<<((i+2)%3);
 if(s)faces.push([a,a+b,a+c],[a+c,a+b,a+b+c]);
 else faces.push([a+b,a,a+b+c],[a+b+c,a,a+c]);
}

// Same deformation as the instanced moth shader. Save the hit triangle and
// barycentric coordinates, not a world point or the centre of a moving voxel.
export function vertex(data,j,index,state){
 const [a,b,c]=corners[index],id=data[j+15],t=state.clock,F=state.flight;
 let x=data[j]+a*data[j+3]+b*data[j+6]+c*data[j+9];
 let y=data[j+1]+a*data[j+4]+b*data[j+7]+c*data[j+10];
 let z=data[j+2]+a*data[j+5]+b*data[j+8]+c*data[j+11];
 if(id===8||state.rabbit)return [x,y,z];
 const s=sign(data[j]);
 if(id===1||id===2){
   const rear=id-1,r=(abs(x)-3)*69.5/69;
   const delay=rear*(1-F+F*smooth((-z-12)/23));
   const fold=state.fold||0;
   const angle=((.11+.055*sin(1.8*t+delay))*(1-(state.openPose||0))+F*(.59*sin(t*4.4-.46*delay-r*.012)+.19))*(1-fold);
   const spread=[s*(2.5+cos(angle)*r-sin(angle)*y),8.3+sin(angle)*r+cos(angle)*y,z];
   const d=data[j+2]+1.012*data[j+11]*c-5;
   const rise=.46*r+(.64-.19*rear)*d,o=.42+.045*sin(t*1.65-.28*rear)+rear*.17;
   const folded=[s*(3.35-y*cos(o)+rise*sin(o)),7.2+y*sin(o)+rise*cos(o),4-.81*r+.55*d];
   const span=Math.max(0,.34*r+.34*(z-5)+rear*2);
   const low=mix([s*(2.5+span),8.6+y-.47*span-.041*r,6-.81*r+.58*(z-5)],
     [s*(2.5+.82*span),Math.max(-6,8.6-.29*span-.104*r)+y,5-.77*r+.55*(z-5)],state.sleep||0);
   [x,y,z]=mix(mix(spread,low,fold),folded,state.perched);
   const pitch=state.pitch||0,tilt=Math.min(pitch,1.570796*Math.min(1,Math.max(0,(-(state.floorY??-100)-9)/60)));
   return rotate([x,y+state.breath,z],tilt);
 }else if(id===3||id===7){
   if(id===3||data[j+2]<14.8){
     z+=(a+.5)*(.37*sin(t*3+x*.31+z*.26)-F*.65);
     y+=(a+.5)*(.28*cos(t*2+data[j+2])+F*.64*sin(t*4.4+x*.14));
   }
 }
 if(id>=4&&id<=7){
   if(id===5){
     const sweep=state.habit?.[s<0?1:2]||0,phi=-s*sweep*1.03;
     const ox=x-3.1*s,oy=y-8.1;
     x=3.1*s+cos(phi)*ox-sin(phi)*oy;y=8.1+sin(phi)*ox+cos(phi)*oy;
     z+=sweep*Math.max(0,abs(x)-3)*.28;
     const a=s*(.075*sin(t*2.1+s*.5)+F*.06*sin(4.4*t));
     [x,y]=[cos(a)*x-sin(a)*(y-6),6+sin(a)*x+cos(a)*(y-6)];
   }
   const v=rotate([x,y-2,z-7],.046*sin(1.75*t)-.07-(state.habit?.[0]||0));
   y=v[1]+2;z=v[2]+7;
 }
 const k=id>=4?0:Math.min(6,Math.max(2,Math.floor(2.5-data[j+2]/8)));
 const v=state.frames?bendMoth([x,y,z],state.frames,id>=4):warp([x,y,z],state.spine,k);
 return rotate([v[0],v[1]+state.breath,v[2]],state.pitch||0);
}

export function sample(grip,scene){
 const data=grip.leg?scene.legs:scene.model,j=grip.j;
 const tri=grip.tri.map(k=>vertex(data,j,k,scene));
 const p=plus(plus(times(tri[0],1-grip.u-grip.v),tri[1],grip.u),tri[2],grip.v);
 const n=times(normal(cross(minus(tri[1],tri[0]),minus(tri[2],tri[0]))),grip.sign);
 const id=data[j+15];
 // Tufts lean backwards. Use the supporting surface for the suspension
 // direction so the camera and the climber don't follow individual bristles.
 if(scene.rabbit)return {p,n,id};
 if(id===3||id===7){
   const [x,y,z]=p;
   const head=id===7,tail=!head&&z< -9;
   const radial=unit([x,y-scene.breath-(head?2.7:tail?-.5:0),
     head?(z-11.8)*1.3:tail?(z+13)*.13:(z-1)*.53],n);
   return {p,n:unit(mix(radial,n,.12),radial),id};
 }
 return {p,n,id};
}
export function pick(scene,cam,x,y){
 const ro=plus(cam.focus,cam.eye,cam.radius*3);
 const dir=normal(plus(plus(times(cam.eye,-3),cam.right,x*cam.aspect),cam.up,y));
 let best=Infinity,result=null;
 for(const leg of [false,true]){
   const data=leg?scene.legs:scene.model;
   for(let j=0;j<data.length;j+=16){
     if(data[j+15]>8)continue;
     const points=corners.map((_,k)=>vertex(data,j,k,scene));
     const delta=minus(points[0],ro),d=dot(delta,dir);
     if(d>best+8||dot(delta,delta)-d*d>1100)continue;
     for(const tri of faces){
       const a=points[tri[0]],e=minus(points[tri[1]],a),f=minus(points[tri[2]],a);
       const h=cross(dir,f),det=dot(e,h);
       if(abs(det)<1e-7)continue;
       const s=minus(ro,a),u=dot(s,h)/det;
       if(u<0||u>1)continue;
       const q=cross(s,e),v=dot(dir,q)/det;
       if(v<0||v+u>1)continue;
       const distance=dot(f,q)/det;
       if(distance<0||distance>=best)continue;
       best=distance;result={leg,j,tri,u,v,sign:sign(det)};
     }
   }
 }
 return result;
}

// A shaft's outer cap is a genuine grip point. Rank reachable fibres by
// distance to the next hand and progress along the current tangent.
export function nextTuft(scene,from,dir){
 let best=Infinity,out=null;
 for(const model of [scene.model,scene.legs||[]])for(let j=0;j<model.length;j+=16){
   const id=model[j+15],leg=model===scene.legs;
   if(scene.rabbit&&id!==3)continue;
   if(leg&&id!==8)continue;
   if(leg?Math.hypot(model[j+6],model[j+7],model[j+8])>.9:id!==3&&id!==7)continue;
   const root=[model[j],model[j+1]+(leg?0:scene.breath),model[j+2]];
   if(norm(minus(root,from.p))>(scene.frames||scene.spine?24:8))continue;
   const g={j,leg,tri:[1,3,5],u:.5,v:.5,sign:1};
   const {p,n}=sample(g,scene),d=minus(p,from.p),r=norm(d),advance=dot(d,dir);
   if(r>(from.id===undefined?5:2.56)||advance<.45||dot(from.n,n)<-.15)continue;
   const score=norm(minus(d,times(dir,1.95)))+1.15*(1-dot(n,from.n))-.22*dot(d,from.n);
   if(score<best){out=g;best=score}
 }
 return out;
}
export function startGrip(scene){
 if(scene.rabbit)return scene.home;
 if(scene.frames){
   const n=bendMoth([0,0,1],scene.frames,true,true);
   const p=plus(bendMoth([0,6.5,18],scene.frames,true),[0,scene.breath,0]);
   return nextTuft(scene,{p,n},n);
 }
 const n=warp([0,0,1],scene.spine,0,true);
 return nextTuft(scene,{p:warp([0,6.5+scene.breath,18],scene.spine,0),n},n);
}
// Probe a small fan of parallel rays. Only the exposed surface of each ray
// can support a limb. Keep its triangle so a moving wing carries the contact.
export function support(scene,goal,n,root,reach,advance=null){
 const x=unit(cross(n,abs(n[1])<.9?[0,1,0]:[0,0,1])),y=cross(n,x);
 const rays=[[0,0],[.38,0],[-.38,0],[0,.38],[0,-.38],[.72,.54],[-.72,.54],[.72,-.54],[-.72,-.54],[0,1.14],[0,-1.14],[1.14,0],[-1.14,0]]
   .map(([a,b])=>({o:plus(plus(goal,x,a),y,b),r:a*a+b*b,h:-2.3}));
 for(const leg of [false,true]){
   const data=leg?scene.legs:scene.model;
   if(!data)continue;
   for(let j=0;j<data.length;j+=16){
     const id=data[j+15];
     if(id>8)continue;
     const wing=!scene.rabbit&&(id===1||id===2);
     if(wing&&scene.perched===undefined)continue;
     const pad=3+1.8*Math.sqrt(data[j+3]**2+data[j+4]**2+data[j+5]**2+
       data[j+6]**2+data[j+7]**2+data[j+8]**2+data[j+9]**2+data[j+10]**2+data[j+11]**2);
     if(!wing){
       const d=scene.rabbit||leg?pad:pad+24;
       if(abs(data[j]-goal[0])>d||abs(data[j+1]-goal[1])>d||abs(data[j+2]-goal[2])>d)continue;
     }
     const v0=vertex(data,j,0,scene);
     if(abs(v0[0]-goal[0])>pad||abs(v0[1]-goal[1])>pad||abs(v0[2]-goal[2])>pad)continue;
     const pts=corners.map((_,i)=>i?vertex(data,j,i,scene):v0);
     for(const tri of faces){
       const a=pts[tri[0]],e=minus(pts[tri[1]],a),f=minus(pts[tri[2]],a);
       const w=cross(f,n),det=dot(e,w);
       if(det<1e-6)continue;
       const m=cross(e,f);
       for(const ray of rays){
         const delta=minus(ray.o,a),u=dot(delta,w)/det;
         if(u<0||u>1)continue;
         const v=dot(n,cross(e,delta))/det;
         if(v<0||u+v>1)continue;
         const h=-dot(delta,m)/det;
         if(h<=ray.h||h>2.4)continue;
         ray.h=h;ray.ref={j,tri,leg,u,v,sign:1};
       }
     }
   }
 }
 let best=Infinity,result=null;
 for(const ray of rays){
   if(!ray.ref)continue;
   const p=plus(ray.o,n,ray.h),d=minus(p,root),length=norm(d);
   if(length>reach||length<.35||advance&&dot(advance,d)<.52)continue;
   const cost=ray.r+.31*ray.h**2+.25*length/reach;
   if(cost<best){best=cost;result=ray.ref}
 }
 return result;
}
export class Climber{
 constructor(){this.side=-1;this.count=0}
 attach(g){this.effort=0;this.g=g;this.to=null;this.phase=0;this.smoothNormal=null;this.count=0;this.direction=null;this.blocked=false}
 step(scene,dt,dx,dz,cam){
   if(!this.g)this.attach(startGrip(scene));
   const here=sample(this.g,scene);
   const n=this.smoothNormal||here.n;
   this.smoothNormal=unit(mix(n,here.n,1-Math.exp(-10*dt)),here.n);
   if(!this.to&&dt&&(dx||dz)){
     let direction=plus(times(cam.right,dx),cam.up,dz);
     direction=unit(plus(direction,n,-dot(n,direction)),[0,0,1]);
     if(this.direction&&dx===this.dx&&dz===this.dz){
       const along=unit(plus(this.direction,n,-dot(n,this.direction)),direction);
       direction=unit(mix(direction,along,.68),along);
     }
     this.direction=direction;this.dx=dx;this.dz=dz;
     this.to=nextTuft(scene,here,direction)||support(scene,plus(here.p,direction,1.78),n,here.p,2.55,direction);
     this.blocked=!this.to;
   }else if(!dx&&!dz){this.blocked=false;this.direction=null}
   if(this.to){
     this.phase=Math.min(1,this.phase+dt/(.43+.11*this.effort));
     const next=sample(this.to,scene);
     // Give the boots time to catch up between palm transfers on steep
     // or windy sections. Keep both hands closed during this interval.
     const hold=.16*this.effort;
     const k=this.phase<.5?smooth(Math.min(.5,this.phase/(1-2*hold))):
       1-smooth(Math.min(.5,(1-this.phase)/(1-2*hold)));
     const both={...here,scene,anchor:this.g,next:this.to,n:unit(mix(n,next.n,k),n),other:next.p,side:this.side,k};
     if(this.phase===1){
       this.smoothNormal=next.n;this.g=this.to;this.to=null;this.phase=0;this.side*=-1;this.count++;
     }
     return both;
   }
   return {...here,scene,anchor:this.g,n:this.smoothNormal,side:this.side,k:0};
 }
}
