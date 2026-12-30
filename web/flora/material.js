import {portalHeader} from '../caves/portal.js';
import {apertureHeader} from '../mage/visibility.js';
import {brushingSource} from './contact.js';
import {optics} from './optics.js';
import {plants} from '../magic/surface.js';
import {side,spacing} from '../weather/air.js';

export const vertexShaderSource=`
${portalHeader}
in vec3 point;
in vec4 pigment;
in vec4 root;
in vec4 traits;
in vec4 spray;
uniform sampler2D localMap;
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
uniform vec4 crownPressure;
out vec3 leafColor;
out vec3 canopyUV;
out vec3 facet;
out vec3 woodPoint;
out vec3 lightDir;
void main(){
  if(caveEye.w>0.&&caveOpen(mat3(czm_model)*(root.xyz-czm_inverseModelView[3].xyz))){gl_Position=vec4(2.,2.,2.,1.);return;}
  float angle=traits.x,part=pigment.w;
  bool detached=traits.z>=4.;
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
  if(detached&&part>.5){
    // Compress the lower half toward the woody axis, preserving attachment
    // to branches. The normal is up in the rolling log's frame.
    vec3 up=crownPressure.xyz;
    float sag=max(0.,-dot(p.xy,up.xy));
    p+=up*(sag*.86*crownPressure.w);
  }
  float phase=angle*1.27+seconds*2.38;
  if(!fallen&&!grove&&!detached){
    vec2 uv=.5+(root.xy-focus.xy+airShift)/${(side*spacing).toFixed(1)};
    vec2 wind=(textureLod(localMap,uv,0.).rg*255.-128.)/3.;
    // Keep the roots still. A moving gust crosses neighbouring crowns.
    // Use the unquantized observation for breezes below one texture step.
    wind=mix(wind,airWind,.32*(1.-smoothstep(.15,.8,length(wind))));
    float magnitude=length(wind);
    vec2 direction=wind/max(.06,magnitude);
    float speed=sqrt(min(1.,magnitude*.16));
    phase-=dot(root.xy-focus.xy,direction)*.61;
    float gust=.54+.54*sin(phase+1.5*p.z)+.19*sin(phase*1.81+.9*p.z);
    float flex=mix(.35,.109,smoothstep(1.,5.,size));
    vec2 side=vec2(-direction.y,direction.x);
    p.xy+=speed*flex*p.z*p.z*(direction*gust+side*(.28*cos(phase*.81)));
    if(part>.5){
      float flutter=speed*sin(phase*2.34+dot(p.xy,vec2(10.,7.)));
      p.xy+=side*flutter*.024*max(0.,p.z);
      p.z+=flutter*.017*max(0.,p.z);
      if(part>2.){
        float age=fract(seconds*.195+part*.031+angle);
        p.xy+=direction*age*5.*speed*min(10./size,1.)+vec2(sin(age*18.),cos(age*21.))*.025;
        p.z-=age*age*.82;
        if(speed<.095||age>.975){gl_Position=vec4(2.,2.,2.,1.);return;}
      }
    }
  }
  vec3 sun=sunWorld*mat3(czm_model);
  vec3 pos=root.xyz+p*size;pos.z+=traceGround.x;
  if(grove)pos.z=root.z+point.z*traits.w*visibility;
  // Anchor the leaf pattern to the grove itself, independent of camera
  // movement and local-origin changes.
  canopyUV=vec3(0.);
  if(part==1.&&!detached){
    if(grove)canopyUV=vec3(point.xy*24.,point.z*14.+30.);
    else if(root.w>3.&&distance(root.xyz,eyeLocal)>45.)
      canopyUV=point*21.+vec3(0.,0.,30.);
  }
  // Bend from the root on shrubs and at the touched leaves on trees.
  // Skip the pressure calculation entirely outside the local interaction ring.
  if(!grove&&!fallen&&!detached&&(size<2.5||part>.5)){
    vec3 local=vec3(pos.xy-focus.xy,pos.z+baseAltitude);
    if(dot(local.xy,local.xy)<(herd0.w>0.?1600.:2.)){
      vec2 pressure=brushPressure(local);
      float flex=smoothstep(.02,.54,p.z*size);
      pos.xy+=pressure*flex*min(.37,.33*size);
      pos.z-=dot(pressure,pressure)*flex*min(.18,.17*size);
    }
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
in vec3 leafColor;
in vec3 canopyUV;
in vec3 facet;
in vec3 woodPoint;
in vec3 lightDir;
void main(){
  vec3 n=normalize(cross(dFdx(woodPoint),dFdy(woodPoint)));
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
  if(treeBatch?hdForeground(mageWindow):hdBlocker(mageWindow,false))discard;
  out_FragColor=vec4(col,1.);
}`;
