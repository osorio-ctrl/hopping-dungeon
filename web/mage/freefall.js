import {pos,sub,add,unit,size,mix,blend} from './matching.js';
import {limb} from './stance.js';
import {clamp} from '../world.js';
const {sin,cos,min,max,exp}=Math;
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
   const hand=[side*.29/S,g.gap/S,g.reach/S];
   const shoulder=pos(world(i+4));
   limb(m,world,i+4,mix(hand,add(shoulder,[side*.14,-.31,.14]),release),
     [side*.64,-.53,-1],up);
   const brace=(g.reach-.30)/S;
   const lift=(side<0?.43:.28)+.105*sin(t*3.14);
   const ankle=[side*.11,lift*(1-step)+step*.161+.16*sin(step*Math.PI),
     brace*(1-step)+step*g.offset/S];
   leg(i,ankle,[side*.65,0,1]);
   twist(m[i+2],0,-.43*(1-step));
 }
}

// Position-based extremities in the translating pelvis frame. Each hand
// and ankle keeps its velocity when its parent rotates. Project the loose
// links onto their anatomical reach sphere and resolve floor contacts.
export function loosePose(m,world,twist,b,dt,rest,leg,ground){
 const r=b.ragdoll;
 const rise=smooth(r.recovery),loose=1-rise;
 const roll=r.roll;
 const neutral=[1,3,4,7,8,9,11,12,13,19,20,21,23,24,25];
 const stand=rise?neutral.map(i=>m[i].slice()):null;
 const floor=-b.lift/S;
 twist(m[1],0,roll);twist(m[1],2,.31*sin(roll));
 twist(m[3],0,clamp(.25+.034*r.spin,-.32,.62));
 twist(m[4],0,clamp(.29-.035*r.spin,-.4,.49));
 // Prevent a head-first roll from driving the skull through the floor.
 const head=world(4);
 const minimum=floor+.27-head[13]-.18*head[5];
 m[1][13]=max(.21,rest-.36*smooth(r.age/.23),rest+minimum);
 const count=max(1,Math.ceil(dt*90)),h=dt/count;
 const kick=clamp((r.prevVy??b.vy)-b.vy,-12,12)/S;
 r.prevVy=b.vy;
 r.links??={};
 for(const i of [7,19,11,23]){
   const arm=i===11||i===23,side=i<19?-1:1;
   const root=pos(world(i)),len=arm?.38:.421;
   const link=r.links[i]??={p:add(root,[side*.15,-.24,.08]),v:[side*r.energy*.47,.2,-r.energy]};
   const v=link.v;
   v[1]+=kick;
   const lower=floor+ground(link.p[0],link.p[2])+(arm?.075:.13);
   for(let j=0;j<count&&h>0;j++){
     const prev=link.p;
     const f=exp(-h*2.1);
     v[1]-=h*15/S;
     v[0]+=h*(side*.87-(prev[0]-root[0])*6);
     let p=add(prev,v,h);
     const d=sub(p,root);
     p=add(root,unit(d),clamp(size(d),len*.52,len));
     p[1]=max(lower,p[1]);
     for(let k=0;k<3;k++)v[k]=clamp((p[k]-prev[k])/h,-5,5)*f;
     if(p[1]===lower){v[0]*=.78;v[2]*=.78}
     link.p=p;
   }
   if(arm)limb(m,world,i,link.p,[side,-.42,-cos(roll)],up);
   else leg(i,link.p,[side*.45,-sin(roll),cos(roll)]);
 }
 if(rise){
   twist(stand[1],0,.58*sin(Math.PI*rise));
   stand[0][13]-=.14*sin(Math.PI*rise);
   neutral.forEach((i,j)=>blend(m[i],stand[j],1-loose));
 }
}
