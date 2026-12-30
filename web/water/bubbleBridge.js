const vs=`
in vec4 center;
in vec3 detail;
out vec3 state;
void main(){
  vec4 e=czm_modelView*vec4(center.xyz,1.);
  gl_Position=czm_projection*e;
  gl_PointSize=clamp(czm_viewport.w*czm_projection[1][1]*center.w/max(.12,-e.z),1.,145.);
  state=detail;
}`;
import {foamVolume} from './aeration.js';
const fs=`
${foamVolume}
in vec3 state;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r2=dot(p,p);
  if(r2>=1.)discard;
  float z=sqrt(1.-r2),alpha;
  vec3 col;
  if(state.y>.5){
    float fres=pow(1.-z,2.);
    float gleam=pow(max(0.,dot(vec3(p,z),vec3(-.48,-.6,.64))),22.);
    col=mix(vec3(.24,.67,.86),vec3(.94,1.,1.),fres+gleam);
    alpha=.14+.84*fres+gleam;
  }else{
    vec4 puff=foamVolume(p,state.z);
    col=puff.rgb;alpha=puff.a;
  }
  out_FragColor=vec4(col,alpha*state.x);
}`;
export function drawAir(C,scene,pool,mobile){
  const data=new Float32Array((mobile?430:850)*7),context=scene.context;
  let cmd,active=false;
  scene.primitives.add({update(f){if(active&&f.passes.render)f.commandList.push(cmd)},
    isDestroyed:()=>false,destroy(){cmd?.vertexArray.destroy();cmd?.shaderProgram.destroy()}});
  return function update(close){
    active=close&&pool.particles.length>0;
    if(!active)return;
    if(!cmd){
      const vb=C.Buffer.createVertexBuffer({context,sizeInBytes:data.byteLength,usage:C.BufferUsage.STREAM_DRAW});
      const va=new C.VertexArray({context,attributes:[4,3].map((componentsPerAttribute,index)=>({
        index,vertexBuffer:vb,componentsPerAttribute,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:28,offsetInBytes:index*16}))});
      const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vs,fragmentShaderSource:fs,
        attributeLocations:{center:0,detail:1}});
      cmd=new C.DrawCommand({vertexArray:va,shaderProgram,primitiveType:C.PrimitiveType.POINTS,
        pass:C.Pass.TRANSLUCENT,cull:false,renderState:C.RenderState.fromCache({
          depthTest:{enabled:true},depthMask:false,blending:C.BlendingState.ALPHA_BLEND})});
    }
    const a=pool.anchor;
    cmd.modelMatrix=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(a.lon,a.lat,0));
    let i=0;
    for(const p of pool.particles){
      if(scene.diveDepth&&!p.air)continue;
      if(i>=data.length)break;
      data[i++]=p.x;data[i++]=p.y;data[i++]=p.z;data[i++]=p.r;
      data[i++]=Math.min(1,(1-p.age/p.life)*3);data[i++]=+p.air;data[i++]=p.seed+p.age*.62;
    }
    if(!i){active=false;return}
    cmd.vertexArray.getAttribute(0).vertexBuffer.copyFromArrayView(data.subarray(0,i));
    cmd.count=i/7;
  };
}
