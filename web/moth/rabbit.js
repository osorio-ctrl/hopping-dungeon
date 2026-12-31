import {rabbitScale,jumpRise} from './locomotion.js';
import {pawRig} from './paws.js';
import {warp,bendBoxes} from './steering.js';
import {boxes} from './model.js';
import {behavior} from './bounds.js';
import {organ} from './anatomy.js';
import {plus,minus,times,normal,cross} from './steps.js';
import {mix,smooth} from './pilot.js';

const {sin,cos,PI,abs,sqrt}=Math;
export const rabbit={id:'conejo-gigante',predator:'leviatham-lechuza',preyOrder:2,shoulderHeight:30*rabbitScale,metresPerUnit:rabbitScale};
export const coats=[
 ['Avellana','Pecho de nata',0x794034,0xa45e41,0xc67b52,0xffdfba,0xeaa275,0xffb4aa],
 ['Nieve','Orejas de rosa',0xafa2bd,0xe1d7e9,0xfff4ed,0xfffcf4,0xf8dbe1,0xf09aaa],
 ['Ceniza','Medias blancas',0x403449,0x65526b,0x887b92,0xffeee7,0xbda6b8,0xea949b],
 ['Canela','Mancha de miel',0xa45233,0xcf7241,0xf19f54,0xffedc2,0xffc67f,0xffac88],
 ['Luna','Hocico de plata',0x1f1e35,0x383550,0x55516e,0xe2e4ff,0x8887ab,0xc780a2],
 ['Trébol','Pinto de bosque',0x744839,0xb27b55,0xfbe0c0,0xfff0d4,0xdeab75,0xf5a688]
].map(([name,pattern,...palette])=>({name,pattern,palette}));
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
function axes(roll=0,pitch=0){
 const x=[cos(roll),-sin(roll),0],y=[sin(roll)*cos(pitch),cos(roll)*cos(pitch),sin(pitch)];
 return [x,y,cross(x,y)];
}
const at=(p,b,x,y,z)=>plus(plus(plus(p,b[0],x),b[1],y),b[2],z);
function between(a,b){
 const axis=normal(minus(b,a)),side=normal(cross(axis,X));
 return [cross(axis,side),axis,side];
}
export function makeRabbit(k,t,m,inspect=false){
 const g=boxes(),C=coats[k].palette,I=axes();
 let seed=824,home;
 const skeleton=[],rigs=[];
 let begin=0;
 const finish=i=>{bendBoxes(g.data,begin,g.data.length,m.links,i);begin=g.data.length};
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 // Constant topology within each animated part preserves the picked triangle.
 function oval(p,r,color,b=I,step=1,id=0){
   const ny=Math.ceil(r[1]/step),nz=Math.ceil(r[2]/step);
   for(let j=-ny;j<ny;j++)for(let i=-nz;i<nz;i++){
     const v=(j+.5)/ny,w=(i+.5)/nz,q=1-v*v-w*w;
     if(q<=0)continue;
     const width=Math.max(.3,Math.round(sqrt(q)*r[0]/step)*step);
     const shade=typeof color==='function'?color(v,w):color;
     g.block(at(p,b,0,v*r[1],w*r[2]),times(b[0],width*2),times(b[1],r[1]/ny+.008),times(b[2],r[2]/nz+.008),shade,id);
   }
 }
 function fur(p,r,b,count,shade,len){
   for(let j=0;j<count;j++){
     const h=rand()*2-1,a=rand()*2*PI,d=sqrt(1-h*h),x=cos(a)*d,z=sin(a)*d;
     const root=at(p,b,x*(r[0]-.53),h*(r[1]-.53),z*(r[2]-.53));
     const tip=at(root,b,x*len,h*len-.31,(z-.46)*len);
     g.beam(root,tip,.58,.64,typeof shade==='function'?shade(h,z):shade,3);
   }
 }
 function limb(a,b,width,color){
   const length=Math.hypot(...minus(a,b));
   const basis=between(a,b),p=mix(a,b,.5);
   // Fixed slice count even as the leg extends.
   const n=7;
   for(let j=-n;j<n;j++){
     const q=(j+.5)/n;
     const center=plus(p,basis[1],q*(length/2+1.2));
     const w=width*(1-.14*q)*sqrt(1-q*q);
     g.block(center,times(basis[0],w*1.8),times(basis[1],(length/2+1.2)/n+.03),times(basis[2],w*1.9),color,8);
   }
 }
 const {head:H,bob,lean,push,land,sleep,eat,chewing,scratch,flip,gnaw,wash}=m;
 const torso=[0,15+bob,-4],chest=[0,14+bob+lean*.38,7];
 function shade(v,w){
   if(v<-.55||w>.66&&v<0)return C[3];
   if(k===5&&Math.sin(v*7+w*2)+Math.cos(w*9)>.56)return C[1];
   return v<-.38?C[4]:v>.67?C[2]:C[2];
 }
 oval(torso,[15,15,19],shade);
 fur(torso,[15,15,19],I,1020,shade,1.46);
 finish(3);
 oval(chest,[13,13,12],(v,w)=>v<.07||w>.65?C[3]:C[2]);
 fur(chest,[13,13,12],I,450,(v,w)=>v<.1||w>.55?C[3]:C[2],1.52);
 // The wild animator streams fixed-size pose buffers. Stow the same
 // small set of voxels inside the chest until the animal bonds.
 if(m.collar!==undefined){
   const p=m.collar?1:.035;
   for(let i=0;i<32;i++){
     const q=i*PI/16;
     g.box(plus(chest,[13.25*p*cos(q),13.4*p*sin(q),p*4]),3.25*p,3.25*p,3.1*p,
       i%4?0x178884:0x4cd3af,8);
   }
   for(const s of [-1,1])g.box(plus(chest,[s*14*p,-1.5*p,4.5*p]),2.6*p,4.6*p,4.6*p,0xf1b547,8);
 }
 finish(1);
 const tail=[0,14+bob+1.4*sin(t*4)-4*push,-23];
 oval(tail,[5,5,5],C[3]);fur(tail,[5,5,5],I,150,C[3],1.8);
 finish(5);
 for(const s of [-1,1]){
   const rig=pawRig(s,m);rigs.push(rig);
   const {hip,shoulder,knee,hock,hind,elbow,wrist,fore,angle,tilt,scr}=rig;
   const haunch=[s*10,11.7+bob-lean*.24+scr*1.4,-9+push*-2+scr*2];
   oval(haunch,[7.6,10,10.8],(v,w)=>v<-.64?C[4]:C[1],axes(0,.29-push*.7));
   limb(hip,knee,5.5,C[1]);limb(knee,hock,4.2,C[1]);limb(hock,hind,2.6,C[4]);
   skeleton.push([plus(torso,[s*2,6,-7]),hip,knee,hock,hind].map(p=>warp(p,m.links,3)));
   const bp=axes(0,-angle);
   oval(hind,[3.8,2,6.8],C[3],bp,1,8);
   finish(3);
   skeleton.push([plus(chest,[0,5,0]),shoulder,elbow,wrist].map(p=>warp(p,m.links,1)));
   limb(shoulder,elbow,3.6,C[2]);limb(elbow,wrist,2.85,C[4]);
   const hand=axes(0,-tilt);
   oval(fore,[3,2,4],C[3],hand,.8,8);
   for(let i=-1;i<=1;i++)oval(at(fore,hand,i*1.54,-.42,3),[.97,1.24,1.44],C[3],hand,.65,8);
   finish(1);
 }
 const hb=axes(.16*scratch*flip+.03*sin(t*1.6),.48*eat+.13*sleep-.11*push+.13*land);
 const face=(x,y,z)=>at(H,hb,x,y,z);
 const col=(v,w)=>v<-.37?C[3]:v<-.16?C[4]:C[2];
 oval(H,[11.65,10.8,11.1],col,hb,.87);
 fur(H,[11.65,10.8,11.1],hb,630,col,1.18);
 const chew=chewing*sin(gnaw),jaw=chewing*(1-cos(gnaw))*.45;
 for(const s of [-1,1]){
   const twitch=.19*Math.pow(Math.max(0,sin(2.2*t+s*.9)),14);
   const ear=axes(s*(.24+.14*sin(1.5*t+s)+twitch+.78*sleep+.28*eat+(s===flip?scratch*.81:0)), -.22-.64*push+.31*land-.35*sleep+.07*sin(t*2+s));
   const base=face(s*4.8,6.6,-3);
   const center=plus(base,ear[1],10);
   oval(center,[3.76,11.95,2.35],(v,w)=>v>.77?C[1]:C[2],ear,.74);
   oval(plus(center,ear[2],1.21),[2.54,9.6,1.35],(v,w)=>v<-.51?C[4]:C[5],ear,.67);
   fur(center,[3.76,11.95,2.35],ear,165,C[2],1.09);
   const out=plus(times(hb[0],s*.68),hb[2],.733);
   const eye=[cross(hb[1],out),hb[1],out],p=face(s*7.49,.68,8.17);
   const blink=Math.pow(Math.max(0,cos(1.19*t+2+.41*sin(t*.74))),130);
   const lid=Math.max(.068,1-.94*sleep-.93*blink);
   // Keep the eye mesh indices stable even at the blink minimum.
   const eb=[eye[0],times(eye[1],lid),eye[2]];
   oval(p,[1.95,2.53,1.17],0x191423,eb,.47);
   g.block(at(p,eb,-.49,1.01,1.11),times(eb[0],.83),times(eb[1],.86),times(eb[2],.29),0xfffafa,0);
   g.block(at(p,eb,.36,.38,1.24),times(eb[0],.37),times(eb[1],.37),times(eb[2],.18),0xecd8ff,0);
   const cheek=face(s*(3.26+.4*chew*s),-3.1-.38*jaw,9.28+.34*chew*s);
   oval(cheek,[4.01,3.33,3.6],C[3],hb,.71);
   for(let j=-1;j<=1;j++){
     const a=face(s*4.74,-3+j*.74,12.38),b=face(s*(11.2+1.1*cos(j*1.8)),-3+j*1.74+.34*sin(t*8+j),12.7+chew*.35);
     g.beam(a,b,.155,.155,0xffeed8,0);
   }
 }
 const nose=.32*sin(11*t+sin(t*3))*(1-.9*sleep);
 oval(face(chew*.35,-5.52-jaw,9.75),[3.31,1.76,2.77],C[4],hb,.62);
 const nosePos=face(.1*chew,-1.87+nose,12.62);
 g.block(nosePos,times(hb[0],2.46),times(hb[1],1.1),hb[2],0x9c5253,0);
 g.block(plus(nosePos,hb[1],-.66),hb[0],times(hb[1],.68),hb[2],0x683346,0);
 g.beam(plus(nosePos,hb[1],-.8),face(0,-4,13.02),.24,.24,0x633838,0);
 for(const s of [-1,1])g.beam(face(0,-4,13.02),face(s*1.38,-4.68,12.91),.26,.26,0x633838,0);
 home={j:g.data.length,tri:[1,3,5],u:.5,v:.5,sign:1};
 g.beam(face(0,4.1,9.45),face(0,4.5,11.39),.84,.8,C[4],3);
 finish(0);
 if(inspect){
   rabbitOrgans(g,torso,H,lean,t);
   if(m.links)for(let j=begin;j<g.data.length;j+=16){
     const z=g.data[j+2];
     bendBoxes(g.data,j,j+16,m.links,z>12?0:Math.min(5,Math.max(1,Math.round(2-z/8))));
   }
   for(const chain of skeleton)for(let i=1;i<chain.length;i++){
     const a=chain[i-1],b=chain[i],w=2.2-i*.26;
     g.beam(a,b,w,w,0xffe2ac,11);
     g.box(b,w+1,w+1,w+1,0xffeac7,11);
   }
 }
 return {model:new Float32Array(g.data),home,rigs,face:(x,y,z)=>warp(face(x,y,z),m.links,0)};
}

function rabbitOrgans(g,p,h,lean,t){
 const bone=0xffe4bc;
 const pt=(x,y,z)=>plus(p,[x,y+lean*z*.038,z]);
 const link=(a,b,r,c=bone)=>g.beam(a,b,r,r,c,11);
 organ(g,h,[6,5,6],bone);
 organ(g,plus(h,[0,3,-2]),[4,3.5,4],0xd98a92);
 link(plus(h,[0,0,-4]),pt(0,7,11),2);
 link(pt(0,7,11),pt(0,7,-13),1.5);
 for(let i=0;i<10;i++)g.box(pt(0,7,10-i*2.45),2.95,3,1.78,bone,11);
 for(const s of [-1,1]){
   organ(g,pt(s*3,1,8),[3.7,5,6.1],0xcd7480);
   for(let i=0;i<7;i++){
     const z=13-i*2.1,w=6+2.6*sin(i*.53);
     link(pt(0,7,z),pt(s*w,4,z),.83);
     link(pt(s*w,4,z),pt(s*w,-1.3,z+.55),.87);
     link(pt(s*w,-1.3,z+.55),pt(s*2,-5,z+1),.79);
   }

 }
 organ(g,pt(0,-.9,12),[3+.32*sin(t*7),3.6,3],0xc42445);
 organ(g,pt(0,-1,-1),[7,4.4,3],0x873542);
 for(let i=0;i<5;i++){
   link(pt(-5,-2+i*1.22,-5-i),pt(5,-2+i*1.22,-5-i),2.3,0xf3ac7f);
 }
}

export function rabbitView({strike,draw,flightDeck,sim,mode,variant,t,clock,yaw,elev,face,zoom,paused,dt,injury,inside,hurt,canvas}){
 const m=behavior(mode,t,sim);
 if(strike){
   const {index,load,hit,side}=strike,foot=m.toe;
   const reach=Math.min(1,load+hit*1.65),turn=side*(load-hit);
   m.scratch=0;m.wash=0;m.kick=index?hit:0;
   m.lean+=index?3.2*load-4*hit:2.8*load-2*hit;
   m.bob+=index?-2*load+3*hit:2*load;
   m.head[0]-=turn*2;m.head[1]+=m.lean;m.head[2]+=hit*2;
   m.toe=(sign,back)=>{
     const rest=foot(sign,back);
     if(index!==Number(back))return rest;
     if(!index&&sign!==side)return plus(rest,[sign*1.1*reach,0,2*reach]);
     // The paw comes from the outside, drives forwards across the chest
     // and follows through below the shoulder. Both hocks extend on a kick.
     const goal=index?[sign*(9+2*hit),7+5*load+6*hit,-8-15*hit]:
       [sign*(13-9*hit),15+2*load-7*hit,12+12*hit];
     return plus(rest,minus(goal,rest),reach);
   };
 }
 const creature=makeRabbit(variant,t,m,inside||injury.count);
 const g=boxes(),step=12,dist=mode===2?t*16.48:mode===1?t*24:0;
 const [dx,,dz]=sim?sim.position:[0,0,dist];
 const local=([x,y,z])=>sim?[x*cos(sim.yaw)-z*sin(sim.yaw),y,x*sin(sim.yaw)+z*cos(sim.yaw)]:[x,y,z];
 const tiles=[0x434b45,0x3c4842,0x364441,0x384840,0x444e46];
 for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
   const x=i+Math.round(dx/step),z=j+Math.round(dz/step);
   const p=local([x*step-dx,0,z*step-dz]);
   const k=abs(x*7+z*3+x*z)%5;
   g.block([p[0],-2,p[2]],local([12.02,0,0]),[0,4,0],local([0,0,12.02]),tiles[k],9);
   if(k===2||k===0)for(let s=-1;s<=1;s++){
     const q=plus(p,[s*1.26,0,2]);
     g.beam(q,plus(q,[s*.69,1.2+sin(z+s)*.68,.3]),.49,.57,0x7c9666,9);
   }
 }
 if(m.mode===4)for(let i=0;i<6;i++){
   const bite=creature.face(m.chewing*sin(m.gnaw)*.36,-4.65,13);
   g.beam(bite,plus(bite,[(i-2.5)*1.05,-2.8+sin(m.gnaw)*.38,(8-t*2%6)+sin(i)]),.48,.78,[0xa9ce60,0x8eae48,0x668d48][i%3],9);
 }
 const aspect=canvas.clientWidth/canvas.clientHeight;
 const angle=yaw+(face?.21:.68),e=Math.max(-1.5,Math.min(1.5,elev+(face?.07:.22)));
 const eye=[sin(angle)*cos(e),sin(e),cos(angle)*cos(e)],right=[cos(angle),0,-sin(angle)],up=cross(eye,right);
 const portrait=aspect<.96;
 const radius=zoom*(inside?Math.max(29,32/aspect):face?Math.max(21,22/aspect):Math.max(portrait?48:innerWidth<1250?43:37,39/aspect));
 const focus=inside?[0,14+jumpRise*m.air,2]:face?plus(m.head,[0,0,6]):[0,19+(jumpRise-5)*m.air-4*m.eat-3*m.sleep,1];
 const cam={eye,right,up,radius,aspect,focus};
 const feet=creature.rigs.flatMap(r=>[...warp(r.hind,m.links,3),...warp(r.fore,m.links,1)]);
 const state={clock,sleep:0,isRabbit:1,breath:0,flight:0,perched:0,pitch:0,fold:0,floorY:0,wallZ:99,openPose:0,habit:[0,0,0],
   toes:[...feet,0,4,-10,0,4,8]};
 const scene={...creature,...state,rabbit:true,legs:[],motion:m};
 const rider=flightDeck.camera(cam,scene,dt,yaw,elev,zoom,paused);
 draw(creature.model,new Float32Array(g.data),{...state,...cam,...injury.update(scene,cam,inside)});
 flightDeck.paint(cam,rider);
 document.getElementById('detail').textContent=inside?'Cráneo · Columna · Costillas · Corazón · Pulmones · Digestivo':hurt?'Toca para dañar · Arrastra para girar':'Arrastra para girar · Rueda para acercar';
}
