// Keep both door elevations while spreading abrupt source jumps over
// adjacent treads. The transit graph retains its exact XYZ control points.
export function streetGrade(path){
 const d=[0],last=path.length-1;
 for(let i=1;i<=last;i++)d.push(d[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][2]-path[i-1][2]));
 const h=path.map(p=>p[1]);
 const limit=Math.max(.7,Math.abs(h[last]-h[0])/(d[last]||1));
 for(let i=1;i<last;i++){
   const rise=limit*(d[i]-d[i-1]),end=limit*(d[last]-d[i]);
   h[i]=Math.min(h[i-1]+rise,h[last]+end,Math.max(h[i-1]-rise,h[last]-end,h[i]));
 }
 return h;
}
// Horizontal distance to the closed segment. The end caps join corners
// and the widest street wins where two pavements share a junction.
const {min,max,abs,hypot}=Math;
export function offset(t,x,z){
 return min(1,max(0,((x-t.x)*t.dx+(z-t.z)*t.dz)/(t.len*t.len||1)));
}
export function verge(t,x,z,u=offset(t,x,z)){
 return hypot(x-t.x-u*t.dx,z-t.z-u*t.dz)-t.width*.5;
}
export function boundary(poly,x,z){
 let best=Infinity;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [a,b]=poly[j],dx=poly[i][0]-a,dz=poly[i][1]-b;
  const u=min(1,max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
  best=min(best,(x-a-u*dx)**2+(z-b-u*dz)**2);
 }
 return Math.sqrt(best);
}
// Never use routing guides, elevator shafts or the axis of a structure
// as another deck. Return a band on the supporting terrain only.
export function pavement(paths,x,z,y,margin=0){
 if(!paths||!Number.isFinite(y))return;
 let best,sum=0,weight=0;
 for(const t of paths){
  if(t.kind||t.vertical||t.guide||!t.street&&abs(t.dy)>1.4*t.len)continue;
  const u=offset(t,x,z),h=(t.tread??t.y)+u*(t.rise??t.dy);
  if(abs(y-h)>(t.street?22:t.walk&&!t.approach?3:8))continue;
  const d=verge(t,x,z,u);
  if(d>margin)continue;
  if(t.street&&d<0){
    const w=d*d;
    sum+=w*h;weight+=w;
  }
  if(best&&d>=best.d)continue;
  best={d,h,street:t.street};
 }
 if(weight&&best)best.h=sum/weight;
 return best;
}
export function feather(h,grade,d,width){
 const f=max(0,min(1,d/width));
 return grade+(h-grade)*f*f*(3-2*f);
}
// Adjacent spans share the exact cross section, including on bends.
export function sections(path,w){
 return path.map(([x,y,z],i)=>{
  const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)];
  const dx=b[0]-a[0],dz=b[2]-a[2],scale=w*.5/(hypot(dx,dz)||1);
  return [[x-dz*scale,y,z+dx*scale],[x+dz*scale,y,z-dx*scale]];
 });
}
