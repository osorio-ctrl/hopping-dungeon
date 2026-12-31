import {jumpFraction,jumpRise,rabbitCruise,rabbitScale} from './locomotion.js';
import {Steering} from './steering.js';
import {pawTarget} from './paws.js';
import {frame,limit,smooth,mix} from './pilot.js';
import {plus,times} from './steps.js';

export class Runner{
 constructor(){
   this.spine=new Steering(10);this.course=0;this.rate=0;
   this.basis=frame();this.speed=this.yaw=this.cameraYaw=this.air=this.phase=this.leap=0;
   this.position=[0,0,0];this.velocity=[0,0,0];this.action=0;
 }
 toggle(){if(!this.leap){this.leap=.001;this.action=0}}
 command(name){
   if(name==='left'||name==='right'){this.arc={sign:name==='left'?1:-1,t:0};this.action=0}
   else if(name==='jump')this.toggle();
   else if(!this.leap)this.action=Number(name);
 }
 step(dt,input){
   let push=input.pitch/.89,steer=input.turn;
   if(push||steer){this.action=0;this.arc=null}
   if(this.arc){
     const a=this.arc;a.t+=dt;
     const wave=Math.sin(Math.PI*limit(a.t/2.35,0,1))**2;
     steer=a.sign*wave;push=.86*Math.sqrt(wave);
     if(a.t>=2.35)this.arc=null;
   }
   if(steer&&!push)push=.34*Math.abs(steer);
   const target=(this.leap?Math.max(.63,push):push)*rabbitCruise/rabbitScale*(input.boost?1:.65);
   this.speed+=(target-this.speed)*(1-Math.exp(-dt*8));
   this.rate+=(limit(steer,-1,1)*(this.leap?.72:1.74)-this.rate)*(1-Math.exp(-dt*6));
   this.course+=this.rate*dt;this.spine.step(dt,this.course);this.yaw=this.spine.yaw;
   this.cameraYaw+=(this.yaw-this.cameraYaw)*(1-Math.exp(-dt*3.2));
   this.basis=frame(this.yaw,0,this.rate*.055);
   this.phase+=dt*this.speed/16;
   if(this.leap){this.leap+=dt/1.43;if(this.leap>=1)this.leap=0}
   const u=limit((this.leap-.19)/.59,0,1);
   this.air=jumpFraction(this.leap);
   this.velocity=times(this.basis.f,this.speed);
   this.velocity[1]=this.air?jumpRise*(4-8*u)/(.59*1.43):0;
   this.position=plus(this.position,this.velocity,dt);
   this.position[1]=jumpRise*this.air;
 }
}

export function behavior(mode,t,sim){
 const manual=mode===5;
 if(manual)mode=sim.leap?1:Math.abs(sim.speed)>.6?2:sim.action;
 const jump=mode===1?(manual?sim.leap:t/1.43%1):0;
 const phase=mode===2?(manual?sim.phase:t*1.03):0;
 const cycle=x=>x-Math.floor(x);
 const wave=(x,a,b,c,d)=>smooth((x-a)/(b-a))*smooth((d-x)/(d-c));
 const air=jumpFraction(jump);
 const push=wave(jump,.06,.28,.38,.69),land=wave(jump,.5,.71,.77,.93);
 const squat=wave(jump,0,.098,.12,.21)+wave(jump,.76,.85,.88,1);
 const sleep=mode===7?smooth(t/1.2):0,eat=mode===4?wave(t%6.5,0,.95,4.9,6.3):0;
 const chewing=mode===4?smooth(t/.8):0;
 const scratch=mode===3?wave(t%4.8,.15,1.07,3.48,4.38):0;
 const wash=mode===6?wave(t%5.6,.17,1,4.4,5.3):0;
 const breath=.47*Math.sin(t*(sleep?1.54:2.52));
 const bob=breath+jumpRise*air-3.15*squat-3*sleep+.76*Math.sin(phase*12.566);
 const flip=Math.floor(t/4.8)%2?-1:1;
 const gnaw=t*19+.48*Math.sin(t*3);
 const lean=push*4-land*4-2*eat+3*wash;
 const head=[flip*scratch*2.35,bob+19+lean-6.25*eat-4.5*sleep-2.6*scratch+wash*(.39*Math.sin(7.6*t)-3.35),17+3*push+2*eat+1.3*sleep-5.4*scratch-4.6*wash];
 const toe=(s,back)=>{
   const side=back?10:6;
   const p=cycle(phase+(back?.54:0)+(s>0?.5:0));
   const stride=mode===2?(p<.62?5-16*p:-4.92+9.92*smooth((p-.62)/.38)):0;
   const lift=mode===2?Math.max(0,Math.sin(Math.PI*(p-.62)/.38))*3.7:0;
   const fold=back?wave(jump,.16,.42,.73,.92):wave(jump,.02,.23,.48,.77);
   const ground=back?4:-.4;
   const foot=[s*side,2+lift+jumpRise*air+(back?5:8)*fold,(back?-9:14)+stride+(back?-13:5)*push+(back?11:7)*land+ground*sleep];
   return pawTarget(s,back,foot,{scratch,flip,head,wash,t});
 };
 return {t,links:sim?.spine?.links,head,jump,air,push,land,bob,breath,lean,phase,squat,mode,gnaw,chewing,scratch,wash,flip,eat,sleep,toe};
}
