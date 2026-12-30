import {ghostLight} from '../fauna/ghostLight.js';
import {silhouette} from './school.js';
import {capture} from '../fauna/contact.js';
import {bindBody} from '../combat/injury.js';
import {wildlifeGrid} from '../combat/volume.js';
import {bytes} from '../assets.js';
import {decode,pose,bones} from '../fauna/rig.js';
import {species} from '../fauna/species.js';
import {wingTips} from '../fauna/wing-wind.js';
import {anatomy} from '../fauna/anatomy.js';

const {cos,sin,min,max,hypot}=Math;
export async function spiritModel(id){
 const s=species[id];let data;
 if(!s.procedural){
   data=await bytes('fauna/models/'+id+'.bin');
   if(new DataView(data).getUint16(0)===0x1f8b)
     data=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 }
 const m=decode(data,s);
 return {grid:wildlifeGrid(s,m),skin:m.levels[1],rig:m.rig,inside:anatomy(s,m),height:m.height};
}
// Common streaming buffers for the two cameras. Points are reserved for water.
function stream(sizeDefault=1){
 let data=new Float32Array(8192),n=0;
 return {clear(){n=0},get data(){return data.subarray(0,n)},
   add(x,y,z,r,g,b,a,size=sizeDefault){
     if(n+8>data.length){const old=data;data=new Float32Array(n*2);data.set(old)}
     data[n++]=x;data[n++]=y;data[n++]=z;data[n++]=r;data[n++]=g;data[n++]=b;data[n++]=a;data[n++]=size;
   }};
}
export function spectral(emit,gpu,wind,onPose){
 const cache=new Map(),layers=[stream(),stream(0),stream()],mat=new Float32Array(12*bones);
 let temp=new Float32Array(0),pending=0;
 function load(id,t){
   let entry=cache.get(id);
   if(!entry&&pending<2){
     entry={};cache.set(id,entry);pending++;
     spiritModel(id).then(m=>entry.model=m).catch(e=>{console.warn('Ánima',id,e);entry.error=true}).finally(()=>pending--);
   }
   if(entry){entry.t=t;return entry.model}
 }
 function clear(t){
   gpu?.clear(t);
   for(const layer of layers)layer.clear();
   if(cache.size>10)for(const [id,e] of cache)if(e.t<t-5)cache.delete(id);
 }
 // Right, forward, up in the caller's coordinate frame.
 function put(a,p,R,F,U,d,t,dt){
   const [x,y,z]=p,L=a.size,wake=layers[2],danger=a.mode==='chase',fade=a.mode==='forming'?min(1,max(0,a.age-1)*1.5):1;
   if(a.mode==='lost')return;
   if(a.drops)for(const drop of a.drops){
     const {x:r,y:f,z:u}=drop;
     wake.add(x+L*(R[0]*r+F[0]*f+U[0]*u),y+L*(R[1]*r+F[1]*f+U[1]*u),z+L*(R[2]*r+F[2]*f+U[2]*u),
       .36,.92,1,a.mode==='burst'?max(0,1-a.age):1-fade,Math.min(20,4+L*42/(d+1)));
   }
   if(a.mode==='burst'||!fade)return;
   if(a.resident&&d>L*115)return;
   function gust(tips,span,center=0){
     const positions=tips.map(([r,f,u])=>p.map((v,i)=>v+span*(r*R[i]+f*F[i]+(u-center)*U[i])));
     wind(a,positions,F,span,fade);
   }
   const m=d<L*82?load(a.kind,t):null;
   if(!m||d>L*70){
     if(!a.resident)silhouette(layers[1],a,p,R,F,U,d,t,fade,wind&&gust);
     return;
   }
   dt*=.53;t*=.53;
   const s=species[a.kind];
   a.turn=sin(a.phase+t*1.27)*.53;a.flowX=sin(t*.67+a.phase)*.39;a.flowY=.47*cos(t*.74);
   a.openMouth=a.biting||danger&&a.cool<.25;a.speed=a.streetSpeed??s.pace??min(4,s.size*1.26);
   a.drift=t;a.afloat=false;a.dry=a.resident;
   if(s.body==='crab')a.legScale=L;
   a.rigSize=L;a.rigZ=a.z-(a.resident?0:m.height*L*.5);
   pose(s,m.rig,a,t,mat,0,dt);
   if(wind&&s.body==='bird')gust(wingTips(m.rig,mat),L,m.height*.5);
   if(emit){
     const palette=mat.slice(0,m.rig.joints.length*12);
     const frame=bindBody(a,m.grid,{lon:a.lon,lat:a.lat,z:a.z},L,c=>{
       const row=i=>palette[i]*c.x+palette[i+1]*c.y+palette[i+2]*c.z+palette[i+3];
       const b=c.joint*12,r=row(b),f=row(b+4),u=row(b+8)-(a.resident?0:m.height*.5);
       return [0,1,2].map(i=>L*(R[i]*r+F[i]*f+U[i]*u));
     },emit);
     capture(a,s,m.rig,frame);
     if(fade>.2)onPose?.(a,frame);
     // Detached voxels still use the exact per-triangle wound mask.
     if(gpu&&!a.summoned&&!a.wound?.holes.size)return gpu.put(m,a,p,R,F,U,d,fade,palette);
   }
   for(const [layer,mesh] of [[0,m.inside],[1,m.skin]]){
     // Below about twenty pixels the internal skeleton is subpixel.
     if(!layer&&emit&&d>32*L)continue;
     const {vertices:v,indices}=mesh,needed=v.length/11*7;
     if(temp.length<needed)temp=new Float32Array(needed);
     for(let i=0,k=0;i<v.length;i+=11,k+=7){
       const j=v[i+8]*12,j2=v[i+9]*12,w=v[i+10];
       for(let n=0;n<3;n++){
         const b=j+4*n,c=j2+4*n;
         const q=mat[b]*v[i]+mat[b+1]*v[i+1]+mat[b+2]*v[i+2]+mat[b+3];
         temp[k+n]=w?q+(mat[c]*v[i]+mat[c+1]*v[i+1]+mat[c+2]*v[i+2]+mat[c+3]-q)*w:q;
       }
       const r=temp[k]*L,f=temp[k+1]*L,u=(temp[k+2]-(a.resident?0:m.height*.5))*L;
       temp[k]=x+R[0]*r+F[0]*f+U[0]*u;temp[k+1]=y+R[1]*r+F[1]*f+U[1]*u;temp[k+2]=z+R[2]*r+F[2]*f+U[2]*u;
       const c=-v[i+6],light=.84+.16*v[i+5]+.08*v[i+3],hit=a.flash>0;
       temp[k+3]=hit?1:layer?(danger?.44:.14)*light:((c>>16)&255)*light/255;
       temp[k+4]=hit?1:layer?.96*light:((c>>8)&255)*light/255;
       temp[k+5]=hit?1:layer?1:(c&255)*light/255;
       temp[k+6]=layer?.33:.99;
     }
     for(let i=0;i<indices.length;i+=3){
       if(a.wound){
         const center=n=>(v[indices[i]*11+n]+v[indices[i+1]*11+n]+v[indices[i+2]*11+n])/3;
         if(a.wound.holes.has(m.grid.key(center(0),center(1),center(2))))continue;
       }
       for(let j=i;j<i+3;j++){
         const k=indices[j]*7;layers[layer].add(temp[k],temp[k+1],temp[k+2],temp[k+3],temp[k+4],temp[k+5],temp[k+6]*fade);
       }
     }
   }
 }
 return {layers,clear,put};
}
export const spectralIn=`
in vec3 motePosition;
in vec4 moteColor;
in float moteSize;
out vec4 tint;
out float dotSize;
out vec3 eyeVector;
`;
export const spectralOut=`
in vec4 tint;
in float dotSize;
in vec3 eyeVector;
uniform float ghostPhase,ghostDive;
${ghostLight}
vec4 spiritColor(){
 vec4 col=tint;
 if(dotSize<.5){
   vec3 normal=cross(dFdx(eyeVector),dFdy(eyeVector));
   float facing=abs(dot(normal,eyeVector))*inversesqrt(max(1.e-22,dot(normal,normal)*dot(eyeVector,eyeVector)));
   float edge=1.-clamp(facing,0.,1.);
   vec4 shell=ghostSurface(col,edge*edge,ghostPhase,ghostDive);
   // The far school uses enlarged silhouettes. Fade premultiplied
   // emission together with opacity before the atmospheric light pass.
   float farSchool=smoothstep(900.,8700.,length(eyeVector));
   shell.rgb*=1.-.38*farSchool;
   return shell*(1.-.52*farSchool);
 }
 if(dotSize>1.){
   float r=length(gl_PointCoord-.5);
   if(r>.5)discard;
   col.a*=1.-smoothstep(.06,.5,r);
   col.rgb+=.35*(1.-smoothstep(.01,.27,r));
 }
 return col;
}
`;
