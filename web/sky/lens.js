import {probeGrid} from '../mage/cover.js';
// Match the real view-space depth of the mage, including the moving deck.
// The aperture uniforms are updated just before rendering, after camera collision.
export function focusSettings(out,window,width,height,range,enabled){
  const tracked=window.z>0&&window.w>.1;
  out.x=tracked?window.x/Math.max(width,1):.5;
  out.y=tracked?window.y/Math.max(height,1):.5;
  out.z=tracked?window.w+.3:Math.max(1,range);
  out.w=enabled&&tracked?Math.max(0,Math.min(1,(90-out.z)/45)):0;
  return out;
}

// The sky, clouds and local lights have already been composed. Blur in
// image space, with distances measured perpendicular to the focal plane.
export const lensSource=`
${probeGrid}
uniform sampler2D colorTexture;
uniform sampler2D hdCover;
uniform vec4 hdBody;
uniform sampler2D depthTexture;
uniform vec4 focalPlane;
uniform float lensStrength;
uniform float nightStrength;
in vec2 v_textureCoordinates;
float axialDepth(vec2 uv){
  float d=textureLod(depthTexture,uv,0.).r;
  if(d<=0.||d>=.9999999)return 1.e6;
  vec4 q=czm_windowToEyeCoordinates(uv*czm_viewport.zw,d);
  return max(.05,-q.z/q.w);
}
vec3 brightPart(vec3 c){
  float peak=max(max(c.r,c.g),c.b);
  float gate=mix(.84,.56,nightStrength);
  return c*smoothstep(gate,1.,peak);
}
void main(){
  vec2 uv=v_textureCoordinates,texel=1./czm_viewport.zw;
  if(min(hdBody.z,hdBody.w)>0.&&texelFetch(hdCover,ivec2(0),0).r>0.
      &&hdProbe(gl_FragCoord.xy,hdBody))uv.x+=texel.x;
  vec3 center=textureLod(colorTexture,uv,0.).rgb;
  if(lensStrength<.001){out_FragColor=vec4(center,1.);return;}
  float z=axialDepth(uv),focus=focalPlane.z;
  float defocus=abs(z-focus)/max(.1,z);
  float depthBlur=smoothstep(.135,.81,defocus);
  float border=length((uv-.5)*vec2(1.14,1.53));
  float falloff=smoothstep(.47,.91,border);
  vec2 offset=(uv-focalPlane.xy)*vec2(czm_viewport.z/czm_viewport.w,1.);
  float protect=(1.-smoothstep(.11,.27,length(offset)))*(1.-smoothstep(.11,.38,defocus));
  float coc=focalPlane.w*max(depthBlur,falloff*.48)*(1.-protect);
  // Avoid the disk gather on focused pixels. Still allow luminous sources
  // to bloom after dusk.
  float radius=coc*clamp(czm_viewport.w*.007,1.35,4.);
  if(radius<.33&&nightStrength<.05){out_FragColor=vec4(center,1.);return;}
  vec3 filtered=center,glow=brightPart(center)*.42;
  float weight=1.;
  // Fixed golden-angle disk. Reject closer silhouettes during a far gather.
  // The foreground blur can feather into its background while the focus stays sharp.
  vec2 dir=vec2(1.,0.);
  for(int i=0;i<HD_LENS_SAMPLES;i++){
    float t=(float(i)+.5)/float(HD_LENS_SAMPLES);
    vec2 delta=dir*sqrt(t)*texel;
    dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
    vec2 tap=clamp(uv+delta*max(1.1,radius),texel*.5,1.-texel*.5);
    vec3 c=textureLod(colorTexture,tap,0.).rgb;
    float w=1.-.46*t;
    if(radius>.62){
      float other=axialDepth(tap);
      float block=smoothstep(.035,.19,(z-other)/max(1.,z));
      w*=1.-.99*block;
      if(z<focus)w*=1.-.69*smoothstep(.12,.48,(other-z)/max(1.,z));
    }
    filtered+=w*c;weight+=w;
    glow+=brightPart(c)*(.88-.42*t);
    if(i<4&&nightStrength>.05)glow+=brightPart(textureLod(colorTexture,uv+dir*texel*clamp(czm_viewport.w*.012,2.5,8.),0.).rgb)*.47;
  }
  float edge=mix(.065,1.,smoothstep(.02,.72,coc));
  vec3 col=mix(center,filtered/weight,edge*focalPlane.w);
  glow/=float(HD_LENS_SAMPLES)*.67+2.3;
  col+=glow*(.16+.38*nightStrength)*(1.-col*.80);
  col*=1.-falloff*.078*focalPlane.w;
  out_FragColor=vec4(mix(center,col,lensStrength),1.);
}`;
