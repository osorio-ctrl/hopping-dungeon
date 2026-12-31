// A root is submitted if any part of its quad could still be on screen.
// 4.5 m covers the largest accent, full bend, push, sway and half-width.
// Reserve another metre of motion before rebuilding the compact buffer.
const margin=5.5;

// A whole patch must cover the last visible root, even at its far corner.
// The outer band is resident before zooming out, with one in four roots.
export function meadowBands(mobile){
  return mobile?[20,42,74,136]:[24,54,98,176];
}
export function patchDetail(d,bands,old){
  const pad=Math.SQRT2*8+5;
  const tier=d<bands[0]+pad+(old?.tier===2?5:0)?2:
    d<bands[1]+pad+(old?.tier>=1?6:0)?1:0;
  const sparse=d>bands[2]+pad+(old?.sparse===1?7:0)?2:1;
  return {tier,sparse};
}
// The worker samples every eighth cell in the outermost band. Identify the
// matching subset of dense patches without changing the shared plant sampler.
export function markPioneers(values,x0,y0,cell){
  for(let i=0;i<values.length;i+=11){
    if(values[i+10]!==0)continue;
    // These roots are already on multiples of four. Allow for Float32
    // rounding on either side of a cell boundary.
    const x=Math.round((values[i]-x0)/(4*cell)),y=Math.round((values[i+1]-y0)/(4*cell));
    if((x&1)===0&&(y&1)===0)values[i+10]=-1;
  }
}
export function visibleRoots(values,player,reach,planes,out,scale=1,slots,bands){
  slots?.fill(-1);
  let count=0;
  outer:for(let i=0;i<values.length;i+=11){
    if(values[i+4]===0&&values[i+3]===0&&values[i+7]===-1)continue;
    const x=values[i],y=values[i+1],z=values[i+2];
    const dx=x-player.x,dy=y-player.y;
    const tier=values[i+10];
    const limit=(bands?bands[2-tier]:tier===2?24*scale:tier===1?48*scale:reach)+1.01;
    if(dx*dx+dy*dy>limit*limit)continue;
    for(let j=0;j<planes.length;j++){
      const p=planes[j];
      if(x*p.x+y*p.y+z*p.z+p.w < -margin)continue outer;
    }
    if(slots)slots[i/11]=count/11;
    for(let j=0;j<11;j++)out[count++]=values[i+j];
  }
  return count;
}

// Bound the signed-distance change of each plane over the whole patch.
// Small turns can reuse the previous selection without missing a blade.
export function reusable(c,player,planes){
  if(!c.selection||Math.hypot(c.px-player.x,c.py-player.y)>1)return false;
  for(let j=0;j<planes.length;j++){
    const a=c.selection[j],b=planes[j];
    if(!a)return false;
    const x=a.x-b.x,y=a.y-b.y,z=a.z-b.z;
    const change=Math.abs(c.x*x+c.y*y+c.mid*z+a.w-b.w);
    if(change+c.bounds.radius*Math.hypot(x,y,z)>1)return false;
  }
  return true;
}
