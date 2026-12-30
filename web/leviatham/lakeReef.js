import {corners,faces} from '../blocks.js';
import {plantReef} from '../anywater/kelp.js';
import {seed} from '../world.js';

// Reuse the ocean's voxel colonies, in metres. One indexed mesh per
// species, attached to the same spine as the terrace that supports it.
const species=[
 ['fan',[1,.38,.19]],['bloom',[.94,.29,.58]],['cups',[.68,.42,1]],
 ['table',[1,.72,.22]],['kelp',[.25,.82,.39]],['ribbon',[.18,.73,.64]]
];
function colony(form,tint){
 const anchor={lon:0,lat:0},v=[],indices=[],points=[];
 const plant={...anchor,root:-12,form,variation:.64,heading:0,phase:.9,palette:0};
 plantReef(v,indices,anchor,[plant],1,64,false,()=>-12);
 for(let i=0;i<v.length;i+=6){
   const light=.88+.38*v[i+5]+.12*v[i+3];
   points.push(v[i],v[i+2]+12,-v[i+1],...tint.map(c=>c*light),9,v[i+3],v[i+4],0,-1);
 }
 return {points:new Float32Array(points),indices:new Uint32Array(indices)};
}
export function lakeReef({x0,z0,n,step},top,base,holes,sites,elevation){
 const rows=species.map(()=>[]);
 for(const i of sites){
   const x=x0+(i%n+.5)*step,z=z0+(Math.floor(i/n)+.5)*step;
   const radius=step*.5;
   if(top[i]>0&&top[i]<946){
     for(let j=0;j<4;j++){
       const k=Math.floor(seed(i,j,26)*species.length);
       const u=x+12*seed(i,j,33)-6,v=z+12*seed(i,j,34)-6,h=elevation(u,v);
       if(h>946)continue;
       const scale=Math.min(.5+.68*seed(i,j,32),(947-h)/(k===4?7:3));
       rows[k].push(u,h,v,scale,seed(i,j,35)*6.28,-1);
     }
   }
   if(!holes[i])continue;
   // Grow out from the exposed vertical faces. Never span the dive shaft.
   for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
     const wall=i+dx+n*dz;
     if(!base[wall])continue;
     const hi=Math.min(946,top[wall]-1),lo=Math.max(base[wall]+1,894);
     for(let y=hi,j=0;y>lo+1;y-=2.8,j++){
       const side=12*seed(i,j,39)-6,k=Math.floor(4*seed(i,j,40));
       rows[k].push(x+dx*radius+dz*side,y-seed(i,j,41),z+dz*radius+dx*side,
         .72+.78*seed(i,j,42),Math.atan2(dx,-dz),-2);
     }
   }
 }
 return species.flatMap(([form,tint],i)=>rows[i].length?[{
   name:'lakeReef',x:7500,reach:1100,until:140,roots:new Float32Array(rows[i]),mesh:colony(form,tint)
 }]:[]);
}

// Terraced basalt outcrops. The central block supports a coral colony.
function outcrop(){
 const points=[],indices=[];
 for(const [x,z,h,w,d] of [[0,0,1.65,2.9,2.5],[-1.4,.35,.93,1.7,1.9],[.7,1.2,.67,1.9,1.7],[1.6,-.6,1.14,1.1,1.65]]){
   const v=corners(x,z,(h-.38)/2,w,d,h+.38);
   for(const [i,face] of faces.entries()){
     const t=(i===1?.88:.46+.05*i)*(.84+h*.1),start=points.length/11;
     for(const j of face)points.push(v[j][0],v[j][2],v[j][1],.19*t,.25*t,.31*t,9,0,0,0,-1);
     for(const j of [0,1,2,0,2,3])indices.push(start+j);
   }
 }
 return {points:new Float32Array(points),indices:new Uint32Array(indices)};
}

// Pick upper faces directly from the unbent anatomy. Skip joints with
// independent motion and use the same per-vertex spine interpolation.
export function anatomyReef(model){
 const tops=new Map();
 for(const {layer,values:v} of model.batches){
   if(layer<2||layer>5)continue;
   for(let i=0;i<v.length;i+=18){
     const x=v[i],y=v[i+1]+v[i+7]*.5,z=v[i+2];
     if(x<3300||x>10100||v[i+16]!==-1||v[i+17]||v[i+4]||v[i+10]||v[i+3]<12||v[i+11]<12)continue;
     const key=layer+'/'+Math.floor(x/52)+'/'+Math.floor(z/52);
     if(!tops.has(key)||tops.get(key).y<y)tops.set(key,{x,y,z,layer,w:v[i+3],d:v[i+11]});
   }
 }
 const rocks=[],rows=[[],[],[],[]];
 for(const {x,y,z,w,d,layer} of tops.values()){
   const angle=seed(x,z,75)*6.28;
   const scale=Math.min(w/6,d/6,1.35+seed(x,z,73)*2.3);
   const u=x+(seed(x,z,79)-.5)*w*.54,v=z+(seed(x,z,74)-.5)*d*.66;
   rocks.push(u,y,v,scale,angle,-1);
   rows[Math.floor(seed(x,layer,77)*4)].push(u,y+1.64*scale,v,scale,angle,-1);
 }
 return [rocks,...rows].flatMap((roots,i)=>roots.length?[{
   name:'lakeReef',internal:true,rock:i===0,x:6700,reach:3600,until:140,
   roots:new Float32Array(roots),mesh:i?colony(...species[i-1]):outcrop()
 }]:[]);
}

export function nearReef(p,q,out){
 const a=p.roots;
 let n=0;
 for(let i=0;i<a.length;i+=6){
   if((a[i]-q.x)**2+(a[i+1]-q.y)**2+(a[i+2]-q.z)**2>92**2)continue;
   for(let j=0;j<6;j++)out[n++]=a[i+j];
 }
 return n/6;
}
