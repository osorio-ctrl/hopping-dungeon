import {clamp} from '../world.js';

import {shadowPass,span} from './caster.js';

export function shadowLight(x,y,z,power,cover){
  const inv=1/Math.max(.32,z);
  return {x:x*inv,y:y*inv,opacity:.68*clamp(power,0,1)*(1-.64*clamp(cover,0,1)**2)};
}
export function shadeUniforms(C){
  return {shadeSheet:C.Material.DefaultImageId,shadeEast:new C.Cartesian3(),shadeNorth:new C.Cartesian3(),
    shadeEye:new C.Cartesian4(),shadeTree:new C.Cartesian4(),shadeSlope:new C.Cartesian4(),mothLight:new C.Cartesian4(),mothWings:new C.Cartesian4()};
}
export const shadeMap=u=>Object.fromEntries(['shadeSheet','shadeEast','shadeNorth','shadeEye','shadeTree','shadeSlope','mothLight','mothWings'].map(k=>[k,()=>u[k]]));
export const shadeHeader=`
uniform sampler2D shadeSheet;
uniform vec3 shadeEast,shadeNorth;
uniform vec4 shadeEye,shadeTree,shadeSlope,mothLight,mothWings;
`;
export const shadeSource=`
// Tent filter on each region of the shared atlas. Keep all taps inside
// the corresponding mask so the actor and canopy never sample each other.
float penumbra(vec2 uv,vec2 delta){
  vec2 a=vec2(delta.x,delta.y),b=vec2(delta.x,-delta.y);
  float center=textureLod(shadeSheet,uv,0.).a;
  float ring=textureLod(shadeSheet,uv+a,0.).a+textureLod(shadeSheet,uv-a,0.).a+
             textureLod(shadeSheet,uv+b,0.).a+textureLod(shadeSheet,uv-b,0.).a;
  return .36*center+.16*ring;
}
// Linear filtering mixes encoded height with transparent texels at the
// silhouette. Undo coverage before comparing blocker and receiver heights.
float localTap(vec2 uv,float z){
  vec4 sampleDepth=textureLod(shadeSheet,uv,0.);
  float h=dot(sampleDepth.rg,vec2(1.,1./255.))*128./max(.001,sampleDepth.a)-48.;
  return sampleDepth.a*smoothstep(-.045,.035,h-z);
}
// Project the two posed wings along the sun vector onto each terrain
// fragment. Each wing has a broad leading lobe and a shorter hind wing.
float wingShade(vec2 q,vec2 tip,vec2 axis,float blur){
  vec2 normal=vec2(axis.y,-axis.x);
  float width=dot(tip,normal);
  if(abs(width)<1.)return 0.;
  float t=dot(q,normal)/width;
  float y=dot(q-t*tip,axis);
  vec2 fore=vec2((t-.49)*1.92,(y+3.)/17.);
  vec2 rear=vec2((t-.34)*2.54,(y+26.)/20.);
  float edge=min(dot(fore,fore),dot(rear,rear));
  return 1.-smoothstep(1.-blur,1.+blur,edge);
}
float groundShadow(vec3 fromEye){
  if(shadeEye.w+shadeTree.w+mothLight.w<=0.)return 1.;
  vec3 p=shadeEye.xyz+vec3(dot(fromEye,shadeEast),dot(fromEye,shadeNorth),dot(fromEye,cross(shadeEast,shadeNorth)));
  vec2 dims=vec2(textureSize(shadeSheet,0));
  vec3 t=p+shadeTree.xyz;
  vec2 forest=(t.xy-t.z*shadeSlope.xy)/(112.*max(1.,mothLight.z));
  float dim=0.;
  if(shadeTree.w>0.&&max(abs(forest.x),abs(forest.y))<.5){
    float edge=1.-smoothstep(.40,.5,max(abs(forest.x),abs(forest.y)));
    dim=penumbra(clamp(.5+forest,.004,.996)*dims.x/dims,1.16/dims)*edge*shadeTree.w;
  }
  if(mothLight.w>0.){
    vec2 q=(p.xy-p.z*shadeSlope.zw)*length(mothLight.xy);
    vec2 axis=normalize(mothLight.xy);
    float blur=.13+.73*smoothstep(20.,580.,-p.z);
    float shade=max(wingShade(q,mothWings.xy,axis,blur),wingShade(q,mothWings.zw,axis,blur));
    vec2 body=vec2(dot(q,vec2(axis.y,-axis.x))/6.,dot(q,axis)/27.);
    shade=max(shade,1.-smoothstep(1.-blur,1.+blur,dot(body,body)));
    dim+=(1.-dim)*shade*mothLight.w*smoothstep(-8.,3.,-p.z)*(1.-smoothstep(160.,850.,-p.z));
  }
  if(shadeEye.w>0.&&p.z<80.&&p.z> -48.){
    vec2 uv=(p.xy-(p.z-1.5)*shadeSlope.zw)/${span}.;
    float edge=max(abs(uv.x),abs(uv.y));
    if(edge<.495){
      vec2 delta=.55/dims,b=vec2(delta.x,-delta.y);
      vec2 q=(vec2(.5,1.5)+uv)*dims.x/dims;
      float center=localTap(q,p.z);
      float ring=localTap(q+delta,p.z)+localTap(q-delta,p.z)+localTap(q+b,p.z)+localTap(q-b,p.z);
      float a=(.40*center+.15*ring)*(1.-smoothstep(.415,.495,edge));
      dim+=a*(1.-dim*.82)*shadeEye.w;
    }
  }
  return 1.-min(.68,dim*.89);
}`;

export function characterShadow(C,scene,u,forest){
  const V=C.Cartesian3,M=C.Matrix4,D=C.Cartesian4;
  const local=new M(),sun=new V(),eye=new V(),origin=new V();
  const sheet=forest.canopyShadow;
  u.shadeSheet=sheet;
  let last=-Infinity,pass;
  const light=new C.Cartesian2();
  return function tick(state,height,actor,sky,t){
    scene.localShadows=null;
    const {beam,band,weather}=sky.shared;
    const f=forest.forestLight;
    u.mothLight.w=u.shadeTree.w=u.shadeEye.w=0;
    if(!Number.isFinite(height)||beam.w<=0||state.range>345&&!state.free&&!state.scout){last=-Infinity;return}
    if(state.deck?.frame)M.getTranslation(state.deck.frame,origin);
    else if(state.scout)V.fromDegrees(state.scout.lon,state.scout.lat,state.scout.altitude,undefined,origin);
    else if(state.free)V.clone(scene.camera.positionWC,origin);
    else V.fromDegrees(state.lon,state.lat,height,undefined,origin);
    const frame=C.Transforms.eastNorthUpToFixedFrame(origin);
    M.inverseTransformation(frame,local);
    M.multiplyByPoint(local,scene.camera.positionWC,eye);
    M.multiplyByPointAsVector(local,beam,sun);
    V.fromElements(frame[0],frame[1],frame[2],u.shadeEast);
    V.fromElements(frame[4],frame[5],frame[6],u.shadeNorth);
    const main=shadowLight(sun.x,sun.y,sun.z,beam.w,weather.x?band.z:0);
    const a=state.scout,b=a?.giant;
    u.mothLight.z=Math.max(1,f.w);
    if(b?.wingTips&&b.air>.01&&!a.walking&&!state.deck){
      const k=b.wingScale,[l,r]=b.wingTips;
      D.fromElements(Math.sin(a.heading)/k,Math.cos(a.heading)/k,u.mothLight.z,b.air*main.opacity,u.mothLight);
      D.fromElements((l[0]-main.x*l[2])/k,(l[1]-main.y*l[2])/k,
        (r[0]-main.x*r[2])/k,(r[1]-main.y*r[2])/k,u.mothWings);
    }
    const tree=forest.canopyEye;
    D.fromElements(tree.x-eye.x,tree.y-eye.y,tree.z-eye.z,state.deck||scene.diveDepth?0:Math.min(1,f.w)*main.opacity,u.shadeTree);
    const range=V.magnitude(eye),enabled=!state.map&&range<150;
    D.fromElements(eye.x,eye.y,eye.z,enabled?main.opacity:0,u.shadeEye);
    if(!enabled){last=-Infinity}
    else if(t-last>=(range>60?70:sheet.width<512?45:32)){
      last=t;
      pass??=shadowPass(C,scene,sheet);
      light.x=main.x;light.y=main.y;
      pass.begin(local,light,actor);
    }
    D.fromElements(f.x,f.y,main.x,main.y,u.shadeSlope);
  };
}
