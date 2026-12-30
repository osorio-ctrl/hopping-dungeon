import {portalMap} from '../caves/portal.js';
// Opaque voxel materials share a stable screen-door fade. Reject only
// foreground fragments, keeping the normal depth buffer behind the opening.
export const apertureSource=`
uniform vec4 mageCover;
bool hdFade(float r2,float opacity){
  if(r2>=1.)return false;
  if(r2<=.40&&opacity>=1.)return true;
  float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
  return threshold<opacity*(1.-smoothstep(.40,1.,r2));
}
bool hdForeground(vec4 focus){
  if(focus.z<=0. || gl_FragCoord.w<=0. || gl_FragCoord.w*focus.w<=1.)return false;
  vec2 delta=gl_FragCoord.xy-focus.xy;
  float r2=dot(delta,delta)/(focus.z*focus.z);
  return hdFade(r2,1.);
}
// Small objects retain their normal depth and colour except at the lens.
// mageCover.xy is the reciprocal projected extent of the character.
bool hdBlocker(vec4 focus,bool wall){
  float limit=wall?focus.w:mageCover.z;
  if(focus.z<=0.||gl_FragCoord.w*limit<=1.)return false;
  vec2 delta=gl_FragCoord.xy-focus.xy;
  delta.y-=mageCover.w;
  vec2 uv=delta*mageCover.xy;
  float opacity=wall?1.:smoothstep(1.,1.38,gl_FragCoord.w*limit);
  return hdFade(dot(uv,uv),opacity);
}`;
export const apertureHeader='uniform vec4 mageWindow;\n'+apertureSource;
export const apertureMap=scene=>({
  ...portalMap(scene.globe.material.uniforms),
  mageWindow:()=>scene.globe.material.uniforms.mageWindow,
  mageCover:()=>scene.mageCover??scene.globe.material.uniforms.mageWindow
});
export function coverBounds(out,pixelsPerMetre,depth,scout=false,deck=false){
  const scale=Math.max(.01,pixelsPerMetre);
  out.x=1/(scale*(scout?.83:.91));
  out.y=1/(scale*(scout?.74:1.93));
  out.z=Math.min(1.25,depth*.48);
  out.w=scale*(scout?0:deck?-.32:.23);
  return out;
}
export const apertureRadius=(w,h)=>.46*Math.min(w,h);
export function placeWindow(C,scene,u,state,surface,visible){
  const cut=u.mageWindow;
  cut.z=0;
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
    cut.z=Math.max(apertureRadius(w,h),3.75*h*proj[5]/(2*depth));
    cut.w=depth-.08;
    coverBounds(scene.mageCover??=new C.Cartesian4(),h*proj[5]/(2*depth),depth,false,true);
    u.mageFloor.x=0;
    u.mageFloor.y=state.deck.cameraHeight;
    return;
  }
  const target=state.scout||state;
  if(!state.scout&&(state.range>120||!Number.isFinite(surface)))return;
  const z=state.scout?target.altitude:surface+(state.body.lift||0)+(state.body.swimming?.55:1.46);
  const center=C.Cartesian3.fromDegrees(target.lon,target.lat,z);
  const screen=C.SceneTransforms.worldToWindowCoordinates(scene,center);
  if(!screen)return;
  const depth=-C.Matrix4.multiplyByPoint(scene.camera.viewMatrix,center,new C.Cartesian3()).z;
  if(depth<.4)return;
  cut.x=screen.x*w/canvas.clientWidth;
  cut.y=h-screen.y*h/canvas.clientHeight;
  cut.z=apertureRadius(w,h);
  const scale=h*scene.camera.frustum.projectionMatrix[5]/(2*depth);
  coverBounds(scene.mageCover??=new C.Cartesian4(),scale,depth,!!state.scout);
  // Include branches that overlap the character's volume. The terrain itself
  // never uses this mask, so the supporting floor stays intact.
  cut.w=state.scout?depth+.18:depth+.52;
  const feet=C.SceneTransforms.worldToWindowCoordinates(scene,C.Cartesian3.fromDegrees(state.lon,state.lat,surface));
  u.mageFloor.x=feet?h-feet.y*h/canvas.clientHeight:0;
  u.mageFloor.y=scene.camera.positionCartographic.height-surface;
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
