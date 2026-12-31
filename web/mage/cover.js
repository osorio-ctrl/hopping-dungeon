// Keep these depth samples intact while the aperture is open. Otherwise the
// opening hides its own cause and the camera blinks between open and shut.
// Sample the projected body instead of a fixed screen-wide grid. Pixels
// used by the detector are kept intact even when the cutaway is open.
export const probeGrid=`
bool hdProbe(vec2 pixel,vec4 body){
  vec2 dims=vec2(5.,7.);
  vec2 cell=floor(((pixel-body.xy)/body.zw+1.)*.5*dims);
  if(any(lessThan(cell,vec2(0.)))||any(greaterThanEqual(cell,dims)))return false;
  vec2 offset=(cell+.5)*2./dims-1.;
  return dot(offset,offset)<=1.&&all(equal(floor(pixel),floor(body.xy+offset*body.zw)));
}`;
export const coverThreshold=(hits,samples,open=false)=>hits>=3&&hits/Math.max(samples,1)>=(open?.12:.24);

export const coverShader=`
uniform sampler2D depthTexture;
uniform sampler2D previousCover;
uniform vec4 subject,groundPlane,subjectBody;
uniform float elapsed;
void main(){
  out_FragColor=vec4(0.);
  if(subject.z<=0.||min(subjectBody.z,subjectBody.w)<=0.)return;
  vec2 size=vec2(textureSize(depthTexture,0));
  float hits=0.,samples=0.;
  for(int j=0;j<7;j++)for(int i=0;i<5;i++){
    vec2 offset=(vec2(i,j)+.5)*2./vec2(5.,7.)-1.;
    if(dot(offset,offset)>1.)continue;
    vec2 screen=floor(subjectBody.xy+offset*subjectBody.zw)+.5;
    if(any(lessThan(screen,vec2(0.)))||any(greaterThanEqual(screen,size)))continue;
    samples++;
    ivec2 pixel=ivec2(screen);
    float d=texelFetch(depthTexture,pixel,0).r;
    if(d<=0.||d>=.9999999)continue;
    vec4 q=czm_windowToEyeCoordinates(czm_viewport.xy+screen/size*czm_viewport.zw,d);
    vec3 p=q.xyz/q.w;
    // Ignore the visible avatar (including shield) and supporting surfaces.
    if(-p.z>=subject.w-min(1.15,.25*subject.w)||dot(groundPlane,vec4(p,1.))<=.12)continue;
    hits++;
  }
  vec2 history=texelFetch(previousCover,ivec2(0),0).rg;
  bool open=hits>=3.&&hits/max(1.,samples)>=(history.g>.5?.12:.24);
  float fade=clamp(history.r+elapsed*(open?7.:-5.),0.,1.);
  out_FragColor=vec4(fade,open?1.:0.,0.,1.);
}`;

// Reduce the actual visible depth to one texel, independently of the number
// of animals, plants or buildings. No synchronous GPU reads or raycasts.
export function coverStage(C,scene,u,state){
  const {context}=scene;
  scene.mageOcclusionBody=new C.Cartesian4();
  scene.mageOcclusionPlane=new C.Cartesian4(0,0,0,1);
  const history=scene.obstacleCover=new C.Texture({context,flipY:false,
    source:{width:1,height:1,arrayBufferView:new Uint8Array(4)},sampler:C.Sampler.NEAREST});
  let last=performance.now();
  const stage=new C.PostProcessStage({name:'HDCover',textureScale:1/65536,fragmentShader:coverShader,
    uniforms:{
      previousCover:()=>history,subject:()=>u.mageWindow,
      elapsed:()=>{const now=performance.now(),dt=(now-last)/1000;last=now;return Math.min(.08,dt)},
      subjectBody:()=>scene.mageOcclusionBody,
      groundPlane:()=>scene.mageOcclusionPlane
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
