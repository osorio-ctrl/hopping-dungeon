// Eight local contacts and the player, shared across grass and foliage.
// XY in the observer's tangent plane, Z in metres above sea level.
export const brushMap=scene=>({
  walker:()=>scene.walker,
  ...Object.fromEntries([0,1,2].map(i=>['dig'+i,()=>scene.digTracks[i]])),
  ...Object.fromEntries(Array.from({length:8},(_,i)=>['herd'+i,()=>scene.herdTracks[i]]))
});
export const brushingSource=`
uniform vec4 dig0,dig1,dig2;
bool uprootedByCrab(vec2 p){
  return dig0.w>0. && (all(lessThan(abs(p-dig0.xy),vec2(dig0.w)))||
    all(lessThan(abs(p-dig1.xy),vec2(dig1.w)))||all(lessThan(abs(p-dig2.xy),vec2(dig2.w))));
}
uniform vec4 walker,herd0,herd1,herd2,herd3,herd4,herd5,herd6,herd7;
vec2 brushing(vec3 root,vec4 track){
  vec2 p=root.xy-track.xy;
  float weight=max(0.,1.-dot(p,p)/max(.001,track.w*track.w));
  return p*(weight*weight*3.8/max(.15,track.w))*max(0.,1.-abs(root.z-track.z)*.54);
}
vec2 brushPressure(vec3 root){
  vec2 pressure=vec2(0.);
  if(herd0.w>0.){
    pressure=brushing(root,herd0)+brushing(root,herd1)+brushing(root,herd2)+brushing(root,herd3)
      +brushing(root,herd4)+brushing(root,herd5)+brushing(root,herd6)+brushing(root,herd7);
  }
  if(walker.w>0.&&dot(root.xy-walker.xy,root.xy-walker.xy)<1.75)pressure+=brushing(root,walker);
  return pressure/max(1.,length(pressure));
}`;
