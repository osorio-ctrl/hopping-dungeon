import {Steering} from './steering.js';
import {speeds} from '../leviatham/flight.js';
import {moth} from './model.js';
export const cruise=1.2*Math.max(...Object.values(speeds))/moth.metresPerUnit;
import {plus,minus,times,normal,norm,dot,cross,rotate} from './steps.js';
const {sin,cos,exp,PI}=Math;
export const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
export const mix=(a,b,f)=>plus(a,minus(b,a),f);
export function smooth(x){x=limit(x,0,1);return x*x*(3-2*x)}
export const unit=(v,alt=[0,1,0])=>norm(v)<1e-7?alt:normal(v);
export function frame(yaw=0,pitch=0,bank=0){
 const f=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
 const level=[cos(yaw),0,-sin(yaw)],vertical=cross(f,level);
 const x=plus(times(level,cos(bank)),vertical,-sin(bank)),y=cross(f,x);
 return {x,y,f,world:v=>plus(plus(times(x,v[0]),y,v[1]),f,v[2]),local:v=>[dot(x,v),dot(y,v),dot(f,v)]};
}
export const tricks={left:'Giro izquierdo',right:'Giro derecho',bankL:'Inclinar a la izquierda',bankR:'Inclinar a la derecha',invert:'Boca arriba',roll:'Tonel',loop:'Loop vertical',dive:'Picada',level:'Nivelar'};

export class Pilot{
 constructor(air=false){
   this.spine=new Steering(11);
   this.course=0;this.windVelocity=[0,0,0];this.skyPosition=[0,0,0];
   this.power=air?1:0;this.takeoff=air;this.speed=air?cruise:0;
   this.position=[0,air?145:0,0];this.velocity=[0,0,0];
   this.yaw=this.pitch=this.roll=this.lean=this.turn=this.nose=this.cameraYaw=0;
   this.basis=frame();this.inverted=false;this.alt=145;
 }
 command(name){
   if(!tricks[name])return;
   if(!this.takeoff)this.takeoff=true;
   this.maneuver={name,time:0,from:this.roll,to:name==='invert'?(this.inverted?0:PI):name==='level'?0:this.inverted?PI:0};
   if(name==='invert')this.inverted=!this.inverted;
   if(name==='level')this.inverted=false;
 }
 toggle(){
   this.takeoff=!this.takeoff;
   if(!this.takeoff){this.maneuver=null;this.inverted=false}
 }
 step(dt,axis){
   const lag=k=>1-exp(-dt*k);
   this.power=limit(this.power+dt*(this.takeoff?.43:-.36),0,1);
   const air=this.air=smooth(this.power),lift=smooth((this.power-.12)/.88);
   let steer=axis.turn,bank=axis.bank,nose=axis.pitch,loop=0,roll=this.inverted?PI:0;
   const m=this.maneuver;
   if(m){
     const name=m.name,duration=({loop:4.6,roll:2.9,invert:2.15,dive:3.8,level:1.3})[name]||3;
     if(air>.86)m.time+=dt;
     const t=limit(m.time/duration,0,1),wave=sin(PI*t)**2;
     roll=m.from+(m.to-m.from)*smooth(t);
     if(name==='loop')loop=2*PI*(t-sin(2*PI*t)*.085);
     if(name==='roll')roll+=2*PI*smooth(t);
     if(name==='dive')nose=-1.28*sin(t*2*PI)*sin(PI*t);
     if(name==='left'||name==='right')steer=(name==='left'?1:-1)*1.52*wave;
     if(name==='bankL'||name==='bankR')bank=(name==='bankL'?1:-1)*1.37*wave;
     if(t>=1){this.maneuver=null;roll=this.inverted?PI:0;loop=0}
   }
   this.turn+=(steer*air-this.turn)*lag(4);
   this.course+=dt*this.turn*1.1;
   this.spine.step(dt,this.course);
   this.yaw=this.spine.yaw;
   this.cameraYaw+=(this.yaw-this.cameraYaw)*lag(2.25);
   this.lean+=(limit(this.turn*.78+bank*air,-1.47,1.47)-this.lean)*lag(4.8);
   this.nose+=(nose*air-this.nose)*lag(3.8);
   this.roll=m?roll:this.roll+(roll-this.roll)*lag(4);
   this.pitch=loop+this.nose+.32*sin(PI*air)*(this.takeoff?1:-1);
   this.basis=frame(this.yaw,this.pitch,this.lean+this.roll);
   this.speed+=((axis.boost?2:1)*cruise*air-this.speed)*lag(3.6);
   this.velocity=times(this.basis.f,this.speed);
   // Distant particles use parallax. Scale aerodynamic response separately
   // so that the suspension remains stable at supersonic travel speeds.
   this.windVelocity=times(this.velocity,55/cruise);
   this.skyPosition=plus(this.skyPosition,this.windVelocity,dt*2.7);
   this.alt=Math.max(48,this.alt+dt*this.velocity[1]);
   if(!this.takeoff&&air===0){this.alt=145;this.speed=0}

   const prevY=this.position[1];
   this.position=plus(this.position,this.velocity,dt);
   this.position[1]=this.alt*lift;
   if(dt)this.velocity[1]=(this.position[1]-prevY)/dt;
 }
}

// World-space motes give the orbit camera a fixed reference during turns.
export function night(canvas){
 const ctx=canvas.getContext('2d');
 const seed=i=>Math.sin(45.271*i+123)*2145%1;
 const dust=Array.from({length:650},(_,i)=>[seed(i*3),seed(i*3+1),seed(i*3+2)].map(x=>x*340));
 return (p,cam,near)=>{
   const W=canvas.clientWidth,H=canvas.clientHeight;
   if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
   ctx.clearRect(0,0,W,H);
   const eye=p.basis.world(cam.eye),r=p.basis.world(cam.right),up=p.basis.world(cam.up);
   const grad=ctx.createLinearGradient(0,0,0,H);
   grad.addColorStop(0,'#141025');grad.addColorStop(.63,'#393357');grad.addColorStop(1,'#915675');
   ctx.globalAlpha=.75;ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
   const drift=p.windVelocity||p.velocity;
   const origin=plus(p.skyPosition||p.position,p.basis.world(cam.focus));
   for(let i=0;i<dust.length;i++){
     const v=dust[i].map((x,k)=>{const d=x-origin[k];return d-680*Math.round(d/680)});
     const z=dot(v,eye),d=cam.radius*3-z;
     if(d<18||norm(v)<(near?24:78))continue;
     const scale=1.5*H/d,x=W/2+dot(v,r)*scale,y=H/2-dot(v,up)*scale;
     if(x<0||x>W||y<0||y>H)continue;
     const sz=limit(scale*.48,.9,3);
     ctx.globalAlpha=limit((d-18)/90,0,1)*(.25+(i%5)*.12);
     ctx.fillStyle=i%6?'#cec7f8':'#ffe5a6';ctx.fillRect(x,y,sz,sz);
     if(p.speed>2){
       ctx.beginPath();ctx.moveTo(x,y);
       ctx.lineTo(x+dot(drift,r)*scale*.04,y-dot(drift,up)*scale*.04);
       ctx.strokeStyle='#d7e9ff75';ctx.stroke();
     }
   }
   ctx.globalAlpha=1;
 };
}
