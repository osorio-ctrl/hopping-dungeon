import {groundSource,coverSource} from './grass/ground.js';
import {waterSource} from './anywater/surface.js';
import {seaUniforms} from './anywater/ocean.js';
// Terrain vertices are untouched. All shading uses Cesium's actual 3D surface.
export function appearance(C,scene,atlas,data){
  // Same biome mask as the plant sampler, one byte per atlas texel.
  const mask=new Uint8Array(3600*1800);
  for(let j=0;j<1800;j++)for(let i=0;i<3600;i++)
    mask[(1799-j)*3600+i]=data[4*(j*3600+i)+2]===3?0:255;
  // Cesium 1.127 passes unsized RED for unsigned bytes, invalid in WebGL 2.
  // Pack four adjacent samples into RGBA8, retaining the original byte count.
  const biomes=new C.Texture({context:scene.context,flipY:false,pixelFormat:C.PixelFormat.RGBA,
    sampler:C.Sampler.NEAREST,source:{arrayBufferView:mask,width:900,height:1800}});

  const material=new C.Material({
    translucent:false,
    minificationFilter:C.TextureMinificationFilter.NEAREST,
    magnificationFilter:C.TextureMagnificationFilter.NEAREST,
    fabric:{type:'HoppingSurface',uniforms:{atlas,biomes:C.Material.DefaultImageId,tuftAtlas:C.Material.DefaultImageId,clouds:1.0,meadows:1.0,grassTime:0.0,...seaUniforms(C)},source:`
${waterSource}
${groundSource}
${coverSource}
czm_material czm_getMaterial(czm_materialInput inputData){
  czm_material m=czm_getDefaultMaterial(inputData);
  vec3 eye=inputData.positionToEyeEC;
  float dist=length(eye);
  vec3 world=(czm_inverseView * vec4(-eye,1.)).xyz;
  vec3 up=hdUp(world);
  vec2 uv=hdUV(up);
  vec3 face=normalize(cross(dFdx(eye),dFdy(eye)));
  vec3 normal=normalize(czm_inverseViewRotation*face);
  normal*=sign(dot(normal,up)+.000001);
  vec3 east=hdEast(up),north=cross(up,east);
  float h=inputData.height;
  vec3 color;
  if(h<.2){
    color=anyWater(czm_inverseViewRotation*eye,up,east,north);
  }else{
    vec3 base=textureLod(atlas,uv,0.).rgb;
    color=hdGround(world,up,normal,base,h,dist);
    if(meadows>.5&&dist<50000.&&h>.65&&h<2950.){
      ivec2 cell=clamp(ivec2(uv*vec2(3600.,1800.)),ivec2(0),ivec2(3599,1799));
      float biome=texelFetch(biomes,ivec2(cell.x/4,cell.y),0)[cell.x%4];
      if(biome>.5)color*=hdCover(world,up,normal,h,dist,grassTime,tuftAtlas);
    }
  }
  color=mix(color,vec3(.60,.78,.89),smoothstep(1200.,24000.,dist)*.88*(1.-smoothstep(35000.,145000.,dist)));
  vec3 eyeDir=normalize(czm_inverseViewRotation*eye);
  float facing=max(0.,dot(eyeDir,up));
  float orbit=smoothstep(800000.,8000000.,dist);
  if(clouds>.5&&orbit>0.){
    vec2 p=vec2(up.x-.53*up.y,up.z+.16*up.y)*vec2(6.,14.);
    p.x+=.45*sin(p.y*.75);
    float f=.57*hdNoise(p)+.28*hdNoise(p*2.5)+.15*hdNoise(p*6.);
    color=mix(color,vec3(.94,.97,1.),orbit*smoothstep(.65,.8,f)*.8);
  }
  color*=1.-orbit*.41*(1.-facing);
  color*=1.-orbit*.55*smoothstep(.15,.95,dot(up,normalize(czm_inverseViewRotation*vec3(1.,-.45,0.))));
  color=mix(color,vec3(.26,.75,1.),orbit*pow(1.-facing,3.)*.8);
  m.diffuse=clamp(color,0.,1.);
  m.alpha=1.;
  return m;
}`}
  });
  material.uniforms.biomes=biomes;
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
