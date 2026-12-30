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

// Compare the clearance of the boom, the head and two shoulder rays.
// Hysteresis avoids flipping sides between two trees of similar width.
export function chase(rig,dt,heading,tilt,distance,blocked,aiming=false){
 const arm=Math.min(20,distance),pitch=clamp(tilt,.085,.66);
 rig.wait=(rig.wait||0)-dt;
 if(rig.wait<=0||rig.aiming!==aiming){
   rig.wait=.145;rig.aiming=aiming;
   let best=-Infinity;
   for(const yaw of (aiming?[0]:[0,-.42,.42,-.9,.9,-1.4,1.4])){
     const h=heading+yaw,c=Math.cos(h),s=Math.sin(h);
     for(const angle of (aiming?[pitch]:[pitch,.51,.78,.09])){
       let clear=arm;
       const count=Math.ceil(arm/(rig.city?.52:.74));
       for(let i=1;i<=count;i++){
         const d=arm*i/count,x=-s*d*Math.cos(angle),y=-c*d*Math.cos(angle),z=1.92+d*Math.sin(angle);
         if(blocked(x,y,z,.38)){clear=Math.max(.65,d-.52);break}
       }
       let space=0;
       for(const sign of [-1,1]){
         const d=clear*.66,b=sign*1.56;
         if(!blocked(-s*d+c*b,-c*d-s*b,1.92+d*Math.sin(angle),.36))space++;
       }
       const score=clear/arm*7+space*.48-Math.abs(yaw)*.93-Math.abs(angle-pitch)*1.9-
         Math.abs((rig.side||0)-yaw)*.28-Math.abs((rig.pitch??pitch)-angle)*.36;
       if(score>best){
         best=score;rig.sideGoal=yaw;rig.pitchGoal=angle;
         rig.distanceGoal=clear<arm&&distance<=20?clear:distance;
       }
     }
   }
 }
 const approach=1-Math.exp(-dt*6);
 rig.side=aiming?0:(rig.side||0)+(rig.sideGoal-(rig.side||0))*approach;
 rig.pitch=(rig.pitch??pitch)+(rig.pitchGoal-(rig.pitch??pitch))*approach;
 // During a shoulder change the interpolated ray can pass through a
 // different obstacle. Shorten this ray too, even in a narrow doorway.
 const yaw=heading+rig.side;
 rig.check=(rig.check||0)-dt;
 if(rig.check<=0||Math.abs(yaw-rig.checkedYaw)>.06||distance>rig.checkedDistance+.3){
   rig.check=.044;rig.checkedYaw=yaw;rig.checkedDistance=distance;
   rig.limit=Infinity;
   const x=-Math.sin(yaw)*Math.cos(rig.pitch),y=-Math.cos(yaw)*Math.cos(rig.pitch);
   const z=Math.sin(rig.pitch),count=Math.ceil(arm/(rig.city?.52:.74));
   for(let i=1;i<=count;i++){
     const d=arm*i/count;
     if(blocked(x*d,y*d,1.92+z*d,.38)){
       rig.limit=Math.max(.58,d-.52);break;
     }
   }
 }
 const target=Math.min(rig.distanceGoal,distance,rig.limit);
 rig.arm=Math.min(target,(rig.arm??target)+(target-(rig.arm??target))*approach);
 return {heading:heading+rig.side,pitch:rig.pitch,range:rig.arm};
}
