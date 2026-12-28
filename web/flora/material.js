import {side,spacing} from '../weather/air.js';

export const vertexShaderSource=`
in vec3 point;
in vec4 pigment;
in vec4 root;
in vec4 traits;
uniform sampler2D localMap;
uniform vec2 airShift;
uniform vec3 focus;
uniform vec3 eyeLocal;
uniform vec3 sunWorld;
uniform float seconds;
uniform float detached;
uniform float visibility;
out vec3 leafColor;
void main(){
  float angle=traits.x;
  float part=pigment.w;
  bool dry=traits.z>.5;
  bool fallen=traits.z>1.5;
  vec3 p=point;
  float size=root.w*visibility;
  // Keep a sight line to the mage. A free flight can go under the canopy.
  vec3 axis=eyeLocal-focus;
  float t=clamp(dot(root.xy-focus.xy,axis.xy)/max(dot(axis.xy,axis.xy),.01),0.,1.);
  vec3 delta=focus+axis*t-root.xyz;
  float corridor=min(size*.46,7.)+1.;
  if(detached<.5 && delta.z<size*1.17 && delta.z>-1.5){
    size*=smoothstep(corridor*.64,corridor,length(delta.xy));
  }
  if(size<.01 || (dry && part>.5) || (part==2. && traits.y<.947)){
    gl_Position=vec4(2.,2.,2.,1.);
    leafColor=vec3(0.);
    return;
  }
  if(fallen)p.xz=vec2(p.z,-p.x+.05+p.z*traits.w);
  mat2 rotatePlant=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  p.xy=rotatePlant*p.xy;
  float phase=angle*2.+seconds*1.83;
  if(!fallen){
    vec2 uv=.5+(root.xy-focus.xy+airShift)/${(side*spacing).toFixed(1)};
    vec2 wind=(textureLod(localMap,uv,0.).rg*255.-128.)/3.;
    vec2 direction=wind/max(1.,length(wind));
    float speed=min(length(wind)*.095,1.);
    float gust=.72+.28*sin(phase+3.*p.z);
    float flex=mix(.17,.034,smoothstep(1.,5.,size));
    p.xy+=direction*speed*gust*flex*p.z*p.z;
    if(part>.5){
      p.z+=speed*.009*sin(phase*3.4+dot(p.xy,vec2(14.,8.)));
      if(part>2.){
        float age=fract(seconds*.195+part*.031+angle);
        float travel=age*5.*speed;
        p.xy+=direction*travel*min(10./size,1.)+vec2(sin(age*18.),cos(age*21.))*.025;
        p.z-=age*age*.82;
        if(speed<.095||age>.975)p=vec3(0.);
      }
    }
  }
  vec3 sun=sunWorld*mat3(czm_model);
  float sideLight=clamp(dot(p.xy,sun.xy)*.64,-.24,.22);
  leafColor=pigment.rgb*traits.y*(.84+.21*point.z+sideLight);
  if(dry)leafColor=mix(leafColor,vec3(.31,.26,.215),.35);
  gl_Position=czm_modelViewProjection*vec4(root.xyz+p*size,1.);
}`;
export const fragmentShaderSource=`
in vec3 leafColor;
void main(){out_FragColor=vec4(leafColor,1.);}`;
