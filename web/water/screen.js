// Project the physical parcels onto a half-resolution thickness buffer.
// The surface normal is the gradient of smoothed eye-space liquid depth.
// Use the scene colour and depth only at composition time, after opaque draws.
const vertex=`
 in vec4 parcel;
 in vec2 detail;
 uniform mat4 localEye,projection;
 uniform float pixels;
 out vec4 info;
 void main(){
   vec4 e=localEye*vec4(parcel.xyz,1.);
   gl_Position=projection*e;
   gl_PointSize=clamp(pixels*parcel.w/max(.1,-e.z),1.,320.);
   info=vec4(-e.z,parcel.w,detail);
 }`;
const compose=`
 uniform sampler2D colorTexture,depthTexture,waterBuffer;
 uniform vec2 delta;
 uniform vec3 sun;
 uniform float fire;
 in vec2 v_textureCoordinates;
 float depthAt(vec2 p,float z){
   vec2 s=texture(waterBuffer,p).rg;
   return s.x<.002?z:clamp(s.y/s.x,z-.36,z+.36);
 }
 void main(){
   vec2 uv=v_textureCoordinates;
   vec4 base=texture(colorTexture,uv);
   vec4 a=texture(waterBuffer,uv);
   if(a.x<.002){out_FragColor=base;return;}
   float z=a.y/a.x;
   float d=czm_unpackDepth(texture(depthTexture,uv));
   vec4 eye=czm_windowToEyeCoordinates(gl_FragCoord.xy,d);
   if(d>0.&&d<1.&&-eye.z/eye.w+.035<z){out_FragColor=base;return;}
   vec2 x=vec2(delta.x,0.),y=vec2(0.,delta.y);
   vec2 slope=vec2(depthAt(uv+x,z)-depthAt(uv-x,z),depthAt(uv+y,z)-depthAt(uv-y,z));
   slope+=.35*vec2(depthAt(uv+2.*x,z)-depthAt(uv-2.*x,z),depthAt(uv+2.*y,z)-depthAt(uv-2.*y,z));
   vec3 N=normalize(vec3(slope,max(.004,delta.y*z*2.8)));
   float fres=.035+.965*pow(1.-N.z,4.);
   float thick=clamp(a.x,0.,3.);
   vec2 warp=clamp(uv-.024*N.xy*min(1.,thick),vec2(0.),vec2(1.));
   vec3 transmitted=texture(colorTexture,warp).rgb;
   vec3 absorption=exp(-vec3(1.85,.57,.31)*thick);
   vec3 sky=mix(vec3(.055,.21,.32),vec3(.62,.88,.98),.5+.5*N.y);
   vec3 col=mix(transmitted*absorption+vec3(.02,.37,.46)*(1.-absorption),sky,fres);
   float glint=pow(max(0.,dot(reflect(-sun,N),vec3(0.,0.,1.))),52.);
   col+=vec3(1.,.93,.72)*glint+vec3(.7,.28,.07)*fire*(.09+fres);
   float cells=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00583))));
   float foam=smoothstep(.31,.95,a.b/a.x)*(.36+.64*cells);
   col+=vec3(.17,.39,.46)*pow(1.-N.z,2.)+.06*vec3(.2,.63,.95)*N.y;
   col=mix(col,vec3(.82,.97,1.),foam*.86);
   col=mix(col,vec3(.59,.84,.97)+.1*N.y,clamp(a.a/a.x,0.,1.)*.87);
   out_FragColor=vec4(mix(base.rgb,col,smoothstep(.003,.095,thick)*.96),base.a);
 }`;
export function waterScreen(C,scene,simulation){
 const {context,camera}=scene;
 if(!context.colorBufferFloat||!context.webgl2||!scene.postProcessStages)return ()=>false;
 const localEye=new C.Matrix4(),projection=new C.Matrix4(),model=new C.Matrix4();
 const delta=new C.Cartesian2(),sun=new C.Cartesian3();
 let target,width,height,pixels,fire=0,stage;
 const uniforms={localEye:()=>localEye,projection:()=>projection,pixels:()=>pixels};
 function batch(points,max){
   const data=new Float32Array(max*6);
   const vb=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STREAM_DRAW,sizeInBytes:data.byteLength});
   const va=new C.VertexArray({context,attributes:[4,2].map((componentsPerAttribute,index)=>({
     index,componentsPerAttribute,componentDatatype:C.ComponentDatatype.FLOAT,vertexBuffer:vb,strideInBytes:24,offsetInBytes:16*index}))});
   const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vertex,
     attributeLocations:{parcel:0,detail:1},fragmentShaderSource:`
     in vec4 info;
     void main(){
       float w=info.y,z=info.x;
       ${points?`vec2 p=gl_PointCoord*2.-1.;
       float k=1.-dot(p,p);
       if(k<=0.)discard;
       z-=w*sqrt(k);w*=1.8*k*k;`:''}
       out_FragColor=w*vec4(1.,max(.01,z),info.zw);
     }`});
   const cmd=new C.DrawCommand({vertexArray:va,shaderProgram,uniformMap:uniforms,
     primitiveType:points?C.PrimitiveType.POINTS:C.PrimitiveType.TRIANGLES});
   return {data,draw(count){
     if(!count)return;
     vb.copyFromArrayView(data.subarray(0,count*6));
     cmd.count=count;cmd.framebuffer=target;
     cmd.renderState=C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,width,height),
       blending:points?{...C.BlendingState.ADDITIVE_BLEND,functionSourceRgb:C.BlendFunction.ONE,functionSourceAlpha:C.BlendFunction.ONE,functionDestinationAlpha:C.BlendFunction.ONE}:{enabled:false}});
     cmd.execute(context);
   },destroy(){va.destroy();shaderProgram.destroy()}};
 }
 const splats=batch(true,2300),surface=batch(false,97*97*6);
 let last=-1,vertices=0;
 function mesh(w){
   if(w.revision===last)return;
   last=w.revision;vertices=0;
   const {nx,h,ice,bed,foam}=w.grid;
   function corner(x,y){
     let z=0,n=0;
     for(let b=0;b<=1;b++)for(let a=0;a<=1;a++){
       if(x+a<0||x+a>=nx)continue;
       const j=x+a+(y-b)*nx;
       if(h[j]+ice[j]>.001&&Number.isFinite(bed[j])){z+=bed[j]+h[j]+ice[j];n++}
     }
     return n?z/n:0;
   }
   const data=surface.data;
   for(let i=0;i<h.length;i++){
     const depth=h[i]+ice[i];
     if(depth<.002||!Number.isFinite(bed[i]))continue;
     const x=i%nx-(nx>>1),y=Math.floor(i/nx)-(nx>>1),z=bed[i]+depth;
     for(const k of [0,1,2,2,1,3]){
       const a=k&1,b=k>>1;
       const avg=corner(i%nx-1+a,Math.floor(i/nx)+b);
       const j=vertices++*6;
       data[j]=x+a-.5;data[j+1]=y+b-.5;
       data[j+2]=(Math.abs(avg-z)<.65?avg:z)+.036;
       data[j+3]=.11+Math.min(2,depth);data[j+4]=foam[i];data[j+5]=ice[i]/depth;
     }
   }
 }
 function locate(q){
   C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(q.lon,q.lat,0),C.Ellipsoid.WGS84,model);
   C.Matrix4.multiply(camera.viewMatrix,model,localEye);
 }
 scene.primitives.add({update(){},isDestroyed:()=>false,destroy(){
   if(stage&&!scene.postProcessStages.isDestroyed())scene.postProcessStages.remove(stage);
   splats.destroy();surface.destroy();target?.destroy();
 }});
 return function render(focus){
   const w=simulation.water,anchor=simulation.anchor;
   if(!Number.isFinite(focus.range)){if(stage)stage.enabled=false;return false}
   let count=0;
   if(anchor&&focus.range<350){
     for(const p of simulation.particles)if(p.m3>0&&count<2300){
       const j=count++*6,a=splats.data;
       a[j]=p.x;a[j+1]=p.y;a[j+2]=p.z;
       a[j+3]=Math.max(.048,Math.cbrt(p.m3*.23873)*1.42);
       a[j+4]=p.bounces?.67:0;a[j+5]=p.frozen?1:0;
     }
   }
   const wet=w.active&&focus.range<350;
   if(!count&&!wet){if(stage)stage.enabled=false;return false}
   const scale=Math.min(.65,780/context.drawingBufferWidth);
   const x=Math.ceil(context.drawingBufferWidth*scale),y=Math.ceil(context.drawingBufferHeight*scale);
   if(x!==width||y!==height){
     target?.destroy();width=x;height=y;
     delta.x=1/x;delta.y=1/y;
     target=new C.Framebuffer({context,colorTextures:[new C.Texture({context,width,height,
       pixelFormat:C.PixelFormat.RGBA,pixelDatatype:C.PixelDatatype.HALF_FLOAT,sampler:C.Sampler.NEAREST})]});
   }
   if(!stage)stage=scene.postProcessStages.add(new C.PostProcessStage({name:'hopping-liquid',
     fragmentShader:compose,uniforms:{waterBuffer:()=>target.getColorTexture(0),delta:()=>delta,sun:()=>sun,fire:()=>fire}}));
   stage.enabled=true;
   C.Matrix4.clone(camera.frustum.projectionMatrix,projection);
   C.Matrix4.multiplyByPointAsVector(camera.viewMatrix,scene.globe.material.uniforms.sunWorld,sun);
   fire=simulation.particles.some(p=>p.kind==='flame')?1:0;
   pixels=height*projection[5];
   new C.ClearCommand({framebuffer:target,color:C.Color.TRANSPARENT}).execute(context);
   if(wet){locate(w.anchor);mesh(w);surface.draw(vertices)}
   if(count){locate(anchor);splats.draw(count)}
   return stage.ready;
 };
}
