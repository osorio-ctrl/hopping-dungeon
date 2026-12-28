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
// Camera-relative coordinates preserve sub-metre detail on the globe.
// Integer lattice wrapping keeps the texture fixed when the phase rolls over.
float hdGrain(vec3 delta){
  vec2 p=detailPhase+vec2(delta.x+.35*delta.z,delta.y+.76*delta.z);
  p=mod(p*2.,8192.);
  vec2 i=floor(p),j=mod(i+1.,8192.),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hdHash(i),hdHash(vec2(j.x,i.y)),f.x),
    mix(hdHash(vec2(i.x,j.y)),hdHash(j),f.x),f.y);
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
// Continuous warp in Earth-fixed coordinates. Longitude repeats at the
// dateline, and the distortion vanishes at the poles. No screen-space drift.
vec4 hdLand(sampler2D palette,vec3 up,float dist){
  vec2 p=vec2(up.x+.41*up.z,up.y-.83*up.z)*6371000.;
  vec2 q=vec2(up.z-.57*up.y,up.x+.61*up.y)*6371000.;
  vec2 warp=vec2(hdNoise(p/6900.),hdNoise(q/5300.))-.5;
  warp+=.33*(vec2(hdNoise(q/1350.),hdNoise(p/1640.))-.5);
  warp+=.075*(vec2(hdNoise(p/225.),hdNoise(q/290.))-.5);
  vec2 uv=hdUV(up)+warp*vec2(.76/3600.,.76/1800.)*(1.-smoothstep(.98,1.,abs(up.z)));
  float lod=clamp(log2(max(1.,dist/1900000.)),0.,4.);
  return textureLod(palette,uv,lod);
}
float hdIce(vec3 up,float h,float grade,float variation){
  float latitude=abs(up.z);
  float snowLine=4650.-1900.*smoothstep(.32,.83,latitude)-2110.*smoothstep(.83,.97,latitude);
  return smoothstep(-240.,210.,h-snowLine+430.*(variation-.45)-grade*1750.);
}
vec3 hdGround(vec3 world,vec3 up,vec3 normal,vec3 base,float h,float dist,vec3 delta){
  vec3 east=hdEast(up),north=cross(up,east);
  float grade=1.-abs(dot(up,normal));
  vec2 p=vec2(world.x+world.z*.35,world.y+world.z*.76);
  float closeUp=1.-smoothstep(300000.,2100000.,dist);
  float micro=1.-smoothstep(100.,1900.,dist);
  float broad=hdNoise(p/1180.);
  float fine=hdNoise(p*.073);
  float grain=micro>0.?hdGrain(delta):.5;
  float variation=mix(broad,fine,1.-smoothstep(1600.,26000.,dist));
  // Dark ravines and sunlit crests come from the rendered triangles.
  float alpine=smoothstep(1280.,3050.,h+390.*(broad-.5));
  float rock=smoothstep(.045,.29,grade+.07*(variation-.5));
  vec3 stone=mix(vec3(.34,.305,.34),vec3(.64,.59,.51),variation);
  vec3 land=mix(base,vec3(.32,.48,.27),.48*alpine);
  land=mix(land,stone,max(rock,.74*alpine));
  float snow=hdIce(up,h,grade,variation);
  land=mix(land,mix(vec3(.72,.84,.90),vec3(.96,.98,1.),variation),snow);
  // Dry land may be inside a coarse ocean texel. Add detail all the way
  // down to the wet line, including the first metre above sea level.
  float beach=1.-smoothstep(1.2,5.+7.*fine,h);
  float cold=smoothstep(.83,.96,abs(up.z));
  float crag=max(cold,smoothstep(.015,.20,grade));
  vec3 sand=mix(vec3(.66,.52,.33),vec3(.95,.84,.59),fine);
  vec3 shingle=mix(vec3(.26,.27,.32),vec3(.59,.56,.51),fine);
  vec3 shore=mix(sand,shingle,crag);
  float wet=1.-smoothstep(.18,.7+fine*.85,h);
  shore*=mix(vec3(1.),vec3(.60,.71,.78),wet);
  land=mix(land,shore,beach*(1.-snow));
  land*=1.+.13*(broad-.5)+micro*(.21*(fine-.5)+.21*(grain-.5));
  vec3 sun=normalize(up*.73-east*.68+north*.46);
  float shade=dot(normal,sun);
  float relief=smoothstep(2400.,42000.,dist)*(1.-smoothstep(480000.,1600000.,dist));
  float lit=.46+.59*max(0.,shade)+relief*.46*(shade-dot(up,sun));
  lit=clamp(lit,.29,1.36);
  land*=mix(vec3(.8,.93,1.13),vec3(1.06,1.02,.94),lit-.35)*lit;
  vec3 distant=mix(base,vec3(.87,.94,1.),snow);
  return mix(distant,land,closeUp);
}
`;

// Beyond the individual cards the ground still carries the meadow. The
// sampling footprint widens with distance, so the far field cannot alias
// into isolated bright pixels or terminate at the chunk boundary.
export const coverSource=`
float hdCover(vec3 world,vec3 up,vec3 normal,float height,float dist,float time,sampler2D plants){
  float habitat=smoothstep(1.4,6.,height)*(1.-smoothstep(2750.,2950.,height))
    *smoothstep(.673,.84,dot(normal,up))*(1.-smoothstep(.85,.945,abs(up.z)));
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
