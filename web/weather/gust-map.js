// Match the moving origin of the local weather map. Blend to the wider
// pressure patch before the 5 m grid starts to fade at 105 m.
export const gustSide=129,gustStep=10;
export const gustUniforms=scene=>({
  gustActive:()=>scene.gustMap?1:0,
  gustMap:()=>scene.gustMap||scene.context.defaultTexture
});
export const gustShader=`
uniform sampler2D gustMap;
uniform float gustActive;
vec4 withGust(vec4 localAir,vec2 offsetEN){
  if(gustActive<.5)return localAir;
  float extent=max(abs(offsetEN.x),abs(offsetEN.y));
  if(extent<84.||extent>640.)return localAir;
  vec4 front=textureLod(gustMap,.5+offsetEN/${(gustSide*gustStep).toFixed(1)},0.);
  float edge=smoothstep(84.,105.,extent);
  // Local wind already contains the pressure vector inside the grid.
  // Add only the fraction lost to its three-cell border fade.
  localAir.rg+=clamp((extent-105.)/15.,0.,1.)*(front.rg-128./255.);
  localAir.a=mix(localAir.a,front.a,edge);
  return localAir;
}`;
