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
// The underwater pass replaces pixels with open-water scattering. Store
// bubble depth separately from opaque terrain so it can composite them
// at their own distance, without writing a false solid surface.
const airVS=`
in vec4 center;
in vec3 detail;
uniform mat4 eyeFrame,clipFrame;
uniform float screenHeight;
out vec3 bubble;
void main(){
 vec4 eye=eyeFrame*vec4(center.xyz,1.);
 gl_Position=clipFrame*eye;
 gl_PointSize=clamp(screenHeight*clipFrame[1][1]*center.w/max(.12,-eye.z),1.,145.);
 bubble=vec3(-eye.z,center.w,detail.x);
}`;
const airFS=`
in vec3 bubble;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float r=dot(p,p);
 if(r>=1.)discard;
 float z=sqrt(1.-r);
 float distanceZ=bubble.x-bubble.y*z;
 if(distanceZ<=.06||distanceZ>=64.)discard;
 float fres=pow(1.-z,2.);
 float gleam=pow(max(0.,dot(vec3(p,z),vec3(-.48,-.6,.64))),22.);
 float depth=distanceZ/64.;
 float f=fract(depth*255.);
 gl_FragDepth=depth;
 out_FragColor=vec4(depth-f/255.,f,fres+gleam,(.14+.84*fres+gleam)*bubble.z);
}`;
export function drawAir(C,scene,pool,mobile){
  const data=new Float32Array((mobile?430:850)*7),context=scene.context;
  let cmd,active=false,air,target,width,height;
  let eyeFrame;
  function submerged(n){
    if(!air){
      eyeFrame=new C.Matrix4();
      const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:airVS,fragmentShaderSource:airFS,
        attributeLocations:{center:0,detail:1}});
      air=new C.DrawCommand({vertexArray:cmd.vertexArray,shaderProgram,primitiveType:C.PrimitiveType.POINTS,
        uniformMap:{eyeFrame:()=>eyeFrame,clipFrame:()=>scene.camera.frustum.projectionMatrix,screenHeight:()=>height}});
    }
    const w=context.drawingBufferWidth,h=context.drawingBufferHeight;
    if(w!==width||h!==height){
      target?.destroy();width=w;height=h;
      const color=new C.Texture({context,width,height,sampler:C.Sampler.NEAREST});
      const depthRenderbuffer=new C.Renderbuffer({context,width,height,format:C.RenderbufferFormat.DEPTH_COMPONENT16});
      air.framebuffer=target=new C.Framebuffer({context,colorTextures:[color],depthRenderbuffer});
      air.renderState=C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,w,h),depthTest:{enabled:true},depthMask:true});
    }
    C.Matrix4.multiply(scene.camera.viewMatrix,cmd.modelMatrix,eyeFrame);
    new C.ClearCommand({framebuffer:target,color:C.Color.TRANSPARENT,depth:1}).execute(context);
    air.count=n;air.execute(context);scene.bubbleMap=target.getColorTexture(0);
  }
  scene.primitives.add({update(f){if(active&&f.passes.render)f.commandList.push(cmd)},
    isDestroyed:()=>false,destroy(){scene.bubbleMap=null;target?.destroy();air?.shaderProgram.destroy();cmd?.vertexArray.destroy();cmd?.shaderProgram.destroy()}});
  function update(close,localFrame){
    scene.bubbleMap=null;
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
    cmd.modelMatrix=localFrame??C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(a.lon,a.lat,0));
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
    if(scene.diveDepth>.001&&scene.waterEffects?.immersion!==false){
      active=false;submerged(cmd.count);
    }
  };
  update.hide=()=>{active=false};
  return update;
}
