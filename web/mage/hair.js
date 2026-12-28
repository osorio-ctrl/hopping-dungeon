import {column,local,setAxes} from './matching.js';

export const tails=[15,16,17,18,27,28,29,30];
export const airborne=name=>name==='Jump'||name==='Fall';
const {sin,cos,abs,tanh,ceil,exp}=Math;
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));

// Each link keeps its angular position and velocity for the life of the
// character. No clip name or playback clock participates in integration.
export function locks(){
 const links=tails.map(()=>({x:0,z:0,vx:0,vz:0}));
 let previousY;
 return function step(dt,side,forward,vy,apply,{ties,delta=[0,0],guide}={}){
   const gravity=9.81*(1+.46*tanh(vy/12));
   const steps=Math.max(1,ceil(dt*120)),h=dt/steps;
   // A change in support velocity transfers an impulse, not a new pose.
   // Split the delta across the substeps so it is applied exactly once.
   const dy=limit(vy-(previousY??vy),-12,12)/steps;
   if(dt>0)previousY=vy;
   for(let s=0;s<2;s++){
     const sign=s?1:-1;
     const drag=[side,forward].map((wind,k)=>{
       const air=wind-(ties?.[s][k]??0);
       return 12*tanh(air*(abs(air)+4)/155);
     });
     for(let n=0;h>0&&n<steps;n++)for(let j=0;j<4;j++){
       const i=4*s+j,q=links[i],parent=j?links[i-1]:null;
       const length=.095+.038*j,stiffness=12-j*2.3,max=.48+.14*j;
       for(const key of ['x','z']){
         const k=key==='x'?0:1,v='v'+key,a=q[key],force=drag[k];
         const minAngle=k===0&&sign===1 ? -.24 : -max;
         const maxAngle=k===1 ? .43 : sign===-1 ? .24 : max;
         // The curved locks hang outwards and behind the tie. Vertical
         // acceleration acts through that offset even at zero swing.
         const lever=sin(a)+(k===0?sign*.42:-.32)*cos(a);
         const impulse=-(dy*lever+delta[k]*cos(a)/steps)*(.76-.08*j);
         const ratio=a/(force>0?maxAngle:minAngle);
         const pressure=force*cos(a)*(1-Math.max(0,ratio)**4);
         const bend=stiffness*((parent?.[key]||0)-a);
         const torque=pressure-gravity*sin(a)+bend+(guide?.[i][k]??0);
         q[v]+=impulse+h*torque/length;
         q[v]*=exp(-h*(9.6-1.55*j));
         const next=a+h*q[v];
         q[key]=limit(next,minAngle,maxAngle);
         if(next!==q[key])q[v]*=-.14;
       }
     }
     for(let j=0;j<4;j++){
       const q=links[4*s+j];
       apply(15+12*s+j,q.x,q.z);
     }
   }
 };
}

// Outside the aerial actions the original curls provide a gentle bias
// (for example when swimming). They never replace a simulated angle.
function poseForces(m,head){
 const rotate=(a,b)=>[0,1,2].map(i=>a[i]*b[0]+a[4+i]*b[1]+a[8+i]*b[2]);
 let parent;
 return tails.map(id=>{
   if(id===15||id===27)parent=head;
   const basis=new Float32Array(16);
   setAxes(basis,rotate(parent,column(m[id],0)),rotate(parent,column(m[id],4)));
   parent=basis;
   return [-5*basis[4],-9*basis[6]];
 });
}

export function hairDynamics(){
 const integrate=locks(),anchors=[null,null];
 let velocity,previousAction,hip,vertical=0;
 return function update(m,head,dt,action,side,forward,body,facing=0){
   const speed=body?.speed||0,dir=body?.direction||0;
   const east=speed*sin(dir),north=speed*cos(dir);
   const project=(u,v)=>[sin(facing)*u-cos(facing)*v,cos(facing)*u+sin(facing)*v];
   const travel=project(east,north);
   const delta=velocity?project(east-velocity[0],north-velocity[1]):[0,0];
   // Gameplay supplies physical velocity. In the clip inspector the
   // vertical motion is in the GLB hips instead of the world transform.
   let vy=body?.vy;
   if(vy==null){
     vy=0;
     if(action==='Jump'&&previousAction==='Jump'&&dt>0)vy=limit((m[1][13]-hip)*2.15/dt,-9,9);
     if(action==='Fall')vy=airborne(previousAction)?Math.max(-8,vertical-15*dt):-8;
   }
   const ties=anchors.map((last,s)=>{
     const root=m[15+12*s];
     const anchor=[0,2].map(i=>head[12+i]+head[i]*root[12]+head[4+i]*root[13]+head[8+i]*root[14]);
     if(dt>0)anchors[s]=anchor;
     return anchor.map((x,k)=>last&&dt>0?limit((x-last[k])*2.15/dt,-3,3):0);
   });
   const guide=airborne(action)?null:poseForces(m,head);
   let parent;
   integrate(dt,side-travel[0],forward-travel[1],vy,(id,x,z)=>{
     if(id===15||id===27)parent=head;
     // Rz(x) Rx(-z) in the upright frame, converted to parent space.
     const basis=new Float32Array(16);
     setAxes(basis,[cos(x),sin(x),0],[-sin(x)*cos(z),cos(x)*cos(z),-sin(z)]);
     setAxes(m[id],local(parent,column(basis,0)),local(parent,column(basis,4)));
     parent=basis;
   },{ties,delta,guide});
   if(dt>0){
     velocity=[east,north];previousAction=action;hip=m[1][13];vertical=vy;
   }
 };
}
