// Layout shared with voxelRuns. Project the wall's exact impact rectangle
// onto the local run axes. Slabs and unrelated furniture are untouched.
export function carveRuns(data,m,level){
 const holes=[];
 for(const f of m.floors){
  if(level!=null&&level!==f.k)continue;
  if(level!=null&&f.scene.openings)holes.push(...f.scene.openings);
  for(const h of f.scene.scars||[]){
   if(level==null&&!h.skin)continue;
   holes.push({...h,y:h.y+(level==null?f.base:0)});
  }
 }
 if(!holes.length)return data;
 const out=[];
 function split(a,n){
  for(;n<holes.length;n++){
   const b=holes[n],u=a[0]-b.x,v=a[2]-b.z;
   if(Math.abs(u*b.s-v*b.c)>a[5]*.5+.43||Math.abs(a[9]*b.c+a[10]*b.s)<.995)continue;
   const along=-u*a[9]-v*a[10];
   const l=Math.max(-a[3]/2,along-b.w/2),r=Math.min(a[3]/2,along+b.w/2);
   const lo=Math.max(-a[4]/2,b.y-a[1]),hi=Math.min(a[4]/2,b.y+b.h-a[1]);
   if(r<=l||hi<=lo)continue;
   const keep=(i,j,k,t)=>{
    if(j-i<.015||t-k<.015)return;
    const p=a.slice(),dx=(i+j)*.5,dy=(k+t)*.5;
    p[0]+=a[9]*dx;p[2]+=a[10]*dx;p[1]+=dy;
    p[3]=j-i;p[4]=t-k;p[13]+=dx;p[14]+=dy;
    split(p,n+1);
   };
   keep(-a[3]/2,l,-a[4]/2,a[4]/2);keep(r,a[3]/2,-a[4]/2,a[4]/2);
   keep(l,r,-a[4]/2,lo);keep(l,r,hi,a[4]/2);
   return;
  }
  for(let i=0;i<16;i++)out.push(a[i]);
 }
 for(let i=0;i<data.length;i+=16){
  if(data[i+12])split(data.subarray(i,i+16),0);
  else for(let k=0;k<16;k++)out.push(data[i+k]);
 }
 return Float32Array.from(out);
}
