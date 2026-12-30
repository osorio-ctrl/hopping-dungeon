import {offset,point} from '../magic/coordinates.js';
import {clamp} from '../world.js';

// A severed trunk is a rigid segment with two equal endpoint masses.
// Integrate locally in metres, never in degrees or Earth-centred coordinates.
export function timber(root,angle,velocity=[],standing=true){
  const r=root.radius,length=Math.max(2*r,root.height*.78);
  const heading=Math.hypot(velocity[0],velocity[1])>.1?Math.atan2(velocity[1],velocity[0]):angle;
  const x=Math.cos(heading),y=Math.sin(heading),z=root.z;
  const a=[0,0,z],b=standing?[0,0,z+length]:[length*x,length*y,z];
  const speed=clamp(.7+Math.hypot(velocity[0]||0,velocity[1]||0)*.085,1,3);
  return {lon:root.lon,lat:root.lat,a,b,r,length,heading,angle,spin:0,roll:0,
    va:[0,0,0],vb:[x*speed,y*speed,0],age:0,still:0,grounded:false,
    mass:Math.PI*r*r*length*510,hp:Math.max(2,Math.ceil(r*5))};
}

export function nearestWood(log,q){
  const [x,y]=offset(log,q),{a,b,length}=log;
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2];
  const f=clamp(((x-a[0])*u+(y-a[1])*v+((q.z??a[2])-a[2])*w)/(length*length),0,1);
  const dx=x-a[0]-f*u,dy=y-a[1]-f*v,z=a[2]+f*w;
  return {f,dx,dy,z,d:Math.hypot(dx,dy,(q.z??z)-z)};
}
export function kickWood(log,f,v){
  const k=Math.min(.6,180/Math.max(1,log.mass));
  for(let i=0;i<3;i++){
    const a=clamp((v[i]||0)*k,-4,4);
    log.va[i]+=(1-f)*a;log.vb[i]+=f*a;
  }
  log.still=0;
}
function constrain(a,b,length){
  const d=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  const t=.5*(1-length/Math.max(.00001,d));
  for(let i=0;i<3;i++){
    const correction=(b[i]-a[i])*t;
    a[i]+=correction;b[i]-=correction;
  }
}
// Two compliant canopy volumes extracted once from the rendered leaves.
// Contact impulses act on the trunk, with the same lever arm as the foliage.
export function attachCanopy(log,blocks,height){
  const lobes=[];
  for(const upper of [false,true]){
    const leaves=blocks.filter(b=>b[6]===1&&(b[2]>.78)===upper);
    if(!leaves.length)continue;
    let radius=0,z=0,weight=0;
    for(const [x,y,h,w,d,l] of leaves){
      const volume=w*d*l;
      z+=h*volume;weight+=volume;
      radius=Math.max(radius,Math.hypot(x,y)+.48*Math.max(w,d));
    }
    if(weight>0)lobes.push({f:clamp(z*height/(weight*log.length),.35,1.35),radius:radius*height*.85});
  }
  if(lobes.length)log.crown={lobes,compression:0};
}

// Contact only absorbs downward velocity. No spring, static support or
// restitution: the bark still has to land on the terrain.
function cushion(log,ground,h,horizontal){
  const {a,b,va,vb,crown,length}=log;
  const spread=clamp(horizontal/length,0,1);
  let pressure=0;
  for(const lobe of crown.lobes){
    const {f,radius}=lobe,u=1-f;
    if(lobe.spent||radius<=0)continue;
    const x=u*a[0]+f*b[0],y=u*a[1]+f*b[1];
    const depth=ground(x,y)+radius*spread-(u*a[2]+f*b[2]);
    if(!(depth>0))continue;
    const speed=u*va[2]+f*vb[2];
    if(speed>=0)continue;
    const ratio=clamp(depth/radius,0,1);
    pressure=Math.max(pressure,ratio);
    const loss=Math.min(-speed*.09,h*10,(lobe.budget??=.65));
    lobe.budget-=loss;
    const impulse=loss/(u*u+f*f);
    va[2]+=u*impulse;vb[2]+=f*impulse;
    if(lobe.budget<.001||ratio>.58)lobe.spent=true;
  }
  crown.compression=Math.max(pressure,crown.compression*Math.exp(-10*h));
}

// Project the local voxel boxes using the exact roll, fall and instance
// rotation used for drawing. Only fragile material can shatter here.
export function crushLeaves(log,ground,emit){
  const {basis:m,height,angle,a}=log;
  const c=Math.cos(angle),s=Math.sin(angle);
  const upX=m[2]*c+m[5]*s,upY=m[5]*c-m[2]*s;
  const cache=new Map(),keep=[];
  let lost=0;
  for(const box of log.boxes){
    if(!box[6]){keep.push(box);continue}
    const x=(c*box[0]-s*box[1])*height,y=(s*box[0]+c*box[1])*height,z=box[2]*height;
    const east=a[0]+x*m[0]+y*m[3]+z*m[6],north=a[1]+x*m[1]+y*m[4]+z*m[7];
    const h=a[2]+x*m[2]+y*m[5]+z*m[8];
    const bottom=h-.5*height*(Math.abs(upX)*box[3]+Math.abs(upY)*box[4]+Math.abs(m[8])*box[5]);
    const key=Math.round(east)*65536+Math.round(north);
    if(!cache.has(key))cache.set(key,ground(east,north));
    const bed=cache.get(key);
    // The collision breaks a thin layer above the contact patch too.
    const shock=log.grounded?Math.min(.8,(log.impactSpeed||0)*.044):.04;
    if(!(bottom<=bed+shock)){keep.push(box);continue}
    if(lost++<12)emit?.(east,north,Math.max(bed+.1,h),box);
  }
  if(lost){
    log.boxes=keep;log.shattered=(log.shattered||0)+lost;
    if(!keep.some(b=>b[6]))delete log.crown;
  }
  return lost;
}

export function advanceWood(log,dt,ground){
  if(dt<=0||log.still>.65)return false;
  const {a,b,va,vb,r,length}=log;
  const n=Math.ceil(Math.min(dt,.1)*75),t=Math.min(dt,.1)/n;
  let landed=false;
  for(let j=0;j<n;j++){
    log.age+=t;
    va[2]-=9.81*t;vb[2]-=9.81*t;
    for(let i=0;i<3;i++){a[i]+=t*va[i];b[i]+=t*vb[i];}
    constrain(a,b,length);
    // Project velocity separately from penetration. A change of voxel
    // height is a position correction, never a launch impulse of dz/dt.
    const radial=((vb[0]-va[0])*(b[0]-a[0])+(vb[1]-va[1])*(b[1]-a[1])+
      (vb[2]-va[2])*(b[2]-a[2]))/(2*length*length);
    for(let i=0;i<3;i++){
      const impulse=radial*(b[i]-a[i]);
      va[i]+=impulse;vb[i]-=impulse;
    }
    const horizontal=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const sideX=horizontal>.001?(a[1]-b[1])/horizontal:0;
    const sideY=horizontal>.001?(b[0]-a[0])/horizontal:1;
    // A vertical cut rests at the stump. Its side takes over as it tips.
    const clearance=r*horizontal/length;
    if(log.crown)cushion(log,ground,t,horizontal);
    let contact=false,tip=false;
    for(let i=0;i<=6;i++){
      const f=i/6,h=1-f,x=h*a[0]+f*b[0],y=h*a[1]+f*b[1];
      const bed=ground(x,y);
      const depth=bed+clearance-(h*a[2]+f*b[2]);
      if(!Number.isFinite(depth)||depth<0)continue;
      const k=depth/(h*h+f*f);
      a[2]+=k*h;b[2]+=k*f;
      const stop=Math.max(0,-(h*va[2]+f*vb[2]))/(h*h+f*f);
      if(i>=3&&!log.grounded)log.impactSpeed=Math.max(log.impactSpeed||0,stop*(h*h+f*f));
      va[2]+=stop*h;vb[2]+=stop*f;
      contact=true;
      if(i>=3)tip=true;
    }
    constrain(a,b,length);
    if(tip&&!log.grounded){log.grounded=true;landed=true;}
    if(contact){
      if(!log.grounded){
        va[0]*=.12;va[1]*=.12;
      }else{
        // Roll across the axis. Use samples on either side of the log to
        // detect downhill acceleration on a stepped surface.
        const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,d=Math.max(.55,r*1.3);
        const slope=(ground(x-sideX*d,y-sideY*d)-ground(x+sideX*d,y+sideY*d))/(2*d);
        const accel=Number.isFinite(slope)?6.54*clamp(slope,-1,1):0;
        for(const v of [va,vb]){
          const speed=sideX*v[0]+sideY*v[1];
          const roll=speed+accel*t;
          const damped=Math.sign(roll)*Math.max(0,Math.abs(roll)-.48*t)*Math.exp(-.35*t);
          const slide=Math.exp(-4.7*t);
          v[0]=(v[0]-speed*sideX)*slide+damped*sideX;
          v[1]=(v[1]-speed*sideY)*slide+damped*sideY;
          if(v[2]>0)v[2]*=.66;
        }
        log.spin=-.5*((va[0]+vb[0])*sideX+(va[1]+vb[1])*sideY)/r;
      }
    }
    log.roll+=log.spin*t;
    log.still=contact&&log.grounded&&Math.hypot(...va,...vb)<.12?log.still+t:0;
  }
  return landed;
}

// The original tree's local Z follows the trunk. Rotate the bark around
// that axis without rotating the Earth or rebuilding any vertex buffers.
export function trunkFrame(C,log,frame,out){
  const V=C.Cartesian3,M=C.Matrix4,{a,b,heading,roll}=log;
  const up=V.normalize(new V(b[0]-a[0],b[1]-a[1],b[2]-a[2]),new V());
  const side=new V(-Math.sin(heading),Math.cos(heading),0);
  const x=V.normalize(V.cross(side,up,new V()),new V()),y=V.cross(up,x,new V());
  const rot=C.Matrix3.fromRotationZ(roll-heading);
  const basis=new C.Matrix3(x.x,y.x,up.x,x.y,y.y,up.y,x.z,y.z,up.z);
  C.Matrix3.multiply(basis,rot,rot);
  log.basis=rot;
  M.fromRotationTranslation(rot,new V(...a),out);
  return M.multiplyTransformation(frame,out,out);
}

export function sampleWood(log,ground){
  return (x,y)=>{
    const p=point(log,x,y);
    return ground(p.lon,p.lat);
  };
}
