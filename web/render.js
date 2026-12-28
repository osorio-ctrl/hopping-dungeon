import {skySource} from './weather/view.js';
import {joinSource} from './joins.js';
import {shoreSource} from './shore.js';
import {landPixels} from './land.js';
import {groundSource,coverSource} from './grass/ground.js';
import {waterSource} from './anywater/surface.js';
import {seaUniforms} from './anywater/ocean.js';
// The base terrain stays intact. Only shared edges use a draw-time correction.
export function appearance(C,scene,atlas,data){
  const canvas=document.createElement('canvas');
  canvas.width=3600;canvas.height=1800;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(atlas,0,0);
  const pixels=landPixels(ctx.getImageData(0,0,3600,1800).data,data);
  canvas.width=canvas.height=1;
  const palette=new C.Texture({context:scene.context,flipY:true,
    sampler:new C.Sampler({wrapS:C.TextureWrap.REPEAT,
      magnificationFilter:C.TextureMagnificationFilter.LINEAR,
      minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR}),
    source:{arrayBufferView:new Uint8Array(pixels.buffer),width:3600,height:1800}});
  palette.generateMipmap();
  const material=new C.Material({
    translucent:false,
    fabric:{type:'HoppingSurface',uniforms:{
      airWind:new C.Cartesian2(),airEye:new C.Cartesian2(),airOverlay:0,microWeight:0,
      airMap:C.Material.DefaultImageId,localMap:C.Material.DefaultImageId,
      coastFluid:C.Material.DefaultImageId,joinGrid:C.Material.DefaultImageId,atlas:C.Material.DefaultImageId,tuftAtlas:C.Material.DefaultImageId,clouds:1.0,meadows:1.0,grassTime:0.0,detailPhase:new C.Cartesian3(),coastStrength:0.,coastMap:C.Material.DefaultImageId,
      coastOffset:new C.Cartesian2(),coastEast:new C.Cartesian3(),coastNorth:new C.Cartesian3(),...seaUniforms(C)},source:`
${waterSource}
${groundSource}
${coverSource}
${skySource}
${shoreSource}
${joinSource}
czm_material czm_getMaterial(czm_materialInput inputData){
  czm_material m=czm_getDefaultMaterial(inputData);
  vec3 eye=inputData.positionToEyeEC;
  float dist=length(eye);
  vec3 world=(czm_inverseView * vec4(-eye,1.)).xyz;
  vec3 up=hdUp(world);
  vec3 dx=dFdx(eye),dy=dFdy(eye);
  float footprint=sqrt(max(dot(dx,dx),dot(dy,dy)));
  vec3 face=normalize(cross(dx,dy));
  vec3 normal=normalize(czm_inverseViewRotation*face);
  normal*=sign(dot(normal,up)+.000001);
  vec3 east=hdEast(up),north=cross(up,east);
  normal=hdJoined(normal,east,north,up,inputData.st);
  float h=inputData.height;
  vec3 eyeWorld=czm_inverseViewRotation*eye;
  vec2 pos=coastOffset-vec2(dot(eyeWorld,coastEast),dot(eyeWorld,coastNorth));
  float guard=coastStrength*(1.-smoothstep(127.,187.,length(pos)));
  vec2 st=.5+pos/387.;
  vec3 bank=vec3(76.5);
  if(guard>0.&&h<100.)bank=textureLod(coastMap,st,0.).rgb*76.5;
  float strip=guard*(1.-smoothstep(13.,26.,bank.r+bank.g));
  float original=h<.2?1.:0.;
  vec4 fluid=vec4(0.);
  float cover=original;
  if(strip>0.){
    fluid=textureLod(coastFluid,st,0.);
    // The depth texture continues across the DEM's sea-level contour.
    // A retreating front reveals exactly the same ground on both sides.
    float lens=smoothstep(.0,.22,fluid.r);
    float opacity=lens*(1.-exp(-fluid.r*3.1));
    opacity*=1.-smoothstep(.45,1.6,h-fluid.a*4.+1.);
    cover=mix(original,opacity,strip);
  }
  vec3 color=vec3(0.);
  if(cover<.999){
    vec3 localPoint=detailPhase-eyeWorld;
    vec4 surface=hdLand(atlas,up,dist,footprint);
    color=hdGround(world,up,normal,surface.rgb,max(.2,h),dist,localPoint,footprint);
    if(meadows>.5&&dist<50000.&&h>1.4&&h<2950.){
      color*=mix(1.,hdCover(localPoint,up,normal,h,dist,grassTime,tuftAtlas,footprint),surface.a);
    }
    if(strip>0.)color=coastalBed(color,eyeWorld,h,pos,bank,fluid,strip);
  }
  if(cover>.001){
    vec3 sea=anyWater(eyeWorld,up,east,north);
    color=mix(color,sea,cover);
  }
  if(strip>0.){
    float broken=hdNoise(pos*.94+vec2(.17,-.21)*uTime);
    float foam=smoothstep(.055,.77,fluid.g*(.58+.85*broken));
    color=mix(color,vec3(.87,.9,.91),strip*foam*smoothstep(.005,.12,fluid.r));
  }
  color=mix(color,vec3(.60,.78,.89),smoothstep(2400.,30000.,dist)*.43*(1.-smoothstep(42000.,159000.,dist)));
  vec3 eyeDir=normalize(czm_inverseViewRotation*eye);
  float facing=max(0.,dot(eyeDir,up));
  float orbit=smoothstep(800000.,8000000.,dist);
  color*=1.-orbit*.41*(1.-facing);
  color*=1.-orbit*.55*smoothstep(.15,.95,dot(up,normalize(czm_inverseViewRotation*vec3(1.,-.45,0.))));
  color=mix(color,vec3(.26,.75,1.),orbit*pow(1.-facing,3.)*.8);
  color=atmosphereColor(color,up,east,north,czm_inverseViewRotation*eye,orbit);
  m.diffuse=clamp(color,0.,1.);
  m.alpha=1.;
  return m;
}`}
  });
  material.uniforms.atlas=palette;
  scene.globe.material=material;
  scene.postProcessStages.fxaa.enabled=false;
  scene.postProcessStages.add(new C.PostProcessStage({
    name:'HoppingPixel',
    fragmentShader:`uniform sampler2D colorTexture;
    in vec2 v_textureCoordinates;
    void main(){
      vec4 color=texture(colorTexture,v_textureCoordinates);
      ivec2 p=ivec2(gl_FragCoord.xy);
      if(length(color.rgb-vec3(.024,.051,.137))<.015){
        vec2 tile=floor(gl_FragCoord.xy/11.);
        float n=fract(sin(dot(tile,vec2(7.137,31.13)))*8192.);
        vec2 r=mod(floor(gl_FragCoord.xy),11.)-floor(11.*vec2(fract(n*31.),fract(n*53.)));
        if(n>.85&&dot(r,r)<.5)color.rgb+=vec3(.55,.72,.89)*n;
      }
      float d=float((p.x%2)*2+(p.y%2)*3-2)*.085;
      out_FragColor=vec4(floor(color.rgb*31.+.5+d)/31.,color.a);
    }`
  }));
  return material;
}
