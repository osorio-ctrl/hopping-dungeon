import {faces} from './grip.js';

// Broad-phase bounds only reject candidates. Intersect the two triangles
// of each rendered face so tilted ears, paws and wings have no phantom lid.
export function column(box,x,y){
  if(x<box.left||x>box.right||y<box.back||y>box.front)return;
  if(!box.vertices)return box;
  let lo=Infinity,hi=-Infinity,ref;
  for(const tri of faces){
    const a=box.vertices[tri[0]],b=box.vertices[tri[1]],c=box.vertices[tri[2]];
    const dx=b[0]-a[0],dy=b[2]-a[2],ex=c[0]-a[0],ey=c[2]-a[2];
    const det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-8)continue;
    const u=((x-a[0])*ey-(y-a[2])*ex)/det;
    if(u< -1e-6||u>1.000001)continue;
    const v=((y-a[2])*dx-(x-a[0])*dy)/det;
    if(v< -1e-6||u+v>1.000001)continue;
    const z=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
    if(z<lo)lo=z;
    if(z>hi){hi=z;ref={j:box.id,tri,u,v,sign:det<0?1:-1}}
  }
  if(ref)return {lo,hi,ref,id:box.id};
}

export function section(box,x,y,r){
  if(x<box.left-r||x>box.right+r||y<box.back-r||y>box.front+r)return;
  return column(box,x,y)??column(box,x-r,y)??column(box,x+r,y)??column(box,x,y-r)??column(box,x,y+r);
}
