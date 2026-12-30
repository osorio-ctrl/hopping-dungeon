import {offset,point} from '../../../web/magic/coordinates.js';
import {traits} from '../../../web/magic/materials.js';
import {clamp} from '../../../web/world.js';

// A tunnel is an oriented, finite arch. Its floor and the original summit
// coexist at the same longitude/latitude. Heights are absolute metres.
export const spring=1.75;
export function archHeight(e,q,margin=0){
  const [x,y]=offset(e,q),s=Math.sin(e.dir),c=Math.cos(e.dir);
  const u=x*s+y*c,v=x*c-y*s;
  if(u<0||u>e.length||Math.abs(v)>e.r-margin)return;
  return e.z+spring+Math.sqrt(Math.max(0,e.r*e.r-v*v));
}
export function passage(cuts,q,top,z,margin=0){
  if(!Number.isFinite(z)||!Number.isFinite(top))return;
  for(const e of cuts){
    if(top<=e.z||z<e.z-.38||z>=e.z+spring+e.r)continue;
    const roof=archHeight(e,q,margin);
    if(z<roof&&(!margin||e.z+2.32<=roof))return {height:e.z,ceiling:roof>top?Infinity:roof};
  }
}
export function wallMark(q,spell,level,dir,area){
  const {fire,water}=traits(spell);
  const scale=(.6+.2*level)*area;
  const drill=spell.family==='void'||spell.op==='rock'||spell.op==='fist';
  if(drill&&!q.interior){
    const r=clamp(1.75*scale,1.15,3.6);
    // Extend the entrance into free air, so a sloping lip can't seal it.
    const lip=1.5+r;
    return {...point(q,-Math.sin(dir)*lip,-Math.cos(dir)*lip),wall:true,h:0,z:q.base,
      r,length:lip+(6+level*3)*area,dir};
  }
  return {lon:q.lon,lat:q.lat,wall:true,z:q.h,h:0,r:clamp(2.1*scale,.65,5),dir,
    stain:fire?1:spell.family==='ice'?3:water?2:4,burn:fire?1:0,age:0};
}

// Find the first solid face on the horizontal line from the caster. A cap
// inside an older cut is also a face, so another spell extends the bore.
export function traceWall(origin,base,dir,reach,height,cuts){
  if(!Number.isFinite(base))return;
  const z=base+1.48,s=Math.sin(dir),c=Math.cos(dir);
  const at=d=>point(origin,d*s,d*c);
  function ground(d){
    const q=at(d),h=height(q.lon,q.lat);
    return passage(cuts,q,h,z)?.height??h;
  }
  let prev=base;
  for(let i=1;i<=Math.ceil(reach/.35);i++){
    const d=Math.min(reach,i*.35),h=ground(d);
    if(!Number.isFinite(h))return;
    if(prev<z&&h>=z){
      let a=(i-1)*.35,b=d;
      for(let j=0;j<6;j++){
        const m=(a+b)*.5;
        if(ground(m)>=z)b=m;else a=m;
      }
      const slope=(ground(b+.45)-ground(Math.max(0,b-.45)))/.9;
      if(slope>1.15||h-prev>1.1){
        // The approach may dip before the cliff. Cut down to the actual
        // foot of the face rather than leaving a step at the entrance.
        let foot=base,pin=at(0);
        for(let j=.35;j<=3;j+=.35){
          const floor=ground(Math.max(0,b-j));
          if(Number.isFinite(floor)&&floor<foot){foot=floor;pin=at(Math.max(0,b-j))}
        }
        return {...at(b),h:z,base:Math.max(base-1.25,foot),pin,wall:true,distance:b};
      }
      return;
    }
    prev=h;
  }
}
