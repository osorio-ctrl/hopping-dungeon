import {shadeHeader,shadeSource} from '../mage/shadows.js';
import {plants} from '../magic/surface.js';
import {side,spacing} from '../weather/air.js';
import {groundSource} from './ground.js';
// Beyond the Last Dawn · createGrassMaterial.js, TSL translated to GLSL ES 3.
// Local frame has east, north and height axes. Beyond uses east, up and south.
export const vertexShaderSource=`
${shadeHeader}
${shadeSource}
in vec4 corner;
in vec3 grassRoot;
in vec2 grassSize;
in vec3 groundNormal;
uniform sampler2D surfaceAtlas;

uniform vec2 airWind;
uniform vec3 pool;
uniform sampler2D currentMap;
uniform vec2 airShift;
uniform sampler2D localMap;
${plants}
uniform float reach;
uniform float growth;

uniform vec3 sunWorld;
${groundSource}

in vec3 grassInfo;
uniform sampler2D grassNoise;
uniform vec3 player;
uniform vec4 herd0,herd1,herd2,herd3,herd4,herd5,herd6,herd7;
vec2 brushing(vec3 root,vec4 track){
  vec2 p=root.xy-track.xy;
  float weight=max(0.,1.-dot(p,p)/max(.001,track.w*track.w));
  return p*(weight*weight*3.8/max(.15,track.w))*max(0.,1.-abs(root.z-track.z)*.46);
}
uniform vec3 viewPos;
uniform float seconds;
uniform float visibility;

flat out float bladeLight;
out vec3 bladeColor;

void main(){
  vec2 root=grassRoot.xy*vec2(1.,-1.);
  float seed=grassInfo.x, tier=grassInfo.z;
  vec2 offset=(grassRoot.xy-player.xy)*vec2(1.,-1.);
  float distanceXZ=length(offset);
  float fade=tier>1.5?1.-smoothstep(42.,72.,distanceXZ):
    tier>.5?1.-smoothstep(96.,144.,distanceXZ):1.-smoothstep(.62*reach,reach,distanceXZ);
  fade*=1.-smoothstep(.72*reach,reach,distanceXZ);
  // Skip wind and terrain shading for fully faded instances.
  vec4 traceGround=traceSpell(grassRoot.xy-player.xy);
  if(fade<=0.||traceGround.y>.26||traceGround.x<-.09||traceGround.x>.55){
    gl_Position=vec4(2.,2.,2.,1.);

    bladeColor=vec3(0.);bladeLight=1.;
    return;
  }
  vec3 world=(czm_model*vec4(grassRoot.xy,grassRoot.z+.025,1.)).xyz;
  vec3 normal=normalize(mat3(czm_model)*groundNormal);
  vec3 up=hdUp(world);
  // Sample the biome once per vertex without repeating the terrain's
  // geological detail, triplanar tufts and material noise on every blade.
  float h=grassRoot.z+.025;
  vec4 surface=textureLod(surfaceAtlas,hdUV(up),0.);
  fade*=smoothstep(.0,.65,surface.a)*smoothstep(1.4,6.,h)
    *(1.-smoothstep(.85,.945,abs(up.z)));
  float t=(floor(seconds*5.+seed)-seed)/5.;
  vec2 localUV=.5+(grassRoot.xy-player.xy+airShift)/${(side*spacing).toFixed(1)};
  vec2 flow=(textureLod(localMap,localUV,0.).rg*255.-128.)*vec2(1.,-1.)/3.;
  vec2 drift=root-t*flow*.22;
  float a=textureLod(grassNoise,drift*.071,0.).r;
  float b=textureLod(grassNoise,drift*.0568,0.).r;
  float wind=(clamp(a*b+.365,0.,1.)-.5)*1.3;
  float sway=sin(t*.7+seed*6.283185)*.12;

  float push=.85*(1.-smoothstep(0.,1.25,distanceXZ))*
    (1.-smoothstep(.5,1.5,abs(grassRoot.z-player.z)));
  vec2 bend=flow/max(14.,length(flow))*(.48+.65*wind)+push*offset/max(distanceXZ,.001);
  if(distanceXZ<40.&&herd0.w>0.){
    vec3 blade=vec3(grassRoot.xy-player.xy,grassRoot.z);
    vec2 pressure=brushing(blade,herd0)+brushing(blade,herd1)+brushing(blade,herd2)+brushing(blade,herd3)
       +brushing(blade,herd4)+brushing(blade,herd5)+brushing(blade,herd6)+brushing(blade,herd7);
    bend+=pressure*vec2(1.,-1.)/max(1.,length(pressure));
  }
  float soaked=0.;
  if(pool.z>0.&&distanceXZ<70.){
    vec2 local=(grassRoot.xy-player.xy+pool.xy)*pool.z;
    if(max(abs(local.x),abs(local.y))<.5){
      vec4 river=textureLod(currentMap,.5+local,0.);
      vec2 current=(river.rg*255.-128.*river.a)*vec2(1.,-1.)/16.;
      soaked=smoothstep(.025,.3,river.b);
      bend+=soaked*current/max(2.7,length(current));
    }
  }
  float compression=clamp(length(bend)*.65+soaked*.52,0.,.91);
  float farScale=smoothstep(13.,72.,distanceXZ);
  float r=fract(seed*17.371);
  float variant=grassInfo.y>.5?2.:step(.25,r)+step(.75,r);
  float y=corner.z, flex=pow(y,1.4);
  vec2 size=grassSize*vec2(1.+1.5*farScale,1.+.24*farScale)*fade*visibility*growth;
  // Leave clearings between groups of shoots and vary their height
  // independently of the wind, which still bends the complete block.
  float heightPatch=textureLod(grassNoise,root*.19,0.).r;
  size.y*=grassInfo.y>.5?1.:mix(.49,1.03,smoothstep(.2,.76,heightPatch+.28*(r-.5)));
  size.x*=(1.-y*(abs(wind)*.18+push*.22))*(variant==1.?.85:1.);
  float ang=floor(seed*4.)*.392699;
  mat2 turn=mat2(cos(ang),sin(ang),-sin(ang),cos(ang));
  vec2 lateral=turn*(corner.xy*size.x*mix(1.1,1.66,farScale)+vec2(sway*size.y*flex,0.));
  if(corner.w==6.){
    vec2 v=viewPos.xy-grassRoot.xy;
    lateral=vec2(-v.y,v.x)/max(.001,length(v))*corner.x*size.x;
  }
  vec2 xy=grassRoot.xy+lateral+bend*vec2(1.,-1.)*size.y*flex;
  float z=grassRoot.z+traceGround.x+y*size.y*(1.-compression*flex);
  gl_Position=czm_modelViewProjection*vec4(xy,z,1.);
  float alpine=smoothstep(1280.,3050.,h);
  vec3 tint=mix(surface.rgb,vec3(.383,.444,.327),alpine);
  tint=mix(tint,vec3(.79,.86,.93),hdIce(up,h,1.-abs(dot(normal,up)),heightPatch));
  tint*=.49+.55*max(0.,dot(normal,sunWorld));
  float brush=textureLod(grassNoise,root*.038,0.).r;
  float meadow=smoothstep(.015,.15,tint.g-tint.r)*smoothstep(.014,.11,tint.g-tint.b);
  float patchLight=smoothstep(.29,.63,brush+.12*(seed-.5));
  vec3 tips=mix(vec3(.93,1.12,.83),vec3(1.73,1.44,.78),patchLight);
  float living=surface.a*(1.-smoothstep(.70,.87,abs(up.z)));
  tint=mix(tint,tint.g*mix(vec3(.54,1.14,.52),vec3(.98,1.39,.46),patchLight),.62*living);
  bladeColor=tint*mix(.83,1.28+.12*seed,y);
  bladeColor*=mix(vec3(1.),tips,meadow*(.34+.66*y));
  bladeColor*=mix(vec3(1.),vec3(.49,.71,.81),traceGround.z);
  if(spellFocus.z>.5)bladeColor+=fireLight(grassRoot.xy-player.xy+spellFocus.xy)*(.15+.33*y);
  bladeColor+=vec3(.105,.057,.003)*meadow*patchLight*y;
  if(grassInfo.y>.5&&y>.4)bladeColor=mix(bladeColor,mix(vec3(1.,.85,.28),vec3(.84,.56,.98),step(.5,seed)),.89);
  vec2 axis=corner.w==2.?vec2(0.,-1.):corner.w==3.?vec2(1.,0.):corner.w==4.?vec2(0.,1.):vec2(-1.,0.);
  vec3 N=corner.w==1.?vec3(0.,0.,1.):vec3(turn*axis,0.);
  bladeLight=corner.w==6.?1.:.71+.39*max(0.,dot(mat3(czm_model)*N,sunWorld))+.18*N.z;
  if(distanceXZ<55.)bladeColor*=groundShadow(mat3(czm_model)*(vec3(xy,z)-viewPos));
}`;
export const fragmentShaderSource=`

flat in float bladeLight;
in vec3 bladeColor;
void main(){
  out_FragColor=vec4(bladeColor*bladeLight,1.);
}`;
