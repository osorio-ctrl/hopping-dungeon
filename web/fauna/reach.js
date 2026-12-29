import {offset} from '../magic/coordinates.js';
import {whip,propulsive} from './wave.js';
const {min,max,sin,cos,exp,hypot,atan2,PI}=Math;
const clamp=(x,m)=>min(m,max(-m,x));
const arms=/^(crawl|club|arm|cloak|thread|filament|frill)$/;
export function prepare(rig){
 if(rig.bends)return rig.bends;
 const list=rig.joints;
 const bends=list.map((j,i)=>{
   const tail=/^(spine\.\d+|caudal|tail|fan|coil)$/.test(j.name);
   if(!tail&&!arms.test(j.name))return;
   const matches=q=>tail?/^(spine\.\d+|caudal|tail|fan|coil)$/.test(q.name):q.name===j.name;
   let level=0,k=i;
   while(list[list[k].parent]&&matches(list[list[k].parent])){level++;k=list[k].parent}
   let end=i,n=level+1,child;
   while((child=list.findIndex(q=>q.parent===end&&matches(q)))>end){end=child;n++}
   const next=list.find(q=>q.parent===i&&matches(q));
   const v=next?[next.x-j.x,next.y-j.y,next.z-j.z]:level?
     [j.x-list[j.parent].x,j.y-list[j.parent].y,j.z-list[j.parent].z]:
     j.tip?[j.tip.x,j.tip.y,j.tip.z]:[0,.1,-.02];
   const length=hypot(...v)||1;
   return {tail,k,u:(level+1)/n,prev:level/n,level,v:v.map(x=>x/length)};
 });
 return rig.bends=bends;
}
// Swing about the actual skinned hinge. Left multiplication rotates the
// basis and its offset together, leaving each child's attachment intact.
function swing(b,k,p,x,y,z,c,s){
 for(let i=0;i<4;i++){
   const u=b[k+i]-(i===3?p[0]:0),v=b[k+i+4]-(i===3?p[1]:0),w=b[k+i+8]-(i===3?p[2]:0);
   const d=(x*u+y*v+z*w)*(1-c);
   b[k+i]=c*u+x*d+(y*w-z*v)*s+(i===3?p[0]:0);
   b[k+i+4]=c*v+y*d+(z*u-x*w)*s+(i===3?p[1]:0);
   b[k+i+8]=c*w+z*d+(x*v-y*u)*s+(i===3?p[2]:0);
 }
}
export function targetOf(a,q){
 const target=q?.target||a.anchorObject;
 if(!target||!Number.isFinite(a.lon+target.lon+target.lat+a.lat))return;
 const [x,y]=offset(a,target),h=a.heading||0,size=a.rigSize||a.size||1;
 const b=(x*sin(h)+y*cos(h))/size,d=(target.z-(a.rigZ??a.z))/size,p=a.pitch||0;
 if(!Number.isFinite(d))return;
 return [(x*cos(h)-y*sin(h))/size,b*cos(p)+d*sin(p),-b*sin(p)+d*cos(p),max(.024,(target.r||.2)/size)];
}
export function flex(j,i,b,base,link,a,q,aim,dt,s){
 const k=base+12*i;
 const dot=(r,v)=>b[k+r]*v[0]+b[k+r+1]*v[1]+b[k+r+2]*v[2];
 const v=[j.x,j.y,j.z],p=[dot(0,v)+b[k+3],dot(4,v)+b[k+7],dot(8,v)+b[k+11]];
 if(link.tail){
   if(!q)return;
   const turn=whip(q,link.u)-whip(q,link.prev);
   const pitch=propulsive(q,link.u)-propulsive(q,link.prev);
   if(turn)swing(b,k,p,0,0,1,cos(turn),sin(turn));
   if(pitch)swing(b,k,p,1,0,0,cos(pitch),sin(pitch));
   return;
 }
 const state=a.flexState??=[];
 const f=state[i]??={dir:link.v.slice(),velocity:[0,0,0],drift:0,rate:0,seed:(a.phase||0)+2.4*link.k};
 const u=link.u,side=sin(f.seed)>0?1:-1;
 const jelly=s.body==='jelly',colony=s.body==='siphon';
 const grip=q?.index?q.grip:(aim&&!q ? .58 : 0);
 const h=min(.09,max(0,dt)),t=(a.soft?.time??a.coast?.time??0);
 const gain=grip*(.72+.28*sin(f.seed+3*(q?.seed||0)));
 const target=aim||[0,jelly?.16:.37,jelly?.12:.2,.081];
 const radius=target[3]+.012;
 // Resolve a moving cylindrical contact. Proximal links reach, distal
 // links slide tangentially around the near surface instead of stabbing it.
 const curl=side*max(0,u-.32)*5.4*gain;
 const theta=atan2(p[1]-target[1],p[0]-target[0])+curl;
 const reach=[target[0]+radius*cos(theta)-p[0],target[1]+radius*sin(theta)-p[1],
    target[2]+radius*(sin(f.seed)*.66+u-.5)-p[2]];
 const d=hypot(...reach)||1;
 const axis=[dot(0,link.v),dot(4,link.v),dot(8,link.v)];
 const step=max(1,Math.ceil(h*100)),delta=h/step;
 const flow=(a.flowX||0)*cos(a.heading||0)-(a.flowY||0)*sin(a.heading||0);
 const trail=sin(t*1.39+f.seed-u*2.3)+.57*sin(t*2.83+f.seed*2+u*.8);
 const surge=(q?.index?whip(q,u):propulsive(q,u))*(jelly||colony?.61:.16);
 for(let n=0;n<step;n++){
   f.rate+=delta*(14*(trail+clamp(flow,2)*.35-f.drift)-5*f.rate);
   f.drift+=f.rate*delta;
   const stiffness=90+gain*730;
   for(let r=0;r<3;r++){
     const free=axis[r]+(r===0?.12*f.drift+surge:r===1?.055*f.rate+clamp((a.flowY||0)*.06,.26):.08*sin(t*1.7+f.seed-u*3));
     const goal=free*(1-gain)+gain*reach[r]/d;
     f.velocity[r]+=delta*((goal-f.dir[r])*stiffness-1.65*Math.sqrt(stiffness)*f.velocity[r]);
     f.dir[r]+=delta*f.velocity[r];
   }
 }
 const [x,y,z]=axis,[X,Y,Z]=f.dir;
 const u1=y*Z-z*Y,v1=z*X-x*Z,w1=x*Y-y*X,len=hypot(u1,v1,w1);
 if(len<1e-7)return;
 const turn=min(atan2(len,x*X+y*Y+z*Z),.38+gain*(link.level?1:1.52));
 swing(b,k,p,u1/len,v1/len,w1/len,cos(turn),sin(turn));
}
