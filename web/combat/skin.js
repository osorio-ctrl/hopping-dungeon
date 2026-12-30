import {W,H,plane,paint,expression} from '../mage/face.js';
import {capture} from '../fauna/contact.js';
import {bindBody} from './injury.js';
import {wildlifeGrid} from './volume.js';

export const cutGLSL=`
bool missingBlock(sampler2D sheet,vec3 cell,int row,ivec2 dims){
  ivec3 p=clamp(ivec3(floor(cell)),ivec3(0),ivec3(dims-1,31));
  int address=p.x+dims.x*(p.y+row*dims.y);
  int width=textureSize(sheet,0).x;
  vec4 column=texelFetch(sheet,ivec2(address%width,address/width),0);
  int bits=int(column[p.z/8]*255.+.5);
  return (bits & (1<<(p.z%8)))!=0;
}`;
export function cutSheet(C,context,rows=1,width=32,depth=32){
  const bytes=new Uint8Array(width*depth*4),owners=[],versions=[];
  const pitch=width===32?256:width,lines=width*depth/pitch;
  const texture=new C.Texture({context,width:pitch,height:lines*rows,flipY:false,
    pixelFormat:C.PixelFormat.RGBA,pixelDatatype:C.PixelDatatype.UNSIGNED_BYTE,
    sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.NEAREST,magnificationFilter:C.TextureMagnificationFilter.NEAREST})});
  function sync(w,row=0){
    if(owners[row]===w&&versions[row]===w?.version)return;
    owners[row]=w;versions[row]=w?.version;
    bytes.fill(0);
    if(w)for(const id of w.holes){
      const bit=Math.floor(id/(width*depth));
      bytes[4*(id%(width*depth))+(bit>>3)]|=1<<(bit%8);
    }
    texture.copyFrom({source:{width:pitch,height:lines,arrayBufferView:bytes},yOffset:row*lines});
  }
  return {texture,sync,destroy:()=>texture.destroy()};
}
// Alias the unskinned position accessor in memory. Cesium otherwise supplies
// the already-deformed position to custom shaders. No GLB file is changed.
export function bindAttribute(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset),end=20+view.getUint32(12,true);
  const json=JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)));
  for(const m of json.meshes)for(const p of m.primitives)p.attributes._BINDREST=p.attributes.POSITION;
  const data=new TextEncoder().encode(JSON.stringify(json)),size=(data.length+3)&~3;
  const result=new Uint8Array(20+size+bytes.length-end),header=new DataView(result.buffer);
  result.set(bytes.subarray(0,20));result.fill(32,20,20+size);result.set(data,20);
  result.set(bytes.subarray(end),20+size);
  header.setUint32(8,result.length,true);header.setUint32(12,size,true);
  return result;
}
export function mageCuts(C,scene){
  const sheet=cutSheet(C,scene.context);
  const animate=expression(),pixels=paint(animate(0));
  const portrait=new C.Texture({context:scene.context,width:W,height:H,flipY:false,
    sampler:new C.Sampler({minificationFilter:C.TextureMinificationFilter.NEAREST,magnificationFilter:C.TextureMagnificationFilter.NEAREST})});
  const source={width:W,height:H,arrayBufferView:pixels};
  portrait.copyFrom({source});
  const shader=new C.CustomShader({
    uniforms:{u_portrait:{type:C.UniformType.SAMPLER_2D,value:new C.TextureUniform({typedArray:new Uint8Array(4),width:1,height:1})},
      u_wounds:{type:C.UniformType.SAMPLER_2D,value:new C.TextureUniform({typedArray:new Uint8Array(4),width:1,height:1})},
      u_injured:{type:C.UniformType.FLOAT,value:0}},
    varyings:{v_paint:C.VaryingType.FLOAT,v_bindRest:C.VaryingType.VEC3},
    vertexShaderText:`void vertexMain(VertexInput vsInput,inout czm_modelVertexOutput vsOutput){
      v_bindRest=vsInput.attributes.bindrest;
      v_paint=abs(v_bindRest.z*40.-${plane})<.004?1.:0.;
    }`,
    fragmentShaderText:cutGLSL+`
    void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
      if(v_paint>.99){
        vec2 uv=(v_bindRest.xy*40.-vec2(-6.,43.))/vec2(12.,9.);
        material.diffuse=pow(texture(u_portrait,uv).rgb,vec3(2.2));
      }
      if(u_injured>.5&&missingBlock(u_wounds,(v_bindRest+vec3(.9,0.,.9))/.05625,0,ivec2(32)))discard;
    }`
  });
  shader.uniformMap.u_portrait=()=>portrait;
  shader.uniformMap.u_wounds=()=>sheet.texture;
  scene.primitives.add({update(){},isDestroyed:()=>false,destroy(){sheet.destroy();portrait.destroy();shader.destroy()}});
  const silhouette=cutGLSL+`
    uniform sampler2D u_wounds;
    uniform float u_injured;
    in vec3 v_bindRest;
    void main(){
      if(u_injured>.5&&missingBlock(u_wounds,(v_bindRest+vec3(.9,0.,.9))/.05625,0,ivec2(32)))discard;
      out_FragColor=vec4(.56,.43,.28,1.);
    }`;
  return {shader,silhouette,express(dt,input){
    const current=animate(dt,input);
    if(dt>0){paint(current,pixels);portrait.copyFrom({source})}
    return current;
  },sync(w){shader.setUniform('u_injured',w?1:0);if(w)sheet.sync(w)}};
}
export function bindMage(state,grid,height,facing,matrices,emit){
  const s=Math.sin(facing),c=Math.cos(facing);
  bindBody(state,grid,{lon:state.lon,lat:state.lat,z:height},2.15,p=>{
    const j=p.joint*16,m=matrices;
    const row=i=>p.x*m[j+i]+p.y*m[j+i+4]+p.z*m[j+i+8]+m[j+i+12];
    const x=row(0),y=row(1),z=row(2);
    const local=[(c*z-s*x)*2.15,(s*z+c*x)*2.15,y*2.15];
    if(!state.deck?.rotate)return local;
    const lift=state.body.lift+.025;
    const rotated=state.deck.rotate(local[0],local[1],local[2]+lift);
    rotated[2]-=lift;
    return rotated;
  },emit);
}
export function bindWildlife(a,model,s,z,scale,h,tilt,pitch,palette,emit){
  const cs=Math.cos(h),sn=Math.sin(h),r=Math.hypot(1,tilt),u=Math.hypot(1,tilt,pitch);
  const anchor={lon:a.lon,lat:a.lat,z};
  // Snapshot the pose before the next instanced draw reuses its palette row.
  const m=palette.slice(0,model.rig.joints.length*12);
  model.grid??=wildlifeGrid(s,model.source);
  model.source=null;
  const frame=bindBody(a.actor??a,model.grid,anchor,scale,p=>{
    const j=p.joint*12;
    const row=i=>m[j+i]*p.x+m[j+i+1]*p.y+m[j+i+2]*p.z+m[j+i+3];
    const x=row(0),y=row(4),v=row(8);
    const right=x/r-y*pitch*tilt/(u*r)-v*tilt/u;
    const forward=y*r/u-v*pitch/u;
    return [(right*cs+forward*sn)*scale,(forward*cs-right*sn)*scale,
      (x*tilt/r+y*pitch/(u*r)+v/u)*scale];
  },emit);
  frame.renderedUntil=performance.now()+180;
  capture(a.actor??a,s,model.rig,frame);
  return frame;
}
