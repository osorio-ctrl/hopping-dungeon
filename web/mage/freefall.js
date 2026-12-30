import {contactSpace} from './impact.js';
import {pos,sub,add,size,mix,blend} from './matching.js';
import {limb} from './stance.js';
import {clamp} from '../world.js';
const {sin,cos,min,max}=Math;
const S=2.15;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const up=[0,1,0];

export function climbPose(m,world,twist,g,rest,leg){
 const t=g.progress,press=smooth((t-.28)/.34),plant=smooth((t-.5)/.35);
 const lean=.11+.67*press-.78*smooth((t-.74)/.26);
 const crouch=.17*plant*(1-smooth((t-.82)/.18));
 m[1][13]=rest-crouch;m[1][14]=g.offset/S;
 twist(m[3],0,lean);
 twist(m[4],0,-.17-.51*lean);
 for(const i of [7,19]){
   const side=i===7?-1:1;
   const release=smooth((t-.65)/.26),step=smooth((t-(side<0?.45:.61))/.35);
   const stroke=g.cycle?side*.23*sin(g.cycle)*(1-press):0;
   const hand=[side*.29/S,(g.gap+stroke)/S,g.reach/S];
   const shoulder=pos(world(i+4));
   limb(m,world,i+4,mix(hand,add(shoulder,[side*.14,-.31,.14]),release),
     [side*.64,-.53,-1],up);
   const brace=(g.reach-.30)/S;
   const lift=(side<0?.43:.28)+.105*sin(t*3.14)-stroke;
   const ankle=[side*.11,lift*(1-step)+step*.161+.16*sin(step*Math.PI),
     brace*(1-step)+step*g.offset/S];
   leg(i,ankle,[side*.65,0,1]);
   twist(m[i+2],0,-.43*(1-step));
 }
}

// World metres, expressed in the fixed horizontal frame of the pelvis.
const metres=m=>pos(m).map(x=>x*S);
function support(space,x,z,pad){
 let best=null,cost=Infinity;
 for(const [dx,dz] of [[0,0],[.16,0],[-.16,0],[0,.21],[0,-.21],[0,.35],[0,-.35]]){
   const {lo,hi}=space(x+dx,z+dz);
   if(Math.abs(lo)>.4||hi-lo<pad+.2)continue;
   const score=dx*dx+dz*dz+lo*lo*2;
   if(score<cost){cost=score;best=[x+dx,lo+pad,z+dz]}
   if(cost<.001)break;
 }
 return best;
}

// Constrain the end effector to the reachable part of the contact plane.
// Project horizontally at fixed height so the IK cannot undo a floor hit.
function constrain(space,root,p,len,pad){
 const a=sub(p,root),d=size(a);
 if(d>len)p=add(root,a,len/d);
 const dx=p[0]-root[0],dz=p[2]-root[2],dist=Math.hypot(dx,dz);
 const steps=max(1,Math.ceil(dist/.15));
 let height=p[1],limit=1;
 for(let j=1;j<=steps;j++){
   const t=j/steps,{lo,hi}=space(root[0]+dx*t,root[2]+dz*t);
   if(lo>max(root[1],height)+.08||hi<min(root[1],height)-.02||hi-lo<pad+.1){
     // Refine the first obstruction to avoid a one-sample jump as the
     // wrist slides along a wall or the number of samples changes.
     let low=(j-1)/steps,high=t;
     for(let m=0;m<4;m++){
       const f=(low+high)/2,q=space(root[0]+dx*f,root[2]+dz*f);
       if(q.lo>max(root[1],height)+.08||q.hi<min(root[1],height)-.02||q.hi-q.lo<pad+.1)high=f;
       else low=f;
     }
     limit=max(0,low-.07/max(dist,.01));break;
   }
   if(j===steps)height=clamp(height,lo+pad,hi-.12);
 }
 const dy=clamp(height-root[1],-len,len);
 limit=min(limit,Math.sqrt(max(0,len*len-dy*dy))/max(dist,.0001));
 return [root[0]+dx*limit,root[1]+dy,root[2]+dz*limit];
}

export function loosePose(m,world,twist,b,dt,leg,initial,flatten){
 const r=b.ragdoll,space=contactSpace.get(r)??(()=>({lo:-b.lift,hi:Infinity}));
 const upright=smooth((r.recovery-.68)/.31);
 const ids=[11,12,13,23,24,25];
 const neutral=upright&&!r.tucked?ids.map(i=>m[i].slice()):null;
 // Swing about the horizontal axis perpendicular to the impact, with
 // zero twist about the body's long axis, even for a diagonal impact.
 twist(m[1],1,r.tilt);twist(m[1],0,r.lean);twist(m[1],1,-r.tilt);
 m[1][13]=r.hip/S;
 const count=max(1,Math.ceil(dt*100)),h=dt/count;
 const velocity=[-cos(r.dir)*r.vx+sin(r.dir)*r.vy,b.vy,sin(r.dir)*r.vx+cos(r.dir)*r.vy];
 const impulse=sub(r.velocity??[0,0,0],velocity);
 r.velocity=velocity;
 r.links??={};
 let feet=0,error=Infinity;
 for(const i of [7,19,11,23]){
   const arm=i===11||i===23,side=i<19?-1:1,end=i+(arm?3:2);
   const root=metres(world(i)),pad=arm?.13:.341;
   const len=size(metres(m[i+1]))+size(metres(m[i+2]))+(arm?size(metres(m[i+3]))-.005:0)-.001;
   const link=r.links[i]??={p:initial?.[i]??metres(world(end)),v:[0,0,0]};
   const v=link.v;
   let target=null;
   if(r.contact){
     if(!link.anchor||Math.hypot(link.anchor[0]-root[0],link.anchor[2]-root[2])>len){
       link.anchor=arm?support(space,root[0]+side*.28,root[2]+.15,pad):
         support(space,side*.30,-.054,pad);
     }
     if(link.anchor){
       const [x,,z]=link.anchor,q=space(x,z);
       if(Math.abs(q.lo)>.42||q.hi-q.lo<pad+.2)link.anchor=null;
       else{
         link.anchor[1]=q.lo+pad;
         target=link.anchor;
       }
     }
   }else link.anchor=null;
   if(arm){
     const rest=add(root,r.tucked?[-side*.08,-.77,.24]:[side*.42,-.71,.02]);
     const release=target?smooth((root[1]-pad-len+.12)/.44):1;
     target=mix(target??rest,rest,release*r.plant);
   }else{
     if(target)feet++;
     target??=[side*.23,pad,0];
   }
   const k=arm?3+13*smooth(r.contact*7):3+22*r.plant;
   for(let a=0;a<3;a++)v[a]+=clamp(impulse[a]*.55,-6,6);
   for(let j=0;j<count&&h>0;j++){
     const prev=link.p;
     for(let a=0;a<3;a++){
       const gravity=a===1?-15*(1-r.plant):0;
       v[a]+=(gravity+(target[a]-prev[a])*k*k-1.9*k*v[a])*h;
     }
     const p=constrain(space,root,add(prev,v,h),len,pad);
     for(let a=0;a<3;a++)v[a]=clamp((p[a]-prev[a])/h,-6,6);
     link.p=p;
   }
   const goal=(arm?link.p:mix(link.p,target,upright)).map(x=>x/S);
   // The end may fit while the bent knee or elbow hits the wall.
   // Re-solve around the same two anchors with the bend tucked inward.
   const solve=pole=>arm?limb(m,world,i,goal,pole,up):leg(i,goal,pole);
   // Once a wall changes the bend plane, keep it until the leg unloads.
   // Flipping back when the knee just clears the wall jerks the whole leg.
   const pole=arm?[r.tucked?0:side,.62,-.8]:[side*.58,.8,1];
   solve(link.fold??pole);
   const [x,y,z]=metres(world(i+1)),q=space(x,z);
   if(y<q.lo+.08||y>q.hi-.08){
     const vertical=y>q.hi-.08?-1:1;
     link.fold=arm?[-x,vertical*.65,-z]:[-side*.52,vertical*.65,1];
     solve(link.fold);
   }
   if(!arm){
     flatten(i);
     if(link.anchor)error=min(error,size(sub(metres(world(end)),target)));
   }
 }
 // Transfer weight once a sole is planted. At an edge a single leg
 // suffices. A missing floor probe must not strand an unloaded actor.
 r.support=!feet||error<.115||r.extension>.28?1:0;
 if(neutral)ids.forEach((i,j)=>blend(m[i],neutral[j],upright));
}
