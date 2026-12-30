import {waterline,interfaceDepth} from './waterline.js'
import {simulateWater} from './simulation.js'
import {drawAir} from './bubbleBridge.js'
import {createSea} from './renderer.js'
import {size} from './waves.js'

// Planet adapter. The only renderer-specific handles are borrowed for the
// duration of a single post-process pass. There is no second WebGL context.
export function liveOcean(C,scene,material,ground,lakes,shore,runoff,mobile,residentHeight){
 const simulation=simulateWater({ground,lakes,shore,runoff,mobile,residentHeight})
 const {info,output,flags,contact,air}=simulation
 scene.waterEffects=flags;scene.waterContact=contact
 const mist=drawAir(C,scene,air,mobile)
 const u=material.uniforms,context=scene.context
 const V=C.Cartesian3,M=C.Matrix4,scratch=new V()
 scene.waterSlope=new C.Cartesian2()
 u.liveSwell??=new C.Cartesian4()
 const view={clip:new Float32Array(16),depth:new Float32Array(3),eye:new Float32Array(3),
   sun:new Float32Array(3),moon:new Float32Array(3),radius:8000}
 let frame,texture,renderer,stage,sky,revision=0
 const sampler=Object.keys(material._uniforms).find(k=>k.startsWith('uDisp0_'))
 if(sampler)material._uniforms[sampler]=()=>texture??context.defaultTexture
 scene.primitives.add({update(){},isDestroyed:()=>false,destroy(){
   if(stage&&!scene.postProcessStages.isDestroyed())scene.postProcessStages.remove(stage)
   renderer?.destroy();texture?.destroy()
 }})
 function attach(shared,whale){
   view.shadows=u;view.whale=whale;view.sky=shared;view.basis=new Float32Array(9)
   if(stage||!context.webgl2)return
   sky=shared
   // The pass copies the lit background. WebGL then draws only triangles
   // above visible bottom pixels into that same destination framebuffer.
   const copy=new C.PostProcessStage({name:'HDLocalSea',
     fragmentShader:`uniform sampler2D colorTexture;
     uniform highp sampler2D depthTexture;
     in vec2 v_textureCoordinates;
     void main(){out_FragColor=texture(colorTexture,v_textureCoordinates);}`,
     sampleMode:C.PostProcessStageSampleMode.LINEAR})
   const execute=copy.execute
   const mv=new M(),vp=new M()
   function project(value,out){
     for(let i=0;i<3;i++)out[i]=value.x*frame[4*i]+value.y*frame[4*i+1]+value.z*frame[4*i+2]
   }
   copy.execute=function(ctx,color,depth,id){
     execute.call(this,ctx,color,depth,id)
     if(!view.radius||!this.ready||!this.enabled||!depth||!this._command?.framebuffer)return
     const cam=scene.camera,us=ctx.uniformState,frustum=us.currentFrustum
     M.multiply(cam.viewMatrix,frame,mv)
     M.multiply(cam.frustum.projectionMatrix,mv,vp)
     for(let i=0;i<16;i++)view.clip[i]=vp[i]
     view.depth[0]=frustum.x;view.depth[1]=frustum.y
     view.depth[2]=scene.logarithmicDepthBuffer?us.log2FarDepthFromNearPlusOne:0
     for(let j=0;j<3;j++)for(let i=0;i<3;i++)view.basis[3*j+i]=frame[4*j+i]
     project(sky.solarDisk,view.sun);project(sky.lunarDisk,view.moon)
     info.triangles=renderer.draw(view,output,color._texture,depth._texture,(texture??context.defaultTexture)._texture)
     info.draws=(info.draws||0)+1
   }
   copy.enabled=false
   stage=scene.postProcessStages.add(copy)
 }
 const sampleLine=waterline(mobile)
 function tick(state,h,t,probe){
   // Keep the texture current on both sides of a crossing. Deep immersion
   // still suspends the local solver and unnecessary uploads.
   const crossing=probe&&stage&&!state.map&&!state.deck&&!u.airOverlay&&
     probe.lake===!!state.lake&&Math.abs(probe.eye-(probe.lake?h:probe.base))<1.25
   simulation.tick(state,h,t,scene.diveDepth||0,crossing?probe:null)
   scene.seaDetailReduction=output.detail
   scene.waterSlope.x=output.slope.x;scene.waterSlope.y=output.slope.y
   const a=output.anchor,w=output.swell
   frame=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(a.lon,a.lat,output.surface))
   V.fromElements(frame[0],frame[1],frame[2],u.awEast)
   V.fromElements(-frame[4],-frame[5],-frame[6],u.awSouth)
   M.getTranslation(frame,scratch)
   V.subtract(scene.camera.positionWC,scratch,scratch)
   u.awCamera.x=view.eye[0]=V.dot(scratch,u.awEast)
   u.awCamera.y=V.dot(scratch,u.awSouth);view.eye[1]=-u.awCamera.y
   view.eye[2]=scratch.x*frame[8]+scratch.y*frame[9]+scratch.z*frame[10]
   info.eyeLevel=null
   if(crossing&&info.solving){
     const elevation=sampleLine(view.eye[0],view.eye[1],output)
     info.eyeLevel=probe.base+elevation+probe.eye-view.eye[2]
     scene.diveDepth=interfaceDepth(view.eye[2],probe.base+elevation,probe.previous)
     output.visible=!scene.diveDepth
   }
   u.uTime=output.seconds;u.liveOrigin.x=w.ox;u.liveOrigin.y=w.oy;u.longPhase=w.c
   C.Cartesian4.fromElements(w.u,w.v,w.a,w.b,u.liveSwell)
   if(revision!==output.revision){
     const source={arrayBufferView:output.pixels,width:size,height:size}
     if(texture)texture.copyFrom({source})
     else texture=new C.Texture({context,source,flipY:false})
     revision=output.revision
   }
   view.radius=output.lake?68:8000
   const near=!!stage&&!scene.diveDepth&&(view.eye[2]>-.2||info.eyeLevel!==null)&&view.eye[2]<view.radius&&
     (!output.lake||output.visible&&texture)&&!state.deck&&!state.map&&!u.airOverlay
   if(near&&!renderer){
     renderer=createSea(context._gl,mobile)
     info.triangles=renderer.triangles
   }
   if(stage)stage.enabled=!!near
   // Expose the seabed only behind the fully opaque wave field.
   u.localSea=near&&stage.ready&&output.visible&&view.eye[2]<48?44:0
   u.localLake=output.lake?1:0
   info.localRadius=near&&stage.ready?view.radius:0
   u.awLive=output.visible&&!u.localSea?2:3
   u.parcelWeight=output.weight
   mist(output.close&&flags.bubbles&&!!context.webgl2)
 }
 return {...simulation,tick,attach,riverSlopes:()=>context.defaultTexture,rippleStrength:()=>0}
}