import {offset} from '../magic/coordinates.js';

// Test the segment to the body against the surviving boxes in tree space.
// One tree counts at most once, however many branches cross the line.
export function intersects(box,x,y,z,u,v,w,pad){
  let lo=0,hi=1;
  for(let j=0;j<3;j++){
    const q=(j===0?x:j===1?y:z)-box[j],d=j===0?u:j===1?v:w;
    const radius=box[3+j]*.5+pad;
    if(Math.abs(d)<1e-8){if(Math.abs(q)>radius)return false;continue}
    const a=(-radius-q)/d,b=(radius-q)/d;
    lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
    if(lo>hi)return false;
  }
  return true;
}
// Sample the image plane at the depth of the player. Count each covered
// region once, even if several trees overlap along the same sightline.
export function forestCover(trunks,eye,{forward,right,up},active=false){
  const N=9,mask=new Uint8Array(N*N);
  const threshold=Math.ceil(N*N*(active?.30:.42));
  const radius=Math.hypot(...right)+Math.hypot(...up);
  let count=0;
  for(const a of trunks){
    if(a.batch.gone.has(a.i))continue;
    const [x,y]=offset(a,eye),z=eye.z-a.z;
    if(z>Math.max(0,-forward[2])+radius+a.height*1.5||z+Math.max(0,forward[2])+radius<0)continue;
    const t=Math.min(1,Math.max(0,-(forward[0]*x+forward[1]*y)/Math.max(.00001,forward[0]**2+forward[1]**2)));
    if((x+t*forward[0])**2+(y+t*forward[1])**2>(a.reach+radius)**2)continue;
    const c=Math.cos(a.angle)/a.height,s=Math.sin(a.angle)/a.height;
    const u=x*c+y*s,v=y*c-x*s,w=z/a.height,dry=a.batch.roots[a.i+6]>.5;
    const extent=a.reach/a.height;
    for(let k=0;k<mask.length;k++){
      if(mask[k])continue;
      const i=(k%N+.5)*2/N-1,j=(Math.floor(k/N)+.5)*2/N-1;
      const dx=forward[0]+i*right[0]+j*up[0],dy=forward[1]+i*right[1]+j*up[1];
      const du=dx*c+dy*s,dv=dy*c-dx*s,dw=(forward[2]+i*right[2]+j*up[2])/a.height;
      const at=Math.max(0,Math.min(1,-(u*du+v*dv)/Math.max(.000001,du*du+dv*dv)));
      if((u+at*du)**2+(v+at*dv)**2>extent*extent)continue;
      for(const box of a.boxes??a.batch.blocks){
        if(dry&&box[6]||box[6]===2&&a.batch.roots[a.i+5]<.902)continue;
        if(!intersects(box,u,v,w,du,dv,dw,0))continue;
        mask[k]=1;
        if(++count>=threshold)return true;
        break;
      }
    }
  }
  return false;
}

// The ray and the voxel boxes use east/north/up (X/Z/Y on a moving deck).
// Both ends are finite. A projected crown near the player is not a hit.
export function sightLine(eye,body){
  const dx=body.x-eye.x,dy=body.y-eye.y,dz=body.z-eye.z;
  const length2=dx*dx+dy*dy+dz*dz;
  return length2>.0001?{x:eye.x,y:eye.y,z:eye.z,dx,dy,dz,length2}:null;
}

export function blocksSight(ray,boxes,x,y,z,size,yaw,dry=false,light=1){
  if(!ray||!(size>0))return false;
  const X=ray.x-x,Y=ray.y-y,Z=ray.z-z;
  const {dx,dy,dz}=ray;
  const t=Math.min(1,Math.max(0,-(X*dx+Y*dy+Z*dz)/ray.length2));
  if((X+t*dx)**2+(Y+t*dy)**2+(Z+t*dz)**2>4*size*size)return false;
  const c=Math.cos(yaw)/size,s=Math.sin(yaw)/size;
  const u=X*c+Y*s,v=Y*c-X*s,w=Z/size;
  const du=dx*c+dy*s,dv=dy*c-dx*s,dw=dz/size;
  for(const box of boxes){
    if((dry&&box[6])||(box[6]===2&&light<.902))continue;
    if(intersects(box,u,v,w,du,dv,dw,0))return true;
  }
  return false;
}

// Tag only the packed render copy. Never change the collision/harvest data.
// On Earth use the sign of the positive light multiplier. On the deck the
// tree placement sentinel -1 and -1.25 both follow the moving spine.
export function markTrees(ray,boxes,data,count,deck=false){
  let changed=false;
  const stride=deck?6:8;
  for(let i=0;i<count*stride;i+=stride){
    const value=data[i+5],condition=deck?0:data[i+6];
    if(condition<0||condition>1.5)continue;
    const hit=blocksSight(ray,boxes,data[i],data[i+(deck?2:1)],data[i+(deck?1:2)],
      data[i+3],data[i+4],condition>.5,Math.abs(value));
    const next=deck?(hit?-1.25:-1):(hit?-Math.abs(value):Math.abs(value));
    if(value!==next){data[i+5]=next;changed=true}
  }
  return changed;
}
