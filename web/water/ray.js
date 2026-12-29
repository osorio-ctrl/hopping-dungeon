// Globe rasterization gives the ray's intersection with the undisturbed
// water level. March only through the crest-to-trough interval around it.
// Horizontal coordinates are east/north. Positive ray distance is eye-ward.
export const rayWater=`
float columnZ(vec4 a){return (dot(a.rg,vec2(256.,1.))*255.-32768.)/18000.;}
vec4 waterParcels(vec2 p){
  // The full border of this texture has zero weight. The test only skips
  // fetches, never changes coverage, visibility, or fragment depth.
  if(awLive!=2.||max(abs(p.x),abs(p.y))>=16.)return vec4(0.);
  vec4 data=textureLod(uDisp0,.5+p/32.25,0.);
  data.ba*=parcelWeight;
  return data;
}
float waveSample(vec2 p,vec3 phase,vec3 weights){
  vec4 parcel=waterParcels(p);
  return mix(dot(weights,sin(phase)),columnZ(parcel),parcel.a);
}
float marchWater(vec2 p,vec2 ray,float mu,float dist,vec3 phase,vec3 rate,vec3 weights){
  if(dist>=8000.||mu<=0.)return 0.;
  // Limit the interval at the geometric horizon, where one pixel spans
  // multiple crests. Only parallax is attenuated, not the lighting.
  float strength=smoothstep(.0,.065,mu)*(1.-smoothstep(5200.,8000.,dist));
  float spanZ=1.61*strength;
  float extent=spanZ/max(mu,.0001);
  float t=min(extent,max(0.,dist-.015));
  float gap=t*mu-strength*waveSample(p+ray*t,phase+rate*t,weights);
  if(gap<=0.)return t;
  float stepMin=(t+extent)*.1;
  float bound=mu+strength*(dot(abs(rate),weights)+.035);
  for(int j=0;j<10;j++){
    float safe=bound;
    if(awLive==2.&&length(p+ray*t)<17.)safe+=.6*strength;
    float nextT=max(-extent,t-max(stepMin,gap/max(.0001,safe)));
    float nextGap=nextT*mu-strength*waveSample(p+ray*nextT,phase+rate*nextT,weights);
    if(nextGap<=0.){
      // Refine the first crossing inside its bracket; no camera-side
      // division by a near-horizontal direction or unbounded iteration.
      for(int n=0;n<2;n++){
        float tMid=mix(nextT,t,clamp(-nextGap/max(.000001,gap-nextGap),.03,.97));
        float g=tMid*mu-strength*waveSample(p+ray*tMid,phase+rate*tMid,weights);
        if(g>0.){t=tMid;gap=g;}else{nextT=tMid;nextGap=g;}
      }
      return mix(nextT,t,clamp(-nextGap/max(.000001,gap-nextGap),0.,1.));
    }
    t=nextT;gap=nextGap;
  }
  return t;
}
vec3 waveColor(vec3 V,vec3 sunDir,vec2 base,vec2 ray,vec2 wind,float lake,vec3 breaker,float dist){
  float speed=length(liveSwell.xy);
  vec2 k=liveSwell.xy/max(.001,speed),crosswind=vec2(-k.y,k.x);
  vec2 k1=.523598776*k,k2=1.121997376*(.94*k+.342*crosswind);
  vec2 k3=.074799825*(.98*k-.2*crosswind);
  vec3 phase=vec3(dot(base,k1),dot(base,k2),dot(base,k3))+vec3(liveSwell.zw,longPhase);
  // Uneven wave groups break up parallel crests offshore. The harmonics
  // repeat on the same 8192 m wrap as the transported ENU coordinates.
  vec2 pos=(base+liveOrigin)*.000766990394;
  vec3 group=sin(vec3(dot(pos,vec2(9.,-21.)),dot(pos,vec2(32.,17.)),dot(pos,vec2(13.,7.)))+vec3(.21,.34,.17)*uTime);
  vec3 bend=sin(vec3(dot(pos,vec2(-41.,19.)),dot(pos,vec2(16.,51.)),dot(pos,vec2(-11.,16.)))+group.yzx*1.32);
  float offshore=smoothstep(22.,135.,dist);
  phase+=offshore*(1.86*group+1.32*bend);
  vec3 rate=vec3(dot(ray,k1),dot(ray,k2),dot(ray,k3));
  float amplitude=mix(1.,.50,lake)*min(.68,.032*speed+.0016*speed*speed);
  // Filter each wavelength by its footprint instead of changing material
  // at a fixed range. Long swell survives kilometres beyond short chop.
  vec3 filterWave=1.-smoothstep(vec3(.9),vec3(3.14),fwidth(phase));
  vec3 weights=amplitude*vec3(1.,.32,.38)*filterWave*(1.-smoothstep(6000.,10000.,dist));
  weights*=1.-offshore*(.45+.22*group.zxy+.17*bend.yzx);
  float hit=marchWater(base,ray,V.y,dist,phase,rate,weights);
  vec2 p=base+ray*hit;
  phase+=rate*hit;
  vec4 parcel=waterParcels(p);
  float z=dot(weights,sin(phase));
  vec3 deriv=weights*cos(phase);
  vec2 grad=deriv.x*k1+deriv.y*k2+deriv.z*k3;
  if(parcel.a>0.){
    vec2 d=vec2(.25,0.);
    vec4 l=waterParcels(p-d),r=waterParcels(p+d),b=waterParcels(p-d.yx),t=waterParcels(p+d.yx);
    vec2 gradSPH=2.*vec2(columnZ(r)-columnZ(l),columnZ(t)-columnZ(b));
    vec2 gradMix=2.*vec2(r.a-l.a,t.a-b.a);
    grad=mix(grad,gradSPH,parcel.a)+gradMix*(columnZ(parcel)-z);
    z=mix(z,columnZ(parcel),parcel.a);
  }
  float coast=breaker.z*(1.-parcel.a);
  grad=mix(grad,breaker.xy*vec2(1.,-1.),coast);
  vec2 fine=min(.22,.007*length(wind))*(k*sin(10.*phase.x+uTime*12.)
    +.43*(.94*k+.342*crosswind)*sin(7.*phase.y+uTime*10.));
  grad+=fine*.38*(1.-smoothstep(14.,65.,dist));
  vec3 N=normalize(vec3(-grad.x,1.,grad.y));
  if(V.y<0.)N=-N;
  vec3 ambient,beam;float nl;
  float variance=.009+min(.075,.24*dot(fwidth(N),fwidth(N)));
  vec3 rgb=waterRadiance(V,N,sunDir,vec3(0.,z,0.),variance,ambient,beam,nl);
  float crestLight=clamp(.55*z+.58*dot(grad,k),-.4,.5);
  rgb*=1.+.74*crestLight;
  rgb+=vec3(.008,.107,.129)*max(0.,crestLight);
  float cap=clamp(parcel.b+smoothstep(.45,1.15,length(grad))*max(.0,sign(z))+.4*smoothstep(.38,.82,z),0.,1.);
  vec2 q=p+liveOrigin;
  float lace=(sin(q.x*8.4+q.y*3.-uTime*1.6)*cos(q.y*9.7+uTime)+sin(q.y*15.+q.x*13.))*(1.-smoothstep(22.,86.,dist));
  rgb=mix(rgb,vec3(1.55,2.2,2.32)*(.62+.38*max(0.,nl)),smoothstep(.06,.96,cap*(1.+.3*lace)));
  return pow(max(vec3(0.),rgb/(rgb+.63)),vec3(.54));
}`;
