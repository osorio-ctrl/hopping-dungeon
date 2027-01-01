import {probeGrid} from './cover.js';
import {portalMap} from '../caves/portal.js';
// Opaque voxel materials share a stable screen-door fade. Reject only
// foreground fragments, keeping the normal depth buffer behind the opening.
export const apertureSource=`
${probeGrid}
uniform sampler2D hdCover;
uniform vec4 hdBody,hdGroundPlane;
bool hdForeground(vec4 focus){
  if(focus.z<=0.||min(hdBody.z,hdBody.w)<=0.||gl_FragCoord.w*focus.w<=1.)return false;
  float opacity=texelFetch(hdCover,ivec2(0),0).r;
  if(opacity<=0.)return false;
  vec2 delta=(gl_FragCoord.xy-focus.xy)/focus.z;
  float r2=dot(delta,delta);
  if(r2>=1.)return false;
  // A foreground pixel still must lie ABOVE the actual supporting floor.
  // Reconstruct linear eye space from clip W, independent of log-depth.
  vec2 ndc=(gl_FragCoord.xy-czm_viewport.xy)/czm_viewport.zw*2.-1.;
  vec4 ray=czm_inverseProjection*vec4(ndc,0.,1.);
  vec3 eye=ray.xyz*(-1./(max(gl_FragCoord.w,1.e-8)*ray.z));
  if(dot(hdGroundPlane,vec4(eye,1.))<=.12)return false;
  if(hdProbe(gl_FragCoord.xy,hdBody))return false;
  if(r2<=.49&&opacity>=1.)return true;
  float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
  return threshold<opacity*(1.-smoothstep(.49,1.,r2));
}`;
// Keep legacy shader callers source-compatible without allowing a scene
// depth sample to cut terrain, grass, creatures or equipment.
export const apertureHeader='uniform vec4 mageWindow;\nbool hdForeground(vec4 focus){return false;}';
// One screen-space test for every layer of a selected tree. Holes in
// overlapping leaves and the back of the trunk must line up pixel for pixel.
export const treeAperture=`
${probeGrid}
uniform sampler2D hdCover;
uniform vec4 hdBody;
flat in float treeCut;
bool treeHole(){
  if(treeCut<.5||mageWindow.z<=0.)return false;
  vec2 d=(gl_FragCoord.xy-mageWindow.xy)/mageWindow.z;
  float r2=dot(d,d);
  if(r2>=1.||hdBody.z<=0.||hdProbe(gl_FragCoord.xy,hdBody))return false;
  float fade=texelFetch(hdCover,ivec2(0),0).r;
  if(fade<=0.)return false;
  float noise=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
  return noise<fade*(1.-smoothstep(.49,1.,r2));
}`;
const disabledBody={x:0,y:0,z:0,w:0};
export const apertureMap=scene=>({
  ...portalMap(scene.globe.material.uniforms),
  mageWindow:()=>scene.globe.material.uniforms.mageWindow,
  hdCover:()=>scene.obstacleCover??scene.context.defaultTexture,
  hdBody:()=>scene.mageOcclusionBody??disabledBody,
  hdGroundPlane:()=>scene.mageOcclusionPlane??disabledBody
});
export const lensDepth=depth=>Math.min(1.25,depth*.48);
export const apertureRadius=(w,h,deck=false)=>(deck?.54:.50)*Math.min(w,h);
// Body footprint and ground plane are evaluated in the same camera as
// the aperture, including tilted/inverted whale streets.
function occlusionFrame(C,scene,u,state,depth){
  const body=scene.mageOcclusionBody,plane=scene.mageOcclusionPlane;
  // placeWindow has already cleared the body probe. Keep the focal plane
  // and foliage silhouette live even when the circular cutaway is disabled.
  if(!body||!plane||scene.foregroundFade===false||state.deck?.v7?.room||state.deck?.crown?.room||state.scout?.giant||state.deck?.mount?.riding)return;
  const {camera,drawingBufferWidth:w,drawingBufferHeight:h}=scene;
  const proj=camera.frustum.projectionMatrix,cut=u.mageWindow;
  const scale=state.scout?.giant?Math.max(1,depth*.065):1;
  const extent=state.deck?1.66:1.34;
  body.x=cut.x;body.y=cut.y;
  body.z=Math.max(5,Math.min(cut.z*.6,scale*.63*w*proj[0]/(2*depth)));
  body.w=Math.max(7,Math.min(cut.z*.8,scale*extent*h*proj[5]/(2*depth)));
  const V=C.Cartesian3,f=state.deck?.frame;
  const up=f?V.fromElements(f[8],f[9],f[10],new V()):V.normalize(camera.positionWC,new V());
  C.Cartesian4.fromElements(V.dot(up,camera.rightWC),V.dot(up,camera.upWC),
    -V.dot(up,camera.directionWC),Number.isFinite(u.mageFloor.y)?u.mageFloor.y:1e6,plane);
}
export function placeWindow(C,scene,u,state,surface,visible){
  const cut=u.mageWindow;
  cut.z=0;
  if(scene)scene.treeTarget=null;
  if(scene?.mageOcclusionBody)scene.mageOcclusionBody.z=scene.mageOcclusionBody.w=0;
  if(!visible||state.free||state.map)return;
  const {drawingBufferWidth:w,drawingBufferHeight:h,canvas}=scene;
  // On Leviatham the rig's origin already includes the jump and the
  // moving street's orientation. Earth altitude alone fails during rolls.
  const focus=state.deck?.focus;
  if(focus){
    // The camera targets a point in the moving street frame. Avoid
    // projecting onto the globe (which can be below or above the rider).
    const eye=C.Matrix4.multiplyByPoint(scene.camera.viewMatrix,focus,new C.Cartesian3());
    const proj=scene.camera.frustum.projectionMatrix;
    const inFront=-eye.z>.4;
    const depth=inFront?-eye.z:state.deck.arm;
    cut.x=w*.5*(1+(inFront?eye.x*proj[0]/depth:0));
    cut.y=h*.5*(1+(inFront?eye.y*proj[5]/depth:0));
    cut.z=Math.max(apertureRadius(w,h,true),3.75*h*proj[5]/(2*depth));
    cut.w=depth-.08;
    if(scene.treeFade&&inFront)scene.treeTarget=focus;
    scene.mageLens=lensDepth(depth);
    u.mageFloor.x=0;
    u.mageFloor.y=state.deck.cameraHeight;
    occlusionFrame(C,scene,u,state,depth);
    return;
  }
  const seated=state.scout?.seated&&Number.isFinite(state.walkZ);
  const target=seated?state:state.scout||state;
  if(!state.scout&&(state.range>120||!Number.isFinite(surface)))return;
  const z=seated?state.walkZ+1.46:state.scout?target.altitude:surface+(state.body.lift||0)+(state.body.swimming?.55:1.46);
  const center=C.Cartesian3.fromDegrees(target.lon,target.lat,z);
  const screen=C.SceneTransforms.worldToWindowCoordinates(scene,center);
  if(!screen)return;
  const depth=-C.Matrix4.multiplyByPoint(scene.camera.viewMatrix,center,new C.Cartesian3()).z;
  if(depth<.4)return;
  if(scene.treeFade)scene.treeTarget=center;
  cut.x=screen.x*w/canvas.clientWidth;
  cut.y=h-screen.y*h/canvas.clientHeight;
  cut.z=apertureRadius(w,h);
  scene.mageLens=lensDepth(depth);
  // Never cut the far side of the character's focus plane.
  cut.w=depth-.08;
  const feet=C.SceneTransforms.worldToWindowCoordinates(scene,C.Cartesian3.fromDegrees(state.lon,state.lat,surface));
  u.mageFloor.x=feet?h-feet.y*h/canvas.clientHeight:0;
  u.mageFloor.y=scene.camera.positionCartographic.height-surface;
  occlusionFrame(C,scene,u,state,depth);
}

// The foliage shaders already discard holes in their leaf and grass atlases.
// Mark only surviving fragments that pass the scene depth test.
const foliageBit=0x10;
export function foliageStencil(C){
  const op={fail:C.StencilOperation.KEEP,zFail:C.StencilOperation.KEEP,zPass:C.StencilOperation.REPLACE};
  return {stencilMask:foliageBit,stencilTest:{enabled:true,reference:foliageBit,mask:foliageBit,
    frontFunction:C.StencilFunction.ALWAYS,backFunction:C.StencilFunction.ALWAYS,
    frontOperation:op,backOperation:op}};
}

// Replay the actual skinned vertices in muted ochre behind foliage and furniture.
// The regular opaque draw follows, so every exposed part retains its shading.
export function silhouette(C,scene,actor,cutaway){
  const shaders=new Map(),copies=new WeakMap();
  const state=C.RenderState.fromCache({depthTest:{enabled:true,func:C.DepthFunction.GREATER},depthMask:false,
    stencilMask:0,stencilTest:{enabled:true,reference:foliageBit,mask:foliageBit,
      frontFunction:C.StencilFunction.EQUAL,backFunction:C.StencilFunction.EQUAL}});
  scene.primitives.add({
    update(frame){
      if(!actor.ready||!actor.show||!frame.passes.render||scene.globe.material.uniforms.mageWindow.z<=0)return;
      const commands=frame.commandList;
      const models=commands.filter(c=>c.owner===actor&&c.pass===C.Pass.OPAQUE);
      if(!models.length)return;
      const plain=[];
      for(const cmd of models){
        const program=cmd.shaderProgram;
        let shader=shaders.get(program);
        if(!shader){
          shader=C.ShaderProgram.fromCache({context:scene.context,vertexShaderSource:program.vertexShaderSource,
            attributeLocations:program._attributeLocations,
            fragmentShaderSource:cutaway||'void main(){out_FragColor=vec4(.56,.43,.28,1.);}'});
          shaders.set(program,shader);
        }
        let copy=copies.get(cmd);
        if(!copy){
          copy=C.DrawCommand.shallowClone(cmd);
          copy.shaderProgram=shader;copy.renderState=state;
          copy.castShadows=copy.receiveShadows=false;
          copies.set(cmd,copy);
        }
        copy.modelMatrix=cmd.modelMatrix;copy.boundingVolume=cmd.boundingVolume;
        copy.uniformMap=cmd.uniformMap;
        plain.push(copy);
      }
      commands.splice(commands.indexOf(models[0]),0,...plain);
    },
    isDestroyed:()=>false,destroy(){for(const shader of shaders.values())shader.destroy()}
  });
}
