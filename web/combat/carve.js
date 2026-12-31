import {gameStore} from '../saves.js';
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
    if(cut[6]&&!b[6]){keep.push(b);continue}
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
// The seventh component makes the persisted cut foliage-only. Never
// remove a branch behind a leaf unless the weapon actually reaches it.
export function prune(at,height,weapon){
 const pitch=Math.max(.075,height*.007)/height;
 const r=weapon==='arrow'?Math.max(.19/height,.015):Math.max(.39/height,.028);
 return [...at.map(x=>pitch*Math.floor((x-r)/pitch)),...at.map(x=>pitch*Math.ceil((x+r)/pitch)),1];
}
export function plantContact(boxes,p,r){
 const hit=closest(boxes,p,r);
 return hit?.box[6]?closest(boxes,p,r,true)??hit:hit;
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
 try{map=new Map(JSON.parse(gameStore().getItem(key)||'[]'))}catch{}
 function flush(){
   try{gameStore().setItem(key,JSON.stringify([...map]))}catch{}
 }
 return {get size(){return map.size},keys:()=>map.keys(),flush,get:id=>map.get(id),save(id,value,defer=false){
   map.delete(id);
   if(value)map.set(id,value);
   if(map.size>768)map.delete(map.keys().next().value);
   if(!defer)flush();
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

// Consolidate nearby sword passes in the same horizontal kerf. Measure
// the next bite from the remaining face, even if the bark is already gone.
export function chop(boxes,hit,scale,from,band,original=boxes){
 const at=hit.at;
 const z=Number.isFinite(band)&&Math.abs(at[2]-band)*scale<.46?band:at[2];
 const wood=boxes.filter(b=>b[9]&&Math.abs(b[2]-z)<=b[5]/2);
 if(!wood.length)return;
 const axis=Math.abs(from[0])>Math.abs(from[1])?0:1;
 const side=from[axis]<0?-1:1;
 const across=1-axis;
 const front=Math.max(...wood.map(b=>side*b[axis]+b[axis+3]*.5));
 const centre=wood.reduce((n,b)=>n+b[across],0)/wood.length;
 const span=1.48/scale;
 const reach=Math.max(.025,.32/scale);
 // A remote branch or a separate root cannot sever the trunk.
 if(!original.some(b=>b[9]&&Math.abs(b[2]-z)<=b[5]/2&&[0,1].every(i=>Math.abs(at[i]-b[i])<=b[i+3]/2+.45/scale)))return;
 const cut=[0,0,z-.158/scale,0,0,z+.158/scale];
 cut[axis]=side>0?front-reach:-front-.48/scale;
 cut[axis+3]=side>0?front+.48/scale:-front+reach;
 cut[across]=centre-span;cut[across+3]=centre+span;
 return {cut,z};
}

// Both Earth and the moving dorsal chart cut the same rest-space solids.
// A strike can return a detached crown as well as a surviving stump.
export function cutPlant(boxes,original,hit,height,weapon,from,tree,mark,standing=true){
 const bite=weapon==='sword'&&tree&&mark.stump==null&&standing&&!hit.box[6]&&chop(boxes,hit,height,from,mark.band,original);
 if(bite)mark.band=bite.z;
 const cut=hit.box[6]?prune(hit.at,height,weapon):bite?.cut||notch(hit.at,height,weapon,!tree);
 const rest=carve(boxes,cut);
 mark.cuts.push(cut);
 const z=bite?.z??hit.at[2];
 if(standing&&mark.stump==null&&(bite||hit.box[9])&&section(rest,z)<.24*section(original,z)){
   const {stump,trunk}=splitWood(rest,z);
   mark.stump=z;
   return {rest:stump,trunk,z};
 }
 return {rest};
}
