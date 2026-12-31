// Keep these depth samples intact while the aperture is open. Otherwise the
// opening hides its own cause and the camera blinks between open and shut.
export const probeGrid=`
bool hdProbe(vec2 pixel,vec2 size){
  vec2 center=(floor(pixel*9./size)+.5)*size/9.;
  return all(equal(floor(pixel),floor(center)));
}`;

export const coverShader=`
uniform sampler2D depthTexture;
uniform sampler2D previousCover;
uniform vec4 subject,groundPlane;
uniform float elapsed;
void main(){
  out_FragColor=vec4(0.);
  if(subject.z<=0.)return;
  vec2 size=vec2(textureSize(depthTexture,0));
  float shortSide=min(size.x,size.y);
  float total=0.,center=0.,nearby=0.;
  for(int j=0;j<9;j++)for(int i=0;i<9;i++){
    vec2 pixel=floor((vec2(i,j)+.5)*size/9.)+.5;
    bool central=distance(pixel,subject.xy)<.21*shortSide;
    if(central)nearby++;
    float d=texelFetch(depthTexture,ivec2(pixel),0).r;
    if(d<=0.||d>=.9999999)continue;
    vec4 q=czm_windowToEyeCoordinates(pixel/size*czm_viewport.zw,d);
    vec3 p=q.xyz/q.w;
    // Ignore the player's own depth band and the tread supporting their feet.
    if(-p.z>=subject.w-min(1.25,.32*subject.w)||dot(groundPlane,vec4(p,1.))<.10)continue;
    total++;
    if(central)center++;
  }
  vec2 history=texelFetch(previousCover,ivec2(0),0).rg;
  float fraction=center/max(1.,nearby);
  bool open=history.g>.5 ? total>=14.&&fraction>=.24 :
    (total>=24.&&fraction>=.36)||(total>=15.&&fraction>=.75);
  float fade=clamp(history.r+elapsed*(open?7.:-5.),0.,1.);
  out_FragColor=vec4(fade,open?1.:0.,0.,1.);
}`;

// Reduce the actual visible depth to one texel, independently of the number
// of animals, plants or buildings. No synchronous GPU reads or raycasts.
export function coverStage(C,scene,u,state){
  const {context,camera}=scene,V=C.Cartesian3,up=new V(),plane=new C.Cartesian4();
  const history=scene.obstacleCover=new C.Texture({context,flipY:false,
    source:{width:1,height:1,arrayBufferView:new Uint8Array(4)},sampler:C.Sampler.NEAREST});
  let last=performance.now();
  const stage=new C.PostProcessStage({name:'HDCover',textureScale:1/65536,fragmentShader:coverShader,
    uniforms:{
      previousCover:()=>history,subject:()=>u.mageWindow,
      elapsed:()=>{const now=performance.now(),dt=(now-last)/1000;last=now;return Math.min(.08,dt)},
      groundPlane:()=>{
        const f=state.deck?.frame;
        if(f)V.fromElements(f[8],f[9],f[10],up);
        else V.normalize(camera.positionWC,up);
        return C.Cartesian4.fromElements(V.dot(up,camera.rightWC),V.dot(up,camera.upWC),
          -V.dot(up,camera.directionWC),u.mageFloor.y,plane);
      }
    }});
  // Cesium clears intermediate targets before drawing the next frame.
  const framebuffer=new C.Framebuffer({context,colorTextures:[history]});
  const copy=context.createViewportQuadCommand(
    'uniform sampler2D currentCover;void main(){out_FragColor=texelFetch(currentCover,ivec2(0),0);}',
    {uniformMap:{currentCover:()=>stage.outputTexture},framebuffer,
      renderState:C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,1,1)})});
  const remove=scene.postRender.addEventListener(()=>{
    if(stage.ready&&stage.outputTexture)copy.execute(context);
  });
  scene.primitives.add({update(){},isDestroyed:()=>framebuffer.isDestroyed(),
    destroy(){remove();copy.shaderProgram.destroy();framebuffer.destroy()}});
  return stage;
}
