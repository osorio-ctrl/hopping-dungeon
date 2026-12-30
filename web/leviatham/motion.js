import {attitude} from './migration.js';
import {speeds,beatRate,tiltFor,turnRate,bankGain,propagation,breach} from './flight.js';
import {add,sub,mul,cross,unit} from './geometry.js';

import {whaleLength} from './scale.js';
export const length=whaleLength,spacing=200,count=length/spacing+1;
const {cos,sin,abs,atan2,exp,PI}=Math;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lag=(d,k)=>1-exp(-d*k);
function frame(dir,roll,reference=[0,1,0]){
 const side=unit(cross(dir,reference)),up=cross(side,dir);
 return [dir,add(mul(up,cos(roll)),side,sin(roll)),add(mul(side,cos(roll)),up,-sin(roll))];
}
function solveSpine(path,rolls,steer,incline,beat,spine,guide=false){
  const positions=[path[0]];
  for(let i=1;i<count;i++){
    const t=i/(count-1),d=unit(sub(path[i],path[i-1])),[,up,side]=frame(d,rolls[i]);
    const drive=.024+.64*t**3;
    const wave=drive*cos(beat-6.8*t)-incline[i]*.16*t;
    const bend=.022*sin(beat*.57-5*t)+steer[i]*t*.15;
    const dir=add(mul(d,cos(bend)),side,sin(bend));
    positions.push(add(positions[i-1],unit(add(dir,up,wave)),spacing));
  }
  for(let i=0;i<count;i++){
    const d=unit(sub(positions[Math.min(i+1,count-1)],positions[Math.max(i-1,0)]));
    // Use the travelling path as the reference for the fin wave. A
    // near-vertical fluke must not reverse the side axis at the pole.
    const axis=guide?unit(sub(path[Math.min(i+1,count-1)],path[Math.max(i-1,0)])):null;
    const up=guide?cross(cross(axis,[0,1,0]),axis):undefined;
    const roll=rolls[i];
    const [x,y,z]=frame(d,roll,up);
    spine.set([...x,0,...y,0,...z,0,...positions[i],1],i*16);
  }
}

// Rebuild the travelling wave at an absolute time without replaying frames.
// The globe supplies the course and pitch in its local geographic frame.
export function migratingSpine(){
 const path=Array.from({length:count},(_,i)=>[spacing*i-7000,0,0]);
 const rolls=new Float64Array(count),steer=new Float64Array(count),incline=new Float64Array(count);
 const spine=new Float32Array(count*16);
 return (beat,pitch,pose)=>{
   const moving=Number.isFinite(pose?.flightTime);
   // Reconstruct the steering wave at UTC without a frame-dependent
   // simulation history. Each link trails the previous one as in advance().
   const head=moving?attitude(pose.flightTime):null;
   const history=pose?.helm,lead=history?.at(-1);
   let cursor=(history?.length||1)-1;
   // A fast muscle impulse travels the same links as the slower migration
   // wave. Interpolate in time, including the last links during recovery.
   const h=(head?.pitch??pitch-(lead?.lift||0))+(lead?.lift||0);
   for(let i=0;i<count;i++){
     const a=moving?attitude(pose.flightTime-i/propagation):null;
     let turn=0,lift=0,roll=0;
     if(lead){
       const time=lead.time-i/40;
       while(cursor>0&&history[cursor-1].time>=time)cursor--;
       const right=history[cursor],left=history[Math.max(0,cursor-1)];
       const t=left===right?0:(time-left.time)/(right.time-left.time);
       const mix=(x,y)=>x+atan2(sin(y-x),cos(y-x))*t;
       turn=mix(left.yaw,right.yaw);
       roll=mix(left.bank,right.bank);
       lift=left.lift+(right.lift-left.lift)*t;
     }
     rolls[i]=(a?.bank??0)+roll;
     steer[i]=a?.angular??0;
     const b=(a?.pitch??pitch-(lead?.lift||0))+lift;
     incline[i]=b;
     if(!i)continue;
     const yaw=(moving?a.yaw-head.yaw:0)+turn-(lead?.yaw||0);
     const along=cos(b)*cos(yaw),vertical=-sin(b);
     const prev=path[i-1],p=path[i];
     p[0]=prev[0]+spacing*(along*cos(h)-vertical*sin(h));
     p[1]=prev[1]+spacing*(along*sin(h)+vertical*cos(h));
     p[2]=prev[2]+spacing*cos(b)*sin(yaw);
   }
   solveSpine(path,rolls,steer,incline,beat,spine,moving);
   if(moving){
     // Keep the followed point in the middle of the animal. A turn
     // bends the body around it instead of swinging the city off screen.
     const k=35*16+12,x=spine[k],y=spine[k+1],z=spine[k+2];
     for(let i=12;i<spine.length;i+=16){spine[i]-=x;spine[i+1]-=y;spine[i+2]-=z}
   }
   return spine;
 };
}
export function leviatham(){
 const path=Array.from({length:count},(_,i)=>[spacing*i,6400,0]);
 const steer=new Float64Array(count),incline=new Float64Array(count);
 const rolls=new Float64Array(count),spine=new Float32Array(count*16);
 let time=0,yaw=0,pitch=0,bank=0,angular=0,beat=0,speed=1140,desired=0;
 let altitude=6400,turn=0,tilt=0,stage='',mode='Drift',roam=true;
 function command(value){
   const fromWater=mode==='Dive'||path[0][1]<0;
   mode=value;stage='';turn=0;tilt=0;roam=false;
   switch(value){
   case 'Left':case 'Right':turn=value==='Left'?-1:1;altitude=path[0][1];break;
   case 'Side':case 'Back':tilt=tiltFor[value];altitude=path[0][1];break;
   case 'Dive':stage='submerge';altitude=-3300;break;
   case 'Breach':
     stage=fromWater?'runup':'dive';altitude=fromWater?-3300:3050;break;
   case 'Space':altitude=83500;break;
   case 'Peaks':altitude=3600;break;
   default:roam=true;altitude=6800;
   }
 }
 function advance(dt){
   time+=dt;
   const h=path[0][1];
   if(stage==='runup'&&h< -2750&&path[count-1][1]< -1650){stage='takeoff';altitude=8900}
   if(stage==='takeoff'&&h>1700){stage='roll';tilt=PI}
   if(stage==='roll'&&h>7900){stage='reentry';altitude=-3300}
   if(stage==='reentry'&&h<6100){stage='splash';tilt=2*PI}
   if(stage==='splash'&&h< -1600){
     for(let i=0;i<count;i++)rolls[i]-=2*PI;
     bank-=2*PI;command('Dive');
   }
   if(stage==='dive'&&h<breach.rise){stage='rise';altitude=17300}
   if(stage==='rise'&&h>breach.invert){stage='invert';tilt=PI}
   if(stage==='invert'&&h>breach.plunge){stage='plunge';altitude=4400}
   if(stage==='plunge'&&h<breach.right){stage='right';tilt=2*PI}
   if(stage==='right'&&h<5700){
     for(let i=0;i<count;i++)rolls[i]-=2*PI;
     bank-=2*PI;command('Drift');
   }
   const height=altitude+(roam?1700*sin(time*.23):0);
   if(stage==='submerge'&&h< -2750&&path[count-1][1]< -1650){stage='surface';altitude=4800}
   if(stage==='surface'&&h>3800)command('Drift');
   const cruising=mode==='Space'||h>21000;
   const target=mode==='Dive'||stage==='runup'?speeds.Dive:cruising?speeds.Space:stage?speeds.Breach:speeds.Drift;
   speed+=(target-speed)*lag(dt,.88);
   const steering=turn*turnRate+(roam?.09*sin(time*.27):0);
   angular+=(steering-angular)*lag(dt,1.4);
   desired=clamp(atan2(height-h,speed*(stage?1.5:2.35)),-1.02,1.02);
   pitch+=clamp(desired-pitch,-.46,.46)*lag(dt,stage?1.16:.83);
   yaw+=angular*dt;
   const goal=tilt-angular*bankGain+.048*sin(beat*.6);
   bank+=clamp(goal-bank,-1.28,1.28)*lag(dt,1.07);
   beat+=dt*beatRate(speed,desired-pitch);
   const forward=[cos(yaw)*cos(pitch),-sin(pitch),sin(yaw)*cos(pitch)];
   path[0]=add(path[0],forward,-dt*speed);
   rolls[0]=bank;steer[0]=angular;incline[0]=pitch;
   // A head steered in free space pulls a chain of fixed-length links.
   // Propagate bank with finite speed instead of rotating the tail in place.
   for(let i=1;i<count;i++){
     const d=unit(sub(path[i],path[i-1]));
     path[i]=add(path[i-1],d,spacing);
     for(const wave of [rolls,steer,incline])wave[i]+=(wave[i-1]-wave[i])*lag(dt,propagation);
   }
 }
 function step(dt){
   const n=Math.max(1,Math.ceil(dt*60));
   for(let i=0;i<n;i++)advance(dt/n);
   solveSpine(path,rolls,steer,incline,beat,spine);
 }
 function at(x){
   const f=clamp(x/spacing,0,count-1),i=Math.min(count-2,Math.floor(f));
   const col=k=>[0,1,2].map(n=>{const j=i*16+k+n;return spine[j]+(f-i)*(spine[j+16]-spine[j])});
   const X=unit(col(0)),Z=unit(cross(X,col(4))),Y=cross(Z,X);
   return {X,Y,Z,p:col(12)};
 }
 solveSpine(path,rolls,steer,incline,beat,spine);
 return {step,at,command,spine,get mode(){return mode},get time(){return time},get beat(){return beat},
   get speed(){return speed},get heading(){return yaw},get height(){return path[0][1]},get bank(){return bank},get stage(){return stage}};
}
