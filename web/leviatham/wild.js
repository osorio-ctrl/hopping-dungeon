// A single continuous bed for both cameras. Reuse the survey outside the former city.
import {download,readChart,ground} from './chart.js';
import {banks} from './riverBanks.js';
import {grid} from './landscape.js';
import {fountain,thames} from './water.js';
import {noise} from '../terrain/procedural-terrain.js';
import {earthBed} from './earthBed.js';
import {edgeFade} from '../terrain/regional-height.js';

const {min,max,abs}=Math;
function fitTerrain(p,i,relief){
 const x=p[i],z=p[i+2];
 if(x<=2100||x>=6500||abs(z)>=1680)return;
 const u=max(0,min(130,(x-3000)/20)),j=min(129,Math.floor(u));
 const bank=k=>banks[j][k]+(banks[j+1][k]-banks[j][k])*(u-j);
 const near=max(bank(0)-z,z-bank(1));
 // Use the shortest distance to the bank. A tight bend should not
 // extrude a vertical ridge across the hillside at the same station.
 let d=near;
 if(near>0&&near<700){
   const k=z<bank(0)?0:1;
   let best=near*near;
   for(let t=max(0,j-26);t<=min(129,j+26);t++){
     const a=20*(u-t),b=z-banks[t][k],dz=banks[t+1][k]-banks[t][k];
     const f=max(0,min(1,(20*a+dz*b)/(400+dz*dz)));
     best=min(best,(a-20*f)**2+(b-dz*f)**2);
   }
   d=Math.sqrt(best);
 }
 // Keep the existing tributaries and the perimeter welded to the cliffs.
 // The dry slopes blend farther into the original survey than the channel.
 const dry=edgeFade(d,510);
 const join=edgeFade(min(x-3000,5600-x)+75+dry*730,75+dry*730);
 const rim=edgeFade(min(1680,1420+max(0,x-2500)*.49,1540+max(0,6200-x)*.31)-abs(z),380);
 const weight=join*rim;
 if(!weight)return;
 const h=relief(x,z);
 const height=1110+max(-24,min(0,d*.38))+edgeFade(d,115)*18+
   edgeFade(d,420)*h*470;
 p[i+1]+=(height-p[i+1])*weight;
 // Continue the grass and granite colours of the adjacent survey.
 const grain=.55*noise(x,0,z,43,31947)+.45*noise(x,0,z,19,31947)-.5;
 const rock=edgeFade(height+210*grain-1205,100);
 const shore=edgeFade(d+12,55);
 const tint=[.27,.34,.29],grass=[.55,.66,.32],stone=[.49,.49,.44];
 for(let k=0;k<3;k++){
   const value=grass[k]+(stone[k]-grass[k])*rock;
   const color=tint[k]+(value*(1+.65*grain)-tint[k])*shore;
   p[i+3+k]+=(color-p[i+3+k])*weight;
 }
}
// Cut away the long, narrow city triangles. Keep the surveyed slopes outside
// the cut, sharing each intersection with both the old and new triangles.
function restoreBed(mesh,relief){
 const original=ground(mesh);
 const p=Array.from(mesh.points),ids=mesh.indices,idx=[],cuts=new Map();
 const sides=[[0,2940,1],[2,1340,-1],[0,5660,-1],[2,-1340,1]];
 const border=sides.map(()=>new Set());
 function triangle(a,b,c){
   if((p[b]-p[a])*(p[c+2]-p[a+2])>(p[b+2]-p[a+2])*(p[c]-p[a]))[b,c]=[c,b];
   idx.push(a/11,b/11,c/11);
 }
 function intersection(a,b,k){
   if(a>b)[a,b]=[b,a];
   const key=(a*1e7+b)*4+k;
   if(cuts.has(key))return cuts.get(key);
   const [axis,value]=sides[k],t=(value-p[a+axis])/(p[b+axis]-p[a+axis]);
   const v=p.length;
   for(let i=0;i<11;i++)p.push(p[a+i]+t*(p[b+i]-p[a+i]));
   p[v+axis]=value;
   cuts.set(key,v);
   return v;
 }
 // Split both halves in the same order, including the four corners.
 // Otherwise a border vertex can end in the middle of a neighbouring edge.
 function clip(face,k,inside){
   if(k===4){
     if(!inside){
       for(let j=2;j<face.length;j++)triangle(face[0],face[j-1],face[j]);
     }else{
       for(const a of face)for(let s=0;s<4;s++)if(p[a+sides[s][0]]===sides[s][1])border[s].add(a);
     }
     return;
   }
   const [axis,value,sign]=sides[k];
   let low=Infinity,high=-Infinity;
   for(const a of face){
     const d=(p[a+axis]-value)*sign;
     low=min(low,d);high=max(high,d);
   }
   if(low>=0||high<=0)return clip(face,k+1,inside&&low>=0);
   const outer=[],inner=[];
   let b=face.at(-1),prev=(p[b+axis]-value)*sign;
   for(const a of face){
     const d=(p[a+axis]-value)*sign;
     if(d*prev<0){
       const v=intersection(a,b,k);
       outer.push(v);inner.push(v);
     }
     if(d>=0)inner.push(a);
     if(d<=0)outer.push(a);
     prev=d;b=a;
   }
   clip(outer,k+1,false);clip(inner,k+1,inside);
 }
 for(let i=0;i<ids.length;i+=3)clip([ids[i]*11,ids[i+1]*11,ids[i+2]*11],0,true);
 // Match the original river stations every 20 m. The surrounding strip
 // stitches the regular lattice to the irregular outline without skirts.
 const nx=134,nz=132,offset=p.length;
 const v=(i,j)=>offset+11*(j*(nx+1)+i);
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const a=v(i,j);
   const x=2960+i*20,z=-1320+j*20;
   const y=x<3000||x>5600||abs(z)>1300?original(x,z):1110;
   p.push(x,y,z,...(y<1110?[.27,.34,.29]:[.55,.66,.32]),3,0,1,0,0);
   if(i&&j){
     triangle(a,v(i,j-1),v(i-1,j));triangle(v(i-1,j-1),v(i-1,j),v(i,j-1));
   }
 }
 for(let k=0;k<4;k++){
   const axis=2-sides[k][0];
   const edge=[...border[k]].sort((a,b)=>p[a+axis]-p[b+axis]);
   const row=Array.from({length:(axis?nz:nx)+1},(_,i)=>axis?v(k===0?0:nx,i):v(i,k===1?nz:0));
   let i=0,j=0;
   while(i+1<edge.length||j+1<row.length){
     const a=edge[i],b=row[j];
     if(j+1===row.length||i+1<edge.length&&p[edge[i+1]+axis]<p[row[j+1]+axis])triangle(a,b,edge[++i]);
     else triangle(a,b,row[++j]);
   }
 }
 for(let i=0;i<p.length;i+=11)fitTerrain(p,i,relief);
 mesh.points=new Float32Array(p);
 mesh.indices=new Uint32Array(idx);
}
export async function loadDorsal(read=download){
 const [{parts},relief]=await Promise.all([readChart('leviatham/valley.bin',false,read),earthBed(read)]);
 const valley=parts.find(p=>p.name.startsWith('Valle')).mesh;
 restoreBed(valley,relief);
 const floor=ground(valley);
 const river=grid(130,1,(_,b,i)=>[3000+i*20,1110,banks[i][b],0,0,0,4,0,1,0,0]);
 return g=>{
   for(const {name,x,reach,mesh} of parts){
     if(!/^(Valle|Acantilado|Basamento|Cierre|Islote|Manantial|Lago)/.test(name))continue;
     g.land.surface(name,x,-1,mesh,reach);
   }
   thames(g,river);
   g.group('Fuente del lago',6910);
   fountain({land:g.land,box(){}},6910,918,-120);
   for(const sign of [-1,1]){
     g.land.surface('falls',12350,-1,grid(16,42,(s,t)=>[
       12350+85*t,450-310*t*t,sign*((1+30*s)*(1+.45*t)+275*t),.31,.66,.75,5,s,t,0,0
     ]),80);
   }
   g.layer=0;g.detail=0;
   return {floor,trees:0,city:{pavement:floor},wild:true,source:'Valle del Leviatham'};
 };
}
