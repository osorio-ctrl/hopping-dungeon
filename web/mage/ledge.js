import {destination} from '../terrain/terrain-stream.js';
import {clamp} from '../world.js';

const ease=x=>{const a=clamp(x,0,1);return a*a*(3-2*a)};
const dry=p=>(p.terrain||p.grippable)&&!p.water&&Number.isFinite(p.height);
const clear=(p,h)=>dry(p)&&!(p.ceiling<h+2.32);
const along=(p,dir,d)=>destination(p.lon,p.lat,dir,d);
const minRise=2.1,armReach=2.61,lipTolerance=.27;

// Sample the lip and the platform separately. A handhold needn't be deep
// enough for boots. All distances are metres in the local terrain frame.
function landing(g,sample){
  for(const d of [0,.14,.40,.55]){
    const [lon,lat]=along(g,g.dir,d);
    for(const side of [-.17,0,.17]){
      const p=sample(...destination(lon,lat,g.dir+Math.PI/2,side));
      if(!clear(p,Math.max(g.top,p.height))||Math.abs(p.height-g.top)>lipTolerance)return false;
    }
  }
  return true;
}
function grips(g,sample){
  for(const sign of [-1,1]){
    const p=sample(...along(g,g.dir+sign*Math.PI/2,.29));
    if(!dry(p)||Math.abs(p.height-g.top)>lipTolerance||p.ceiling<g.top+.25)return false;
  }
  return true;
}
// Look a forearm ahead during flight. The grip takes over at the lip.
export function seekEdge(body,place,floor,dir,sample){
  if(body.releaseTime||body.autoJump||body.vy< -12||!dry(floor))return;
  const d=.58,p=sample(...along(place,dir,d));
  const gap=p.height-floor.height-body.lift;
  if(!dry(p)||gap<1.44||gap>3.25||p.height-floor.height<minRise)return;
  body.reach={gap,d,weight:ease((3.25-gap)/.56)};
}

function edgeAt(place,next,dir,d,gap,sample){
  let lo=0,hi=d;
  for(let j=0;j<4;j++){
    const mid=.5*(lo+hi),s=sample(...along(place,dir,mid));
    if(s.height>=next.height-.1)hi=mid;else lo=mid;
  }
  function anchor(angle,inset=.055){
    const reach=hi*Math.cos(angle)+inset;
    const [lon,lat]=along(place,dir+angle,reach);
    const g={lon,lat,dir:dir+angle,top:next.height,age:0,progress:0,reach,
      gap,initial:gap,offset:0};
    const lip=sample(lon,lat);
    if(dry(lip)&&Math.abs(lip.height-g.top)<=lipTolerance&&grips(g,sample))return g;
  }
  const straight=anchor(0);
  if(straight)return straight;
  // On oblique approaches estimate the wall normal from the two palm
  // lanes. Never rotate onto a different platform around a corner.
  function edgeDistance(side){
    const [x,y]=along(place,dir+Math.PI/2,side);
    let a=hi-.46,b=hi+.46;
    const onTop=d=>sample(...destination(x,y,dir,d)).height>=next.height-.1;
    if(onTop(a)||!onTop(b))return NaN;
    for(let i=0;i<6;i++){
      const m=(a+b)/2;
      if(onTop(m))b=m;else a=m;
    }
    return b;
  }
  const angle=Math.atan2(edgeDistance(-.29)-edgeDistance(.29),.58);
  if(Number.isFinite(angle)&&Math.abs(angle)>.05){
    const aligned=anchor(angle);
    if(aligned)return aligned;
  }
  // A diagonal voxel seam can put one palm just outside the first tread.
  // Move both hands inward by at most a palm, never beyond arm's reach.
  if(hi<.36)return anchor(0,.19);
}
function hold(body,place,g){
  body.ledge=g;
  body.vy=body.speed=body.grace=body.buffer=0;
  body.action='Fall';body.direction=place.travel=g.dir;
  return true;
}

// A short wall can be gripped directly. On taller ones, jump just high
// enough for the palms to reach, then let the airborne solver take over.
export function approachEdge(body,place,floor,next,dir,d,sample,apex){
  const rise=next.height-floor.height;
  if(!dry(next)||!dry(floor)||body.releaseTime||body.onBed||rise<minRise||
     rise>apex+armReach-.04||floor.ceiling<next.height+2.32)return false;
  const g=edgeAt(place,next,dir,d,rise,sample);
  if(!g||!landing(g,sample))return false;
  if(rise<=armReach)return hold(body,place,g);
  body.vy=Math.sqrt(30*Math.min(apex,rise-2.14));
  body.buffer=body.grace=0;
  body.direction=place.travel=g.dir;
  return true;
}
export function catchEdge(body,place,floor,next,dir,d,sample){
  const gap=next.height-floor.height-body.lift;
  if(!dry(next)||!dry(floor)||body.releaseTime>0||body.autoJump||body.vy< -12||
     body.lift<.12||gap<1.72||gap>armReach||next.height-floor.height<minRise||
     (body.vy>0&&gap<=body.vy**2/30+.08))return false;
  const g=edgeAt(place,next,dir,d,gap,sample);
  return !!g&&hold(body,place,g);
}

export function traverse(body,place,input,dt,sample,floor){
  const g=body.ledge;
  const lip=sample(g.lon,g.lat);
  g.age+=dt;
  const interrupted=input.canGrip===false||!dry(lip)||Math.abs(lip.height-g.top)>lipTolerance||
    !grips(g,sample)||input.dodge;
  if(interrupted||floor.height>=g.top-.15){
    body.ledge=null;body.releaseTime=.48;body.vy=-.45;
    body.lift=Math.max(0,g.top-g.gap-floor.height);
    return false;
  }
  if(g.age>.15){
    if(landing(g,sample)&&!(floor.ceiling<g.top+2.32)){
      g.progress=Math.min(1,g.progress+dt*(.92+.23*(input.mobility??1)));
    }else{
      g.progress=Math.max(0,g.progress-dt*2);
    }
  }
  const t=g.progress;
  // Straight arms -> pull chest above edge -> push down through palms ->
  // shift weight over the planted foot. Clearance varies with the lip.
  const hang=Math.min(2.63,g.top-floor.height-.04);
  g.gap=g.initial+(hang-g.initial)*ease(g.age/.18)
    -(hang-1.75)*ease(t/.45)-.83*ease((t-.34)/.37)-.92*ease((t-.63)/.37);
  const back=.43*ease(g.age/.18)+g.reach*(1-ease(g.age/.18));
  g.offset=g.reach-back+.12*ease(t/.43)+.71*ease((t-.48)/.52);
  body.lift=Math.max(0,g.top-g.gap-floor.height);
  body.direction=place.travel=g.dir;body.action='Fall';body.speed=body.vy=0;
  if(t>=1){
    const at=along(g,g.dir,.40);
    // At a cave mouth the inflated capsule touches the lip before the
    // hands are over the slab. Resolve the actual landing, not the grip.
    if(sample(...at).roof)place.walkZ=g.top;
    [place.lon,place.lat]=at;
    body.ledge=null;body.lift=0;body.action='Idle';body.stepOffset=0;
  }
  return true;
}
