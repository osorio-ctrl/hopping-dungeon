// Single scattering approximation. Extinction and phase function are separate,
// as in the Medium and PhaseFunction abstractions used by Lux Renderer.
export function sourceLight(sun,moon,phase){
  const ramp=x=>Math.min(1,Math.max(0,(x-.025)/.19));
  const day=ramp(sun),night=.32*phase*ramp(moon)*Math.min(1,Math.max(0,-sun*12));
  return {moon:night>day,power:Math.max(day,night)};
}
export const scatterSource=`
uniform sampler2D cloudLight;
float transmittance(vec2 xy){
  vec2 uv=.5+xy/24.;
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  vec2 size=vec2(textureSize(cloudLight,0)),grid=uv*size-.5,f=fract(grid);
  vec2 pos=(floor(grid)+.5)/size,dx=vec2(1./size.x,0.),dy=vec2(0.,1./size.y);
  float T=mix(mix(texture(cloudLight,pos).r,texture(cloudLight,pos+dx).r,f.x),
              mix(texture(cloudLight,pos+dy).r,texture(cloudLight,pos+dx+dy).r,f.x),f.y);
  return mix(T,1.,smoothstep(.37,.49,edge));
}
vec3 aerialLight(vec3 col,vec4 cloud,vec3 ray,float depth,float alt,out float direct){
  // Shafts are between the eye and the base, including in front of opaque clouds.
  vec3 ground=col*(1.-cloud.a);
  col=ground+cloud.rgb;
  direct=1.;
  if(beam.w<.001||weather.x==0.||alt>45.)return col;
  vec3 up=normalize(skyEye*scaleEarth),l=normalize(beam.xyz*scaleEarth);
  float cosine=dot(l,up);
  if(cosine<.025)return col;
  vec3 e=normalize(vec3(-up.y,up.x,0.)),n=cross(up,e);
  vec3 slope=l/max(.07,cosine),v=ray*scaleEarth;
  vec3 q0=-slope*alt,d=v-slope*dot(v,up);
  vec2 start=vec2(dot(q0,e),dot(q0,n)),stepXY=vec2(dot(d,e),dot(d,n));
  float h=alt+dot(up,v)*depth;
  if(depth<60.&&h<band.x+band.y){
    direct=mix(transmittance(start+stepXY*depth),1.,smoothstep(band.x,band.x+band.y,h));
    col=cloud.rgb+ground*mix(vec3(1.),vec3(.56,.66,.79),beam.w*(1.-direct));
  }
  if(alt>band.x||depth<.025)return col;
  float reach=min(min(9.,depth),(band.x-alt)/max(.0001,dot(v,up)));
  float T=0.;
  for(int i=0;i<int(hdSamples.x);i++){
    vec2 xy=start+stepXY*(reach*(float(i)+.5)/8.);
    T+=transmittance(xy);
  }
  const float g=.59;
  float phase=(1.-g*g)/pow(max(.01,1.+g*g-2.*g*dot(ray,beam.xyz)),1.5);
  vec3 hue=dot(up,solarDisk.xyz)>0.?vec3(1.,.88,.56):vec3(.48,.68,1.);
  // Keep a clear sky unchanged, with a soft contrast between shafts and umbra.
  float mist=(1.-exp(-.30*reach))*beam.w*smoothstep(.0,.27,band.z);
  return col*(1.-.22*mist*(1.-T*.125))+hue*mist*min(.32,.046*phase)*T*.125;
}
// Opposing horizon samples cancel on a planar slope. Scale the search in
// metres so the corners of a block stay shaded when the camera pulls back.
float surfaceDepth(vec2 uv){
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 1.e6;
  float depth=textureLod(depthTexture,uv,0.).r;
  if(depth<=0.||depth>=.9999999)return 1.e6;
  vec4 q=czm_windowToEyeCoordinates(uv*czm_viewport.zw,depth);
  return -q.z/q.w;
}
float horizonSample(vec2 uv,float z,float r){
  float dz=z-surfaceDepth(uv);
  float reach=.31+r*2.5;
  return dz*inversesqrt(dz*dz+r*r)*(1.-smoothstep(.36*reach,reach,abs(dz)));
}
float ambientVisibility(float distanceKm,vec3 ray){
  if(distanceKm>.14)return 1.;
  float z=max(.01,-(czm_viewRotation*ray).z*distanceKm*1000.);
  float px=2.*z/(czm_projection[1][1]*czm_viewport.w);
  float total=0.;
#ifdef HD_LIGHT_MOBILE
  const int pairs=3;
#else
  const int pairs=4;
#endif
  for(int i=0;i<int(hdSamples.y);i++){
    float a=float(i)*1.2000;
    float r=clamp(i%2==0?.145:.56,1.22*px,px*12.);
    vec2 du=vec2(cos(a),sin(a))*r/(px*czm_viewport.zw);
    float first=horizonSample(v_textureCoordinates+du,z,r);
    float second=horizonSample(v_textureCoordinates-du,z,r);
    total+=max(0.,first+second-.075)*(i%2==0?1.16:.84);
  }
  return 1.-min(.48,total*.62/float(pairs))*(1.-smoothstep(.042,.14,distanceKm));
}

// Trace the dominant celestial light in view space. Near the receiver a
// short step resolves grass and feet. Larger steps reach ledges and props.
float sunContact(vec3 worldOffset,float metres,float facing){
  if(metres>60.||beam.w<.01||facing<=.02)return 0.;
  vec3 p=czm_viewRotation*worldOffset,l=czm_viewRotation*beam.xyz;
  float occlusion=0.;
  float footprint=max(.006,-p.z/(czm_projection[1][1]*czm_viewport.w));
#ifdef HD_LIGHT_MOBILE
  const int steps=4;
#else
  const int steps=5;
#endif
  for(int i=1;i<=int(hdSamples.z);i++){
    float t=float(i)/float(steps);
    float stepM=footprint*2.+1.75*t*t;
    vec3 q=p+l*stepM;
    if(q.z>-.1)break;
    vec4 clip=czm_projection*vec4(q,1.);
    vec2 uv=.5+.5*clip.xy/clip.w;
    float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
    if(edge<=0.)break;
    float dz=-q.z-surfaceDepth(uv);
    float bias=footprint*(1.1+1.4*(1.-facing));
    float hit=smoothstep(bias,bias+.055,dz)*(1.-smoothstep(.14+.09*stepM,.43+.22*stepM,dz));
    occlusion=max(occlusion,hit*(1.-.42*t)*smoothstep(0.,.035,edge));
  }
  return occlusion*smoothstep(.02,.32,facing)*beam.w*(1.-smoothstep(25.,60.,metres));
}`;
