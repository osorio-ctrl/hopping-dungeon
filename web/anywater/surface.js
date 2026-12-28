import {side,spacing} from '../weather/air.js';
// AnyWater web/vendor/sea.js fragment shader adapted to Cesium's material inputs.
// The globe already has a sea-level surface. Use the FFT displacement for
// parallax and crest height, keeping all heightmap vertices unchanged.
export const waterSource=`
const vec4 uLength=vec4(600.,85.,12.,2.1);
const float uSea=0.,uSkyMaxLod=7.,uRough=.02,uSpecCap=60.;

const vec3 uSunColor=vec3(1.09,1.04,.93),uScatter=vec3(.006,.071,.139),uFoamTint=vec3(.62,.78,.82);
const vec4 uSSS=vec4(1.6,.06,.05,0.),uFoam=vec4(.22,1.6,.72,0.);
const vec3 uFog=vec3(.0015,.6,1./9000.);
float hash12( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float vnoise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p ), u = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash12( i ), hash12( i + vec2( 1, 0 ) ), u.x ), mix( hash12( i + vec2( 0, 1 ) ), hash12( i + 1.0 ), u.x ), u.y );
}

// Daylight environment for the game sky.
vec3 skyLod(vec3 d,float lod){
  return mix(vec3(.64,.83,1.),vec3(.12,.35,.67),clamp(d.y*(1.-.05*lod),0.,1.));
}
vec3 awDisplacement(vec2 p,float level){
  // Leave room for the shadow atlas and 3D edits on 16-sampler GPUs.
  // Short waves still contribute gradient, variance and specular response.
#ifdef HD_COMPACT_SEA
  return textureLod(uDisp0,p/uLength.x,level).xyz;
#else
  return textureLod(uDisp0,p/uLength.x,level).xyz+
         textureLod(uDisp1,p/uLength.y,level).xyz+
         textureLod(uDisp2,p/uLength.z,level).xyz;
#endif
}
float reflectedFire(vec4 lamp,vec2 sp,vec3 V,vec3 N){
  if(lamp.w<=0.)return 0.;
  vec3 ray=vec3(lamp.x-sp.x,lamp.z,sp.y-lamp.y);
  vec3 L=normalize(ray);
  float reflected=pow(max(dot(reflect(-L,N),V),0.),21.);
  float transmitted=pow(max(dot(refract(-L,N,.75),-V),0.),5.);
  return fireFalloff(sp,lamp)*(.23+reflected*3.+transmitted*.67);
}
vec3 anyWater(vec3 eye,vec3 up,vec3 east,vec3 north,float lake,vec3 breaker){
  vec3 toCam=vec3(dot(eye,east),dot(eye,up),-dot(eye,north));
  float dist=length(toCam);
  vec3 V=toCam/dist;
  vec2 vXZ=awCamera-vec2(dot(eye,awEast),dot(eye,awSouth));
  float vUnresolved=.003+.00512*11.;
  vec3 vWorld=vec3(0.);
  vec3 uSunDir=vec3(dot(sunWorld,east),dot(sunWorld,up),-dot(sunWorld,north));
  vec3 Nrm=vec3(0.,1.,0.);
  float alpha2=uRough*uRough+vUnresolved;
  float foam=0.;
  if(awLive>.5 && dist<6000.){
    float level=clamp(log2(dist*float(textureSize(uDisp0,0).x)/38400.),0.,8.);
    // The lake keeps only short wind ripples. The incoming breaker replaces
    // offshore displacement close to each bank, even across a narrow channel.
    float ocean=(1.-lake)*(1.-breaker.z);
    vec2 airPos=airEye-vec2(dot(eye,east),dot(eye,north));
    vec2 localWind=airWind;
    if(length(airPos)<120.){
      localWind=(textureLod(localMap,.5+airPos/${(side*spacing).toFixed(1)},0.).rg*255.-128.)/3.;
    }
    float ripple=mix(1.,.045+.14*smoothstep(2.,17.,length(localWind)),lake);
    vec2 start=vXZ;
    vec3 wave=awDisplacement(start,level)*ocean;
    vec2 ray=V.xz/max(.32,V.y);
    vXZ=start+.75*(ray*wave.y-wave.xz);
    wave=awDisplacement(vXZ,level)*ocean;
    vXZ=mix(vXZ,start+ray*wave.y-wave.xz,.4);
    vWorld.y=wave.y;
    vec4 meanSlope=textureLod(uSlope0,vec2(.5),8.)+textureLod(uSlope1,vec2(.5),8.)
                  +textureLod(uSlope2,vec2(.5),8.)+textureLod(uSlope3,vec2(.5),8.);
    vUnresolved=max(vUnresolved-meanSlope.z-meanSlope.w,0.);
  // gradients and how much they vary inside this pixel, from the four wave layers
  vec4 s0 = texture( uSlope0, vXZ / uLength.x ), s1 = texture( uSlope1, vXZ / uLength.y );
  vec4 s2 = texture( uSlope2, vXZ / uLength.z ), s3 = texture( uSlope3, vXZ / uLength.w );
  // slicks: calm and rough streaks, so far water is not one even speckle
  float slick = smoothstep( 0.3, 0.7, vnoise( vXZ * 0.006 + uTime * 0.01 ) );
  float sl2 = mix( 0.75, 1.0, slick ), sl3 = mix( 0.4, 1.0, slick );
  s2.xy *= sl2; s2.zw *= sl2 * sl2; s3.xy *= sl3; s3.zw *= sl3 * sl3;
  vec2 gradient=(s0.xy+s1.xy)*ocean+(s2.xy+s3.xy)*ripple*(1.-.58*breaker.z)+breaker.xy;
  vec2 dir=localWind*vec2(1.,-1.)/max(.2,length(localWind));
  float phase=dot(vXZ,dir)*5.2-uTime*(3.+.45*length(localWind));
  gradient+=dir*min(.22,.007*length(localWind))*(sin(phase)+.43*sin(1.61*phase+vXZ.y));
  vec2 variance = max( s0.zw - s0.xy * s0.xy, 0.0 ) + max( s1.zw - s1.xy * s1.xy, 0.0 ) + max( s2.zw - s2.xy * s2.xy, 0.0 ) + max( s3.zw - s3.xy * s3.xy, 0.0 );
  Nrm = normalize( vec3( - gradient.x, 1.0, - gradient.y ) );
  // a normal that turns a lot across one pixel is more roughness too
  vec3 dndx = dFdx( Nrm ), dndy = dFdy( Nrm );
  float geoVar = min( 0.25 * ( dot( dndx, dndx ) + dot( dndy, dndy ) ), 0.18 );
  alpha2 = uRough * uRough + (vUnresolved * sl3 * sl3 + variance.x + variance.y)*ripple*ripple + geoVar;



  // foam where the surface folds over itself
#ifdef HD_COMPACT_SEA
  float t0=texture(uDisp0,vXZ/uLength.x).w,t1=1.-.4*length(s1.xy),t2=1.-.32*length(s2.xy);
#else
  float t0 = texture( uDisp0, vXZ / uLength.x ).w, t1 = texture( uDisp1, vXZ / uLength.y ).w, t2 = texture( uDisp2, vXZ / uLength.z ).w;

#endif
  foam = ocean*clamp( ( uFoam.x - ( t0 + t1 + t2 - 2.0 ) ) * uFoam.y, 0.0, 1.0 );

  // the body of the water: light scattered back out of it, brighter through the crests against the sun
  }
  float alpha=sqrt(alpha2);
  float NoV=max(dot(Nrm,V),1e-4),NoL=dot(Nrm,uSunDir);
  vec3 ambient = 0.5 * ( skyLod( vec3( 0.6, 0.8, 0.0 ), uSkyMaxLod - 2.0 ) + skyLod( vec3( - 0.6, 0.8, 0.0 ), uSkyMaxLod - 2.0 ) );
  vec3 sun = uSunColor*mix(vec3(1.5,.56,.23),vec3(1.),smoothstep(.0,.29,uSunDir.y));
  vec3 inscatter = uScatter * ( ambient + sun * max( uSunDir.y, 0.0 ) );
  float h = max( vWorld.y - uSea, 0.0 );
  float k1 = uSSS.x * h * pow( clamp( dot( uSunDir, - V ), 0.0, 1.0 ), 4.0 ) * pow( 0.5 - 0.5 * NoL, 3.0 );
  float k2 = uSSS.y * NoV * NoV;
  vec3 body = inscatter + ( k1 + k2 ) * uScatter * sun + uSSS.z * max( NoL, 0.0 ) * uScatter * sun;

  // how mirror-like: rough far water must not go white at the horizon
  const float F0 = 0.02;
  float F90 = max( 1.0 - 0.7 * sqrt( alpha ), F0 );
  float F = F0 + ( F90 - F0 ) * pow( 1.0 - NoV, 5.0 );
  vec3 R = reflect( - V, Nrm ); R.y = abs( R.y );
  vec3 refl = skyLod( R, clamp( log2( alpha * 160.0 ), 0.0, uSkyMaxLod ) );

  // the sun on the water, as wide as the water is rough
  float aS = max( alpha, 0.015 ), aS2 = aS * aS;
  vec3 H = normalize( uSunDir + V );
  float NoH = max( dot( Nrm, H ), 0.0 ), nl = max( NoL, 0.0 );
  float dd = NoH * NoH * ( aS2 - 1.0 ) + 1.0;
  float D = aS2 / ( czm_pi * dd * dd );
  float vis = 0.5 / ( nl * sqrt( NoV * NoV * ( 1.0 - aS2 ) + aS2 ) + NoV * sqrt( nl * nl * ( 1.0 - aS2 ) + aS2 ) + 1e-5 );
  float Fs = F0 + ( 1.0 - F0 ) * pow( 1.0 - max( dot( V, H ), 0.0 ), 5.0 );
  // capped: one pixel very much brighter than its neighbours is a spark that flashes as the view moves
  vec3 spec = min( sun * ( czm_pi * D * vis * Fs * nl ), sun * uSpecCap );

  vec3 col = mix( body, refl, F ) + spec;

  if(spellEye.z>.5&&dist<550.){
    vec2 sp=spellEye.xy-vec2(dot(eye,spellEast),dot(eye,spellNorth));
    float fire=reflectedFire(fireOne,sp,V,Nrm)+reflectedFire(fireTwo,sp,V,Nrm)+reflectedFire(fireThree,sp,V,Nrm);
    col+=vec3(1.,.31,.053)*fire;
  }
  if ( foam > 0.0 ) {
    float pat = vnoise( vXZ * 1.7 + uTime * 0.05 ) * 0.55 + vnoise( vXZ * 0.45 - uTime * 0.03 ) * 0.45;
    float cover = smoothstep( 1.05 - foam, 1.3 - foam, pat + 0.35 ) * sqrt( foam );
    float solid = smoothstep( 0.2, 0.9, foam * ( 0.55 + 0.7 * pat ) );
    vec3 albedo = mix( uFoamTint, vec3( 0.93, 0.92, 0.88 ), solid );
    vec3 lit = sun * ( 0.15 + 0.85 * clamp( NoL * 0.8 + 0.2, 0.0, 1.0 ) ) + ambient * 1.1;
    col = mix( col, uFoam.z * albedo * lit, cover * mix( 0.8, 1.0, solid ) );
  }


  // Atmospheric haze is shared with the mountains past the local horizon.
  float fog=uFog.y*(1.-exp(-dist*uFog.x))*(1.-smoothstep(600.,6000.,dist));
  col=mix(col,skyLod(vec3(-V.x,0.,-V.z),3.),fog);
  return pow(max(vec3(0.),col/(col+.63)),vec3(.54));
}`;
