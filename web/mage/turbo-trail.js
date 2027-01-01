import {speedLines} from '../speed-lines.js';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

// Parametrize the scroll by distance travelled above cruising speed.
// The denser attack of the stroke only lasts while the scout accelerates.
export function flightStrokes(a,dt){
 const moth=a.giant&&!a.giant.rabbit;
 const speed=a.walking||a.landing||!a.moving?0:moth?clamp((a.speed-85)/225,0,1):clamp(((a.airSpeed??a.speed)-35)/120,0,1);
 const gain=dt>0?clamp((speed-(a.lastRush??speed))/dt*.44,0,1):0;
 a.lastRush=speed;
 a.rushPhase=((a.rushPhase||0)+dt*speed*1.85)%100;
 a.rushPeak=Math.max(gain,(a.rushPeak||0)*Math.exp(-dt*6));
 if(moth)return speed*(.82+.18*a.rushPeak);
 return Math.min(1,speed*1.9)*(.56+.44*a.rushPeak);
}

export const flightShader=`
uniform sampler2D colorTexture;
uniform vec4 flightCone;
uniform vec3 scout;
in vec2 v_textureCoordinates;
${speedLines}
void main(){
 vec2 uv=v_textureCoordinates;
 vec2 d=(uv-scout.xy)*vec2(czm_viewport.z/czm_viewport.w,1.);
 float safe=smoothstep(scout.z,scout.z+.12,length(d*vec2(1.,1.75)));
 float ink=speedMask(uv,flightCone.xy,flightCone.z,flightCone.w,.16);
 // Broaden the fastest strokes without widening the protected centre.
 float mask=safe*min(1.,ink*(1.+1.15*smoothstep(.24,.8,flightCone.w)));
 vec2 ray=uv-flightCone.xy;
 float bend=.075*flightCone.w*safe*smoothstep(.17,.70,length(ray));
 vec4 color=texture(colorTexture,uv-ray*bend);
 vec3 wind=airInk(color.rgb,uv,mask);
 wind=mix(wind,vec3(.9,.99,1.),.42*mask);
 out_FragColor=vec4(wind,color.a);
}`;

export function turboTrail(C,scene){
 const cone=new C.Cartesian4(),scout=new C.Cartesian3();
 const stage=scene.postProcessStages.add(new C.PostProcessStage({
   name:'GiyernoWind',fragmentShader:flightShader,
   uniforms:{flightCone:()=>cone,scout:()=>scout}
 }));
 stage.enabled=false;
 function clear(){stage.enabled=false}
 function draw(a,position,ahead,span,gain=1){
   const {clientWidth:w,clientHeight:h}=scene.canvas;
   if(!position||!ahead||!w||!h||!(a.rush>.01))return clear();
   C.Cartesian4.fromElements(clamp(ahead.x/w,.22,.78),clamp(1-ahead.y/h,.22,.78),
     a.rushPhase,a.rush*gain,cone);
   C.Cartesian3.fromElements(position.x/w,1-position.y/h,span*1.48,scout);
   stage.enabled=true;
 }
 return {draw,clear};
}
