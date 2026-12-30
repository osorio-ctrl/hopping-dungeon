// A single continuous bed for both cameras. Reuse the survey outside the former city.
import {download,readChart,ground} from './chart.js';
import {banks} from './riverBanks.js';
import {grid} from './landscape.js';
import {fountain,thames} from './water.js';

const {min,max,abs,sin,cos,hypot}=Math;
function smooth(x){
 const t=max(0,min(1,x));
 return t*t*(3-2*t);
}
function uplift(p,i){
 const x=p[i],z=p[i+2];
 const blend=smooth(min(x-2970,5630-x,1350-abs(z))/126);
 if(!blend)return;
 const u=max(0,min(130,(x-3000)/20)),j=min(129,Math.floor(u));
 const bank=k=>banks[j][k]+(banks[j+1][k]-banks[j][k])*(u-j);
 const d=max(bank(0)-z,z-bank(1));
 const a=x+45*sin(z/194),b=z+58*cos(x/303);
 const rock=.46+.23*sin(a/211+b/186)+.16*cos(a/139-b/171)+.09*sin(a/71+b/83)+.06*cos(a/46-b/33);
 const ridge=smooth(d/630)*(112+306*rock);
 const height=1110+min(0,max(-24,d*.38))+smooth(d/115)*18+ridge;
 p[i+1]+=(height-p[i+1])*blend;
 const t=smooth((ridge-85)/217),v=.78+.28*rock;
 const rgb=d<-10?[.24,.28,.26]:[.32+.21*t,.39+.12*t,.24+.24*t];
 for(let k=0;k<3;k++)p[i+3+k]+=(v*rgb[k]-p[i+3+k])*blend;
}
// Long triangles in the flat survey can span the entire river. Share the
// midpoint of each split across neighbours so the stitched banks stay watertight.
function restoreBed(mesh){
 const points=Array.from(mesh.points),idx=[],cache=new Map();
 const edge=(a,b)=>{
   const x=points[a],z=points[a+2],u=points[b],v=points[b+2];
   return max(x,u)<2970||min(x,u)>5630||max(z,v)<-1350||min(z,v)>1350?0:hypot(x-u,z-v);
 };
 function face(a,b,c){
   const ab=edge(a,b),bc=edge(b,c),ca=edge(c,a);
   if(max(ab,bc,ca)<=39){idx.push(a/11,b/11,c/11);return}
   if(bc>ab&&bc>=ca)[a,b,c]=[b,c,a];
   else if(ca>ab&&ca>bc)[a,b,c]=[c,a,b];
   const id=min(a,b)*1e7+max(a,b);
   let m=cache.get(id);
   if(m===undefined){
     m=points.length;cache.set(id,m);
     for(let k=0;k<11;k++)points.push((points[a+k]+points[b+k])*.5);
   }
   face(a,m,c);face(m,b,c);
 }
 const ids=mesh.indices;
 for(let i=0;i<ids.length;i+=3)face(ids[i]*11,ids[i+1]*11,ids[i+2]*11);
 for(let i=0;i<points.length;i+=11)uplift(points,i);
 mesh.points=new Float32Array(points);
 mesh.indices=new Uint32Array(idx);
}
export async function loadDorsal(read=download){
 const {parts}=await readChart('leviatham/valley.bin',false,read);
 const valley=parts.find(p=>p.name.startsWith('Valle')).mesh;
 restoreBed(valley);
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
