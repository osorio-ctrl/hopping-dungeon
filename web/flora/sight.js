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
export function forestCover(trunks,eye,target){
  const [dx,dy]=offset(eye,target),dz=target.z-eye.z;
  const length2=dx*dx+dy*dy;
  let count=0;
  for(const a of trunks){
    if(a.batch.gone.has(a.i)||a.z>Math.max(eye.z,target.z)+.3||
      a.z+a.height*1.5<Math.min(eye.z,target.z)-.3)continue;
    const [x,y]=offset(a,eye);
    const t=Math.min(1,Math.max(0,-(dx*x+dy*y)/Math.max(.00001,length2)));
    if((x+t*dx)**2+(y+t*dy)**2>(a.reach+.22)**2)continue;
    const c=Math.cos(a.angle)/a.height,s=Math.sin(a.angle)/a.height;
    const u=x*c+y*s,v=y*c-x*s,w=(eye.z-a.z)/a.height;
    const du=dx*c+dy*s,dv=dy*c-dx*s,dw=dz/a.height;
    const dry=a.batch.roots[a.i+6]>.5;
    for(const box of a.boxes??a.batch.blocks){
      if(dry&&box[6]||box[6]===2&&a.batch.roots[a.i+5]<.902)continue;
      if(intersects(box,u,v,w,du,dv,dw,.14/a.height)){
        if(++count===2)return true;
        break;
      }
    }
  }
  return false;
}
