// Screen-space cutaway in drawing-buffer pixels. Dithering preserves opaque
// depth writes at the feathered edge and works at every pixel-art resolution.
export const aperture=`
bool betweenMageAndEye(vec3 eyeSpace,vec4 aperture){
  if(aperture.z<=0.||-eyeSpace.z>=aperture.w)return false;
  float d=length(gl_FragCoord.xy-aperture.xy)/aperture.z;
  if(d>=1.)return false;
  float threshold=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
  return threshold>=smoothstep(.64,1.,d);
}`;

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
    cut.z=Math.max(23,3.75*h*proj[5]/(2*depth));
    cut.w=depth-.08;
    u.mageFloor.x=0;
    u.mageFloor.y=state.deck.cameraHeight;
    return;
  }
  if(state.range>120||!Number.isFinite(surface))return;
  const center=C.Cartesian3.fromDegrees(state.lon,state.lat,surface+(state.body.lift||0)+(state.body.swimming?.55:1.16));
  const screen=C.SceneTransforms.worldToWindowCoordinates(scene,center);
  if(!screen)return;
  const depth=-C.Matrix4.multiplyByPoint(scene.camera.viewMatrix,center,new C.Cartesian3()).z;
  if(depth<.4)return;
  cut.x=screen.x*w/canvas.clientWidth;
  cut.y=h-screen.y*h/canvas.clientHeight;
  cut.z=Math.max(23,2.32*h*scene.camera.frustum.projectionMatrix[5]/(2*depth));
  // From above, the near half of the supporting floor is closer than
  // the centre of the model, but it is not an obstacle.
  const down=Math.max(0,Math.sin(state.aimView?.pitch||0));
  cut.w=depth-.34-down*(state.body.swimming?.55:1.16);
  const feet=C.SceneTransforms.worldToWindowCoordinates(scene,C.Cartesian3.fromDegrees(state.lon,state.lat,surface));
  u.mageFloor.x=feet?h-feet.y*h/canvas.clientHeight:0;
  u.mageFloor.y=scene.camera.positionCartographic.height-surface;
}

// Screen-space depth uses reciprocal clip W, independent of logarithmic Z.
// Preserve the supporting surface unless the camera is looking up through it.
export const deckAperture=aperture+`
uniform vec4 deckWindow;
uniform float deckFloor;
bool cutDeck(float height){
  return deckWindow.z>0.&&height>deckFloor&&
    betweenMageAndEye(vec3(0.,0.,-1./gl_FragCoord.w),deckWindow);
}`;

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
