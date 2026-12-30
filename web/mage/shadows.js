import {clamp} from '../world.js';

// Coordinates are in east/north metres, relative to the feet. The active
// shadow rotates continuously. The other three lobes model diffuse fill.
export function shadowLobes(x,y,z,power,cover){
  const inv=1/Math.max(.32,z),light=clamp(power,0,1)*(1-.64*clamp(cover,0,1)**2);
  x=-x*inv;y=-y*inv;
  return [[x,y,.68*light],[-y*.55,x*.55,.046*light],[-x*.36,-y*.36,.032*light],[y*.55,-x*.55,.046*light]];
}
export function shadeUniforms(C){
  return {shadeSheet:C.Material.DefaultImageId,shadeEast:new C.Cartesian3(),shadeNorth:new C.Cartesian3(),
    shadeEye:new C.Cartesian4(),shadeTree:new C.Cartesian4(),shadeSlope:new C.Cartesian4()};
}
export const shadeMap=u=>Object.fromEntries(['shadeSheet','shadeEast','shadeNorth','shadeEye','shadeTree','shadeSlope'].map(k=>[k,()=>u[k]]));
export const shadeHeader=`
uniform sampler2D shadeSheet;
uniform vec3 shadeEast,shadeNorth;
uniform vec4 shadeEye,shadeTree,shadeSlope;
`;
// Only terrain, grass, rock and tunnel materials call this function. A
// screen-space multiply would also darken the actor standing in front.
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
float groundShadow(vec3 fromEye){
  if(shadeEye.w+shadeTree.w<=0.)return 1.;
  vec3 p=shadeEye.xyz+vec3(dot(fromEye,shadeEast),dot(fromEye,shadeNorth),dot(fromEye,cross(shadeEast,shadeNorth)));
  vec2 dims=vec2(textureSize(shadeSheet,0));
  vec3 t=p+shadeTree.xyz;
  vec2 forest=(t.xy-t.z*shadeSlope.xy)/112.;
  float dim=0.;
  if(shadeTree.w>0.&&max(abs(forest.x),abs(forest.y))<.5){
    float edge=1.-smoothstep(.40,.5,max(abs(forest.x),abs(forest.y)));
    dim=penumbra(clamp(.5+forest,.004,.996)*dims.x/dims,1.16/dims)*edge*shadeTree.w;
  }
  if(shadeEye.w>0.&&abs(p.z)<4.){
    vec2 uv=.5+(p.xy-p.z*shadeSlope.zw)/20.;
    if(all(lessThan(abs(uv-.5),vec2(.498)))){
      float softness=.42+.81*smoothstep(.12,1.85,length(p.xy));
      float a=penumbra((vec2(0.,dims.x)+clamp(uv,.007,.993)*256.)/dims,softness/dims);
      dim+=a*(1.-dim*.82)*shadeEye.w;
    }
  }
  return 1.-min(.68,dim*.89);
}`;

export function characterShadow(C,scene,u,forest){
  const mask=document.createElement('canvas');
  mask.width=mask.height=256;
  const g=mask.getContext('2d');
  const V=C.Cartesian3,M=C.Matrix4,D=C.Cartesian4;
  const local=new M(),sun=new V(),eye=new V(),origin=new V();
  const sheet=forest.canopyShadow;
  u.shadeSheet=sheet;
  let last=-Infinity;
  return function tick(state,height,pose,sky,t,visible){
    const {beam,band,weather}=sky.shared;
    const f=forest.forestLight;
    u.shadeTree.w=u.shadeEye.w=0;
    if(!Number.isFinite(height)||beam.w<=0||state.range>345&&!state.free)return;
    const frame=C.Transforms.eastNorthUpToFixedFrame(V.fromDegrees(state.lon,state.lat,height,undefined,origin));
    M.inverseTransformation(frame,local);
    M.multiplyByPoint(local,scene.camera.positionWC,eye);
    M.multiplyByPointAsVector(local,beam,sun);
    V.fromElements(frame[0],frame[1],frame[2],u.shadeEast);
    V.fromElements(frame[4],frame[5],frame[6],u.shadeNorth);
    const [main,...fill]=shadowLobes(sun.x,sun.y,sun.z,beam.w,weather.x?band.z:0);
    const tree=forest.canopyEye;
    D.fromElements(tree.x-eye.x,tree.y-eye.y,tree.z-eye.z,f.w*main[2],u.shadeTree);
    D.fromElements(f.x,f.y,-main[0],-main[1],u.shadeSlope);
    const enabled=visible&&pose?.joints&&!pose.swimming&&!state.body.swimming&&!scene.diveDepth&&V.magnitude(eye)<150;
    D.fromElements(eye.x,eye.y,eye.z,enabled?1:0,u.shadeEye);
    if(!enabled){last=-Infinity;return}
    if(t-last<32)return;
    last=t;
    g.setTransform(12.8,0,0,12.8,128,128);g.clearRect(-10,-10,20,20);
    g.lineCap='round';g.lineJoin='round';
    for(const [dx,dy,opacity] of [...fill,main]){
      const pt=i=>{
        const [x,y,z]=pose.joints[i],h=Math.max(.01,z+(state.body.lift||0));
        return [x+dx*h,y+dy*h];
      };
      g.beginPath();
      function disk(x,y,r){g.moveTo(x+r,y);g.arc(x,y,r,0,2*Math.PI)}
      function limb(a,b,r){
        const [x,y]=pt(a),[u,v]=pt(b),n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/r));
        for(let i=0;i<=n;i++)disk(x+(u-x)*i/n,y+(v-y)*i/n,r);
      }
      limb(1,3,.32);disk(...pt(4),.49);
      for(const k of [7,19]){
        const side=k===7?'R':'L',lost=state.wound?.lost;
        if(!lost?.['leg'+side]){limb(k,k+1,.145);limb(k+1,k+2,.118)}
        if(!lost?.['arm'+side]){limb(k+4,k+5,.12);limb(k+5,k+6,.113);limb(k+6,k+7,.096)}
      }
      if(pose.staff)limb(14,32,.06);
      g.globalAlpha=opacity;g.fill();
    }
    sheet.copyFrom({source:mask,yOffset:sheet.width});
  };
}
