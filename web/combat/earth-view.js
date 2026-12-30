import {basins} from './earth.js';
const crater=Array.from({length:basins},(_,i)=>'rockBasin'+i);
export const earthUniforms=C=>Object.fromEntries(crater.map(k=>[k,new C.Cartesian4()]));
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
       depth=max(depth,.6*${k}.w*(1.-smoothstep(0.,1.,dot(gap,gap)/(${k}.w*${k}.w))));
     }`).join('')}
     position-=ellipsoidNormal*depth;
     position3DWC-=ellipsoidNormal*depth;
     height-=depth;
   }`};
}
export function earthView(C,scene,earth,u){
 const v=new C.Cartesian3(),centres=new WeakMap();
 let total=0;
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
   total=i;
 };
}
