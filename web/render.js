import {waterSource} from './anywater/surface.js';
import {seaUniforms} from './anywater/ocean.js';
// Terrain vertices are untouched. All shading uses Cesium's actual 3D surface.
export function appearance(C,scene,atlas){
  const material=new C.Material({
    translucent:false,
    minificationFilter:C.TextureMinificationFilter.NEAREST,
    magnificationFilter:C.TextureMagnificationFilter.NEAREST,
    fabric:{type:'HoppingSurface',uniforms:{atlas,clouds:1.0,...seaUniforms(C)},source:`
${waterSource}
float hdHash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float hdNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hdHash(i),hdHash(i+vec2(1,0)),f.x),
    mix(hdHash(i+vec2(0,1)),hdHash(i+1.),f.x),f.y);
}
czm_material czm_getMaterial(czm_materialInput inputData){
  czm_material m=czm_getDefaultMaterial(inputData);
  vec3 eye=inputData.positionToEyeEC;
  float dist=length(eye);
  vec3 world=(czm_inverseView * vec4(-eye,1.)).xyz;
  vec3 up=normalize(world*vec3(1.,1.,1.0067395));
  vec2 uv=vec2(.5+atan(up.y,up.x)/6.2831853,.5+asin(clamp(up.z,-1.,1.))/3.14159265);
  vec3 base=texture(atlas,uv).rgb;
  vec3 face=normalize(cross(dFdx(eye),dFdy(eye)));
  vec3 normal=normalize(czm_inverseViewRotation*face);
  normal*=sign(dot(normal,up)+.000001);
  vec3 east=normalize(vec3(-up.y,up.x,.00001));
  vec3 north=cross(up,east);
  float grade=1.-abs(dot(up,normal));
  float h=inputData.height;
  vec2 cell=floor(vec2(world.x+world.z*.35,world.y+world.z*.76)*1.5);
  float variation=hdNoise(cell*.055);
  float grain=floor(hdHash(cell)*4.)/4.;
  float closeUp=1.-smoothstep(160000.,1250000.,dist);
  float micro=1.-smoothstep(100.,1900.,dist);
  vec3 land=base;
  if(h>600. && h<3300. && abs(up.z)<.88 && min(base.b,base.g)>.56)
    land=mix(vec3(.24,.46,.29),vec3(.54,.62,.31),variation);
  if(h>1.){
    if(base.b>base.r*1.18 && base.b>base.g*1.04)land=vec3(.31,.54,.30);
    float rock=smoothstep(.09,.34,grade+.06*(variation-.5));
    vec3 stone=mix(vec3(.38,.34,.39),vec3(.63,.56,.50),variation);
    float snow=smoothstep(3000.,3850.,h+310.*variation+500.*abs(up.z)-grade*1750.);
    land=mix(land,stone,max(rock,.68*smoothstep(1500.,2900.,h)));
    land=mix(land,vec3(.87,.94,1.),snow);
    land*=1.+micro*(.23*(variation-.5)+.16*(grain-.4));
  }
  float shade=dot(normal,normalize(up*.73-east*.68+north*.46));
  float lit=.46+.59*max(0.,shade);
  land*=mix(vec3(.8,.93,1.13),vec3(1.06,1.02,.94),lit-.35)*lit;
  vec3 color=mix(base,land,closeUp);
  if(h<.2)color=anyWater(czm_inverseViewRotation*eye,up,east,north);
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
