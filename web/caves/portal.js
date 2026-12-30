export function portalUniforms(C){
  return {caveEye:new C.Cartesian4(),caveSide:new C.Cartesian3(),caveAlong:new C.Cartesian3(),
    caveMouth:new C.Cartesian4(),caveShaft:new C.Cartesian4()};
}
export const portalMap=u=>Object.fromEntries(['caveEye','caveSide','caveAlong','caveMouth','caveShaft'].map(k=>[k,()=>u[k]]));
export const portalSource=`
bool holeRect(vec2 p,vec4 bounds){
  return bounds.w>bounds.y&&all(greaterThanEqual(p,bounds.xy-.012))&&all(lessThanEqual(p,bounds.zw+.012));
}
bool caveOpen(vec3 fromEye){
  vec2 q=caveEye.xy+vec2(dot(fromEye,caveSide),dot(fromEye,caveAlong));
  if(caveEye.w>1.5&&q.y>=-.012&&q.y<caveMouth.w){
    float j=max(0.,floor(q.y*.5));
    float bend=floor((2.8*sin(j*.095)+1.3*sin(j*.17))*min(1.,(65.-j)*.1)+.5);
    return abs(q.x-2.*bend)<=caveMouth.z+2.*floor(1.25*sin(j*.27)+.5)+.012;
  }
  return holeRect(q,caveMouth)||holeRect(q,caveShaft);
}`;
export const portalHeader=`
uniform vec4 caveEye,caveMouth,caveShaft;
uniform vec3 caveSide,caveAlong;
`+portalSource;
