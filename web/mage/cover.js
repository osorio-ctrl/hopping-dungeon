// Preserve one original depth pixel per screen region for the next
// measurement. The lens pass fills these sparse pixels from neighbours.
export const probeGrid=`
bool hdProbe(vec2 pixel,vec4 body){
  vec2 dims=vec2(11.,9.),size=czm_viewport.zw;
  vec2 cell=floor(pixel/size*dims);
  return all(equal(floor(pixel),floor((cell+.5)*size/dims)));
}`;
export const coverThreshold=(hits,samples,open=false)=>samples>0&&hits/samples>=(open?.66:.70);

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
  for(int j=0;j<9;j++)for(int i=0;i<11;i++){
    vec2 screen=floor((vec2(i,j)+.5)*size/vec2(11.,9.))+.5;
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
  bool open=hits>=3.&&hits/max(1.,samples)>=(history.g>.5?.66:.70);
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
