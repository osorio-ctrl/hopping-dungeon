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
   vec3 col=mix(transmitted*absorption+vec3(.045,.45,.55)*(1.-absorption),sky,fres);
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
   const batchSize=points?max:4096*9;
   let indexBuffer;
   if(!points){
     const order=new Uint16Array(4096*24);
     for(let i=0,j=0;i<batchSize;i+=9)for(let k=0;k<8;k++){
       order[j++]=i;order[j++]=i+1+k;order[j++]=i+1+((k+1)&7);
     }
     indexBuffer=C.Buffer.createIndexBuffer({context,typedArray:order,usage:C.BufferUsage.STATIC_DRAW,
       indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
   }
   const vb=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STREAM_DRAW,sizeInBytes:batchSize*24});
   const va=new C.VertexArray({context,indexBuffer,attributes:[4,2].map((componentsPerAttribute,index)=>({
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
     cmd.framebuffer=target;
     cmd.renderState=C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,width,height),
       blending:points?{...C.BlendingState.ADDITIVE_BLEND,functionSourceRgb:C.BlendFunction.ONE,functionSourceAlpha:C.BlendFunction.ONE,functionDestinationAlpha:C.BlendFunction.ONE}:{enabled:false}});
     for(let i=0;i<count;i+=batchSize){
       const n=Math.min(count-i,batchSize);
       vb.copyFromArrayView(data.subarray(i*6,(i+n)*6));
       cmd.count=points?n:n/9*24;
       cmd.execute(context);
     }
   },destroy(){va.destroy();shaderProgram.destroy()}};
 }
 let splats,surface;
 let last=-1,vertices=0;
 function mesh(w){
   if(w.revision===last)return;
   last=w.revision;vertices=0;
   const {nx,h,ice,bed,foam,dx,low,high}=w.grid;
   const data=surface.data;
   const ring=[-1,-1,0,-1,1,-1,1,0,1,1,0,1,-1,1,-1,0];
   const rim=new Float32Array(8*4);
   function write(x,y,z,a,f,k){
     const j=vertices++*6;
     data[j]=x;data[j+1]=y;data[j+2]=z;data[j+3]=a;data[j+4]=f;data[j+5]=k;
   }
   for(let i=low;i<high;i++){
     const depth=h[i]+ice[i];
     if(depth<.001||!Number.isFinite(bed[i]))continue;
     const col=i%nx,x=(col-(nx>>1))*dx,y=(Math.floor(i/nx)-(nx>>1))*dx;
     const z=bed[i]+depth,thick=.14+Math.min(1.6,depth*2),cold=ice[i]/depth;
     const radius=Math.min(1,.38+Math.sqrt(depth*19));
     for(let j=0;j<8;j++){
       const a=ring[2*j],b=ring[2*j+1];
       let sum=z,n=1;
       for(let ey=0;ey<=Math.abs(b);ey++)for(let ex=0;ex<=Math.abs(a);ex++){
         if(!(ex||ey)||col+a*ex<0||col+a*ex>=nx)continue;
         const t=i+ex*a+ey*b*nx,near=bed[t]+h[t]+ice[t];
         if(h[t]+ice[t]>.001&&Math.abs(near-z)<.53){sum+=near;n++}
       }
       const edge=n===1,scale=edge?radius*(a&&b?.726:1):1;
       rim[j*4]=x+a*.5*dx*scale;rim[j*4+1]=y+b*.5*dx*scale;
       rim[j*4+2]=sum/n+.035-(edge?Math.min(.052,depth*.62):0);
       rim[j*4+3]=edge?.009:thick;
     }
     write(x,y,z+.036,thick,foam[i],cold);
     for(let l=0;l<32;l+=4)write(rim[l],rim[l+1],rim[l+2],rim[l+3],foam[i],cold);
   }
 }
 function locate(q){
   C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(q.lon,q.lat,0),C.Ellipsoid.WGS84,model);
   C.Matrix4.multiply(camera.viewMatrix,model,localEye);
 }
 scene.primitives.add({update(){},isDestroyed:()=>false,destroy(){
   if(stage&&!scene.postProcessStages.isDestroyed())scene.postProcessStages.remove(stage);
   splats?.destroy();surface?.destroy();target?.destroy();
 }});
 return function render(focus){
   const w=simulation.water,anchor=simulation.anchor;
   if(!Number.isFinite(focus.range)){if(stage)stage.enabled=false;return false}
   let count=0;
   if(anchor&&focus.range<350&&!scene.diveDepth){
     for(const p of simulation.particles)if(p.m3>0&&count<2300){
       splats??=batch(true,2300);
       const j=count++*6,a=splats.data;
       a[j]=p.x;a[j+1]=p.y;a[j+2]=p.z;
       a[j+3]=Math.max(.048,Math.cbrt(p.m3*.23873)*1.42);
       a[j+4]=p.bounces?Math.min(.64,.14+Math.abs(p.w)*.064):0;a[j+5]=p.frozen?1:0;
     }
   }
   const wet=w.active&&focus.range<350&&!scene.diveDepth;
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
   if(wet){surface??=batch(false,w.grid.h.length*9);locate(w.anchor);mesh(w);surface.draw(vertices)}
   if(count){locate(anchor);splats.draw(count)}
   return stage.ready;
 };
}
