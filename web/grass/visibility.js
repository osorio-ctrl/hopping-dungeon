import {spring} from '../magic/walls.js';
// A root is submitted if any part of its quad could still be on screen.
// 4.5 m covers the largest accent, full bend, push, sway and half-width.
// Reserve another metre of motion before rebuilding the compact buffer.
const margin=5.5;
export function visibleRoots(values,player,reach,planes,out,scale=1,portals=[]){
  let count=0;
  outer:for(let i=0;i<values.length;i+=11){
    const x=values[i],y=values[i+1],z=values[i+2];
    const dx=x-player.x,dy=y-player.y;
    const limit=(values[i+10]===2?24*scale:values[i+10]===1?48*scale:reach)+1.01;
    if(dx*dx+dy*dy>limit*limit)continue;
    for(let j=0;j<planes.length;j++){
      const p=planes[j];
      if(x*p.x+y*p.y+z*p.z+p.w < -margin)continue outer;
    }
    for(let j=0;j<portals.length;j++){
      const e=portals[j],u=(x-e.x)*e.s+(y-e.y)*e.c,v=(x-e.x)*e.c-(y-e.y)*e.s;
      if(u<0||u>e.length||Math.abs(v)>e.r||z<=e.z)continue;
      if(z<e.z+spring+Math.sqrt(e.r*e.r-v*v))continue outer;
    }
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
