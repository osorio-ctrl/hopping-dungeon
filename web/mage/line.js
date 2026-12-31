import {suspension} from './suspension.js';
import {add,unit} from './weapons.js';
import {clamp} from '../world.js';
const {hypot,sin,cos,PI,max,min}=Math;
export const pixel=1/16;

// Rest nodes every world pixel. Integrate the transverse displacement
// separately from endpoint motion, so a moving ship cannot stretch a step.
export function cable(length){
 const count=max(2,Math.ceil(length/pixel));
 const nodes=new Float32Array((count+1)*3),wave=new Float32Array(count+1),velocity=wave.slice();
 let time=0,shock=0,prev,radial=0,rate=0,side=[1,0],span=length;
 let support;
 function update(a,b,dt,load=-1,wind=0,actor){
   dt=clamp(dt,.0001,.08);time+=dt;
   const d=add(b,a,-1),h=hypot(d[0],d[1]);
   span=hypot(...d);
   if(h>.025)side=[d[1]/h,-d[0]/h];
   const speed=prev?((d[0]-prev[0])*side[0]+(d[1]-prev[1])*side[1]+(d[2]-prev[2])*.5)/dt:0;
   const axial=prev?(span-hypot(...prev))/dt:0;
   const jerk=clamp(speed-rate+.42*(axial-radial),-14,14);
   radial+=(axial-radial)*(1-Math.exp(-dt*8));
   rate+=(speed-rate)*(1-Math.exp(-dt*8));prev=d;
   shock=max(shock*Math.exp(-dt*2.5),Math.min(1,Math.abs(jerk)*.19));
   const sag=min(h*.085,.045*h+Math.sqrt(max(0,length*length-span*span))*.36,7.5);
   if(load>=0)support??=suspension(count,length);
   const drop=support?.update(dt,span,load,actor);
   const turn=(actor?.spin||0)*.38;
   const steps=Math.ceil(dt*90),step=dt/steps;
   const breeze=clamp(wind*.035,-.42,.42);
   for(let k=0;k<steps;k++){
     for(let i=1;i<count;i++){
       const lap=wave[i+1]+wave[i-1]-2*wave[i],t=i/count;
       velocity[i]+=step*(3400*lap-6*velocity[i]-23*wave[i]+
         (turn+breeze*10+sin(time*3-t*7)*.68-jerk*2.2)*4*t*(1-t));
     }
     for(let i=1;i<count;i++)wave[i]+=velocity[i]*step;
   }
   for(let i=0;i<=count;i++){
     const t=i/count,j=i*3,weight=drop?.[i]||0;
     nodes[j]=a[0]+d[0]*t+side[0]*wave[i];
     nodes[j+1]=a[1]+d[1]*t+side[1]*wave[i];
     nodes[j+2]=a[2]+d[2]*t-4*t*(1-t)*sag-weight;
   }
 }
 function kick(t,down,lateral,kg,rider=false){
   if(!Number.isFinite(t+down+lateral+kg)||t<=0||t>=1)return;
   support??=suspension(count,length);
   support.impact(t,down,kg,rider);
   const c=count*t,r=max(2,min(count*.22,1.5/pixel));
   for(let i=max(1,Math.ceil(c-r));i<=min(count-1,c+r);i++){
     const k=(1+cos(PI*(i-c)/r))*.5*kg/(kg+2.55);
     velocity[i]+=k*(lateral-velocity[i]);
   }
 }
 function sample(t){
   const u=clamp(t,0,1)*count,i=min(count-1,Math.floor(u)),f=u-i;
   return [0,1,2].map(k=>nodes[i*3+k]*(1-f)+nodes[i*3+k+3]*f);
 }
 function gait(t,speed){
   const i=clamp(Math.round(t*count),1,count-1);
   const dir=unit(add(sample(t+.36/max(1,span)),sample(t-.36/max(1,span)),-1));
   const sway=velocity[i];
   return {dir,tilt:Math.asin(clamp(dir[2],-1,1)),lean:clamp(-wave[i]*.44-sway*.13,-.55,.55),
     shake:max(shock,Math.abs(sway)*.6,Math.abs(dir[2])*.95),speed};
 }
 return {nodes,count,update,sample,gait,kick,get span(){return span}};
}

// A limited angular velocity avoids instantaneous reversals and handles
// a target directly behind the shaft without a zero-length interpolation.
export function home(arrow,target,dt){
 const speed=hypot(...arrow.v);
 if(speed<.01)return;
 const u=unit(arrow.v),v=unit(add(target,arrow.p,-1));
 const dot=clamp(u.reduce((d,x,i)=>d+x*v[i],0),-1,1);
 const angle=min(Math.acos(dot),dt*5.8);
 let side=add(v,u,-dot);
 if(hypot(...side)<1e-6)side=Math.abs(u[2])<.9?[-u[1],u[0],0]:[0,-u[2],u[1]];
 const tangent=unit(side);
 arrow.v=u.map((n,k)=>speed*(cos(angle)*n+sin(angle)*tangent[k]));
}
export function electric(mesh,center,radius,t){
 const phase=Math.floor(t*19);
 const noise=n=>sin(n*721.42+phase*12.19);
 for(let k=0;k<6;k++){
   let p=center;
   const angle=k*PI/3+.24*noise(k);
   for(let i=1;i<=8;i++){
     const l=i/8,s=radius*(l+.11*noise(k+i*7));
     const q=add(center,[s*cos(angle)+.11*radius*noise(i+k),s*sin(angle)+.13*radius*noise(i*12),radius*(l*noise(k+11)+.2*noise(i+3))]);
     mesh.segment(p,q,.054,.054,(i+k)%3?0xd9ffff:0x39baff);
     if(i===4||i===6)mesh.segment(p,add(q,[.27*radius*sin(angle),-.26*radius*cos(angle),radius*noise(i)*.21]),.025,.025,0x69caff);
     p=q;
   }
 }
}
