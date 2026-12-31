import {weaponRenderer} from '../mage/weapons.js';
import {denLimit} from './burrows.js';

// A cut only affects its support. In particular the sea surface must remain
// intact over a hole in the bed. Work in camera-relative metres on the globe.
const slots=Array.from({length:denLimit},(_,i)=>'crabCut'+i);
export const denUniforms=C=>Object.fromEntries(slots.map(k=>[k,new C.Cartesian4()]));
export const landCut=slots.map(k=>`
  if(${k}.w>0. && dist<85.){
    vec3 gap=eyeWorld+${k}.xyz;
    if(abs(dot(gap,up))<max(.6,${k}.w)&&
       max(abs(dot(gap,east)),abs(dot(gap,north)))<${k}.w)discard;
  }`).join('');
export const bedUniforms=slots.map(k=>'uniform vec4 '+k+';').join('\n');
export const bedCut=slots.map(k=>`
  if(${k}.w>0. && all(lessThan(abs(local.xy-${k}.xy),vec2(${k}.w))))discard;`).join('');
export function bedCuts(C,scene,anchor){
  const iv=C.Matrix4.inverseTransformation(anchor,new C.Matrix4()),v=new C.Cartesian3();
  const cuts=denUniforms(C);
  return Object.fromEntries(slots.map(k=>[k,()=>{
    const d=scene.crabBeds?.[k],cut=cuts[k];
    if(!d){cut.w=0;return cut}
    C.Matrix4.multiplyByPoint(iv,d.center,v);
    return C.Cartesian4.fromElements(v.x,v.y,0,d.cell*2.5,cut);
  }]));
}

function rebuild(mesh,d){
  mesh.clear();
  const {unit,cell,wet}=d;
  const block=(x,y,z,h,w,color)=>mesh.segment([x-w/2,y,z+h/2],[x+w/2,y,z+h/2],w,h,color);
  const earth=wet?0x77644a:0x634127;
  const soil=wet?[0xb8a074,0xb1996a,0xc2a77c]:[0x8d5a38,0xa26c41,0x99633a];
  const bottom=-unit*d.layers;
  block(0,0,bottom-unit,unit,cell*5.12,wet?0x534537:0x432c20);
  for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
    const ring=Math.max(Math.abs(x),Math.abs(y)),i=40+x+9*y,n=d.heights[i];
    const u=x*cell,v=y*cell;
    // Retaining walls close the exposed sides, leaving air under the cap.
    if(ring===3)block(u,v,bottom-unit,unit-bottom,cell*1.04,earth);
    if(n>0){
      const lip=ring>2?Math.max(.28,cell*.7):0;
      block(u,v,-lip,n*unit+lip,cell*1.003,soil[(i*31+x*y+21)%3]);
    }
  }
}
export function denView(C,scene,dens){
  const renderers=[],v=new C.Cartesian3(),beds=scene.crabBeds={};
  let count=0;
  scene.preRender.addEventListener(()=>{
    if(!count&&!dens.active.size)return;
    const uniforms=scene.globe.material.uniforms;
    let i=0;
    for(const d of dens.active.values()){
      if(!d.layers)continue;
      const k=slots[i],cut=uniforms[k];
      const r=renderers[i]??=weaponRenderer(C,scene,4200,9,true,true);
      d.center??=C.Cartesian3.fromDegrees(d.lon,d.lat,d.base);
      if(r.den!==d||r.version!==d.version){
        r.den=d;r.version=d.version;
        r.setFrame(C.Transforms.eastNorthUpToFixedFrame(d.center));
        rebuild(r.mesh,d);
      }
      beds[k]=d.wet?d:null;
      C.Cartesian3.subtract(d.center,scene.camera.positionWC,v);
      C.Cartesian4.fromElements(v.x,v.y,v.z,d.wet?0:d.cell*2.5,cut);
      i++;
    }
    for(let j=i;j<count;j++){
      uniforms[slots[j]].w=0;beds[slots[j]]=null;
      renderers[j].mesh.clear();renderers[j].den=null;
    }
    count=i;
  });
}
