import {plants} from '../magic/surface.js';
import {side,spacing} from '../weather/air.js';

export const vertexShaderSource=`
in vec3 point;
in vec4 pigment;
in vec4 root;
in vec4 traits;
in vec4 spray;
uniform sampler2D localMap;
${plants}
uniform vec2 airShift;
uniform vec3 focus;
uniform vec3 eyeLocal;
uniform vec3 sunWorld;
uniform float seconds;
uniform float detached;
uniform float visibility;
out vec3 leafColor;
out vec3 atlasCoord;
out vec3 woodPoint;
out float crownLight;
void main(){
  float angle=traits.x,part=pigment.w;
  bool dry=traits.z>.5,fallen=traits.z>1.5;
  bool grove=traits.z<-.5;
  vec3 p=point;
  vec4 traceGround=traceSpell(root.xy-focus.xy);
  float size=root.w*visibility*(1.-smoothstep(.18,.77,traceGround.y));
  // Fade only the intervening branches in follow mode. Leave the roof intact.
  vec3 axis=eyeLocal-focus;
  float t=clamp(dot(root.xy-focus.xy,axis.xy)/max(dot(axis.xy,axis.xy),.01),0.,1.);
  vec3 delta=focus+axis*t-root.xyz;
  float corridor=min(size*.19,4.)+1.;
  if(!grove && detached<.5){
    float overlap=smoothstep(-2.5,-.3,delta.z)*(1.-smoothstep(size*.96,size*1.35,delta.z));
    size*=mix(1.,smoothstep(corridor*.45,corridor,length(delta.xy)),overlap);
  }
  if(size<.01 || (dry && part>.5) || (part==2. && traits.y<.902)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  if(fallen)p.xz=vec2(p.z,-p.x+.05+p.z*traits.w);
  mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  p.xy=turn*p.xy;
  float phase=angle*2.+seconds*1.83;
  float flutter=0.;
  if(!fallen&&!grove){
    vec2 uv=.5+(root.xy-focus.xy+airShift)/${(side*spacing).toFixed(1)};
    vec2 wind=(textureLod(localMap,uv,0.).rg*255.-128.)/3.;
    vec2 direction=wind/max(1.,length(wind));
    float speed=min(length(wind)*.095,1.);
    float gust=.72+.28*sin(phase+3.*p.z);
    float flex=mix(.18,.04,smoothstep(1.,5.,size));
    p.xy+=direction*speed*gust*flex*p.z*p.z;
    if(part>.5){
      flutter=speed*sin(phase*2.1+dot(p.xy,vec2(19.,13.)));
      p.z+=flutter*.009;
      if(part>2.){
        float age=fract(seconds*.195+part*.031+angle);
        p.xy+=direction*age*5.*speed*min(10./size,1.)+vec2(sin(age*18.),cos(age*21.))*.025;
        p.z-=age*age*.82;
        flutter=age*65.;
        if(speed<.095||age>.975){gl_Position=vec4(2.,2.,2.,1.);return;}
      }
    }
  }
  vec3 sun=sunWorld*mat3(czm_model);
  vec3 pos=root.xyz+p*size;pos.z+=traceGround.x;
  if(grove)pos.z=root.z+point.z*traits.w*visibility;
  vec4 ec=czm_modelView*vec4(pos,1.);
  vec2 corner=sign(spray.xy);
  float roll=spray.z+.145*flutter;
  vec2 lateral=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*spray.xy;
  if(grove){
    float overhead=abs(dot(czm_viewRotation*czm_model[2].xyz,vec3(0.,0.,1.)));
    lateral.y*=mix(min(.84,traits.w/max(1.,size)),1.,overhead);
  }
  ec.xy+=lateral*size;
  vec2 uv=corner*.48+.5;
  atlasCoord=vec3((vec2(mod(spray.w,4.),3.-floor(spray.w*.25))+uv)*.25,spray.w);
  woodPoint=point*size;
  vec3 normal=normalize(vec3(p.xy,p.z-.72)+vec3(.00001));
  float backlight=max(0.,dot(normalize(pos-eyeLocal),sun));
  crownLight=.72+.35*max(0.,normal.z)+.24*dot(normal,sun)+.17*pow(backlight,4.);
  float facing=dot(lateral,(czm_viewRotation*sunWorld).xy);
  crownLight+=facing*.83;
  leafColor=pigment.rgb*traits.y;
  if(part==1.)leafColor*=mix(vec3(.69,.93,.95),vec3(1.24,1.15,.79),smoothstep(.47,1.41,crownLight));
  if(grove)crownLight=.8+.35*normal.z+.24*dot(normal,sun)+.84*facing;
  if(spellFocus.z>.5)leafColor+=fireLight(pos.xy-focus.xy+spellFocus.xy)*(.29/(1.+abs(pos.z-root.z)*.36));
  if(dry)leafColor=mix(leafColor,vec3(.31,.26,.215),.35);
  gl_Position=czm_projection*ec;
}`;
export const fragmentShaderSource=`
uniform sampler2D leafSheet;
in vec3 leafColor;
in vec3 atlasCoord;
in vec3 woodPoint;
in float crownLight;
float speckle(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float bark(vec2 p){
  vec2 f=fract(p),i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(speckle(i),speckle(i+vec2(1.,0.)),f.x),
             mix(speckle(i+vec2(0.,1.)),speckle(i+1.),f.x),f.y);
}
void main(){
  vec3 col=leafColor;
  if(atlasCoord.z>-.5){
    vec4 texel=texture(leafSheet,atlasCoord.xy);
    if(texel.a<.36)discard;
    float light=mix(crownLight,1.17,step(11.5,atlasCoord.z)*(1.-step(14.5,atlasCoord.z)));
    col*=texel.rgb*(.49+.62*light);
    col+=vec3(.12,.077,.016)*smoothstep(1.02,1.5,light)*texel.r;
    col+=vec3(.6,.39,.05)*max(0.,texel.r-texel.b);
  }else{
    vec2 p=vec2(woodPoint.x+woodPoint.y*.72,woodPoint.z);
    float moss=bark(p*2.)+.37*bark(p*13.);
    float strip=bark(p*vec2(17.,1.2)+moss*1.8);
    col=mix(col,vec3(.29,.40,.145),smoothstep(.79,.99,moss)*.84);
    col*=vec3(.84,.96,1.)*(.44+.68*smoothstep(.24,.8,strip)+.23*moss);
  }
  out_FragColor=vec4(col/(1.+max(vec3(0.),col-.64)*.92),1.);
}`;
