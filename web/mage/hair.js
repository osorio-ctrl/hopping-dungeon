import {column,local,setAxes,blend} from './matching.js';

export const tails=[15,16,17,18,27,28,29,30];
const {sin,cos,abs,tanh,ceil,exp}=Math;
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));

// Absolute swing angles in the character's upright frame, not the tilted
// head frame. A flexible joint follows the preceding piece with a delay.
// Bone translations keep the original lengths, spacing and curled tips.
export function fallingHair(){
 const links=tails.map(()=>({x:0,z:0,vx:0,vz:0}));
 const anchors=[null,null];
 return function step(m,head,dt,side,forward,vy){
   // Vertical air resistance unloads the hanging hair, but cannot invert it.
   const gravity=9.81*(1-.46*tanh(Math.max(0,-vy)/12));
   const steps=Math.max(1,ceil(dt*120)),h=dt/steps;
   for(let s=0;s<2;s++){
     const root=15+12*s,sign=s?1:-1;
     const anchor=[0,2].map(i=>head[i+12]+head[i]*m[root][12]+head[i+4]*m[root][13]+head[i+8]*m[root][14]);
     const last=anchors[s];
     const drag=anchor.map((x,k)=>{
       // Velocity of the tie relative to the body, in map metres/s.
       const speed=last&&dt>0?limit((x-last[k])*2.15/dt,-3,3):0;
       const air=(k?forward:side)-speed;
       return 12*tanh(air*(abs(air)+4)/155);
     });
     anchors[s]=anchor;
     for(let n=0;n<steps;n++)for(let j=0;j<4;j++){
       const i=4*s+j,q=links[i],parent=j?links[i-1]:null;
       const length=.095+.038*j,stiffness=12-j*2.3,max=.48+.14*j;
       for(const key of ['x','z']){
         const v='v'+key,a=q[key],force=drag[key==='x'?0:1];
         // Wind loses leverage near the head and shoulder limits.
         const minAngle=key==='x'&&sign===1 ? -.24 : -max;
         const maxAngle=key==='z' ? .43 : sign===-1 ? .24 : max;
         const ratio=a/(force>0?maxAngle:minAngle);
         const pressure=force*cos(a)*(1-Math.max(0,ratio)**4);
         const torque=pressure-gravity*sin(a)+stiffness*((parent?.[key]||0)-a);
         q[v]+=h*torque/length;
         q[v]*=exp(-h*(15-2.6*j));
         const next=a+h*q[v];
         q[key]=limit(next,minAngle,maxAngle);
         if(next!==q[key])q[v]*=-.14;
       }
     }
     let parent=head;
     for(let j=0;j<4;j++){
       const {x,z}=links[4*s+j];
       // Rz(x) Rx(-z). Convert each absolute orientation back into
       // its parent's space so the bends do not accumulate up the chain.
       const basis=new Float32Array(16);
       setAxes(basis,[cos(x),sin(x),0],[-sin(x)*cos(z),cos(x)*cos(z),-sin(z)]);
       setAxes(m[root+j],local(parent,column(basis,0)),local(parent,column(basis,4)));
       parent=basis;
     }
   }
 };
}

// Ease from the last displayed pose into the simulation and back on
// touchdown. Never blend with the discarded Fall tracks.
export function hairTransition(){
 let previous,from,time=0;
 const saved=tails.map(()=>new Float32Array(16));
 return (m,falling,dt)=>{
   if(previous!==undefined&&previous!==falling){
     from=saved.map(a=>a.slice());time=0;
   }
   previous=falling;
   if(from){
     time=Math.min(1,time+dt/.18);
     tails.forEach((id,i)=>blend(m[id],from[i],1-time*time*(3-2*time)));
     if(time===1)from=null;
   }
   tails.forEach((id,i)=>saved[i].set(m[id]));
 };
}
