// Equipment layer in Spine space. Keep the original takes intact for pose search.
import {labels} from './clips.js';
import {arm,shaft,axisAngle as angle} from './gestures.js';
import {add,sub,unit,dot,cross,mix,column,pos,blend,setAxes} from './matching.js';

export const actions={...labels,Draw:'Sacar el bastón'};
const magical=new Set(['Spell','Shield','Charge','Draw']);
const {sin,cos,PI}=Math;
const saturate=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{x=saturate(x);return x*x*(3-2*x)};
const armIds=[11,12,13,23,24,25];
const transform=(m,v)=>add(add(add(pos(m),column(m,0),v[0]),column(m,4),v[1]),column(m,8),v[2]);
function palm(m,i){
 return transform(m[i],transform(m[i+1],transform(m[i+2],pos(m[i+3]))));
}
function rotate(m,x,y,z){
 const c=cos(z),s=sin(z),a=cos(y),b=sin(y),d=cos(x),e=sin(x);
 setAxes(m,[a*c,a*s,-b],[c*b*e-s*d,s*b*e+c*d,a*e]);
}
// Independent pendulums. The rear arm follows the opposite thigh, with
// a delayed forearm swing. Fall and swim already have open-hand takes.
function freeHands(m,action,t,walk=false){
 if(action==='Swim'||action==='Fall')return;
 const cycle=2*PI*t;
 for(const i of [11,23]){
   const s=i===11?-1:1;
   let swing=-.045+.045*sin(cycle+.22*s),bend=-.16,spread=.08+.04*cos(cycle),turn=0;
   switch(action){
   case 'Run':{
     const stride=s*sin(cycle),power=walk?.52:1;
     swing=.28*power+.94*power*stride;
     bend=-power*(1.12-.34*s*sin(cycle-.57));spread=.19;turn=-.18;break;
   }
   case 'Jump':
     swing=.6*sin(cycle)-.65*sin(PI*t)**2;spread=.08-.76*sin(PI*t)**2;bend=-.33;break;
   case 'Dodge':
     swing=.12+s*.86*sin(PI*t)**2;spread=-.48*sin(PI*t)**2;bend=-.42;break;
   case 'Attack':{
     const hit=smooth((t-.2)/.22)*(1-smooth((t-.54)/.4));
     const wind=sin(PI*saturate(t/.36));
     swing=i===11?-.28+.82*wind-1.25*hit:-.56-.32*wind+.53*hit;
     bend=i===11?-1.12+.99*hit:-1.03;
     spread=.24;turn=-.22*hit;break;
   }
   case 'Sit':swing=-.55+.03*sin(cycle);bend=-.44;spread=.39;turn=-.34;break;
   case 'Fly':swing=.82+.1*sin(cycle);spread=-.52-.08*cos(cycle);bend=-.22;break;
   }
   rotate(m[i],swing,s*turn,-s*spread);
   rotate(m[i+1],bend,0,-s*.14);
   rotate(m[i+2],.06*sin(cycle-.4),s*.16,0);
 }
}
function hide(m){
 // Keep a non-singular local matrix for skinning. Both mesh nodes are
 // culled as well. The ruby and old sword trail are children of Staff.
 for(let j=0;j<12;j++)m[31][j]*=.00001;
 return false;
}
function curve(points,x){
 // Cubic Hermite path with zero speed at the grip and the ready pose.
 const n=points.length-1,h=saturate(x)*n,i=Math.min(n-1,Math.floor(h)),t=h-i;
 const a=points[i],b=points[i+1];
 const u=i?sub(b,points[i-1]):[0,0,0],v=i+1<n?sub(points[i+2],a):[0,0,0];
 return add(add(mix(a,b,smooth(t)),u,.5*t*(1-t)**2),v,-.5*t*t*(1-t));
}
export function drawStaff(m,p,twist){
 if(p>=1)return true;
 const ready=armIds.map(i=>m[i].slice()),staff=m[31],target=palm(m,11);
 const home=shaft(staff),toGrip=sub(pos(staff),target);
 const reach=smooth(p/.32),pull=saturate((p-.32)/.68);
 const join=smooth((pull-.61)/.39);
 const coil=reach*(1-smooth(pull));
 twist(m[3],1,-.49*coil);twist(m[3],2,.12*coil);
 twist(m[4],1,.31*coil);twist(m[4],0,.12*coil);
 freeHands(m,'Idle',0);
 if(p<=0)return hide(m);
 const rest=m[11].slice(),fore=m[12].slice(),wrist=m[13].slice();
 // The right hand passes beside the hip, finds the handle behind
 // the shoulder, then brings the crescent around the outside of the hair.
 const back=[-.23,.25,-.26];
 const path=p<.32?curve([palm(m,11),[-.39,.015,-.16],back],p/.32):
   curve([back,[-.445,.26,-.13],[-.46,.18,.134],[-.326,.025,.275],target],pull);
 arm(m,11,path,.24,[-.14,-.08,-.06]);
 for(const [j,a] of [rest,fore,wrist].entries())blend(m[11+j],a,1-smooth(p/.17));
 for(const [j,i] of armIds.entries())blend(m[i],ready[j],i<20?join:smooth((p-.29)/.71));
 if(p<.32)return hide(m);

 // The prop expands around the closed palm instead of growing out of
 // the torso. Align its roll with the incoming take through the turn.
 const amount=smooth(pull/.34);
 const axis=unit(curve([[-.69,.72,-.07],[-.25,.95,-.05],[-.07,.95,.31],[.71,.48,.4],home],pull));
 const normal=unit(mix([0,0,1],column(staff,8),smooth(pull)));
 const y=unit(cross(normal,axis));
 const origin=add(palm(m,11),axis,amount*((1-join)*.155+join*dot(toGrip,home)));
 const lateral=add(toGrip,home,-dot(toGrip,home));
 staff.set(add(origin,lateral,join),12);
 setAxes(staff,add(axis.map(v=>v*cos(angle)),y,-sin(angle)),add(axis.map(v=>v*sin(angle)),y,cos(angle)));
 for(let j=0;j<12;j++)staff[j]*=Math.max(.00001,amount);
 return amount>.001;
}
export function actionDuration(rig,action){
 if(action==='Draw')return 2.5;
 return rig.clips[action].duration+(magical.has(action)?1.25:0);
}
export function sampleAction(rig,m,action,phase,twist,walk=false){
 if(!magical.has(action)){
   rig.sample(action,phase);
   freeHands(m,action,phase,walk);
   return hide(m);
 }
 if(action==='Draw'){
   rig.sample('Idle',phase);
   return drawStaff(m,Math.min(1,phase/.39,(1-phase)/.34),twist);
 }
 const time=phase*actionDuration(rig,action);
 const t=(time-.7)/rig.clips[action].duration;
 rig.sample(action,saturate(t));
 return drawStaff(m,Math.min(1,time/.7,(actionDuration(rig,action)-time)/.55),twist);
}

// Use the existing charge/recovery windows. Never advance a held beam
// into the return stroke until its impact clock starts moving again.
export function staffPhase(cast){
 const t=cast.progress,duration=cast.duration||1.36;
 const start=Math.min(.345,.58/duration);
 const end=cast.channel?.875:Math.max(.69,1-.46/duration);
 return saturate(Math.min(t/start,(1-t)/(1-end)));
}
