import {chips,basins} from './earth.js';
import {weaponRenderer} from '../mage/weapons.js';
const block=Array.from({length:chips},(_,i)=>'digCell'+i);
const crater=Array.from({length:basins},(_,i)=>'rockBasin'+i);
export const earthUniforms=C=>Object.fromEntries([...block,...crater].map(k=>[k,new C.Cartesian4()]));
export const earthCut='if(dist<140.&&digCell0.w>0.){'+block.map(k=>`
 if(${k}.w>0.){
   vec3 gap=eyeWorld+${k}.xyz;
   if(abs(dot(gap,up))<1.5&&max(abs(dot(gap,east)),abs(dot(gap,north)))<${k}.w)discard;
 }`).join('')+'}';
export function basinShader(mat){
 const names=crater.map(id=>Object.keys(mat._uniforms).find(k=>k.startsWith(id+'_')));
 if(names.includes(undefined))throw Error('Faltan uniformes de relieve');
 return {uniforms:'uniform vec4 '+names.join(',')+';\n',body:`
   if(${names[0]}.w>0.){
     vec3 rel=czm_inverseViewRotation*(u_modifiedModelView*vec4(position,1.)).xyz;
     float depth=0.;
     ${names.map(k=>`
     if(${k}.w>0.){
       vec3 gap=rel-${k}.xyz;
       gap-=ellipsoidNormal*dot(gap,ellipsoidNormal);
       depth=max(depth,floor(12.*(1.-dot(gap,gap)/(${k}.w*${k}.w)))*${k}.w*.05);
     }`).join('')}
     position-=ellipsoidNormal*depth;
     position3DWC-=ellipsoidNormal*depth;
     height-=depth;
   }`};
}
export function earthView(C,scene,earth,u){
 const renderers=[],v=new C.Cartesian3(),centres=new WeakMap();
 let count=0,total=0;
 function place(d,k){
   if(!centres.has(d))centres.set(d,C.Cartesian3.fromDegrees(d.lon,d.lat,d.z));
   const center=centres.get(d);
   C.Cartesian3.subtract(center,scene.camera.positionWC,v);
   C.Cartesian4.fromElements(v.x,v.y,v.z,d.size,u[k]);
   return center;
 }
 return ()=>{
   let i=0;
   for(const d of earth.pits)place(d,crater[i++]);
   for(let j=i;j<total;j++)u[crater[j]].w=0;
   total=i;i=0;
   for(const d of earth.holes){
     const center=place(d,block[i]);
     const r=renderers[i++]??=weaponRenderer(C,scene,256,8,false);
     if(r.cell===d&&r.earthVersion===earth.version)continue;
     r.cell=d;
     r.earthVersion=earth.version;
     r.setFrame(C.Transforms.eastNorthUpToFixedFrame(center));
     const m=r.mesh,h=d.size,z=-d.depth;
     m.clear();
     m.segment([-h,0,z-.05],[h,0,z-.05],2*h,.1,0x614631);
     for(const s of [-1,1]){
       const c=h*s,top=z/2;
       m.segment([-h,c,top],[h,c,top],.012,-z,0x84593e);
       m.segment([c,-h,top],[c,h,top],.012,-z,0x785034);
     }
   }
   for(let j=i;j<count;j++){u[block[j]].w=0;renderers[j].mesh.clear()}
   count=i;
 };
}
