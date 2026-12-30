import {visibleDrops,vertex,splat,bilateral,compose} from '../water/cascade.js';
export {visibleDrops} from '../water/cascade.js';
const lens=compose(`
float readSceneDepth(highp sampler2D source,vec2 uv){return texture(source,uv).r;}
vec4 sceneEye(vec2 uv,float depth){return czm_windowToEyeCoordinates(uv*czm_viewport.zw,depth);}
`);
export function deckDrops(data,end,amount){
 return amount<=0?data.subarray(end):data;
}
export function inkSurface(C,scene){
 const {context,camera}=scene;
 const localEye=new C.Matrix4(),projection=new C.Matrix4(),texelSize=new C.Cartesian2();
 let pixels,seconds,deckCount=0,opacity=1,street=0,stage,width,height,va,vb,targets=[],passes=[],clears=[];
 function init(){
   vb=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STREAM_DRAW,sizeInBytes:30000*20});
   va=new C.VertexArray({context,attributes:[4,1].map((componentsPerAttribute,index)=>({
     index,vertexBuffer:vb,componentsPerAttribute,componentDatatype:C.ComponentDatatype.FLOAT,
     strideInBytes:20,offsetInBytes:index*16}))});
   for(const front of [false,true]){
     const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vertex,
       fragmentShaderSource:splat(front),attributeLocations:{particle:0,frost:1}});
     passes.push(new C.DrawCommand({vertexArray:va,shaderProgram,primitiveType:C.PrimitiveType.POINTS,
       uniformMap:{pixels:()=>pixels,deckCount:()=>deckCount,localEye:()=>localEye,projection:()=>projection}}));
   }
   for(const j of [1,2]){
     const axis=new C.Cartesian2();
     passes.push(context.createViewportQuadCommand(bilateral,{uniformMap:{
       streetScale:()=>street,sourceMap:()=>targets[j].getColorTexture(0),pixels:()=>pixels,
       axis:()=>C.Cartesian2.fromElements(j===1?texelSize.x:0,j===2?texelSize.y:0,axis)}}));
   }
   stage=scene.postProcessStages.add(new C.PostProcessStage({name:'LeviathamSPH',fragmentShader:lens,
    uniforms:{deckOpacity:()=>opacity,frontMap:()=>targets[3].getColorTexture(0),thicknessMap:()=>targets[0].getColorTexture(0),
      streetScale:()=>street,texelSize:()=>texelSize,pixels:()=>pixels,seconds:()=>seconds}}));
 }
 function resize(w,h){
   for(const f of targets)f.destroy();
   width=w;height=h;texelSize.x=1/w;texelSize.y=1/h;
   for(let i=0;i<4;i++){
     const color=new C.Texture({context,width:w,height:h,sampler:C.Sampler.NEAREST});
     const depthRenderbuffer=i===1?new C.Renderbuffer({context,width:w,height:h,format:C.RenderbufferFormat.DEPTH_COMPONENT16}):undefined;
     targets[i]=new C.Framebuffer({context,colorTextures:[color],depthRenderbuffer});
     passes[i].framebuffer=targets[i];
     if(i<2)clears[i]=new C.ClearCommand({framebuffer:targets[i],color:i?C.Color.RED:C.Color.TRANSPARENT,depth:i?1:undefined});
     passes[i].renderState=C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,w,h),
       depthTest:{enabled:i===1},depthMask:i===1,
       blending:i===0?{...C.BlendingState.ADDITIVE_BLEND,functionSourceRgb:C.BlendFunction.ONE,
         functionSourceAlpha:C.BlendFunction.ONE,functionDestinationAlpha:C.BlendFunction.ONE}:{enabled:false}});
   }
 }
 function hide(){if(stage)stage.enabled=false}
 function draw(flow,course,matrix,onDeck=false,deckOpacity=1){
   if(scene.diveDepth){hide();return}
   street=onDeck?1:0;
   let data=flow.deck.pack(course,flow.parts,flow.remainder,deckOpacity>0);
   // pack() returns transient draw data. Leave the displaced ocean and
   // pressure jets after deck.end intact, even when the passenger boards.
   C.Matrix4.multiply(camera.viewMatrix,matrix,localEye);
   C.Matrix4.clone(camera.frustum.projectionMatrix,projection);

   // Rebuild depth and thickness directly from this pose. An asynchronous
   // surface in a previous course frame slips relative to the moving rig.
   opacity=deckOpacity;
   const end=opacity>0?flow.deck.end:0;
   const deck=visibleDrops(data.subarray(0,end),localEye,projection,onDeck);
   const spray=visibleDrops(data.subarray(end),localEye,projection,onDeck);
   deckCount=deck.length/5;
   data.set(spray,deck.length);
   data=data.subarray(0,deck.length+spray.length);
   if(!data.length){hide();return}
   if(!stage)init();
   const scale=onDeck?Math.min(.68,680/Math.max(context.drawingBufferWidth,context.drawingBufferHeight)):
     Math.min(1,1600/context.drawingBufferWidth);
   const w=Math.ceil(context.drawingBufferWidth*scale),h=Math.ceil(context.drawingBufferHeight*scale);
   if(width!==w||height!==h)resize(w,h);
   pixels=h*projection[5];seconds=flow.deck.water.time;
   vb.copyFromArrayView(data);
   for(let i=0;i<2;i++){
     clears[i].execute(context);
     passes[i].count=data.length/5;
   }
   for(let i=0;i<2;i++){
     passes[i].execute(context)
   }
   passes[2].execute(context);passes[3].execute(context)
   flow.stats.surfaceParticles=data.length/5
   flow.stats.surfaceFrames=(flow.stats.surfaceFrames||0)+1
   stage.enabled=true;
 }
 function destroy(){
   if(stage&&!scene.postProcessStages.isDestroyed())scene.postProcessStages.remove(stage);
   for(const f of targets)f.destroy();
   for(const p of passes)p.shaderProgram.destroy();
   va?.destroy();
 }
 return {draw,hide,destroy};
}

