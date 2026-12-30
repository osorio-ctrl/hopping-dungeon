import {clamp} from '../world.js';
import {point,offset} from '../magic/coordinates.js';

// The player can nudge loose stones. A kick alone must stay below the
// injury threshold, even if several footsteps overlap the same stone.
export const pushableRadius=.87;
const kickLimit=7,impactSpeed=8;

// Only an opening removes a surface stone's support.
export function rockFloor(field,p,z){
  const room=field.caves?.locate(p,z);
  return room?.cell.open?room.height:z;
}
export function stoneBody(p,r,angle,z){
  return {lon:p.lon,lat:p.lat,r,angle,z,u:0,v:0,w:0,sleep:0,grounded:false,travelled:0,hitSpeed:0,hitAge:Infinity};
}
export function shove(b,x,y,z=0){
  const gain=1/(1+5*b.r**3);
  b.u+=x*gain;b.v+=y*gain;b.w+=z*gain;
  b.sleep=0;b.moved=true;
}
export function moveStone(b,dt,ground,player,wind){
  b.flight=null;
  b.hitAge=(b.hitAge??Infinity)+dt;
  b.grounded=false;
  const [x,y]=offset(player,b),d=Math.hypot(x,y),speed=player.body?.speed||0;
  const reach=b.r+.45;
  const small=b.r<pushableRadius;
  if(small&&d<reach&&speed>.05&&Math.abs(b.z-player.walkZ-(player.body.lift||0))<b.r+.75){
    const k=clamp((reach-d)*15+speed*.87,0,kickLimit);
    const nx=d>.001?x/d:Math.sin(player.travel||0),ny=d>.001?y/d:Math.cos(player.travel||0);
    if(b.u*nx+b.v*ny<k*.5&&Math.hypot(b.u,b.v,b.w)<kickLimit){
      shove(b,k*nx,k*ny,k*.28);
      const scale=Math.min(1,kickLimit/Math.hypot(b.u,b.v,b.w));
      b.u*=scale;b.v*=scale;b.w*=scale;
    }
  }
  if(wind&&Math.hypot(wind.u,wind.v)>11+b.r*24){
    shove(b,wind.u*dt*.88,wind.v*dt*.88,Math.max(0,wind.w)*dt*.7);
  }
  let h=ground(b);
  if(!Number.isFinite(h))return;
  const bed=h-.19*b.r;
  if(!Number.isFinite(b.z))b.z=bed;
  if(b.z>bed+.03){b.sleep=0;b.moved=true;}
  if(!b.moved){b.z=bed;return;}
  if(b.sleep>.45&&Math.abs(b.z-bed)<.035){b.z=bed;return;}
  // Only sweep the incoming, fast part of the path. Preserve the velocity
  // before a floor bounce and never reuse a previous frame's impact.
  const n=Math.ceil(dt*90);
  let flight;
  for(let j=0;j<n;j++){
    const t=dt/n;
    if(small&&!b.flight){
      const speed=Math.hypot(b.u,b.v,b.w);
      if(speed>=impactSpeed&&Number.isFinite(speed)){
        flight=b.flight={lon:b.lon,lat:b.lat,z:b.z,speed,push:[b.u,b.v,b.w]};
      }
    }
    // Measure before gravity so the floor reaction cannot add a spurious
    // vertical component to a stone rolling just below the threshold.
    b.w-=16*t;
    const p=point(b,b.u*t,b.v*t),next=ground(p);
    if(!Number.isFinite(next))break;
    const wall=next-h>Math.max(.12,b.r*.4)&&next>b.z+b.r*.45;
    if(wall){
      const speed=Math.hypot(b.u,b.v);
      if(speed>1.6){b.hitSpeed=speed;b.hitAge=0;}
      b.u*=-.3;b.v*=-.3;
    }else{Object.assign(b,p);h=next;}
    b.z+=b.w*t;
    const floor=h-.19*b.r;
    b.grounded=b.z<=floor;
    if(b.grounded){
      if(b.w< -1.6){b.hitSpeed=-b.w;b.hitAge=0;}
      b.z=floor;
      b.w=b.w< -1.6?-b.w*.24:0;
      const v=Math.hypot(b.u,b.v),f=Math.max(0,1-5.8*t/Math.max(v,.001));
      b.u*=f;b.v*=f;
    }
    if(flight&&(wall||b.grounded&&b.w>0||j===n-1||Math.hypot(b.u,b.v,b.w)<impactSpeed)){
      flight.end={lon:b.lon,lat:b.lat,z:b.z};
      flight=null;
    }
    if(b.grounded)b.travelled=(b.travelled||0)+Math.hypot(b.u,b.v)*t;
    b.angle+=(b.u+.48*b.v)*t/Math.max(.12,b.r);
  }
  b.sleep=Math.abs(b.w)+Math.abs(b.u)+Math.abs(b.v)<.025?b.sleep+dt:0;
}
