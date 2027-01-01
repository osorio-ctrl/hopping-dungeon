import {linePose} from './linePose.js';
import {swimming} from './aquatic.js';
import {climbPose,loosePose} from './freefall.js';
import {attention,tresses} from './attention.js';
import {limb,stance,hold,balanceArms,swimBow} from './stance.js';
import {drape} from './drape.js';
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
const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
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
// One stride from touchdown through toe-off, flight, recovery and reach.
// Thigh, knee, absolute ankle pitch, opposite shoulder, elbow, pelvis height.
const sprint=[
 [-.76,.35,-.16, 1.04,-1.42,.518],
 [-.47,.87,.01, .78,-1.36,.543],
 [ .19,.67,.52, .21,-1.24,.546],
 [ .52,.93,1.08,-.55,-1.42,.586],
 [ .11,1.88,1.11,-1.04,-1.55,.518],
 [-.78,2.07,.63,-.86,-1.47,.543],
 [-1.32,1.67,.33,-.13,-1.28,.546],
 [-1.06,.79,-.09,.64,-1.29,.586]
];
export function runCycle(phase){
 const t=(phase%1)*8,i=Math.floor(t),u=t-i;
 return sprint[i].map((b,k)=>{
   const a=sprint[(i+7)%8][k],c=sprint[(i+1)%8][k],d=sprint[(i+2)%8][k];
   return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)));
 });
}
export function pose(C,actor,rig,hair=hairDynamics()){
 const nodes=actor&&rig.bones.map(b=>actor.getNode(b.name)),contacts=[];
 const m=rig.bones.map(b=>b.local),restHip=rig.data.nodes[rig.data.skins[0].joints[1]].translation[1];
 let time=0,sink=0;
 const world=i=>rig.bones[i].parent?mul(world(rig.bones.indexOf(rig.bones[i].parent)),m[i]):m[i];
 // The inspection shader maps local X to screen right. In the globe,
 // glTF Y-up + Z-forward becomes (z,x,y) before geographic rotation.
 const lateral=actor?-1:1;
 let swim=swimming();
 function leg(i,target,pole){
   const hip=pos(world(i)),knee=pos(world(i+1)),ankle=pos(world(i+2));
   const [k,f]=solveKnee(hip,hip,target,pole,hypot(...sub(knee,hip)),hypot(...sub(ankle,knee)));
   align(world(1),m[i],sub(knee,hip),sub(k,hip));
   align(world(i),m[i+1],sub(pos(world(i+2)),k),sub(f,k));
 }
 const track=attention(),hairTips=tresses();
 const cloth=rig.bones.length>41?drape(rig):null;
 const gesture=cloth?null:casting(rig,world,twist);
 let stride=0,down=0,impact=0,lean=0,lastFacing,phaseOfStep=0;
 // Feet and opposite arms share a phase driven by distance actually travelled.
 function move(action,phase,dt,body,facing){
   const gait=action==='Run'||action==='Walk';
   const speed=body?.speed??(action==='Walk'?2.45:action==='Run'?6.4:0);
   const run=action==='Run'?clamp(speed/5.5,.24,1):0;
   const turn=lastFacing==null?0:atan2(sin(facing-lastFacing),cos(facing-lastFacing));
   if(dt>0){
     lastFacing=facing;
     lean+=(clamp(turn/dt,-3,3)*.064-lean)*(1-Math.exp(-dt*10));
     impact*=Math.exp(-dt*13);
     if(!body?.lift&&down<0)impact=clamp(-down/11,0,1);
     down=body?.vy||0;
     if(body&&gait)stride=(stride+speed*dt/(2.14+2.05*run))%1;
   }
   const t=body&&gait?stride:phase,w=t*2*Math.PI;
   phaseOfStep=w;
   const flight=action==='Jump'||action==='Fall';
   const water=action==='Swim';
   if(!flight&&!water)rig.sample(gait?'Idle':action,t);
   else{
     // Start directly from bind translations, independent of clip data.
     const joints=rig.data.skins[0].joints;
     for(let i=0;i<m.length;i++){
       m[i].set(identity);
       m[i].set(rig.data.nodes[joints[i]].translation,12);
     }
     m[1][13]=restHip;
     if(water){
       if(prior!=='Swim')swim=swimming();
       swim(m,world,twist,body,dt,phase);return;
     }
     if(body?.ledge||body?.ragdoll)return;
   }
   if(gait){m[6][5]=1;m[6][13]=.15;}
   if(gait||action==='Idle'){
     const amplitude=gait?clamp(speed/2,.16,1)*(.43+.46*run):0;
     const bounce=sin(w)**2;
     // Lower the pelvis as the feet separate. Keep the support leg within reach.
     const spread=amplitude*cos(w);
     m[1][13]=restHip-(gait?.009+.37*(1-cos(spread)):0)+bounce*run*.028-.055*impact;
     if(run)m[1][13]+=(runCycle(t)[5]-m[1][13])*run;
     twist(m[3],0,.105*amplitude+.24*run+.22*impact);
     twist(m[3],2,lean);
     twist(m[3],1,-cos(w)*amplitude*.19);
     twist(m[4],0,-.12*amplitude-.16*run-.15*impact);
     twist(m[4],2,-lean*.6);
     for(const i of [7,19]){
       const sign=i===7?1:-1,reach=sign*cos(w)*amplitude;
       const lift=Math.max(0,-sign*sin(w));
       const knee=.09+impact*.48+amplitude*(.11+lift*(.8+.41*run));
       for(const j of [i,i+1,i+2,i+4,i+5,i+6]){
         m[j].set([1,0,0,0,0,1,0,0,0,0,1,0]);
       }
       if(run){
         const [thigh,bend,ankle,shoulder,elbow]=runCycle(t+(i===7?0:.5));
         twist(m[i],0,thigh*run-reach*(1-run));
         twist(m[i+1],0,bend*run);
         twist(m[i+2],0,(ankle-thigh-bend)*run+reach*(1-run));
         twist(m[i+4],0,(shoulder-.19)*run);
         twist(m[i+4],2,sign*.2);
         twist(m[i+5],0,elbow*(.44+.56*run));
         twist(m[i+5],2,sign*.11);
         continue;
       }
       twist(m[i],0,-reach-.52*knee);
       twist(m[i+1],0,knee);
       twist(m[i+2],0,reach-.48*knee+lift*.18);
       twist(m[i+4],0,reach*.91+.18*run);
       twist(m[i+4],2,sign*(.055+.11*run));
       twist(m[i+5],0,-.1-.61*run+.11*reach);
       twist(m[i+5],2,sign*.08);
     }
   }else if(flight){
     const vy=body?.vy??(action==='Jump'?8-16*phase:-8*phase);
     const rise=clamp(vy/8,-1,1);
     if(!body&&action==='Jump')m[1][13]+=(64-vy*vy)/(30*2.15);
     const tuck=1-rise*rise;
     twist(m[3],0,.065+.10*rise+.06*clamp(speed/5,0,1));
     for(const i of [7,19]){
       const lead=(i===7?1:-1)*(cos(stride*2*Math.PI)>0?1:-1);
       const bend=.34+.81*tuck+.12*lead;
       for(let j=i;j<=i+2;j++)m[j].set([1,0,0,0,0,1,0,0,0,0,1,0]);
       const thigh=-bend*.58-lead*(.16+.23*tuck);
       twist(m[i],0,thigh);
       twist(m[i+1],0,bend);
       twist(m[i+2],0,.15*tuck-thigh-bend);
     }
     balanceArms(m,world,rise,body?.reach,speed);
   }
 }
 // Preserve the last *solved* arm pose, including IK, when changing guard.
 const stanceJoints=[1,3,4,7,8,9,11,12,13,14,19,20,21,23,24,25,26];
 const solved=stanceJoints.map(i=>m[i].slice()),startPose=solved.map(a=>a.slice());
 let previousMode,elapsed=1,landing;
 // Start from the displayed bones, after contact IK and weapon handling.
 // A larger change (e.g. bringing up the bow) needs a softer initial drive.
 function landPose(tool){
   let delta=0;
   for(let j=0;j<stanceJoints.length;j++){
     const a=solved[j],b=m[stanceJoints[j]];
     let trace=0;
     for(let c=0;c<12;c++)if(c%4!==3)trace+=a[c]*b[c];
     delta=Math.max(delta,Math.acos(clamp((trace-1)/2,-1,1)));
   }
   return {k:21/(1+.47*delta),time:0,weapon:tool?.id};
 }
 function transitionStance(tool,dt,swimDraw,touchdown){
   const mode=tool?.lineMode??(tool?.block?'guard':tool?.perch?'perch':swimDraw?'swimBow':'free');
   // Equipment is restored on the tick after ragdoll physics releases.
   if(touchdown||landing&&landing.weapon!==tool?.id){
     landing=landPose(tool);elapsed=1;
   }
   if(!landing&&previousMode&&mode!==previousMode){
     elapsed=0;
     for(let j=0;j<stanceJoints.length;j++)startPose[j].set(solved[j]);
   }
   previousMode=mode;
   elapsed=Math.min(1,elapsed+dt/.24);
   let w=1-elapsed*elapsed*(3-2*elapsed);
   if(landing){
     // Exact decay of a critically damped displacement. Follow the live
     // moving goal, releasing the filter gradually as the error dies out.
     const {k,time}=landing,age=time+dt;
     const decay=(1+k*age)*Math.exp(-k*dt)/(1+k*time);
     const tail=clamp((age*k-3)/5,0,1);
     w=decay*(1-tail*tail*(3-2*tail));
     landing.time=age;
     if(!w)landing=null;
   }
   for(let j=0;j<stanceJoints.length;j++){
     const joint=m[stanceJoints[j]];
     if(w>0)blend(joint,landing?solved[j]:startPose[j],w);
     solved[j].set(joint);
   }
 }
 let prior,transition,changeTime=1,transitionTime=.19;
 const last=m.map(x=>x.slice()),from=m.map(x=>x.slice());
 return function step(action,phase,dt,focus,facing,base,sample,air,cast,body){
   time+=dt;
   // In game the root follows physics. The inspector integrates the same
   // ballistic arc locally, without sampling a jump or swim track.
   let staff=true;
   let initial;
   if(cloth&&prior&&body?.ragdoll&&!body.ragdoll.links){
     initial={};
     for(const i of [7,19,11,23])initial[i]=pos(world(i+(i===11||i===23?3:2))).map(x=>x*2.15);
   }
   if(cloth){
     cast=null;staff=false;
     move(action,phase,dt,body,facing);
   }else{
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
   }
   const controlled=cloth&&(body?.ledge||body?.ragdoll);
   const state=body?.ledge?'ledge':body?.ragdoll?'tumble':cloth&&body&&(action==='Jump'||action==='Fall')?'air':cast?'magic':action==='Charge'?'Charge':body?.action||action;
   const touchdown=cloth&&(prior==='air'||prior==='tumble')&&!controlled&&
     (state==='Idle'||state==='Walk'||state==='Run');
   if(controlled||state==='air'||state==='Swim')landing=null;
   if(prior==='ledge'&&!controlled&&!body?.lift){
     // The anchored pelvis offset now lives in the world position.
     // Do not apply it a second time during the release blend.
     last[1][14]=solved[0][14]=0;
   }
   if(state!==prior){
     if(prior&&!touchdown&&!landing&&(cloth||cast||prior==='magic'||prior==='Charge'||state==='Charge')){
       transition=true;changeTime=0;
       transitionTime=state==='air'?.115:state==='Swim'||prior==='Swim'?.38:.19;
       last.forEach((p,i)=>from[i].set(p));
     }else transition=false;
     prior=state;
   }
   if(controlled){
     transition=false;
     if(body.ledge)climbPose(m,world,twist,body.ledge,restHip,leg);
     else loosePose(m,world,twist,body,dt,leg,initial,i=>{
       const sole=world(i+2);
       align(world(i+1),m[i+2],[sole[4],sole[5],sole[6]],[0,1,0]);
     });
   }
   if(transition){
     changeTime+=dt;
     const f=clamp(changeTime/transitionTime,0,1);
     for(const i of [1,2,3,4,7,8,9,10,11,12,13,19,20,21,22,23,24,25]){
       blend(m[i],from[i],1-f*f*(3-2*f));
     }
     if(f===1)transition=false;
   }
   for(const i of [11,12,13,23,24,25])rig.bones[i].baseline=m[i].slice();

   if(!cloth&&body?.action==='Walk'){
     for(const i of [1,3,7,8,9,19,20,21]){
       const rotation=rig.bones[i].rotation;
       const angle=2*Math.atan2(rotation[0],rotation[3]);
       twist(m[i],0,-angle*.43);
     }
     m[1][13]=restHip*.55+m[1][13]*.45;
   }
   if(body&&!cloth&&(action==='Jump'||action==='Fall'))m[1][13]=restHip;
   if(body&&action==='Dodge')m[0][14]=0;
   const scale=2.15,c=cos(facing),s=sin(facing);
   const at=(x,z)=>point(focus,(lateral*s*x+c*z)*scale,(-lateral*c*x+s*z)*scale);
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
       side=clamp(atan2(lateral*(x*s-y*c),x*c+y*s),-.79,.79);
     }
   }
   const motion=gesture?.apply(cast,dt,{elevation,reach,side,wind:Math.tanh(lateral*(u*s-v*c)/12),speed:clamp((body?.speed||0)/6,0,1)});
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
   const swimDraw=action==='Swim'&&focus.tool?.id==='bow'&&!focus.tool.block;
   let eyes;
   if(cloth){
     m[4][13]+=.046;
     if((focus.scout?.seated||focus.deck?.escort)&&action==='Sit'){
       const a=focus.deck?.escort??focus.scout.giant;
       const lean=clamp((a.speed||0)/120,0,1),turn=clamp(a.turn||0,-1,1);
       const weight=a.rabbit?Math.sin(Math.PI*(a.leap||0)):Math.sin(a.clock*4.4)*.13;
       twist(m[3],0,.09+lean*.17+weight*.16);
       twist(m[3],2,-turn*.19);
       twist(m[4],0,-lean*.12-weight*.08);
     }
     if(controlled)eyes={x:0,y:0};
     else if(swimDraw)eyes=swimBow(m,focus.tool,twist);
     else{
       stance(m,focus.tool,action,twist);
       eyes=track(dt,focus.lookAt,focus.tool,m,twist);
     }
   }
   const head=world(4),local=localVector(head,[lateral*(s*u-c*v),0,c*u+s*v]);
   const kick=motion?.kick||0;
   if(!cloth)hair(m,head,dt,action,lateral*(s*u-c*v)+kick*3,c*u+s*v-kick*8,body,facing);
   contacts.length=0;
   const grounded=!body?.swimming&&['Idle','Walk','Run','Shield','Attack','Spell','Draw','Charge'].includes(action)&&focus.range<190;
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
     if(cloth&&action==='Run'){
       const cycle=(phaseOfStep/(2*Math.PI)+(i===7?0:.5))%1;
       if(cycle>.27&&cycle<.975)continue;
       y=.157+.068*clamp((cycle-.16)/.11,0,1)*(cycle<.3?1:0);
     }else if(cloth&&action==='Walk'){
       const swing=Math.max(0,(i===7?-1:1)*sin(phaseOfStep));
       y=.158+swing*(action==='Run'?.175:.085);
     }
     const heel=ground(x,z-.06),toe=ground(x,z+.17);
     const left=ground(x-.069,z),right=ground(x+.069,z);
     const weight=clamp((.30-y)/.095,0,1);
     // A stair edge is a height discontinuity, never a slanted sole.
     const top=Math.max(heel,toe,left,right),bottom=Math.min(heel,toe,left,right);
     const ledge=top-bottom>.045;
     const support=ledge&&top-bottom<.37?top:(left+right)*.5;
     contacts.push({i,x,y,z,dy:support*weight,weight,
       pitch:ledge?0:clamp(-atan2(toe-heel,.23),-.12,.12),
       roll:ledge?0:clamp(atan2(right-left,.138),-.09,.09)});
   }
   const low=contacts.length?Math.max(-.145,Math.min(...contacts.map(q=>q.dy))):0;
   sink+=(low-sink)*(1-Math.exp(-dt*19));
   if(grounded)m[1][13]+=sink+(body?.stepOffset||0)/scale;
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
   if(cloth){
     const touch=body?.caress;
     if(focus.tool)focus.tool.lineMode=touch?'caress':body?.linePose?.mode;
     if(!controlled&&touch){
       const {x,y,z,t}=touch,b=focus.bearing??0;
       const hand=[(-cos(b)*x+sin(b)*y)/scale,z/scale,(sin(b)*x+cos(b)*y)/scale];
       twist(m[3],0,.12+.13*Math.max(0,1-hand[1]));
       hand[1]+=.105*sin(t*6.2);hand[0]+=.062*cos(t*6.2);
       limb(m,world,23,hand,[.5,-.85,-.18],[0,1,0]);
     }else if(!controlled&&body?.linePose)linePose(m,world,twist,leg,body.linePose,restHip,focus.bearing??0);
     else if(!controlled)hold(m,world,focus.tool,swimDraw);
     const left=body?.houseLeft;
     if(!controlled&&left){
       const delta=left.bearing-(focus.bearing??0);
       const goal=[.25-.39*sin(delta),left.height/scale,.47*cos(delta)];
       const palm=pos(world(26));
       limb(m,world,23,palm.map((n,j)=>n+(goal[j]-n)*left.weight),[.5,-.7,-.24],[0,1,0]);
     }
     const handPose=body?.houseHand;
     if(!controlled&&handPose){
       const delta=handPose.bearing-(focus.bearing??0);
       const goal=[-.25-.39*sin(delta),handPose.height/scale,.47*cos(delta)];
       const palm=pos(world(14)),weight=handPose.weight;
       limb(m,world,11,palm.map((n,j)=>n+(goal[j]-n)*weight),[-.5,-.7,-.24],[0,1,0]);
     }
     if(!controlled)transitionStance(focus.tool,dt,swimDraw,touchdown);
     else{previousMode='grip';stanceJoints.forEach((i,j)=>solved[j].set(m[i]))}
     const preview=body||{speed:action==='Run'?6.4:action==='Walk'?2.45:action==='Swim'?2:0,
       swimming:action==='Swim',vy:action==='Fall'?-8:0};
     body?.citizenPose?.(m,twist);
     hairTips(m,head,dt,local,preview,facing);
     cloth(dt,lateral*(s*u-c*v),c*u+s*v,preview,facing);
   }
   nodes?.forEach((node,i)=>{node.matrix=C.Matrix4.fromArray(m[i])});
   const socket=([x,y,z])=>({...at(x,z),h:base+.025-.805*(body?.immersionBlend||0)+y*scale});
   if(cloth){
     const joints={};
     for(const i of [1,3,4,7,8,9,11,12,13,14,19,20,21,23,24,25,26]){
       const [x,y,z]=pos(world(i));
       joints[i]=[(lateral*s*x+c*z)*scale,(-lateral*c*x+s*z)*scale,y*scale];
     }
     if(body)body.houseLeftPalm=body.houseLeft?joints[26]:null;
     if(body)body.housePalm=body.houseHand?joints[14]:null;
     const hands={left:socket(pos(world(26))),right:socket(pos(world(14)))};
     return {contacts,hands,joints,eyes,staff:false,emitters:[],wind:[local[0],local[2]]};
   }
   const ruby=socket(pos(world(32))),left=pos(world(26)),right=pos(world(14));
   const origin=motion?.emission==='center'?socket(left.map((n,i)=>(n+right[i])*.5)):
     motion?.emission==='palm'?socket(left):ruby;
   const joints={};
   for(const i of [1,3,4,7,8,9,11,12,13,14,19,20,21,23,24,25,26,32]){
     const [x,y,z]=pos(world(i));
     joints[i]=[(lateral*s*x+c*z)*scale,(-lateral*c*x+s*z)*scale,y*scale];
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
