import {approachEdge,catchEdge,traverse,seekEdge} from './ledge.js';
import {knockdown,tumble,rememberFooting} from './impact.js';
import {clamp} from '../world.js';
import {destination} from '../terrain/terrain-stream.js';

export const playRange=120;
const turns=[0,.55,-.55,1,-1,1.36,-1.36,Math.PI/2,-Math.PI/2];
// Steeper natural terraces can be stepped onto. Props keep their original
// threshold and roofs are always tested against the full standing capsule.
const maxStep=.76;
const stepReach=(a,b)=>a.terrain&&b.terrain?1.01:maxStep;
const earthGravity=15,launch=8,rollTime=.57;
function jumpClearance(sample,lon,lat,dir,floor,next,velocity,gravity){
  const apex=velocity*velocity/(2*gravity);
  const rise=next.height-floor.height;
  if(!next.terrain||next.water||rise>apex-.025||floor.height+apex+2.32>floor.ceiling)return false;
  // The toes and heel must both fit on a loaded landing. A narrower
  // intermediate stair is fine if the following one also fits the arc.
  for(const offset of [0,.10,.22]){
    const pad=offset?sample(...destination(lon,lat,dir,offset)):next;
    if(!pad.terrain||pad.water||!Number.isFinite(pad.height)||
       pad.height<next.height-.25||pad.height>floor.height+apex-.025||
       floor.height+apex+2.32>pad.ceiling)return false;
  }
  return true;
}
export function locomotion(){
  return {lift:0,vy:0,speed:0,direction:0,swimming:false,action:'Idle',
    autoJump:false,roll:0,stroke:0,cooldown:0,grace:0,buffer:0,phase:null,rate:1};
}

// Heights are relative to the current support, so refining the mesh under a
// stationary actor cannot trigger a fall. Only horizontal travel changes support.
export function advance(body,place,input,dt,sample){
  const meal=body.nutrition;
  const gravity=(input.gravity??earthGravity)*(meal?.feather&&body.vy<0?Math.max(.25,1-.64*meal.feather):1);
  const start=sample(place.lon,place.lat);
  if(!body.ragdoll&&!Number.isFinite(start.height))return false;
  body.reach=null;
  body.releaseTime=Math.max(0,(body.releaseTime||0)-dt);
  body.recoverLock=Math.max(0,(body.recoverLock||0)-dt);
  if(body.ragdoll)return tumble(body,place,dt,sample,start,input);
  if(body.ledge)return traverse(body,place,input,dt,sample,start);
  if(!body.lift&&!body.vy&&!start.water&&!body.swimming&&!place.deck&&!place.supportFrame)
    rememberFooting(body,place);
  let floor=start,travelled=0;
  const water=start.water&&body.lift===0;
  const factor=input.mobility??1;
  if(factor<.46){body.roll=body.stroke=body.buffer=0;input={...input,jump:false,dodge:false}}
  const strength=clamp(input.strength,0,1);
  let direction=input.direction;
  body.cooldown=Math.max(0,body.cooldown-dt);
  body.buffer=Math.max(0,body.buffer-dt);
  if(input.jump&&!body.roll)body.buffer=.14;
  if(water){
    body.roll=body.grace=0;
    if(!strength){
      direction=place.travel??body.direction;
      // A vertical-only command brakes even a previous evasive stroke
      // or entry impulse. Passive water entry still retains momentum.
      if(input.rise||input.dive){
        body.stroke=body.buffer=0;
        body.entry=null;
      }
    }
    if(body.buffer&&body.cooldown===0){
      body.stroke=.48;body.cooldown=.82;body.direction=direction;
    }
    body.buffer=0;
  }else{
    body.stroke=0;
    if(!body.lift&&!body.roll)body.grace=.1;
    if(body.buffer&&body.grace){
      body.vy=launch*Math.sqrt(factor)*(1+.42*(meal?.jump||0));
      body.grace=body.buffer=0;
    }else if(input.dodge&&!body.cooldown&&!body.lift&&!body.vy){
      body.roll=rollTime;body.cooldown=.86;body.grace=0;
      body.direction=direction+Math.PI;
    }
  }
  const burst=body.roll||body.stroke;
  let speed=(water?(input.run?3.8:2.05):(input.run?6.4:2.45))*strength*(input.factor??1);
  if(meal)speed*=1+(water?.74*meal.swim:.42*meal.speed);
  if(burst){
    direction=body.direction;
    speed=body.roll?11.7:9.1;
  }else if((body.lift||body.vy)&&!strength){
    speed=body.speed*Math.exp(-dt*2.3);
    direction=body.direction;
  }
  if(burst||!body.lift||strength)speed*=factor;
  // Retain tangential momentum at the waterline. Resolve it as a vector
  // so releasing input or steering across the jump never snaps the path.
  if(water&&body.entry&&!burst){
    const v=body.entry,k=1-Math.exp(-dt*3.1);
    v.x+=(Math.sin(direction)*speed-v.x)*k;
    v.y+=(Math.cos(direction)*speed-v.y)*k;
    v.age+=dt;
    speed=Math.hypot(v.x,v.y);
    if(speed>.001)direction=Math.atan2(v.x,v.y);
    if(v.age>1.7)body.entry=null;
  }else if(!water||burst)body.entry=null;
  // Thrust redirects existing momentum over a short arc. Retain the
  // original entry impulse and let a deliberate boost override steering.
  if(water&&!body.entry&&!burst&&body.speed>.05&&strength>.01){
    const old=body.direction??direction;
    const error=Math.atan2(Math.sin(direction-old),Math.cos(direction-old));
    direction=old+clamp(error,-4.15*dt,4.15*dt);
    speed*=1-.37*Math.min(1,Math.abs(error)/Math.PI);
  }
  body.direction=direction;
  const length=Math.min(speed*dt,input.remaining??Infinity);
  // A blocked step has zero horizontal speed. Keep looking for the lip
  // when the key is released during flight, including on the way down.
  if(body.lift>0&&factor>=.46&&input.canGrip!==false&&!body.autoJump&&!body.releaseTime){
    seekEdge(body,place,floor,direction,sample);
    const lip=sample(...destination(place.lon,place.lat,direction,.29));
    if(catchEdge(body,place,floor,lip,direction,.29,sample))return true;
  }
  // Bound the distance between collision probes even on a slow frame.
  const count=Math.max(1,Math.ceil(length/.28));
  for(let i=0;i<count;i++){
    const t=dt/count,d=length/count;
    const airborne=body.vy!==0||body.lift>0;
    if(d>0){
      // Probe along the requested heading first. When blocked, slide on
      // the nearest traversable tangent, never backwards or through a wall.
      const side=body.side||1;
      for(const angle of turns){
        // Sliding along the riser on takeoff can move the feet away from
        // the landing we just probed. Keep steering but skip assisted turns.
        if(angle&&(body.autoJump&&body.vy>0||body.reach))break;
        const dir=direction+angle*side;
        if(Math.abs(angle)===Math.PI/2){
          // Only sidestep a head-on obstacle when a route past its edge is
          // visible. Holding forward against a flat wall must stay stationary.
          const [x,y]=destination(place.lon,place.lat,dir,.56);
          const edge=sample(...destination(x,y,direction,.19));
          if(!Number.isFinite(edge.height)||edge.height>floor.height+stepReach(floor,edge)||
             Math.max(edge.height,floor.height+body.lift)+2.32>edge.ceiling)continue;
        }
        const stride=d*(1-.35*Math.abs(angle));
        const [lon,lat]=destination(place.lon,place.lat,dir,stride);
        const next=sample(lon,lat),rise=next.height-floor.height;
        if(!Number.isFinite(rise)){if(!angle)break;continue}
        const head=Math.max(next.height,floor.height+body.lift)+2.32;
        const reach=stepReach(floor,next);
        if(!angle&&!airborne&&!burst&&!water&&factor>=.46&&rise>reach){
          const velocity=launch*Math.sqrt(factor);
          if(floor.terrain&&jumpClearance(sample,lon,lat,dir,floor,next,velocity,gravity)){
            body.vy=velocity;body.buffer=body.grace=0;body.autoJump=true;
            break;
          }
          if(input.canGrip!==false&&approachEdge(body,place,floor,next,dir,stride,sample,velocity**2/(2*gravity))){
            if(body.ledge)return true;
            break;
          }
        }
        if(!angle&&airborne&&input.canGrip!==false&&factor>=.46&&rise>body.lift+1.7&&
           catchEdge(body,place,floor,next,dir,stride,sample))return true;
        if(!angle&&airborne&&!body.autoJump&&(next.terrain||next.grippable)&&rise>body.lift+.08&&rise>2.1&&rise<4.8&&
          input.canGrip!==false&&!body.releaseTime)break;
        if(head>next.ceiling||rise>body.lift+(airborne?.08:reach))continue;
        place.lon=lon;place.lat=clamp(lat,-89.99999,89.99999);
        place.travel=dir-(body.roll?Math.PI:0);
        if(angle)body.side=Math.sign(angle)*side;
        if(airborne||rise< -reach)body.lift=Math.max(0,body.lift-rise);
        else if(!water&&!next.water)body.stepOffset=clamp((body.stepOffset||0)-rise,-1.45,1.45);
        floor=next;travelled+=stride;
        break;
      }
    }
    if(meal?.float&&!water&&!body.ragdoll&&!body.ledge){
      body.vy+=((1.6+meal.float*1.7-body.lift)*17-7*body.vy+gravity)*t;
    }
    if(meal?.feather)body.vy=Math.max(body.vy,-5.5/Math.max(.5,meal.feather));
    if(body.lift>0||body.vy){
      body.lift+=body.vy*t-.5*gravity*t*t;
      body.vy-=gravity*t;
      if(floor.ceiling!=null&&floor.height+body.lift+2.32>floor.ceiling){
        body.lift=Math.max(0,floor.ceiling-floor.height-2.32);body.vy=Math.min(body.vy,0);
      }
      if(body.lift<=0){
        if(floor.water&&body.vy<0){
          body.sink=-body.vy;
          body.depth=Math.max(0,-body.lift);
        }
        const impact=-body.vy;
        body.landing={speed:Math.max(0,impact)};
        body.lift=body.vy=0;body.autoJump=false;
        if(!floor.water&&impact>=15.5&&knockdown(body,[0,0,0],impact,place.bearing??place.travel))return travelled>0;
      }
    }
  }
  body.grace=Math.max(0,body.grace-dt);
  body.speed=dt?travelled/dt:0;
  const entering=!body.swimming&&floor.water&&!body.lift;
  body.swimming=!!floor.water&&!body.lift;
  if(entering&&((body.sink||0)>.01||body.speed>2.05)){
    body.entry={x:Math.sin(direction)*body.speed,y:Math.cos(direction)*body.speed,age:0};
    body.holdDepth=false;
  }
  // Physics and foot targets follow the tread immediately. Preserve the
  // visual root and its velocity across the discontinuity in either direction.
  if(body.lift||body.swimming)body.stepOffset=body.stepVelocity=0;
  else{
    const x=body.stepOffset||0,v=body.stepVelocity||0,w=20;
    const u=v+w*x,k=Math.exp(-w*dt);
    body.stepOffset=(x+u*dt)*k;
    body.stepVelocity=(v-w*u*dt)*k;
  }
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
