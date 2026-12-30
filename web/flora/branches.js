import {offset} from '../magic/coordinates.js';
import {touch,displace,relax} from './motion.js';

// Contact the remaining voxel boxes, including partially cut crowns. A tall
// trunk is rigid. Its foliage only yields near the actual point of impact.
export function brushPlant(a,p){
  const size=a.height,[x,y]=offset(p.q,a),r=p.r+p.d;
  if(Math.abs(x)>r+a.reach||Math.abs(y)>r+a.reach||
    p.z-Math.abs(p.dz)>a.z+1.35*size||p.z+p.h+Math.abs(p.dz)<a.z-.1)return;
  const c=Math.cos(a.angle)*size,s=Math.sin(a.angle)*size;
  let best;
  for(const [u,v,z,w,d,h,part] of a.boxes||a.batch.blocks){
    if(a.tree&&!part||part>2||part===2&&a.batch.roots[a.i+5]<.902)continue;
    const bx=u*c-v*s,by=u*s+v*c,bz=z*size;
    const radius=.5*size*Math.max(w,d);
    if(Math.abs(x+bx)>r+radius||Math.abs(y+by)>r+radius)continue;
    const hit=touch(p,p.x+x+bx,p.y+y+by,a.z+bz-h*size*.5,h*size,radius);
    if(!hit||best&&best.w>=hit.w)continue;
    const k=Math.min(.36,size*.37,p.r*1.12);
    // Keep a continuous centre as the limb crosses neighbouring leaf blocks.
    const pressure=Math.min(.31,size*.32,p.r*.99)*hit.w;
    best={...hit,pressure,x:hit.x*k,y:hit.y*k,cx:-x-hit.t*p.dx,cy:-y-hit.t*p.dy,
      cz:Math.max(bz-h*size*.5,Math.min(bz+h*size*.5,p.z-a.z+p.h*.5)),
      reach:Math.max(.72,p.r*2.7+radius*2.35)};
  }
  return best;
}

export function branchMotion(){
  const active=new Map();
  return (paths,nearby,dt)=>{
    for(const p of paths)for(const a of nearby(p.q,p.r+p.d)){
      if(a.batch.gone.has(a.i)||a.batch.roots[a.i+6]>.5)continue;
      const hit=brushPlant(a,p);
      if(hit)displace(active,a.id,hit);
    }
    for(const [id,s] of active){
      if(s.hit){
        const f=s.data?1-Math.exp(-16*dt):1;
        const data=s.data??=new Float32Array(7);
        const {cx,cy,cz,reach}=s.hit;
        data[0]+=(cx-data[0])*f;data[1]+=(cy-data[1])*f;
        data[2]+=(cz-data[2])*f;data[3]+=(reach-data[3])*f;
      }
      s.data[6]+=((s.hit?.pressure||0)-s.data[6])*(1-Math.exp(-(s.hit?15:6)*dt));
      if(!relax(s,dt,22)&&s.data[6]<.002){active.delete(id);continue}
      s.data[4]=s.x;s.data[5]=s.y;
    }
    return active;
  };
}
