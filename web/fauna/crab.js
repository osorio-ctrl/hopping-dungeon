import {solve,plus,minus,norm,normal,dot,cross} from '../moth/steps.js';
const {min,max,sin,cos,PI}=Math;
const at=j=>[j.x,j.y,j.z];
// Rigid shortest rotation, then translation so the joint lands on its
// solved pivot. Each half keeps the shape of the original voxel segment.
function link(buf,k,p,q,u,v){
 const x=normal(minus(q,p)),y=normal(minus(v,u)),axis=cross(x,y),d=1+dot(x,y);
 for(let i=0;i<3;i++){
   const row=[0,0,0];row[i]=1;
   const t=cross(row,axis),r=plus(plus(row,t),cross(t,axis),1/max(1e-5,d));
   buf.set(r,k+i*4);buf[k+i*4+3]=u[i]-dot(r,p);
 }
}
export function crabLegs(rig,a,dt,buf,base){
 const q=a.legsIK??={feet:[],phase:0};
 const stride=.119,dx=min(.08,dt*(a.speed||0)/(a.legScale||1));
 const turn=(a.heading||0)-(q.heading??a.heading??0);
 q.heading=a.heading||0;
 q.phase=(q.phase+dx/stride)%1;
 const c=cos(turn),s=sin(turn);
 for(let i=0;i<rig.joints.length;i++){
   const j=rig.joints[i];if(!j.toe)continue;
   const hip=at(rig.joints[j.parent]),knee=at(j),toe=j.toe;
   const origin=hip.map((v,n)=>dot(buf.subarray(base+4*n,base+4*n+3),hip)+buf[base+4*n+3]);
   const feet=q.feet[i]??={p:toe.slice(),swing:false};
   const p=feet.p;
   if(dt>0){
     const px=p[0]+dx,py=p[1];
     p[0]=px*c-py*s;p[1]=px*s+py*c;
     const cycle=(q.phase+((j.phase+(j.side>0?1:0))%2)*.5)%1;
     const strideNow=cycle<.44&&dx>0;
     if(strideNow&&!feet.swing){
       feet.start=p.slice();feet.goal=toe.slice();feet.goal[0]-=stride*.27;
       feet.goal[2]+=a.footHeight?.(feet.goal[0],feet.goal[1])||0;
     }
     if(feet.swing||strideNow){
       const t=strideNow?cycle/.44:1,w=t*t*(3-2*t);
       for(let n=0;n<3;n++)p[n]=feet.start[n]+(feet.goal[n]-feet.start[n])*w;
       p[2]+=.052*sin(t*PI);
     }
     feet.swing=strideNow;
   }
   const result=solve(origin,p,[j.side*.45,.22-j.phase*.13,1],norm(minus(knee,hip)),norm(minus(toe,knee)));
   link(buf,base+j.parent*12,hip,knee,origin,result.knee);
   link(buf,base+i*12,knee,toe,result.knee,result.foot);
 }
}
