import {clamp} from '../world.js';

// Analytic critical damping. The anchor is in world metres, independent of the
// character's collision capsule, animation and the zoom controller.
function follow(s,key,goal,dt,w){
  const v=key+'Velocity';
  if(!Number.isFinite(s[key])){s[v]=0;return s[key]=goal}
  const x=s[key]-goal,b=s[v]+w*x,decay=Math.exp(-w*dt);
  s[v]=(s[v]-w*b*dt)*decay;
  return s[key]=goal+(x+b*dt)*decay;
}

export function orbitCamera(s,dt,height,range,pitch,probe,inside=false){
  const pivot=follow(s,'pivot',height,dt,9);
  // Approach the shoulder when looking up. Preserve the requested view angle
  // even when the eye cannot orbit below the ground.
  const up=Math.max(0,-Math.sin(pitch));
  const shoulder=up*up;
  let span=range*Math.cos(pitch)/(1+6*shoulder)+3.25*shoulder;
  const requested=span;
  let room=probe(span,pivot);
  if(inside&&room.solid){
    let lo=0,hi=span;
    for(let i=0;i<9;i++){
      const mid=(lo+hi)/2;
      if(probe(mid,pivot).solid)hi=mid;else lo=mid;
    }
    span=Math.min(span,Math.max(.002,lo-.18));
  }
  const boom=follow(s,'boom',span/requested,dt,13);
  // Shorten immediately at a wall, extend gradually on leaving it.
  if(boom>span/requested){s.boom=span/requested;s.boomVelocity=0}
  if(s.boom<1||room.solid){span=requested*s.boom;room=probe(span,pivot)}
  const bottom=room.height+.38,top=Math.max(bottom,(room.ceiling??Infinity)-.28);
  const ideal=pivot+span*Math.max(-1,Math.tan(pitch));
  // Start lifting before hard contact. Let the correction decay separately so
  // a receding ridge or a refined tile cannot drop the camera in one frame.
  const cushion=follow(s,'floor',bottom+.32,dt,11);
  if(cushion<bottom){s.floor=bottom;s.floorVelocity=0}
  const blend=Math.max(0,.54-Math.abs(ideal-s.floor));
  const eye=clamp(Math.max(ideal,s.floor)+blend*blend/2.16,bottom,top);
  const angle=Math.atan2(eye-pivot,span);
  // Blend in the extra look rotation, avoiding a discontinuity at horizontal
  // when there is a hillside behind the player.
  const t=clamp(up/.16,0,1);
  return {pivot,range:Math.hypot(eye-pivot,span),angle,look:t*t*(3-2*t)*Math.max(0,angle-pitch)};
}
