import {clamp} from '../world.js';

// Analytic critical damping. The anchor is in world metres, independent of the
// character's collision capsule, animation and the zoom controller.
export function follow(s,key,goal,dt,w){
  const v=key+'Velocity';
  if(!Number.isFinite(s[key])){s[v]=0;return s[key]=goal}
  if(!Number.isFinite(s[v]))s[v]=0;
  const x=s[key]-goal,b=s[v]+w*x,decay=Math.exp(-w*dt);
  s[v]=(s[v]-w*b*dt)*decay;
  return s[key]=goal+(x+b*dt)*decay;
}

export const minTilt=-85
const minPitch=minTilt*Math.PI/180

// Depth constrains the eye's rise toward the surface, never the wheel radius.
export function swimPitch(pitch,range,depth){
  if(!(depth>0)||pitch<=0)return pitch
  const limit=Math.max(.03,(depth-1.85)/range)
  return pitch+(Math.min(pitch,limit)-pitch)*clamp(depth*.65,0,1)
}

export function orbitCamera(s,dt,height,range,pitch,probe,inside=false,depth=0,lookPitch=pitch){
  const pivot=follow(s,'pivot',height,dt,9);
  // Approach the shoulder when looking up. Preserve the requested view angle
  // even when the eye cannot orbit below the ground.
  const up=Math.max(0,-Math.sin(lookPitch));
  // Below the surface the camera can orbit under the swimmer. Blend out
  // the land shoulder offset while descending, keeping the full zoom arc.
  const submerged=clamp(depth/2,0,1);
  const shoulder=up*up*(1-submerged);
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
  const tangent=Math.tan(pitch);
  const ideal=pivot+span*(tangent+(1-submerged)*Math.max(0,-1-tangent));
  // Start lifting before hard contact. Let the correction decay separately so
  // a receding ridge or a refined tile cannot drop the camera in one frame.
  const cushion=follow(s,'floor',bottom+.32,dt,11);
  if(cushion<bottom){s.floor=bottom;s.floorVelocity=0}
  const blend=Math.max(0,.54-Math.abs(ideal-s.floor));
  const eye=clamp(Math.max(ideal,s.floor)+blend*blend/2.16,bottom,top);
  // When the hill lifts the eye, preserve the zoom along the orbit arc.
  if(!inside&&eye>ideal&&eye>pivot&&eye-pivot<range){
    const shorter=Math.sqrt(range*range-(eye-pivot)**2);
    if(shorter<span&&probe(shorter,pivot).height+.38<=eye)span=shorter;
  }
  const angle=Math.atan2(eye-pivot,span);
  // Blend in the extra look rotation, avoiding a discontinuity at horizontal
  // when there is a hillside behind the player.
  const t=clamp(up/.16,0,1);
  return {pivot,range:Math.hypot(eye-pivot,span),angle,look:t*t*(3-2*t)*Math.max(0,angle-lookPitch)};
}

// Preserve the chosen orbit through brief occlusion. For a lasting obstruction,
// prefer a clear elevated view to retracting the arm against the player.
export function chase(rig,dt,heading,tilt,distance,blocked,aiming=false,depth=0){
 // Keep the view direction independent from the collision-corrected arm.
 // On land an upward drag puts the eye near the ground, then tilts the
 // lens. In water the arm can follow the full requested angle.
 const limitPitch=1.17;
 const wanted=clamp(tilt,minPitch,1.14);
 const gaze=follow(rig,'gaze',wanted,dt,19);
 const floorAngle=aiming?-.56:-.06;
 const pitch=Math.max(wanted,floorAngle+(minPitch-floorAngle)*clamp(depth/2,0,1));
 const length=distance,step=rig.city ? .42 : .51;
 function trace(yaw,angle,radius){
   const s=-Math.sin(yaw)*Math.cos(angle),c=-Math.cos(yaw)*Math.cos(angle),z=Math.sin(angle);
   const count=Math.ceil(length/step);
   let lift=0,limit=Infinity,trunk=false;
   for(let i=1;i<=count;i++){
     const d=length*i/count;
     const hit=blocked(s*d,c*d,1.86+z*d,radius);
     if(!hit)continue;
     // A hillside changes elevation, not zoom. Keep the radius of the
     // orbit fixed while lifting the eye over the highest visible riser.
     if(typeof hit==='number'){
       lift=Math.max(lift,Math.atan2(z*d+hit+.24,d*Math.cos(angle))-angle);
       continue;
     }
     trunk=hit==='trunk';
     limit=Math.max(.68,d-.4);
     break;
   }
   return {limit,lift,trunk};
 }
 const delta=heading-(rig.heading??heading);
 rig.heading=heading;
 rig.manual=Math.abs(delta)>.0001 ? .29 : Math.max(0,(rig.manual||0)-dt);
 rig.wait=(rig.wait??0)-dt;
 if(rig.wait<=0||rig.aiming!==aiming||Math.abs(heading-rig.lastYaw)>.09||
    Math.abs(pitch-rig.lastPitch)>.06||Math.abs(length-rig.lastRange)>.32){
   rig.lastYaw=heading;rig.lastPitch=pitch;rig.lastRange=length;
   rig.wait=.055;rig.aiming=aiming;
   const hit=trace(heading,pitch,.26);
   // In combat keep the target azimuth fixed. Try looking over railings
   // before the wall pushes the camera into the character's back.
   if(Number.isFinite(hit.limit)&&hit.limit<length*.86&&(aiming||!rig.manual)&&
      (rig.arm==null||rig.blockTime>.18)){
     for(const rise of [.18,.36]){
       if(pitch+rise>limitPitch)break;
       const up=trace(heading,pitch+rise,.3);
       if(!Number.isFinite(up.limit)&&up.lift<.02){hit.lift=rise;break}
     }
   }
   if(hit.lift>(rig.liftGoal||0)-.035){
     rig.liftGoal=Math.min(limitPitch-pitch,hit.lift);rig.levelDelay=.52;
   }else if(rig.levelDelay<=0)rig.liftGoal=Math.min(limitPitch-pitch,hit.lift);
   const obstacle=Number.isFinite(hit.limit)&&!(hit.trunk&&rig.manual);
   rig.trunk=hit.trunk;
   if(!obstacle){
     rig.blockTime=0;
     if(rig.centerDelay<=0)rig.detour=0;
   }else{
     rig.centerDelay=.48;
     // Try a single shoulder only after a sustained obstruction. Commit
     // to that side until the original line has remained clear.
     if(!aiming&&!rig.manual&&!rig.detour&&(rig.arm==null||rig.blockTime>.24)&&hit.limit<length*.74){
       for(const offset of [-.32,.32,-.6,.6]){
         const side=trace(heading+offset,pitch,.32);
         if(!Number.isFinite(side.limit)&&side.lift<.12){rig.detour=offset;if(rig.arm==null)rig.side=offset;break}
       }
     }
   }
   rig.obstacle=obstacle;
   const line=rig.side||rig.lift?trace(heading+(rig.side||0),pitch+(rig.lift||0),.26):hit;
   const clear=line.trunk&&rig.manual?Infinity:line.limit;
   if(clear<(rig.stop??Infinity)+.24){
     rig.stop=clear;rig.releaseDelay=.48;
   }else if(rig.releaseDelay<=0)rig.stop=clear;
   rig.contact=clear;
 }
 for(const key of ['centerDelay','releaseDelay','levelDelay'])rig[key]=Math.max(0,(rig[key]||0)-dt);
 rig.blockTime=rig.obstacle?(rig.blockTime||0)+dt:0;
 rig.side??=0;rig.sideVelocity??=0;rig.lift??=0;rig.liftVelocity??=0;
 follow(rig,'side',aiming?0:rig.detour||0,dt,10);
 if(Math.abs(rig.side)<.001&&!rig.detour){rig.side=rig.sideVelocity=0}
 follow(rig,'lift',rig.liftGoal||0,dt,rig.liftGoal>rig.lift?10:5);
 if(!rig.liftGoal&&rig.lift<.0002)rig.lift=rig.liftVelocity=0;
 const angle=clamp(follow(rig,'pitch',pitch,dt,19)+rig.lift,minPitch,limitPitch);
 // A short traversal through a tree uses the existing silhouette. Walls
 // at the actual eye still take priority over damping.
 const direct=rig.contact;
 let target=distance;
 if(rig.blockTime>(rig.trunk ? .32 : .13)||rig.retracted||rig.city)target=Math.min(distance,rig.stop??Infinity);
 if(rig.detour&&(!Number.isFinite(direct)||Math.abs(rig.detour-rig.side)>.03))target=distance;
 if(rig.arm==null)rig.arm=rig.city?target:distance;
 if(!rig.retracted&&!rig.obstacle&&!Number.isFinite(rig.stop))rig.arm=distance;
 const speed=target<rig.arm?9:4.8;
 const travel=clamp((target-rig.arm)*(1-Math.exp(-dt*6)),-speed*dt,speed*dt);
 rig.arm+=travel;
 if(Number.isFinite(direct)){
   const d=rig.arm,span=d*Math.cos(angle),yaw=heading+rig.side;
   if(blocked(-Math.sin(yaw)*span,-Math.cos(yaw)*span,1.86+d*Math.sin(angle),.16)===true)
     rig.arm=Math.min(rig.arm,direct);
 }
 rig.retracted=rig.arm<distance-.06;
 return {heading:heading+rig.side,pitch:angle,range:rig.arm,
   lookPitch:gaze<0&&!aiming?Math.min(gaze,angle):angle};
}

// Keep both travel endpoints in world coordinates. The scout and the player
// use different moving local frames, including on Leviathan.
export function cameraTravel(C,camera){
 const V=C.Cartesian3,M=C.Matrix3,Q=C.Quaternion;
 const last=new V(),start=new V(),p=new V(),up=new V(),dir=new V();
 const basis=new M(),from=new Q(),end=new Q();
 let mode,time=1,duration,arc;
 function rotation(){
   M.setColumn(basis,0,camera.rightWC,basis);
   M.setColumn(basis,1,camera.upWC,basis);
   M.setColumn(basis,2,V.negate(camera.directionWC,dir),basis);
   Q.fromRotationMatrix(basis,end);
 }
 return (scout,dt,reset=false)=>{
   if(reset){mode=undefined;time=1;return}
   if(mode!==undefined&&scout!==mode){
     V.clone(last,start);Q.clone(end,from);
     const d=V.distance(start,camera.positionWC);
     duration=.82+Math.min(1.38,d/85);
     arc=Math.min(85,1.25+d*.13);
     time=0;
   }
   mode=scout;
   if(time<1){
     time=Math.min(1,time+dt/duration);
     const k=time*time*(3-2*time);
     V.lerp(start,camera.positionWC,k,p);
     V.normalize(p,up);
     V.add(p,V.multiplyByScalar(up,4*arc*k*(1-k),up),p);
     rotation();
     M.fromQuaternion(Q.slerp(from,end,k,end),basis);
     V.negate(M.getColumn(basis,2,dir),dir);
     M.getColumn(basis,1,up);
     camera.setView({destination:p,orientation:{direction:dir,up}});
   }
   V.clone(camera.positionWC,last);
   rotation();
 };
}
