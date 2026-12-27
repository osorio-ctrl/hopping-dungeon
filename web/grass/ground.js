// One definition of the geodetic lookup, material, light and rock/snow
// transitions for both the globe fragments and the base of each blade.
export const groundSource=`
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
vec3 hdUp(vec3 world){
  return normalize(world*vec3(1.,1.,1.0067395));
}
vec3 hdEast(vec3 up){
  return normalize(vec3(-up.y,up.x,.00001));
}
vec2 hdUV(vec3 up){
  return vec2(.5+atan(up.y,up.x)/6.2831853,.5+asin(clamp(up.z,-1.,1.))/3.14159265);
}
vec3 hdGround(vec3 world,vec3 up,vec3 normal,vec3 base,float h,float dist){
  vec3 east=hdEast(up),north=cross(up,east);
  float grade=1.-abs(dot(up,normal));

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
  return color;
}
`;

// Beyond the individual cards the ground still carries the meadow. The
// sampling footprint widens with distance, so the far field cannot alias
// into isolated bright pixels or terminate at the chunk boundary.
export const coverSource=`
float hdCover(vec3 world,vec3 up,vec3 normal,float height,float dist,float time,sampler2D plants){
  float habitat=smoothstep(.65,2.,height)*(1.-smoothstep(2750.,2950.,height))
    *smoothstep(.673,.84,dot(normal,up))*(1.-smoothstep(.93,.956,abs(up.z)));
  if(habitat<=0.)return 1.;
  vec2 p=vec2(world.x+world.z*.35,world.y+world.z*.76);
  float broad=hdNoise(p*.021),patches=hdNoise(p*.087);
  float sway=sin(dot(p,vec2(.23,.17))+time*1.2+3.*patches);
  float blade=hdNoise(p*vec2(1.75,.67)+.21*sway);
  float tufts=(blade-.46)*.38*(1.-smoothstep(80.,430.,dist));
  // Project the original clump silhouettes into the distant ground cover.
  // Mip-filter at the projected footprint before blending into larger patches.
  if(dist>45.&&dist<1600.){
    vec2 q=p*.42+vec2(.055*sway,.13*broad);
    float tile=floor(3.*hdHash(floor(q)));
    vec2 uv=(vec2(256.*tile,0.)+8.5+239.*fract(q))/vec2(1024.,256.);
    float lod=clamp(log2(dist*.18),1.,6.);
    float silhouette=textureLod(plants,uv,lod).a;
    tufts+=(silhouette-.26)*.32*smoothstep(45.,95.,dist)*(1.-smoothstep(420.,1600.,dist));
  }
  float ripples=(patches-.47)*.24*(1.-smoothstep(300.,2200.,dist));
  float detail=tufts+ripples+(broad-.4)*.18+.036*sway*(1.-smoothstep(90.,600.,dist));
  return 1.+habitat*(.065+detail)*(1.-smoothstep(12000.,50000.,dist));
}
`;
