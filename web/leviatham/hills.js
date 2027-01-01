// All rings start on survey boundaries. Only load the new strip as the
// viewpoint crosses a tile. Each LOD samples the same physical height field.
export const rings=[[0,.5,64],[64,1,144],[144,2,288],[288,4,640]];
export const reach=rings.at(-1)[2];
const {abs,min,max,floor}=Math, sides=[[1,0],[-1,0],[0,1],[0,-1]];
export function hills(chart,layers,hash,shade){
 let tiles=new Map();
 const index=(x,z)=>floor(x/16)*1000+floor(z/16);
 function load(x,z,step,rim){
   if(chart.land&&!chart.land(x+8,z+8))return {step,rim};
   const c=chart.pigment(x+8,z+8),n=16/step;
   if(!chart.vault&&!chart.elevation(x+8,z+8)&&
      ![[.25,.25],[15.75,.25],[.25,15.75],[15.75,15.75]].some(([a,b])=>chart.elevation(x+a,z+b)))return {step,rim};
   // Match the original outer wall exactly. A submerged opening may
   // still carry a pigment from the survey, but has no solid tread.
   const cap=rim&&!chart.vault?chart.elevation(x+8,z+8):0;
   const data=new Float32Array(n*n*6),h=new Float32Array((n+2)**2);
   const stride=n+2;
   for(let k=-1;k<=n;k++)for(let j=-1;j<=n;j++)
   {
     const a=x+(j+.5)*step,b=z+(k+.5)*step;
     h[(k+1)*stride+j+1]=chart.land&&!chart.land(a,b)?0:chart.elevation(a,b);
   }
   for(let k=0;k<n;k++)for(let j=0;j<n;j++){
     const a=x+(j+.5)*step,b=z+(k+.5)*step,i=(k+1)*stride+j+1;
     // A hole is not a 0m terrace. Do not span a gap to a different storey.
     const y=cap||h[i];
     const low=min(h[i-1]||y,h[i+1]||y,h[i-stride]||y,h[i+stride]||y);
     const p=(k*n+j)*6;
     data[p]=a;data[p+1]=y;data[p+2]=b;
     if(!y){data[p+3]=0;continue}
     const gap=!h[i-1]||!h[i+1]||!h[i-stride]||!h[i+stride];
     const base=gap?(chart.land?y-18:chart.sample(a,b).base):undefined;
     data[p+3]=max(.26,y-low+.08,Number.isFinite(base)?y-base:0);
     const tile=chart.town?.paving?.(a,b,y)||0;
     data[p+4]=shade(c,155+hash(a*2,b*2,75)*42);
     data[p+5]=-1-tile;
   }
   return {step,n,data,rim};
 }
 function height(x,z){
   const tx=floor(x/16),tz=floor(z/16),tile=tiles.get(tx*1000+tz);
   if(!tile)return chart.sample(x,z).height;
   if(!tile.data)return 0;
   const {n,step,data}=tile;
   return data[6*(floor((z-tz*16)/step)*n+floor((x-tx*16)/step))+1];
 }
 function update(cx,cz,wide){
   const next=new Map(),joins=[];
   for(let i=wide?2:0;i<rings.length;i++){
     const [start,step,r]=rings[i],layer=layers[i];
     const inner=wide&&i===2?0:start;
     for(let z=cz-r;z<cz+r;z+=16)for(let x=cx-r;x<cx+r;x+=16){
       const d=max(abs(x+8-cx),abs(z+8-cz));
       if(d<inner)continue;
       const id=index(x,z),prev=tiles.get(id);
       const rim=d===reach-8;
       const tile=prev?.step===step&&prev.rim===rim?prev:load(x,z,step,rim);
       next.set(id,tile);
       if(!tile.data)continue;
       const offset=tile.offset=layer.instances*6;
       layer.roots.set(tile.data,offset);
       if(chart.vault&&step<=1||d===r-8||d===inner+8||d===reach-24)joins.push({layer,offset,tile});
       layer.instances+=tile.n*tile.n;
     }
   }
   tiles=next;
   // Seal each step against all finer neighbours along its four sides.
   // At the outer boundary the neighbour is the original 16 m mesh.
   for(const {layer,offset,tile:{n,step,rim}} of joins){
     const data=layer.roots;
     for(let k=0;k<n;k++)for(let j=0;j<n;j++){
       if(j&&k&&j<n-1&&k<n-1)continue;
       const p=offset+(k*n+j)*6,x=data[p],z=data[p+2],h=data[p+1];
       if(!h)continue;
       for(const [a,b] of sides){
         if(a>0&&j!==n-1||a<0&&j||b>0&&k!==n-1||b<0&&k)continue;
         const u=x+a*(step*.5+.125),v=z+b*(step*.5+.125);
         const adjacent=tiles.get(index(u,v)),s=adjacent?.step??16;
         // Even same-resolution neighbours can have different cached
         // elevations after a change of datum at a tile boundary.
         if(s===step&&adjacent.rim===rim&&!chart.vault)continue;
         for(let t=(min(s,step)-step)/2;t<step/2;t+=s){
           const y=height(u+b*t,v+a*t);
           if(y&&Number.isFinite(y))data[p+3]=max(data[p+3],h-y+.06);
         }
       }
     }
   }
 }
 function excavate(x,z){
   // Only the affected columns and their four neighbours change.
   const layer=layers[0];
   for(let i=floor(2*x)-3;i<=floor(2*x)+3;i++)for(let j=floor(2*z)-3;j<=floor(2*z)+3;j++){
     const a=i*.5+.25,b=j*.5+.25,t=tiles.get(index(a,b));
     if(!t?.data||t.step!==.5)continue;
     const k=6*((j&31)*32+(i&31)),y=chart.elevation(a,b);
     const low=min(chart.elevation(a-.5,b),chart.elevation(a+.5,b),chart.elevation(a,b-.5),chart.elevation(a,b+.5));
     const h=low?max(.26,y-low+.06):max(1,y-chart.sample(a,b).base);
     t.data[k+1]=layer.roots[t.offset+k+1]=y;
     t.data[k+3]=layer.roots[t.offset+k+3]=h;
   }
   layer.revision++;
 }
 return {height,update,excavate,clear:()=>tiles.clear()};
}
