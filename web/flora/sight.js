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
