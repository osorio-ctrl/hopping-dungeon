import {destination} from '../terrain/terrain-stream.js';
import {clamp} from '../world.js';

const ease=x=>{const a=clamp(x,0,1);return a*a*(3-2*a)};
const dry=p=>(p.terrain||p.grippable)&&!p.water&&Number.isFinite(p.height);
const clear=(p,h)=>dry(p)&&!(p.ceiling<h+2.32);
const along=(p,dir,d)=>destination(p.lon,p.lat,dir,d);

// Sample the lip and the platform separately. A handhold needn't be deep
// enough for boots. All distances are metres in the local terrain frame.
function landing(g,sample){
  for(const d of [.14,.34,.55]){
    const p=sample(...along(g,g.dir,d));
    if(!clear(p,g.top)||Math.abs(p.height-g.top)>.22)return false;
  }
  return true;
}
function grips(g,sample){
  for(const sign of [-1,1]){
    const p=sample(...along(g,g.dir+sign*Math.PI/2,.29));
    if(!dry(p)||Math.abs(p.height-g.top)>.13||p.ceiling<g.top+.25)return false;
  }
  return true;
}
// Look a forearm ahead during flight. The grip solve takes over only
// after reaching a real lip. No probes are added to ordinary walking.
export function seekEdge(body,place,floor,dir,sample){
  if(body.releaseTime||body.autoJump||body.vy< -12||!dry(floor))return;
  const d=.58,p=sample(...along(place,dir,d));
  const gap=p.height-floor.height-body.lift;
  if(!dry(p)||gap<1.44||gap>3.25||p.height-floor.height<2.24)return;
  body.reach={gap,d,weight:ease((3.25-gap)/.56)};
}

export function catchEdge(body,place,floor,next,dir,d,sample){
  const gap=next.height-floor.height-body.lift;
  if(!dry(next)||!dry(floor)||body.releaseTime>0||body.autoJump||body.vy< -12||
     body.lift<.12||gap<1.72||gap>2.61||next.height-floor.height<2.24||
     (body.vy>0&&gap<1.85+body.vy**2/30))return false;
  let lo=0,hi=d;
  for(let j=0;j<4;j++){
    const mid=.5*(lo+hi),s=sample(...along(place,dir,mid));
    if(s.height>=next.height-.1)hi=mid;else lo=mid;
  }
  const [lon,lat]=along(place,dir,hi+.055);
  const g={lon,lat,dir,top:next.height,age:0,progress:0,reach:hi+.055,
    gap,initial:gap,offset:0};
  const lip=sample(lon,lat);
  if(!dry(lip)||Math.abs(lip.height-g.top)>.13||!grips(g,sample))return false;
  body.ledge=g;
  body.vy=body.speed=body.grace=body.buffer=0;
  body.action='Fall';body.direction=place.travel=dir;
  return true;
}

export function traverse(body,place,input,dt,sample,floor){
  const g=body.ledge;
  const forward=input.strength*Math.cos(input.direction-g.dir);
  const lip=sample(g.lon,g.lat);
  g.age+=dt;
  const interrupted=input.canGrip===false||!dry(lip)||Math.abs(lip.height-g.top)>.13||
    !grips(g,sample)||input.dodge||forward<-.45;
  if(interrupted||floor.height>=g.top-.15){
    body.ledge=null;body.releaseTime=.48;body.vy=-.45;
    body.lift=Math.max(0,g.top-g.gap-floor.height);
    return false;
  }
  if(input.jump)g.request=true;
  if(g.age>.15&&(g.request||forward>.18||g.progress)){
    if(landing(g,sample)&&!(floor.ceiling<g.top+2.32)){
      g.progress=Math.min(1,g.progress+dt*(.92+.23*(input.mobility??1)));
    }else{
      g.progress=Math.max(0,g.progress-dt*2);g.request=false;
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
    [place.lon,place.lat]=along(g,g.dir,.40);
    body.ledge=null;body.lift=0;body.action='Idle';body.stepOffset=0;
  }
  return true;
}
