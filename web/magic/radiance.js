// Camera-relative metres retain sub-metre precision at planetary coordinates.
// Reuse the final scene depth and colour, including models with custom shaders.
const slots=Array.from({length:5},(_,i)=>i);
export function localLights(C,scene){
  const uniforms={localCount:0,localPos:[],localFlux:[]},position=new C.Cartesian3();
  for(const i of slots){
    uniforms.localPos[i]=new C.Cartesian4();
    uniforms.localFlux[i]=new C.Cartesian4();
    // Preserve inspection by slot without registering duplicate GPU uniforms.
    Object.defineProperty(uniforms,'localPos'+i,{value:uniforms.localPos[i]});
    Object.defineProperty(uniforms,'localFlux'+i,{value:uniforms.localFlux[i]});
  }
  function emit(q,z,r,color,power){
    if(!(power>.001)||!Number.isFinite(z)||uniforms.localCount>=slots.length)return;
    C.Cartesian3.fromDegrees(q.lon,q.lat,z,C.Ellipsoid.WGS84,position);
    C.Cartesian3.subtract(position,scene.camera.positionWC,position);
    if(C.Cartesian3.magnitudeSquared(position)>(250+r)**2)return;
    const i=uniforms.localCount++;
    C.Cartesian4.fromElements(position.x,position.y,position.z,r,uniforms.localPos[i]);
    C.Cartesian4.fromElements(...color,power,uniforms.localFlux[i]);
  }
  return {uniforms,emit,clear(){uniforms.localCount=0},get full(){return uniforms.localCount>=slots.length}};
}

export const pointSource=`
uniform float localCount;
uniform vec4 localPos[5],localFlux[5];
// Trace contact shadows in screen space. Reject distant foreground geometry
// and fade at screen edges where the depth buffer ends.
float transmissionTo(vec3 p,vec3 delta){
  vec3 a=czm_viewRotation*p,b=czm_viewRotation*delta;
  float block=0.;
  for(int j=1;j<=7;j++){
    float t=float(j)*.12;
    vec3 q=a+b*t;
    if(q.z>-.1)break;
    vec4 clip=czm_projection*vec4(q,1.);
    vec2 uv=.5+.5*clip.xy/clip.w;
    vec2 edge=min(uv,1.-uv);
    float border=min(edge.x,edge.y);
    if(border<=0.)break;
    float d=textureLod(depthTexture,uv,0.).r;
    if(d<=0.||d>=.9999999)continue;
    vec4 surface=czm_windowToEyeCoordinates(uv*czm_viewport.zw,d);
    float gap=surface.z/surface.w-q.z;
    float shade=smoothstep(.05,.16,gap)*(1.-smoothstep(.85,2.3,gap));
    block=max(block,shade*smoothstep(0.,.04,border));
  }
  return 1.-.9*block;
}
vec3 illuminatePoint(vec3 p,vec3 normal,vec4 source,vec4 energy){
  vec3 delta=source.xyz-p;
  float d2=dot(delta,delta),r2=source.w*source.w;
  if(d2>=r2)return vec3(0.);
  vec3 l=delta*inversesqrt(max(.0001,d2));
  float diffuse=max(0.,dot(normal,l));
  float falloff=1.-d2/r2;
  float flux=energy.w*falloff*falloff/(1.+.23*d2);
  float visibility=flux>.025&&diffuse>.01?transmissionTo(p+normal*.045,delta-normal*.045):1.;
  return energy.rgb*flux*(.105+.895*diffuse*visibility);
}
vec3 nearbyLight(vec3 p,vec3 plane){
  vec3 normal=plane/max(length(plane),1.e-16);
  if(dot(normal,p)>0.)normal=-normal;
  vec3 sum=vec3(0.);
  // A uniform loop keeps one copy of the shadow trace in the compiled shader.
  for(int i=0;i<int(localCount);i++)sum+=illuminatePoint(p,normal,localPos[i],localFlux[i]);
  return sum;
}`;
