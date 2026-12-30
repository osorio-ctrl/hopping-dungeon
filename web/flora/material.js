import {gustShader} from '../weather/gust-map.js';
import {plantWind} from './wind.js';
import {portalHeader} from '../caves/portal.js';
import {apertureHeader} from '../mage/visibility.js';
import {brushingSource} from './contact.js';
import {optics} from './optics.js';
import {plants} from '../magic/surface.js';
import {side,spacing} from '../weather/air.js';

export const vertexShaderSource=`
${portalHeader}
${plantWind}
in vec3 point;
in vec4 pigment;
in vec4 root;
in vec4 traits;
in vec4 spray;
in vec4 touchPoint;
in vec3 leafTilt;
uniform sampler2D localMap;
${gustShader}
${plants}
uniform vec2 airShift;
uniform vec2 airWind;
${brushingSource}
uniform float baseAltitude;
uniform vec3 focus;
uniform vec3 eyeLocal;
uniform vec3 sunWorld;
uniform float seconds;
uniform float visibility;
flat out float erosion;
out vec3 leafColor;
out vec3 canopyUV;
out vec3 facet;
out vec3 woodPoint;
out vec3 lightDir;
void main(){
  if(caveEye.w>0.&&caveOpen(mat3(czm_model)*(root.xyz-czm_inverseModelView[3].xyz))){gl_Position=vec4(2.,2.,2.,1.);return;}
  float angle=traits.x,part=pigment.w;
  bool detached=traits.z>=4.;
  erosion=detached?traits.w:(traits.z>=0.&&traits.z<1.5&&traits.w< -2.?-2.-traits.w:0.);
  bool dry=detached?traits.z>4.5:traits.z>.5,fallen=!detached&&traits.z>1.5;
  bool grove=traits.z<-.5;
  vec3 p=point;
  vec4 traceGround=detached?vec4(0.):traceSpell(root.xy-focus.xy);
  float size=root.w*visibility*(1.-smoothstep(.18,.77,traceGround.y));
  if((size<1.9&&!detached&&uprootedByCrab(root.xy-focus.xy)) || traceGround.x<-.09 || size<.01 || (dry && part>.5) || (part==2. && traits.y<.902)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  if(fallen)p.xz=vec2(p.z,-p.x+.05+p.z*traits.w);
  mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  p.xy=turn*p.xy;
  if(!fallen&&!detached&&(!grove||gustActive>.5)){
    vec2 uv=.5+(root.xy-focus.xy+airShift)/${(side*spacing).toFixed(1)};
    vec4 localAir=withGust(textureLod(localMap,uv,0.),root.xy-focus.xy+airShift);
    vec2 wind=(localAir.rg*255.-128.)/3.;
    // Continuous low frequency wind. Phase is fixed to the tree, never the camera.
    // The stem stays anchored. The crown and shoots take the pressure.
    float load=localAir.a*max(0.,p.z)*max(0.,p.z);
    float len=grove?traits.w:size;
    p.xy+=wind/max(4.,length(wind))*load*min(2.8,.27*len)/size;
    p.z-=load*min(.58/size,.14);
    if(!grove){
      wind=mix(airWind,wind,.12);
      if(!swayPlant(p,part,angle,size,seconds,wind)){gl_Position=vec4(2.,2.,2.,1.);return;}
    }
  }
  vec3 sun=sunWorld*mat3(czm_model);
  vec3 pos=root.xyz+p*size;pos.z+=traceGround.x;
  if(grove)pos.z=root.z+p.z*traits.w*visibility;
  // Anchor the leaf pattern to the grove itself, independent of camera
  // movement and local-origin changes.
  canopyUV=vec3(0.);
  if(part==1.&&!detached){
    if(grove)canopyUV=vec3(point.xy*24.,point.z*14.+30.);
    else if(root.w>3.&&distance(root.xyz,eyeLocal)>45.)
      canopyUV=point*21.+vec3(0.,0.,30.);
  }
  if(touchPoint.w>0.&&!detached&&!fallen&&(part>.5||size<2.5)){
    vec3 delta=p*size-touchPoint.xyz;
    float w=(1.-smoothstep(.3,1.,length(delta)/touchPoint.w))*smoothstep(.0,min(.28,size*.42),p.z*size);
    pos.xy+=leafTilt.xy*w;
    pos.z-=min(max(0.,p.z*size*.7),leafTilt.z*w);
  }
  vec4 ec=czm_modelView*vec4(pos,1.);
  woodPoint=pos;
  lightDir=sun;
  vec2 openSide=turn*spray.xy;
  float sky=clamp(-spray.w-1.+dot(openSide,sun.xy),0.,1.);
  float opticalDepth=mix(${optics.thin},${optics.dense},spray.z);
  float passLight=part>.5?(1.-${optics.skin})*exp(-opticalDepth):0.;
  float back=max(0.,dot(normalize(pos-eyeLocal),sun));
  facet=vec3(sky,passLight,back*back*back*passLight);
  leafColor=pigment.rgb*traits.y;
  if(part==1.)leafColor*=mix(vec3(.76,.95,1.05),vec3(1.16,1.09,.83),sky);
  if(!detached&&spellFocus.z>.5)leafColor+=fireLight(pos.xy-focus.xy+spellFocus.xy)*(.29/(1.+abs(pos.z-root.z)*.36));
  if(dry)leafColor=mix(leafColor,vec3(.31,.26,.215),.35);
  gl_Position=czm_projection*ec;
}`;
export const fragmentShaderSource=`
${apertureHeader}
uniform bool treeBatch;
uniform float groveCover;
flat in float erosion;
in vec3 leafColor;
in vec3 canopyUV;
in vec3 facet;
in vec3 woodPoint;
in vec3 lightDir;
void main(){
  vec3 n=normalize(cross(dFdx(woodPoint),dFdy(woodPoint)));
  if(erosion>0.&&fract(dot(floor(woodPoint*5.),vec3(.371,.611,.813)))<erosion)discard;
  float sun=dot(n,lightDir);
  float diffuse=max(0.,sun)*(.38+.62*facet.x);
  float scattered=facet.y*max(-sun,0.)*${optics.scatter}+facet.z*.43;
  vec3 ambient=vec3(.55,.61,.67)+.24*facet.x;
  vec3 col=leafColor*(ambient+vec3(1.,.93,.71)*(.53*diffuse+scattered));
  if(canopyUV.z>0.){
    float footprint=length(fwidth(canopyUV));
    vec3 cell=floor(canopyUV);
    float fleck=fract(52.982*fract(dot(cell,vec3(.06711,.00584,.0367))));
    float contrast=1.-smoothstep(.45,1.6,footprint);
    col*=1.+contrast*(fleck-.5)*.32;
    col+=vec3(.043,.052,.009)*contrast*step(.87,fleck)*facet.x;
  }
  if(treeBatch&&groveCover>0.&&hdForeground(vec4(mageWindow.xy,mageWindow.z*groveCover,mageWindow.w)))discard;
  out_FragColor=vec4(col,1.);
}`;
