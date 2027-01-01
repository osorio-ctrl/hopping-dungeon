// Preserve one original depth pixel per screen region for the next
// measurement. The lens pass fills these sparse pixels from neighbours.
export const probeGrid=`
bool hdProbe(vec2 pixel,vec4 body){
  // Reserve exactly the pixels sampled by the next depth pass. The same
  // lattice is used in the lens even when its viewport has a different size.
  vec2 pitch=body.zw*2./vec2(5.,7.);
  vec2 cell=floor((pixel-body.xy+body.zw)/pitch);
  if(any(lessThan(cell,vec2(0.)))||any(greaterThanEqual(cell,vec2(5.,7.))))return false;
  return all(equal(floor(pixel),floor(body.xy-body.zw+(cell+.5)*pitch)));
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
  for(int j=0;j<7;j++)for(int i=0;i<5;i++){
    vec2 uv=(vec2(i,j)+.5)/vec2(5.,7.)*2.-1.;
    vec2 screen=floor(subjectBody.xy+uv*subjectBody.zw)+.5;
    if(any(lessThan(screen,vec2(0.)))||any(greaterThanEqual(screen,size)))continue;
    samples++;
    ivec2 pixel=ivec2(screen);
    float d=texelFetch(depthTexture,pixel,0).r;
    if(d<=0.||d>=.9999999)continue;
    vec4 q=czm_windowToEyeCoordinates(czm_viewport.xy+screen/size*czm_viewport.zw,d);
    vec3 p=q.xyz/q.w;
    // Ignore the visible avatar (including shield) and supporting surfaces.
    if(-p.z>=subject.w-min(.62,.23*subject.w)||dot(groundPlane,vec4(p,1.))<=.12)continue;
    hits++;
  }
  vec2 history=texelFetch(previousCover,ivec2(0),0).rg;
  bool open=samples>=12.&&hits/max(1.,samples)>=(history.g>.5?.66:.70);
  float fade=clamp(history.r+elapsed*(open?10.:-15.),0.,1.);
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
