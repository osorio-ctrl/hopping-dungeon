import {speedLines} from '../speed-lines.js';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

// Parametrize the scroll by distance travelled above cruising speed.
// The denser attack of the stroke only lasts while the scout accelerates.
export function flightStrokes(a,dt){
 const speed=a.walking||!a.moving?0:clamp(((a.airSpeed??a.speed)-35)/120,0,1);
 const gain=dt>0?clamp((speed-(a.lastRush??speed))/dt*.44,0,1):0;
 a.lastRush=speed;
 a.rushPhase=((a.rushPhase||0)+dt*speed*1.85)%100;
 a.rushPeak=Math.max(gain,(a.rushPeak||0)*Math.exp(-dt*6));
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
 float mask=safe*speedMask(uv,flightCone.xy,flightCone.z,flightCone.w,.16);
 vec4 color=texture(colorTexture,uv);
 out_FragColor=vec4(airInk(color.rgb,uv,mask),color.a);
}`;

export function turboTrail(C,scene){
 const cone=new C.Cartesian4(),scout=new C.Cartesian3();
 const stage=scene.postProcessStages.add(new C.PostProcessStage({
   name:'GiyernoWind',fragmentShader:flightShader,
   uniforms:{flightCone:()=>cone,scout:()=>scout}
 }));
 stage.enabled=false;
 function clear(){stage.enabled=false}
 function draw(a,position,ahead,span){
   const {clientWidth:w,clientHeight:h}=scene.canvas;
   if(!position||!ahead||!w||!h||!(a.rush>.01))return clear();
   C.Cartesian4.fromElements(clamp(ahead.x/w,.22,.78),clamp(1-ahead.y/h,.22,.78),
     a.rushPhase,a.rush,cone);
   C.Cartesian3.fromElements(position.x/w,1-position.y/h,span*1.48,scout);
   stage.enabled=true;
 }
 return {draw,clear};
}
