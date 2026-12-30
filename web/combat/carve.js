// Object space boxes [centre, dimensions, material, ...]. Cutting a run
// splits it into at most six disjoint runs, including the new end faces.
export function closest(boxes,p,r,woodOnly=false){
  let best=r*r,hit;
  for(const b of boxes){
    if(woodOnly&&b[6])continue;
    const dx=Math.max(0,Math.abs(p[0]-b[0])-b[3]*.5);
    if(dx>r)continue;
    const dy=Math.max(0,Math.abs(p[1]-b[1])-b[4]*.5);
    const dz=Math.max(0,Math.abs(p[2]-b[2])-b[5]*.5);
    const d=dx*dx+dy*dy+dz*dz;
    if(d>best)continue;
    best=d;hit={box:b,at:p.map((x,k)=>Math.min(b[k]+b[k+3]/2,Math.max(b[k]-b[k+3]/2,x)))};
  }
  return hit;
}
export function carve(boxes,cut){
  const keep=[];
  for(const b of boxes){
    const lo=b.slice(0,3).map((v,k)=>v-b[k+3]/2),hi=b.slice(0,3).map((v,k)=>v+b[k+3]/2);
    if(lo.some((l,k)=>l>=cut[k+3]-1e-7||hi[k]<=cut[k]+1e-7)){keep.push(b);continue}
    const part=(k,l,h)=>{
      if(h-l<1e-6)return;
      const a=b.slice();
      for(let j=0;j<3;j++){
        const x=j===k?l:lo[j],y=j===k?h:hi[j];
        a[j]=(x+y)/2;a[j+3]=y-x;
      }
      keep.push(a);
    };
    for(let k=0;k<3;k++){
      part(k,lo[k],cut[k]);part(k,cut[k+3],hi[k]);
      lo[k]=Math.max(lo[k],cut[k]);hi[k]=Math.min(hi[k],cut[k+3]);
    }
  }
  return keep;
}
export function notch(p,scale,weapon,soft=false){
  const cell=Math.min(.09,.072/scale);
  const span=(weapon==='arrow'?(soft?.105:.063):soft?.32:.23)/scale;
  const radii=[span,span,span*(weapon==='arrow'?1:.62)];
  return [...p.map((v,i)=>cell*Math.floor((v-radii[i])/cell)),
    ...p.map((v,i)=>cell*Math.ceil((v+radii[i])/cell))];
}
export function journal(name){
 const key='hd.carve.1.'+name;
 let map=new Map();
 try{map=new Map(JSON.parse(localStorage.getItem(key)||'[]'))}catch{}
 return {get:id=>map.get(id),save(id,value){
   map.delete(id);
   if(value)map.set(id,value);
   if(map.size>768)map.delete(map.keys().next().value);
   try{localStorage.setItem(key,JSON.stringify([...map]))}catch{}
 }};
}
export function localHit(a,q,dx,dy){
  const c=Math.cos(a.angle),s=Math.sin(a.angle);
  return [(dx*c+dy*s)/a.height,(dy*c-dx*s)/a.height,(q.z-a.z)/a.height];
}
export function section(boxes,z){
  let area=0;
  for(const b of boxes)if(b[9]&&Math.abs(b[2]-z)<=b[5]/2)area+=b[3]*b[4];
  return area;
}
export function splitWood(boxes,z){
  const stump=[],trunk=[];
  for(const b of boxes){
    const low=b[2]-b[5]/2,top=b[2]+b[5]/2;
    if(low<z-1e-6){
      const c=b.slice();c[5]=Math.min(z,top)-low;c[2]=low+c[5]/2;stump.push(c);
    }
    if(top>z+1e-6){
      const c=b.slice();c[5]=top-Math.max(z,low);c[2]=top-z-c[5]/2;trunk.push(c);
    }
  }
  return {stump,trunk};
}
