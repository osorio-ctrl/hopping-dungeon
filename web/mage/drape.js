import {patterns} from './errant.js';
const {sin,cos,hypot,min,max,exp,PI}=Math;
const clamp=(v,n)=>max(-n,min(n,v));
const transform=(m,p)=>[0,1,2].map(i=>m[12+i]+m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]);
const delta=(a,b)=>a.map((x,i)=>x-b[i]);
const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function constrain(a,b,rest,stiffness){
 const dx=a.p[0]-b.p[0],dy=a.p[1]-b.p[1],dz=a.p[2]-b.p[2];
 const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
 const f=stiffness*(1-rest/d)/(a.mass+b.mass);
 for(let j=0;j<3;j++){
   const correction=(a.p[j]-b.p[j])*f;
   a.p[j]-=a.mass*correction;b.p[j]+=b.mass*correction;
 }
}
function outside(p,a,b,r){
 const x=b[12]-a[12],y=b[13]-a[13],z=b[14]-a[14];
 const dx=p[0]-a[12],dy=p[1]-a[13],dz=p[2]-a[14];
 const u=max(0,min(1,(x*dx+y*dy+z*dz)/(x*x+y*y+z*z||1)));
 const i=dx-u*x,j=dy-u*y,k=dz-u*z,l=i*i+j*j+k*k;
 if(l>=r*r||l<1e-10)return;
 const f=r/Math.sqrt(l)-1;p[0]+=f*i;p[1]+=f*j;p[2]+=f*k;
}
// Position based dynamics in the actor's translating frame. Seam vertices
// have zero inverse mass. Each panel has warp, weft and diagonal links.
export function drape(rig){
 const parts=patterns(),bones=rig.bones;
 for(const g of parts){
   const {count,parent,point}=g,rows=count===1?5:2;
   g.nodes=[];g.links=[];
   function link(a,b,k){g.links.push([a,b,length(a.rest,b.rest),k])}
   for(let r=0;r<=rows;r++)for(let j=0;j<count;j++){
     const rest=point(2*PI*j/count,r/rows).map(x=>x/40);
     g.nodes.push({rest,t:r/rows,mass:r?1:0,p:[...rest],v:[0,0,0],old:[],goal:rest});
   }
   for(let i=count;i<g.nodes.length;i++){
     const a=g.nodes[i],b=g.nodes[i-count];
     link(a,b,.91);
     if(count>1){
       const next=i%count===count-1?i-count+1:i+1;
       link(a,g.nodes[next],.79);link(a,g.nodes[next-count],.31);link(g.nodes[next],b,.31);
     }
   }
 }
 let prev,heading;
 return function step(dt,windX,windZ,body={},facing=0){
   const skin=rig.palette(),wet=body.swimming;
   const speed=body.speed||0,dir=body.direction??(PI/2-facing);
   const vx=sin(dir)*speed,vz=cos(dir)*speed,vy=body.vy||0;
   const c=cos(facing),s=sin(facing),ax=vx-(prev?.[0]??vx),az=vz-(prev?.[2]??vz);
   const air=[windX-s*vx+c*vz,-vy,windZ-c*vx-s*vz];
   const impulse=[s*ax-c*az,vy-(prev?.[1]??vy),c*ax+s*az];
   const turn=clamp(Math.atan2(sin(facing-(heading??facing)),cos(facing-(heading??facing))),.38);
   const count=max(1,Math.ceil(min(dt,.1)*100)),h=min(.1,dt)/count;
   for(const g of parts){
     const braid=g.count===1,sleeve=!braid&&g.s;
     const frame=bones[g.parent].global,base=skin.subarray(g.parent*16);
     for(const node of g.nodes){
       const {rest,p,t,v}=node;
       node.base=transform(base,rest);
       node.goal=node.base;
       if(sleeve&&t){
         const fore=transform(skin.subarray((g.parent+1)*16),rest);
         node.goal=fore.map((x,i)=>node.base[i]+(x-node.base[i])*(t===1?1:.4));
       }
       node.start=node.last||node.goal;
       if(!prev||dt>.2||length(node.goal,p)>.64){
         node.start=node.goal;v.fill(0);
         for(let i=0;i<3;i++)p[i]=node.goal[i];
       }
       if(dt>0){
         v[0]-=turn*p[2]*5;v[2]+=turn*p[0]*5;
         for(let i=0;i<3;i++)v[i]-=clamp(impulse[i],8)*.155;
       }
     }
     for(let iter=1;h>0&&iter<=count;iter++){
       for(const n of g.nodes){
         const {p,v,t}=n;
         for(let i=0;i<3;i++){
           const target=n.start[i]+(n.goal[i]-n.start[i])*iter/count;
           if(!t){p[i]=target;continue}
           n.old[i]=p[i];
           const stiffness=braid?69:sleeve?155:104;
           const gravity=i===1?(wet?1.4:-4.56):0;
           const drag=clamp(air[i]*(wet?2.8:1.04),13)*(braid?1.3:1);
           v[i]=(v[i]+h*(gravity+drag+(target-p[i])*stiffness))*exp(-h*(wet?12:5.6));
           p[i]+=v[i]*h;
         }
       }
       for(let k=0;k<4;k++){
         for(const [a,b,d,f] of g.links)constrain(a,b,d,f);
         for(const n of g.nodes)if(n.t){
           const p=n.p;
           if(sleeve){
             outside(p,bones[g.parent].global,bones[g.parent+1].global,.061);
             outside(p,bones[g.parent+1].global,bones[g.parent+2].global,.074);
           }else if(!braid){
             outside(p,bones[1].global,bones[3].global,.132);
             for(const i of [7,19])outside(p,bones[i].global,bones[i+1].global,.091);
           }else outside(p,bones[3].global,bones[4].global,.158);
           const reach=(braid?.127:sleeve?.082:.11)*n.t+.015;
           const d=length(p,n.goal);
           if(d>reach)for(let i=0;i<3;i++)p[i]=n.goal[i]+(p[i]-n.goal[i])*reach/d;
           p[1]=max(.01,p[1]);
         }
       }
       for(const n of g.nodes)if(n.t)for(let i=0;i<3;i++)n.v[i]=clamp((n.p[i]-n.old[i])/h,4.5);
     }
     for(let j=g.count;j<g.nodes.length;j++){
       const n=g.nodes[j],m=bones[g.first+j-g.count].local;
       const [x,y,z]=delta(n.p,n.base);
       for(let i=0;i<3;i++)m[12+i]=frame[i*4]*x+frame[i*4+1]*y+frame[i*4+2]*z;
       if(dt>0)n.last=n.goal;
     }
   }
   if(dt>0){heading=facing;prev=[vx,vy,vz]}
 };
}
