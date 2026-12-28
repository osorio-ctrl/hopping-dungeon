import {clamp} from '../world.js';
import {destination} from '../terrain/terrain-stream.js';

export const playRange=120;
const gravity=15,launch=8,rollTime=.57;
export function locomotion(){
  return {lift:0,vy:0,speed:0,direction:0,swimming:false,action:'Idle',
    roll:0,stroke:0,cooldown:0,grace:0,buffer:0,phase:null,rate:1};
}

// Heights are relative to the current support, so refining the mesh under a
// stationary actor cannot trigger a fall. Only horizontal travel changes support.
export function advance(body,place,input,dt,sample){
  const start=sample(place.lon,place.lat);
  if(!Number.isFinite(start.height))return false;
  let floor=start,travelled=0;
  const water=start.water&&body.lift===0;
  const strength=clamp(input.strength,0,1);
  let direction=input.direction;
  body.cooldown=Math.max(0,body.cooldown-dt);
  body.buffer=Math.max(0,body.buffer-dt);
  if(input.jump&&!body.roll)body.buffer=.14;
  if(water){
    body.roll=body.grace=0;
    if(body.buffer&&body.cooldown===0){
      body.stroke=.48;body.cooldown=.82;body.direction=direction;
    }
    body.buffer=0;
  }else{
    body.stroke=0;
    if(!body.lift&&!body.roll)body.grace=.1;
    if(body.buffer&&body.grace){
      body.vy=launch;
      body.grace=body.buffer=0;
    }else if(input.dodge&&!body.cooldown&&!body.lift&&!body.vy){
      body.roll=rollTime;body.cooldown=.86;body.grace=0;
      body.direction=direction+Math.PI;
    }
  }
  const burst=body.roll||body.stroke;
  let speed=(water?(input.run?3.8:2.05):(input.run?6.4:2.45))*strength*(input.factor??1);
  if(burst){
    direction=body.direction;
    speed=body.roll?8.4:6.5;
  }else if(body.lift&&!strength){
    speed=body.speed*Math.exp(-dt*2.3);
    direction=body.direction;
  }
  body.direction=direction;
  const length=Math.min(speed*dt,input.remaining??Infinity);
  // Bound the distance between collision probes even on a slow frame.
  const count=Math.max(1,Math.ceil(length/.28));
  for(let i=0;i<count;i++){
    const t=dt/count,d=length/count;
    const airborne=body.vy!==0||body.lift>0;
    if(d>0){
      const [lon,lat]=destination(place.lon,place.lat,direction,d);
      const next=sample(lon,lat),rise=next.height-floor.height;
      if(Number.isFinite(rise)&&!(floor.height+body.lift+2.32>next.ceiling)&&rise<=body.lift+Math.max(.23,d*1.5)){
        place.lon=lon;place.lat=clamp(lat,-89.99999,89.99999);
        place.travel=direction-(body.roll?Math.PI:0);
        if(airborne||rise< -Math.max(.27,d*1.65))body.lift=Math.max(0,body.lift-rise);
        floor=next;travelled+=d;
      }
    }
    if(body.lift>0||body.vy){
      body.lift+=body.vy*t-.5*gravity*t*t;
      body.vy-=gravity*t;
      if(floor.ceiling!=null&&floor.height+body.lift+2.32>floor.ceiling){
        body.lift=Math.max(0,floor.ceiling-floor.height-2.32);body.vy=Math.min(body.vy,0);
      }
      if(body.lift<=0)body.lift=body.vy=0;
    }
  }
  body.grace=Math.max(0,body.grace-dt);
  body.speed=dt?travelled/dt:0;
  body.swimming=!!floor.water&&!body.lift;
  body.phase=null;
  body.rate=1;
  if(body.lift){
    body.roll=0;
    body.action=body.vy>0?'Jump':'Fall';
    if(body.vy>0)body.phase=.12+.38*(1-body.vy/launch);
  }else if(body.swimming){
    body.roll=0;body.action='Swim';
    body.rate=clamp(.48+body.speed*.26,.48,2);
  }else if(body.roll){
    body.action='Dodge';body.phase=1-body.roll/rollTime;
  }else if(travelled){
    body.action=input.run?'Run':'Walk';
    body.rate=clamp(body.speed/(input.run?5:3.4),.28,2);
  }else body.action='Idle';
  body.roll=Math.max(0,body.roll-dt);
  body.stroke=Math.max(0,body.stroke-dt);
  return travelled>0;
}
