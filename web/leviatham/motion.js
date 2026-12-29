import {speeds,beatRate} from './flight.js';
import {add,sub,mul,cross,unit} from './geometry.js';

export const length=14400,spacing=200,count=length/spacing+1;
const {cos,sin,abs,atan2,exp,PI}=Math;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lag=(d,k)=>1-exp(-d*k);
function frame(dir,roll){
 const side=unit(cross(dir,[0,1,0])),up=cross(side,dir);
 return [dir,add(mul(up,cos(roll)),side,sin(roll)),add(mul(side,cos(roll)),up,-sin(roll))];
}
function solveSpine(path,rolls,steer,incline,beat,spine){
  const positions=[path[0]];
  for(let i=1;i<count;i++){
    const t=i/(count-1),d=unit(sub(path[i],path[i-1])),[,up,side]=frame(d,rolls[i]);
    const drive=.024+.64*t**3;
    const wave=drive*cos(beat-6.8*t)-incline[i]*.16*t;
    const bend=.022*sin(beat*.57-5*t)+steer[i]*t*.15;
    positions.push(add(positions[i-1],unit(add(add(d,up,wave),side,bend)),spacing));
  }
  for(let i=0;i<count;i++){
    const d=unit(sub(positions[Math.min(i+1,count-1)],positions[Math.max(i-1,0)]));
    const [x,y,z]=frame(d,rolls[i]);
    spine.set([...x,0,...y,0,...z,0,...positions[i],1],i*16);
  }
}

// Rebuild the travelling wave at an absolute time without replaying frames.
// The globe supplies the course and pitch in its local geographic frame.
export function migratingSpine(){
 const path=Array.from({length:count},(_,i)=>[spacing*i-7000,0,0]);
 const zero=new Float64Array(count),incline=new Float64Array(count);
 const spine=new Float32Array(count*16);
 return (beat,pitch)=>{
   incline.fill(pitch);
   solveSpine(path,zero,zero,incline,beat,spine);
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
   mode=value;stage='';turn=0;tilt=0;roam=false;
   switch(value){
   case 'Left':case 'Right':turn=value==='Left'?-1:1;altitude=path[0][1];break;
   case 'Side':tilt=PI/2;altitude=path[0][1];break;
   case 'Back':tilt=PI;altitude=path[0][1];break;
   case 'Dive':stage='submerge';altitude=-3300;break;
   case 'Breach':stage='dive';altitude=3050;break;
   case 'Space':altitude=83500;break;
   case 'Peaks':altitude=3600;break;
   default:roam=true;altitude=6800;
   }
 }
 function advance(dt){
   time+=dt;
   const h=path[0][1];
   if(stage==='dive'&&h<4300){stage='rise';altitude=17300}
   if(stage==='rise'&&h>6900){stage='invert';tilt=PI}
   if(stage==='invert'&&h>15000){stage='plunge';altitude=4400}
   if(stage==='plunge'&&h<9000){stage='right';tilt=2*PI}
   if(stage==='right'&&h<5700){
     for(let i=0;i<count;i++)rolls[i]-=2*PI;
     bank-=2*PI;command('Drift');
   }
   const height=altitude+(roam?1700*sin(time*.23):0);
   if(stage==='submerge'&&h< -2750&&path[count-1][1]< -1650){stage='surface';altitude=4800}
   if(stage==='surface'&&h>3800)command('Drift');
   const cruising=mode==='Space'||h>21000;
   const target=mode==='Dive'?speeds.Dive:cruising?speeds.Space:stage?speeds.Breach:speeds.Drift;
   speed+=(target-speed)*lag(dt,.88);
   const steering=turn*.18+(roam?.09*sin(time*.27):0);
   angular+=(steering-angular)*lag(dt,1.4);
   desired=clamp(atan2(height-h,speed*(stage?1.5:2.35)),-1.02,1.02);
   pitch+=clamp(desired-pitch,-.46,.46)*lag(dt,stage?1.16:.83);
   yaw+=angular*dt;
   const goal=tilt-angular*2.95+.048*sin(beat*.6);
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
     for(const wave of [rolls,steer,incline])wave[i]+=(wave[i-1]-wave[i])*lag(dt,13);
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
