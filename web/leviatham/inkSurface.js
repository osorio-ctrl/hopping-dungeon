import {meshStream} from '../water/isosurface.js';
import {optics} from '../water/coast.js';
import {aperture} from '../mage/visibility.js';
// Perspective version of ink/render.js. Two sphere passes accumulate
// optical thickness and the nearest fluid depth independently. RGBA8
// works on WebGL 2 without EXT_color_buffer_float.
export const vertex=`
in vec4 particle;
in float frost;
uniform mat4 localEye,projection;
uniform float pixels;
out vec3 info;
void main(){
  vec4 e=localEye*vec4(particle.xyz,1.);
  gl_Position=projection*e;
  gl_PointSize=clamp(pixels*particle.w/max(.1,-e.z),1.8,144.);
  info=vec3(-e.z,particle.w,frost);
}`;
const codec=`
float unpackZ(vec4 t){return dot(t.rgb,vec3(1.,1./255.,1./65025.))*100000.;}
vec4 packZ(float z){
  vec3 e=fract(clamp(z*.00001,.0000001,.99999)*vec3(1.,255.,65025.));
  return vec4(e-vec3(e.yz,0.)/255.,1.);
}`;
export const splat=front=>codec+`
in vec3 info;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float h=1.-dot(p,p);
 if(h<=0.)discard;
 float z=max(.01,info.x-info.y*sqrt(h));
 float amount=h*h*.46;
 ${front?'gl_FragDepth=z*.00001;out_FragColor=packZ(z);':
 'out_FragColor=vec4(amount,amount*(info.z<0.?4.:info.z),0.,h*.15);'}
}`;
export const bilateral=codec+`
uniform sampler2D sourceMap;
uniform vec2 axis;
uniform float pixels;
in vec2 v_textureCoordinates;
void main(){
 vec2 uv=v_textureCoordinates;
 float z=unpackZ(texture(sourceMap,uv));
 if(z>99000.){out_FragColor=vec4(1.,0.,0.,1.);return;}
 float sum=0.,weights=0.;
 float size=clamp(pixels*16.5/max(1.,z),1.6,17.);
 for(int i=-4;i<=4;i++){
   float d=unpackZ(texture(sourceMap,uv+axis*float(i)*size*.35))-z;
   float w=exp(-float(i*i)*.135-d*d/(68.*68.));
   sum+=d*w;weights+=w;
 }
 out_FragColor=packZ(z+sum/max(.001,weights));
}`;
export const compose=codec+aperture+optics+`
uniform vec4 deckWindow;
uniform sampler2D colorTexture,depthTexture,frontMap,thicknessMap;
uniform vec2 texelSize;
uniform float seconds,pixels;
in vec2 v_textureCoordinates;
float zDelta(vec2 coord,float z){
 float d=unpackZ(texture(frontMap,coord))-z;
 return abs(d)>95.?0.:d;
}
void main(){
 vec2 uv=v_textureCoordinates;
 vec4 sceneColor=texture(colorTexture,uv);
 vec4 fluid=texture(thicknessMap,uv);
 float d=fluid.r;
 if(d<.002){out_FragColor=sceneColor;return;}
 float z=unpackZ(texture(frontMap,uv));
 if(betweenMageAndEye(vec3(0.,0.,-z),deckWindow)){out_FragColor=sceneColor;return;}
 float depth=czm_unpackDepth(texture(depthTexture,uv));
 vec4 eye=czm_windowToEyeCoordinates(gl_FragCoord.xy,depth);
 if(z>99000.||(depth>0.&&depth<1.&&-eye.z/eye.w+1.5<z)){out_FragColor=sceneColor;return;}
 float ppm=pixels*.5/max(1.,z);
 vec2 du=vec2(texelSize.x,0.)*clamp(ppm*8.,1.,4.);
 vec2 dv=vec2(0.,du.x*texelSize.y/texelSize.x);
 vec2 grad=vec2(zDelta(uv+du,z)-zDelta(uv-du,z),zDelta(uv+dv,z)-zDelta(uv-dv,z));
 vec2 p=gl_FragCoord.xy;
 float u=sin(p.x*.066+p.y*.14+seconds*1.42);
 float v=sin(p.x*.041-p.y*.27+seconds*1.1+u*1.5);
 float crest=sin(p.y*.56+p.x*.13-seconds*2.1+v*1.6);
 vec2 capillary=vec2(.15*u+.10*v,.20*v+.15*crest+.11*u);
 vec3 normal=normalize(vec3(grad*ppm*texelSize.x/(2.*du.x)+capillary,1.));
 float light=max(0.,dot(normal,normalize(vec3(.36,.64,.68))));
 float thick=clamp((.6*d+1.55*fluid.a)*.77,0.,1.55);
 vec2 bent=clamp(uv+normal.xy*clamp(ppm*41.,1.,14.)*texelSize,.001,.999);
 vec3 behind=sceneColor.rgb;
 float bd=czm_unpackDepth(texture(depthTexture,bent));
 vec4 hit=czm_windowToEyeCoordinates(bent*czm_viewport.zw,bd);
 if(texture(thicknessMap,bent).r>.015&&(bd<=0.||bd>=1.||-hit.z/hit.w+2.>z))behind=texture(colorTexture,bent).rgb;
 float fresnel=.026+.84*pow(1.-normal.z,4.);
 vec3 liquid=coastTint(behind,thick*2.4,.66*smoothstep(.36,1.,fluid.g/d),.65*pow(light,58.),fresnel,coastLens(p*.015,seconds));
 out_FragColor=vec4(mix(sceneColor.rgb,liquid,smoothstep(.006,.11,d)),sceneColor.a);
}`;

export function inkSurface(C,scene){
 const {context,camera}=scene;
 const localEye=new C.Matrix4(),projection=new C.Matrix4(),texelSize=new C.Cartesian2();
 let pixels,seconds,stage,width,height,va,vb,targets=[],passes=[];
 let stream,meshVA,meshVB,meshIB,meshCount=0,meshTime=-1,meshPasses=[]
 function init(){
   vb=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STREAM_DRAW,sizeInBytes:30000*20});
   va=new C.VertexArray({context,attributes:[4,1].map((componentsPerAttribute,index)=>({
     index,vertexBuffer:vb,componentsPerAttribute,componentDatatype:C.ComponentDatatype.FLOAT,
     strideInBytes:20,offsetInBytes:index*16}))});
   for(const front of [false,true]){
     const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vertex,
       fragmentShaderSource:splat(front),attributeLocations:{particle:0,frost:1}});
     passes.push(new C.DrawCommand({vertexArray:va,shaderProgram,primitiveType:C.PrimitiveType.POINTS,
       uniformMap:{pixels:()=>pixels,localEye:()=>localEye,projection:()=>projection}}));
   }
   stream=meshStream()
   meshVB=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STREAM_DRAW,sizeInBytes:110000*12})
   meshIB=C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STREAM_DRAW,sizeInBytes:660000*4,indexDatatype:C.IndexDatatype.UNSIGNED_INT})
   meshVA=new C.VertexArray({context,indexBuffer:meshIB,attributes:[{index:0,vertexBuffer:meshVB,componentDatatype:C.ComponentDatatype.FLOAT,componentsPerAttribute:3}]})
   for(const front of [false,true]){
     const shaderProgram=C.ShaderProgram.fromCache({context,attributeLocations:{node:0},
       vertexShaderSource:'in vec3 node;uniform mat4 localEye,projection;out float linearZ;void main(){vec4 v=localEye*vec4(node,1.);linearZ=-v.z;gl_Position=projection*v;}',
       fragmentShaderSource:codec+'in float linearZ;void main(){'+(front?'gl_FragDepth=linearZ*.00001;out_FragColor=packZ(linearZ);':'out_FragColor=vec4(.31,.043,0.,.13);')+'}'})
     meshPasses.push(new C.DrawCommand({vertexArray:meshVA,shaderProgram,primitiveType:C.PrimitiveType.TRIANGLES,uniformMap:{localEye:()=>localEye,projection:()=>projection}}))
   }
   for(const j of [1,2]){
     const axis=new C.Cartesian2();
     passes.push(context.createViewportQuadCommand(bilateral,{uniformMap:{
       sourceMap:()=>targets[j].getColorTexture(0),pixels:()=>pixels,
       axis:()=>C.Cartesian2.fromElements(j===1?texelSize.x:0,j===2?texelSize.y:0,axis)}}));
   }
   stage=scene.postProcessStages.add(new C.PostProcessStage({name:'LeviathamSPH',fragmentShader:compose,
    uniforms:{deckWindow:()=>scene.globe.material.uniforms.mageWindow,frontMap:()=>targets[3].getColorTexture(0),thicknessMap:()=>targets[0].getColorTexture(0),
      texelSize:()=>texelSize,pixels:()=>pixels,seconds:()=>seconds}}));
 }
 function resize(w,h){
   for(const f of targets)f.destroy();
   width=w;height=h;texelSize.x=1/w;texelSize.y=1/h;
   for(let i=0;i<4;i++){
     const color=new C.Texture({context,width:w,height:h,sampler:C.Sampler.NEAREST});
     const depthRenderbuffer=i===1?new C.Renderbuffer({context,width:w,height:h,format:C.RenderbufferFormat.DEPTH_COMPONENT16}):undefined;
     targets[i]=new C.Framebuffer({context,colorTextures:[color],depthRenderbuffer});
     passes[i].framebuffer=targets[i];
     passes[i].renderState=C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,w,h),
       depthTest:{enabled:i===1},depthMask:i===1,
       blending:i===0?{...C.BlendingState.ADDITIVE_BLEND,functionSourceRgb:C.BlendFunction.ONE,
         functionSourceAlpha:C.BlendFunction.ONE,functionDestinationAlpha:C.BlendFunction.ONE}:{enabled:false}});
   }
 }
 function hide(){if(stage)stage.enabled=false}
 function draw(flow,course,matrix,onDeck=false){
   if(scene.diveDepth){hide();return}
   let data=flow.deck.pack(course,flow.parts);
   C.Matrix4.multiply(camera.viewMatrix,matrix,localEye);
   C.Matrix4.clone(camera.frustum.projectionMatrix,projection);

   if(!data.length){hide();return}
   if(!stage)init();
   const scale=onDeck?Math.min(.68,680/Math.max(context.drawingBufferWidth,context.drawingBufferHeight)):
     Math.min(1,1600/context.drawingBufferWidth);
   const w=Math.ceil(context.drawingBufferWidth*scale),h=Math.ceil(context.drawingBufferHeight*scale);
   if(width!==w||height!==h)resize(w,h);
   pixels=h*projection[5];seconds=flow.deck.water.time;
   const result=stream.update(data,flow.deck,seconds)
   if(result){
     meshTime=result.t;meshCount=result.m?.indices.length||0
     if(meshCount){
       meshVB.copyFromArrayView(result.m.points);meshIB.copyFromArrayView(result.m.indices)
     }
   }
   // Keep independent foam and ballistic spray. Use current-frame bilateral
   // reconstruction when a rapid change outruns a pending worker result.
   const useMesh=meshCount&&flow.deck.end&&seconds>=meshTime&&seconds-meshTime<(onDeck?.085:.23)
   if(useMesh){
     let n=0
     for(let j=0;j<data.length;j+=5)if(j>=flow.deck.end||data[j+4]<0){
       for(let k=0;k<5;k++)data[n++]=data[j+k]
     }
     data=data.subarray(0,n)
   }
   if(onDeck)data=visibleDrops(data,localEye,projection)
   if(data.length)vb.copyFromArrayView(data);
   for(let i=0;i<2;i++){
     new C.ClearCommand({framebuffer:targets[i],color:i?C.Color.RED:C.Color.TRANSPARENT,depth:i?1:undefined}).execute(context);
     passes[i].count=data.length/5;
   }
   for(let i=0;i<2;i++){
     if(useMesh){
       const m=meshPasses[i];m.framebuffer=targets[i];m.renderState=passes[i].renderState;m.count=meshCount;m.execute(context)
     }
     if(data.length)passes[i].execute(context)
   }
   passes[2].execute(context);passes[3].execute(context)
   flow.stats.surfaceTriangles=useMesh?meshCount/3:0
   stage.enabled=true;
 }
 function destroy(){
   if(stage&&!scene.postProcessStages.isDestroyed())scene.postProcessStages.remove(stage);
   for(const f of targets)f.destroy();
   for(const p of passes)p.shaderProgram.destroy();
   stream?.stop();meshVA?.destroy();for(const p of meshPasses)p.shaderProgram.destroy();
   va?.destroy();
 }
 return {draw,hide,destroy};
}

// Compact only the disposable render buffer, leaving SPH particles intact.
// Skip both thickness passes and both filters if the water is offscreen.
export function visibleDrops(data,m,p){
 let n=0;
 for(let i=0;i<data.length;i+=5){
   const x=data[i],y=data[i+1],z=data[i+2],r=data[i+3];
   const depth=-(m[2]*x+m[6]*y+m[10]*z+m[14]);
   if(depth+r<=0)continue;
   const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
   if((Math.abs(u)-r)*p[0]>depth+r||(Math.abs(v)-r)*p[5]>depth+r)continue;
   for(let j=0;j<5;j++)data[n++]=data[i+j];
 }
 return data.subarray(0,n);
}
