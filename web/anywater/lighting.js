// AnyWater / Ultra Water optical model, shared by Earth and moving water surfaces.
// See LICENSE.txt and ultra-water.txt for the original authors and licenses.
export const waterLighting=`
const float uSea=0.,uSkyMaxLod=7.,uRough=.02,uSpecCap=60.;

const vec3 uSunColor=vec3(1.09,1.04,.93),uScatter=vec3(.006,.071,.139),uFoamTint=vec3(.62,.78,.82);
const vec4 uSSS=vec4(1.6,.06,.05,0.),uFoam=vec4(.22,1.6,.72,0.);
// Daylight environment for the game sky.
vec2 windRipples(vec2 position,vec2 wind,float seconds){
  vec2 dir=wind*vec2(1.,-1.)/max(.2,length(wind));
  float phase=dot(position,dir)*5.2-seconds*(3.+.45*length(wind));
  return dir*min(.22,.007*length(wind))*(sin(phase)+.43*sin(1.61*phase+position.y));
}
vec3 skyLod(vec3 d,float lod){
  return mix(vec3(.64,.83,1.),vec3(.12,.35,.67),clamp(d.y*(1.-.05*lod),0.,1.));
}
vec3 waterRadiance(vec3 V,vec3 Nrm,vec3 uSunDir,vec3 vWorld,float alpha2,
                   out vec3 ambient,out vec3 sun,out float NoL){
  float alpha=sqrt(alpha2);
  float NoV=max(dot(Nrm,V),1e-4);
  NoL=dot(Nrm,uSunDir);
  ambient = 0.5 * ( skyLod( vec3( 0.6, 0.8, 0.0 ), uSkyMaxLod - 2.0 ) + skyLod( vec3( - 0.6, 0.8, 0.0 ), uSkyMaxLod - 2.0 ) );
  sun = uSunColor*mix(vec3(1.5,.56,.23),vec3(1.),smoothstep(.0,.29,uSunDir.y));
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
  float D = aS2 / ( 3.141592653589793 * dd * dd );
  float vis = 0.5 / ( nl * sqrt( NoV * NoV * ( 1.0 - aS2 ) + aS2 ) + NoV * sqrt( nl * nl * ( 1.0 - aS2 ) + aS2 ) + 1e-5 );
  float Fs = F0 + ( 1.0 - F0 ) * pow( 1.0 - max( dot( V, H ), 0.0 ), 5.0 );
  // capped: one pixel very much brighter than its neighbours is a spark that flashes as the view moves
  vec3 spec = min( sun * ( 3.141592653589793 * D * vis * Fs * nl ), sun * uSpecCap );

  return mix( body, refl, F ) + spec;
}`;
