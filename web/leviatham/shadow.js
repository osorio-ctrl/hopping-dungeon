// One light-space depth per material. A ray through several layers of
// translucent voxels still attenuates just once. RG = solid, BA = mantle.
const span=22; // km across, centred on the tracked vertebra
export const lightProjection=`
#define WHALE_CAST
uniform vec3 castU,castV,castL;
vec4 projectCaster(vec3 enu){
  return vec4(dot(enu,castU),dot(enu,castV),-dot(enu,castL),${span*500}.);
}`;
const depthSource=`
void main(){
  float d=1.-gl_FragCoord.z;
  float low=fract(d*255.);
  vec2 encoded=vec2(d-low/255.,low);
  out_FragColor=encoded.xyxy;
}`;

export const whaleLight=`
uniform sampler2D whaleMap;
uniform vec4 whaleOrigin;
uniform vec3 whaleU,whaleV;
float whaleTap(vec2 uv,float receiver){
  vec4 pair=textureLod(whaleMap,uv,0.);
  vec2 depth=pair.rb+pair.ga/255.;
  vec2 blocked=step(vec2(receiver+.00018),depth)*step(vec2(.0001),depth);
  return max(.62*blocked.x,.145*blocked.y);
}
float whaleShade(vec3 ecefKm){
  if(whaleOrigin.w<=0.)return 0.;
  vec3 delta=ecefKm-whaleOrigin.xyz;
  float along=dot(delta,beam.xyz);
  vec2 uv=.5+vec2(dot(delta,whaleU),dot(delta,whaleV))/${span}.;
  if(along>=${span/2}.||any(greaterThan(abs(uv-.5),vec2(.494))))return 0.;
  float r=.5+along/${span}.;
  // Average visibility, never the two encoded depths. Widen the penumbra
  // as the receiver recedes from the animal.
  float width=clamp(.0035*(-along),.015,.19)/${span}.;
  vec2 a=vec2(.88,.47)*width,b=vec2(-a.y,a.x);
  float shade=whaleTap(uv,r)*2.+whaleTap(uv+a,r)+whaleTap(uv-a,r)
              +whaleTap(uv+b,r)+whaleTap(uv-b,r);
  return shade*(whaleOrigin.w/6.);
}`;

// Only the static rock and built surfaces on the articulated island.
// Water, jets, spray and the dynamic ocean patch are never light blockers.
export function castsIsland(p){
  const k=p.mesh.points[6];
  return !p.dynamic&&!p.motor&&(k===3||k>=8&&k<30);
}

export function shadowPass(C,context,body,island){
  const V=C.Cartesian3,size=1024;
  const axes=[new V(),new V(),new V()];
  const texture=new C.Texture({context,width:size,height:size,sampler:C.Sampler.NEAREST});
  const depthRenderbuffer=new C.Renderbuffer({context,width:size,height:size,format:C.RenderbufferFormat.DEPTH_COMPONENT16});
  const framebuffer=new C.Framebuffer({context,colorTextures:[texture],depthRenderbuffer});
  const clear=new C.ClearCommand({framebuffer,color:C.Color.TRANSPARENT,depth:1});
  const reset=new C.ClearCommand({framebuffer,depth:1});
  const programs=[];
  function passes({source,attributes,draws}){
    const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:lightProjection+source,
      fragmentShaderSource:depthSource,attributeLocations:attributes});
    programs.push(shaderProgram);
    return draws.map(({vertexArray,count,instanceCount,uniformMap},i)=>{
      const skin=draws===body.draws&&i===1;
      const renderState=C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,size,size),
        depthTest:{enabled:true},depthMask:true,colorMask:{red:!skin,green:!skin,blue:skin,alpha:skin}});
      return new C.DrawCommand({vertexArray,count,instanceCount,framebuffer,renderState,shaderProgram,
        uniformMap:{...uniformMap,castU:()=>axes[0],castV:()=>axes[1],castL:()=>axes[2]}});
    });
  }
  const [inside,shell]=passes(body),land=passes(island);
  return {
    draw(inverse,u,v,l,showIsland=true){
      for(const [i,axis] of [u,v,l].entries())C.Matrix4.multiplyByPointAsVector(inverse,axis,axes[i]);
      clear.execute(context);
      inside.execute(context);
      if(showIsland)for(const cmd of land)cmd.execute(context);
      reset.execute(context);
      shell.execute(context);
      return texture;
    },
    destroy(){framebuffer.destroy();for(const program of programs)program.destroy()}
  };
}

export function whaleLighting(C,scene){
  const V=C.Cartesian3,origin=new C.Cartesian4(),u=new V(),v=new V(),l=new V();
  let texture=scene.context.defaultTexture;
  return {
    uniforms:{whaleMap:()=>texture,whaleOrigin:()=>origin,whaleU:()=>u,whaleV:()=>v},
    update(beam){
      origin.w=0;
      texture=scene.context.defaultTexture;
      const boss=scene.boss;
      if(!boss?.visible||!boss.spine||beam.w<.001||scene.diveDepth>165)return;
      V.fromElements(beam.x,beam.y,beam.z,l);
      V.normalize(l,l);
      V.normalize(V.cross(Math.abs(l.z)<.95?V.UNIT_Z:V.UNIT_X,l,u),u);
      V.cross(l,u,v);
      texture=boss.castShadow(u,v,l,origin);
      origin.w=beam.w;
    }
  };
}
