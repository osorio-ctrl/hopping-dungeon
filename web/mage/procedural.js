import {hairDynamics} from './hair.js';
import {drawStaff,sampleAction,staffPhase} from './handling.js';
import {casting,shaft} from './gestures.js';
import {blend} from './matching.js';
import {clamp} from '../world.js';
import {point} from '../magic/field.js';
const {sin,cos,hypot,atan2}=Math;
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const sub=(a,b)=>add(a,b,-1);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const unit=a=>a.map(v=>v/(hypot(...a)||1));
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const pos=m=>[m[12],m[13],m[14]];
// Parent-space composition, column-major like glTF.
function mul(a,b){
 const m=new Float64Array(16);
 for(let i=0;i<16;i+=4)for(let j=0;j<4;j++)
   m[i+j]=a[j]*b[i]+a[j+4]*b[i+1]+a[j+8]*b[i+2]+a[j+12]*b[i+3];
 return m;
}
export function twist(m,axis,t){
 if(!t)return;
 const a=(axis+1)%3*4,b=(axis+2)%3*4;
 for(let j=0;j<3;j++){
   const x=m[a+j],y=m[b+j];m[a+j]=x*cos(t)+y*sin(t);m[b+j]=y*cos(t)-x*sin(t);
 }
}
function localVector(p,x){return [0,4,8].map(i=>p[i]*x[0]+p[i+1]*x[1]+p[i+2]*x[2])}
function align(p,m,from,to){
 const a=unit(localVector(p,from)),b=unit(localVector(p,to)),v=cross(a,b),d=1+dot(a,b);
 if(d<.0001)return;
 for(const i of [0,4,8]){
   const r=Array.from(m.slice(i,i+3)),s=cross(v,r);
   m.set(add(add(r,s),cross(v,s),1/d),i);
 }
}
export function solveKnee(hip,old,target,pole,length1,length2){
 const line=sub(target,hip),axis=unit(line),d=clamp(hypot(...line),Math.abs(length1-length2)+.0001,length1+length2-.0001);
 const foot=add(hip,axis,d);
 const reach=(length1**2-length2**2+d*d)/(2*d);
 const raw=add(sub(old,hip),pole,.15),guide=unit(add(raw,axis,-dot(raw,axis)));
 return [add(add(hip,axis,reach),guide,Math.sqrt(Math.max(0,length1**2-reach**2))),foot];
}
export {locks} from './hair.js';
export function pose(C,actor,rig,hair=hairDynamics()){
 const nodes=actor&&rig.bones.map(b=>actor.getNode(b.name)),contacts=[];
 const m=rig.bones.map(b=>b.local),restHip=rig.data.nodes[rig.data.skins[0].joints[1]].translation[1];
 let time=0,sink=0;
 const world=i=>rig.bones[i].parent?mul(world(rig.bones.indexOf(rig.bones[i].parent)),m[i]):m[i];
 const gesture=casting(rig,world,twist);
 let prior,transition,changeTime=1;
 const last=m.map(x=>x.slice()),from=m.map(x=>x.slice());
 return function step(action,phase,dt,focus,facing,base,sample,air,cast,body){
   time+=dt;
   // The glTF jump contains its own rise. Let physics carry the body
   // once and retain the authored tuck, arm swing and staff motion.
   let staff=true;
   if(cast)gesture.prepare();
   const legs=[1,7,8,9,10,19,20,21,22];
   let gait;
   if((cast||action==='Charge')&&(body?.speed||body?.swimming)){
     const clip=body.swimming?'Swim':'Run';
     rig.sample(clip,time*body.rate/rig.clips[clip].duration%1);
     gait=legs.map(i=>m[i].slice());
   }
   if(cast)rig.sample('Idle',time/rig.clips.Idle.duration%1);
   else staff=sampleAction(rig,m,action,phase,twist,body?.action==='Walk');
   if(gait)legs.forEach((i,j)=>m[i].set(gait[j]));
   const state=cast?'magic':action==='Charge'?'Charge':body?.action||action;
   if(state!==prior){
     if(prior&&(cast||prior==='magic'||prior==='Charge'||state==='Charge')){
       transition=true;changeTime=0;
       last.forEach((p,i)=>from[i].set(p));
     }else transition=false;
     prior=state;
   }
   if(transition){
     changeTime+=dt;
     const f=clamp(changeTime/.19,0,1);
     for(const i of [1,2,3,4,7,8,9,10,11,12,13,19,20,21,22,23,24,25]){
       blend(m[i],from[i],1-f*f*(3-2*f));
     }
     if(f===1)transition=false;
   }
   for(const i of [11,12,13,23,24,25])rig.bones[i].baseline=m[i].slice();

   if(body?.action==='Walk'){
     for(const i of [1,3,7,8,9,19,20,21]){
       const rotation=rig.bones[i].rotation;
       const angle=2*Math.atan2(rotation[0],rotation[3]);
       twist(m[i],0,-angle*.43);
     }
     m[1][13]=restHip*.55+m[1][13]*.45;
   }
   if(body&&(action==='Jump'||action==='Fall'))m[1][13]=restHip;
   if(body&&action==='Dodge')m[0][14]=0;
   const scale=2.15,c=cos(facing),s=sin(facing);
   const at=(x,z)=>point(focus,(s*x+c*z)*scale,(-c*x+s*z)*scale);
   const ground=(x,z)=>{
     const q=at(x,z),h=sample(q.lon,q.lat);
     return Number.isFinite(h)?clamp((h-base)/scale,-.32,.32):0;
   };
   const u=air?.u||0,v=air?.v||0;
   const target=cast?.target;
   let elevation=0,reach=.5,side=0;
   if(target){
     const x=(target.lon-focus.lon)*111195*cos(focus.lat*Math.PI/180),y=(target.lat-focus.lat)*111195;
     const d=hypot(x,y);
     reach=clamp(d/28,0,1);
     const floor=target.h??sample(target.lon,target.lat);
     if(d>.5){
       elevation=clamp(atan2((Number.isFinite(floor)?floor:base)-base-2,d),-.77,.84);
       side=clamp(atan2(x*s-y*c,x*c+y*s),-.79,.79);
     }
   }
   const motion=gesture.apply(cast,dt,{elevation,reach,side,wind:Math.tanh((u*s-v*c)/12),speed:clamp((body?.speed||0)/6,0,1)});
   if(cast){
     const draw=staffPhase(cast);
     staff=drawStaff(m,draw,twist);
     if(transition&&draw<.32){
       const t=draw/.32;
       for(const i of [11,12,13,23,24,25])blend(m[i],from[i],1-t*t*(3-2*t));
     }
     // Feed the displayed wrists and jewel back to the next pose search.
     const actual=gesture.observe();
     motion.palms=[actual.slice(0,3),actual.slice(3,6)];
     motion.axis=shaft(m[31]);
     if(draw<1){
       motion.grip=0;
       motion.hover=(!staff||motion.hover&&draw>.73)?1:0;
       motion.handling=cast.progress<.5?'draw':'stow';
     }
     for(let i=33;i<=40;i++)for(let j=0;j<12;j++)m[i][j]*=.00001;
   }
   for(let i=0;i<33;i++)last[i].set(m[i]);
   const head=world(4),local=localVector(head,[s*u-c*v,0,c*u+s*v]);
   const kick=motion?.kick||0;
   hair(m,head,dt,action,s*u-c*v+kick*3,c*u+s*v-kick*8,body,facing);
   contacts.length=0;
   const grounded=!body?.swimming&&['Idle','Run','Shield','Attack','Spell','Draw','Charge'].includes(action)&&focus.range<190;
   if(grounded)for(const i of [7,19]){
     let [x,y,z]=pos(world(i+2));
     if(motion){
       // Anchor the support foot, take a short step with the lead one.
       const w=motion.weight;
       y+=motion.compression;
       if(i===19){
         x+=.047*w;z+=.071*w;
         y+=.026*sin(Math.PI*w);
       }
     }
     const heel=ground(x,z-.06),toe=ground(x,z+.17);
     const bank=ground(x+.069,z)-ground(x-.069,z);
     const weight=clamp((.30-y)/.095,0,1);
     contacts.push({i,x,y,z,dy:(.72*heel+.28*toe)*weight,weight,
       pitch:clamp(-atan2(toe-heel,.23),-.65,.65),roll:clamp(atan2(bank,.138),-.55,.55)});
   }
   const low=contacts.length?Math.max(-.145,Math.min(...contacts.map(q=>q.dy))):0;
   sink+=(low-sink)*(1-Math.exp(-dt*19));
   if(grounded)m[1][13]+=sink;
   for(const q of contacts){
     const {i,x,y,z,weight,dy}=q;
     if(!weight)continue;
     const hip=pos(world(i)),knee=pos(world(i+1)),ankle=pos(world(i+2));
     const target=[x,y+dy+sink*(1-weight),z];
     const [k,f]=solveKnee(hip,knee,target,[0,0,1],hypot(...sub(knee,hip)),hypot(...sub(ankle,knee)));
     align(world(1),m[i],sub(knee,hip),sub(k,hip));
     align(world(i),m[i+1],sub(pos(world(i+2)),k),sub(f,k));
     const sole=world(i+2);
     align(world(i+1),m[i+2],[sole[4],sole[5],sole[6]],[-sin(q.roll*weight),1,sin(q.pitch*weight)]);
   }
   nodes?.forEach((node,i)=>{node.matrix=C.Matrix4.fromArray(m[i])});
   const socket=([x,y,z])=>({...at(x,z),h:base+.025+y*scale});
   const ruby=socket(pos(world(32))),left=pos(world(26)),right=pos(world(14));
   const origin=motion?.emission==='center'?socket(left.map((n,i)=>(n+right[i])*.5)):
     motion?.emission==='palm'?socket(left):ruby;
   const joints={};
   for(const i of [1,3,4,7,8,9,11,12,13,14,19,20,21,23,24,25,26,32]){
     const [x,y,z]=pos(world(i));
     joints[i]=[(s*x+c*z)*scale,(-c*x+s*z)*scale,y*scale];
   }
   // Sample the animated magic geometry itself, including manual clip previews.
   const emitters=[];
   // Wave and Spray were preview geometry, not sources of magic light.
   if(action!=='Swim')for(const i of [35,36,37,38,34]){
     const power=hypot(m[i][0],m[i][1],m[i][2]);
     if(power>.02)emitters.push({q:socket(pos(world(i))),power:Math.min(1,power),aura:i===35});
   }
   return {contacts,ruby,origin,motion,staff,joints,emitters,wind:[local[0],local[2]]};
 };
}
