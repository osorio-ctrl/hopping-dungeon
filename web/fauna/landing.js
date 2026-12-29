import {canFloat,gait,feedingStyle} from './birds.js';
import {sail} from './flight.js';
const {sin,cos,atan2,exp,max,min}=Math;
const arc=x=>atan2(sin(x),cos(x));

// One state per animal. Flights end at a valid surface, never at a timer
// in midair. Shore crossings are checked again against the actual next cell.
export function moveBird(a,s,dt,air,goal,action,g,home){
 const water=!!g?.water,duck=s.habit==='duck',flee=action==='huida';
 const allowed=!!g&&(!water||canFloat(s)&&(!g.lake||duck||s.habit==='scoop'));
 const food=action==='alimentación'||action==='caza'||action==='carroñeo';
 const sleep=action==='reposo diurno';
 const strike=water&&food&&(s.habit==='plunge'||s.habit==='fish-eagle'||s.habit==='fish-owl');
 const sip=s.habit==='hover'&&food&&!water&&!!g&&Math.hypot(air?.u||0,air?.v||0)<s.pace*.85;
 const chase=s.habit==='sally',dash=chase&&food;
 const r=a.variation,t=a.drift;
 const feedingGround=food&&!dash&&!strike&&!(s.habit==='scoop'&&!water);
 // Insect catchers launch from a pause. A tern can dive from cruise.
 if((dash||strike)&&!a.recover)a.restTime=0;
 a.airTime=(a.airTime??0)+dt;
 a.restTime=max(0,(a.restTime||0)-dt);
 if(sip){
   // Brake against the wind, then back off and approach the next flower.
   a.dry=a.afloat=false;a.flight='flap';a.restTime=a.airTime=0;
   const target=.68+.23*r;
   a.alt+=(target-a.alt)*(1-exp(-dt*4));
   const retreat=sin(3*t+r)>.72;
   a.pitch=retreat?.28:.13;a.turn=arc(goal-a.heading)*.38;a.heading+=a.turn*dt;
   a.speed=retreat?.61:0;a.airspeed=Math.hypot(air?.u||0,air?.v||0);
   a.action=retreat?'retroceso':Math.abs(target-a.alt)<.12?'libando':'aproximación';
   a.biting=a.action==='libando';
   return [-dt*a.speed*sin(a.heading),-dt*a.speed*cos(a.heading)];
 }
 if(s.grounded){
   // Missing terrain is not an invitation to fly a heavy domestic duck.
   if(!allowed){a.speed=a.airspeed=0;return [0,0];}
   a.alt=0;
 }
 a.recover=max(0,(a.recover||0)-dt);
 const due=a.airTime>(chase?2.1:duck?9:s.soar?35:s.eagle?23:s.surface===false?5:18)*(1+.56*r);
 const stay=allowed&&!flee&&(sleep||a.restTime>0||due||feedingGround&&
   (s.id!=='wilson'||!water)&&!a.recover||action==='cortejo'&&a.alt<.3);
 const down=allowed&&(s.grounded||stay||a.atBark&&a.restTime>0);
 if(down&&a.alt<=max(.05,dt*s.pace*.32)){
   if(!a.dry&&!a.afloat)a.restTime=(duck?23:chase?3.5:8)*(1+r);
   a.airTime=0;a.afloat=water;a.dry=!water;
   a.alt=0;a.pitch=0;a.airspeed=0;a.flight='folded';
   if(sleep){a.action=action;a.turn=a.speed=0;return [0,0]}
   if(a.atBark&&sin(t*2.1)>.04){
     a.action='tamborileo';a.biting=true;a.turn=0;a.speed=0;return [0,0];
   }
   const move=flee||feedingGround||s.habit!=='hover'&&!s.owl&&(duck&&sin(t*.66)>-.3||!duck&&sin(t*1.55+r)>.48);
   const rate=gait(s)*(flee?2.5:move?(feedingGround?.48:1):0);
   const speed=water&&duck&&move?.58*(flee?2:1):rate;
   const turn=arc(goal-a.heading);
   a.turn+=(max(-1,min(1,turn))-a.turn)*(1-exp(-dt*4));
   a.heading+=a.turn*dt*(water?1.25:2.8);
   const drift=water?.024:0;
   const east=sin(a.heading)*speed+(air?.u||0)*drift;
   const north=cos(a.heading)*speed+(air?.v||0)*drift;
   a.speed=Math.hypot(east,north);
   a.action=flee?'huida':feedingGround?(s.habit==='tap'?'picoteo':feedingStyle[s.habit]??'alimentación'):water?(move?'remo':'flotación'):
     !move?'reposo':s.habit==='hop'||s.habit==='seed'?'saltos':s.id==='runner'?'carrera':'marcha';
   a.biting||=feedingGround;
   if(s.habit==='scoop'&&water&&feedingGround)a.heading+=dt*.45*sin(t*2);
   return [dt*east,dt*north];
 }
 const launch=a.dry||a.afloat;
 if(launch){a.recover=2.8;a.airTime=0;a.restTime=0;}
 a.dry=false;a.afloat=false;
 const seek=(dash||strike)&&!a.recover;
 const flight=sail(a,s,dt,air,goal,food&&s.id!=='wilson'?'explorar':action,water,home,down||seek,launch);
 if(seek){
   a.action=strike?'picado':'captura al vuelo';
   a.pitch=strike?-.84:-.32;
   if(a.alt<.23){a.biting=true;a.recover=2.6;a.airTime=0;}
 }else if(down)a.action=water?'amerizaje':'aterrizaje';
 else if(launch)a.action='despegue';
 return flight;
}
