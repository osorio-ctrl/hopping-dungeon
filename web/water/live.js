import {surfaceCoupling} from './immersion.js';
import {waveField,size,cell,mid,span} from './waves.js';
import {point,offset} from '../magic/coordinates.js';
import {waterLighting} from '../anywater/lighting.js';
import {aeration,drawAir} from './aeration.js';

// Shared by the displaced patch and the distant globe. XY is ENU.
// In the lighting model Y is up and the last axis points south.
export const liquidLight=`
float columnZ(vec4 a){return (dot(a.rg,vec2(256.,1.))*255.-32768.)/18000.;}
vec3 waveColor(vec3 V,vec3 sunDir,vec2 p,vec2 wind,float seconds,float lake,vec2 grad,float z,float froth,float local,float dist){
  float speed=min(length(wind),30.);
  vec2 k=wind/max(.05,length(wind));
  vec2 crosswind=vec2(-k.y,k.x);
  vec2 r=vec2(dot(p,k),dot(p,crosswind));
  vec2 q=r+.42*sin(r.yx*vec2(.83,.73)+r*.27+seconds*.53)
       +.11*cos(r.yx*vec2(2.7,2.2)-r*1.3-seconds*1.2);
  float height=mix(1.,.36,lake)*min(.76,.0028*speed*speed);
  float swell=.21*q.x-1.435*seconds;
  float chop=dot(q,vec2(.72,.22))-2.715*seconds;
  float shortWave=dot(q,vec2(2.1,-.85))-4.71*seconds+.48*sin(q.y*1.4+seconds);
  float farWeight=1.-local;
  grad+=height*((.21*cos(swell)*k+(.24*k+.073*crosswind)*cos(chop))*farWeight
      +(.14*k-.057*crosswind)*cos(shortWave)*(1.-smoothstep(48.,190.,dist)));
  z+=height*(sin(swell)+.33*sin(chop))*farWeight;
  vec2 fine=windRipples(vec2(q.x,-q.y),vec2(speed,0.),seconds);
  vec2 chop2=vec2(sin(dot(q,vec2(6.2,4.3))-seconds*5.3),sin(dot(q,vec2(-3.,9.1))-seconds*4.8));
  grad+=(k*fine.x+(k*(chop2.x-.45*chop2.y)+crosswind*(.7*chop2.x+chop2.y))*
     .029*min(1.,speed*.15))*(1.-smoothstep(9.,39.,dist));
  vec3 N=normalize(vec3(-grad.x,1.,grad.y));
  if(V.y<0.)N=-N;
  vec3 ambient,beam;float nl;
  float variance=.009+min(.075,.24*dot(fwidth(N),fwidth(N)));
  vec3 rgb=waterRadiance(V,N,sunDir,vec3(0.,z,0.),variance,ambient,beam,nl);
  float cap=clamp(froth+smoothstep(.45,1.15,length(grad))*max(.0,sign(z))+.4*smoothstep(.38,.82,z),0.,1.);
  float lace=sin(q.x*8.4+q.y*3.-seconds*1.6)*cos(q.y*9.7+seconds)+sin(q.y*15.+q.x*13.);
  rgb=mix(rgb,vec3(1.55,2.2,2.32)*(.62+.38*max(0.,nl)),smoothstep(.06,.96,cap*(1.+.3*lace)));
  return pow(max(vec3(0.),rgb/(rgb+.63)),vec3(.54));
}`;
const vert=`
in vec2 xy;
uniform sampler2D waveMap;
out vec2 waterUV;
out vec3 eyeLocal;
void main(){
  waterUV=.5+xy/32.25;
  vec4 a=textureLod(waveMap,waterUV,0.);
  float z=(dot(a.rg,vec2(256.,1.))*255.-32768.)/18000.;
  vec3 p=vec3(xy,z+.008);
  eyeLocal=czm_inverseModelView[3].xyz-p;
  gl_Position=czm_modelViewProjection*vec4(p,1.);
}`;
const frag=`
in vec2 waterUV;
in vec3 eyeLocal;
uniform sampler2D waveMap;
uniform vec3 localSun;
uniform vec2 breeze,phaseOrigin;
uniform float seconds,lakeSurface;
uniform vec4 lampA,lampB,lampC;
${waterLighting}
${liquidLight}
float fireGlow(vec4 lamp,vec2 p){
  vec2 d=lamp.xy-p;
  return max(0.,lamp.w)/(1.+dot(d,d)+lamp.z*lamp.z);
}
void main(){
  vec4 a=texture(waveMap,waterUV);
  if(a.a<.018)discard;
  vec2 d=vec2(1./129.,0.);
  vec2 grad=vec2(columnZ(texture(waveMap,waterUV+d))-columnZ(texture(waveMap,waterUV-d)),
    columnZ(texture(waveMap,waterUV+d.yx))-columnZ(texture(waveMap,waterUV-d.yx)))*2.;
  vec3 V=normalize(vec3(eyeLocal.x,eyeLocal.z,-eyeLocal.y));
  vec2 p=(waterUV-.5)*32.25;
  vec3 rgb=waveColor(V,localSun,p+phaseOrigin,breeze,seconds,lakeSurface,grad,columnZ(a),a.b,a.a,length(eyeLocal));
  rgb+=vec3(1.,.4,.095)*.35*(fireGlow(lampA,p)+fireGlow(lampB,p)+fireGlow(lampC,p));
  // Preserve opaque foam and glancing reflections.
  float transmission=.083*clamp(V.y*1.5,0.,1.)*(1.-a.b)*a.a;
  out_FragColor=vec4(rgb,1.-transmission);
}`;
function displaced(C,scene,u){
  const context=scene.context,coords=new Float32Array(size*size*2),indices=new Uint16Array((size-1)**2*6);
  let k=0;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=x+size*y;
    coords[i*2]=(x-mid)*cell;coords[i*2+1]=(y-mid)*cell;
    if(x<size-1&&y<size-1)for(const j of [i,i+1,i+size,i+size,i+1,i+size+1])indices[k++]=j;
  }
  const vb=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:coords});
  const ib=C.Buffer.createIndexBuffer({context,usage:C.BufferUsage.STATIC_DRAW,typedArray:indices,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
  const va=new C.VertexArray({context,indexBuffer:ib,attributes:[{index:0,vertexBuffer:vb,componentsPerAttribute:2,componentDatatype:C.ComponentDatatype.FLOAT}]});
  const program=C.ShaderProgram.fromCache({context,vertexShaderSource:vert,fragmentShaderSource:frag,attributeLocations:{xy:0}});
  const localSun=new C.Cartesian3(),phaseOrigin=new C.Cartesian2(),breeze=new C.Cartesian2();
  const lamps=Array.from({length:3},()=>new C.Cartesian4());
  let texture,active=false,lakeSurface=0;
  const cmd=new C.DrawCommand({vertexArray:va,shaderProgram:program,pass:C.Pass.OPAQUE,cull:false,
    renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true,blending:C.BlendingState.ALPHA_BLEND,cull:{enabled:false}}),
    uniformMap:{waveMap:()=>texture,seconds:()=>u.uTime,localSun:()=>localSun,breeze:()=>breeze,
      phaseOrigin:()=>phaseOrigin,lakeSurface:()=>lakeSurface,lampA:()=>lamps[0],lampB:()=>lamps[1],lampC:()=>lamps[2]}});
  scene.primitives.add({update(f){if(active&&f.passes.render)f.commandList.push(cmd)},
    isDestroyed:()=>false,destroy(){va.destroy();program.destroy();texture?.destroy()}});
  const scratch=new C.Cartesian3();
  return {off(){active=false},get texture(){return texture},
    draw(waves,state,changed,write){
      const a=waves.anchor;
      if(changed||!cmd.modelMatrix||!texture){
        const frame=cmd.modelMatrix=C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(a.lon,a.lat,a.h));
        C.Cartesian3.fromElements(frame[0],frame[1],frame[2],u.awEast);
        C.Cartesian3.fromElements(-frame[4],-frame[5],-frame[6],u.awSouth);
        phaseOrigin.x=(a.lon*111195*Math.cos(a.lat*Math.PI/180))%2048;
        phaseOrigin.y=(a.lat*111195)%2048;
      }
      const frame=cmd.modelMatrix;
      C.Matrix4.getTranslation(frame,scratch);
      C.Cartesian3.subtract(scene.camera.positionWC,scratch,scratch);
      u.awCamera.x=C.Cartesian3.dot(scratch,u.awEast);
      u.awCamera.y=C.Cartesian3.dot(scratch,u.awSouth);
      u.liveOrigin.x=phaseOrigin.x;u.liveOrigin.y=phaseOrigin.y;
      localSun.x=C.Cartesian3.dot(u.sunWorld,u.awEast);
      localSun.z=C.Cartesian3.dot(u.sunWorld,u.awSouth);
      localSun.y=frame[8]*u.sunWorld.x+frame[9]*u.sunWorld.y+frame[10]*u.sunWorld.z;
      breeze.x=state.air.u;breeze.y=state.air.v;lakeSurface=state.lake?1:0;
      for(const [j,f] of [u.fireOne,u.fireTwo,u.fireThree].entries()){
        const l=lamps[j];
        l.x=f.x-u.spellEye.x+u.awCamera.x;l.y=f.y-u.spellEye.y-u.awCamera.y;
        l.z=f.z;l.w=u.spellEye.z>.5?f.w:0;
      }
      if(write||!texture){
        const source={arrayBufferView:waves.encode(),width:size,height:size};
        if(texture)texture.copyFrom({source});
        else texture=new C.Texture({context,source,flipY:false});
      }
      active=true;
    }};
}

export function liveOcean(C,scene,material,ground,lakes,shore,runoff,mobile){
  const u=material.uniforms,context=scene.context;
  scene.waterSlope=new C.Cartesian2();
  const waves=waveField(),air=aeration(Math.random,mobile?430:850),mist=drawAir(C,scene,air,mobile);
  let sample=0,patch,active=false,then,lastUpload=-Infinity,lastMask=-Infinity,prior;
  const info={supported:true,frames:0,mode:'SPH',cell,particles:waves.particles.capacity};
  const sampler=Object.keys(material._uniforms).find(k=>k.startsWith('uDisp0_'));
  material._uniforms[sampler]=()=>patch?.texture??context.defaultTexture;
  function height(q){return active?waves.height(q):0}
  function disturb(q,m3,u=0,v=0,w=0,depth=0){
    if(!m3)return;
    const speed=Math.hypot(u,v,w);
    if(!Number.isFinite(speed+depth+m3))return;
    const pool=runoff().at(q);
    const gain=surfaceCoupling(depth);
    if(pool&&gain)runoff().stir(q,m3,u*gain,v*gain,w*gain);
    else if(!pool&&active&&gain)waves.impulse(q,m3,Math.max(speed,Math.sqrt(9.81*Math.abs(m3)))*gain,u,v);
    if(speed>.25&&prior&&Math.hypot(...offset(prior,q))<35){
      const base=pool?.level??(lakes.contains(q.lon,q.lat)?ground(q.lon,q.lat):0);
      air.entrain(q,base+(pool?0:height(q)),depth,Math.abs(m3)*speed,u,v,w);
    }
  }
  function tick(state,h,t){
    const {lon,lat,range,lake}=state,dt=then==null?0:Math.min(.15,(t-then)*.001);
    then=t;scene.waterSlope.x=scene.waterSlope.y=0;
    const surface=lake?h:0;
    const close=range<130&&Number.isFinite(h)&&!state.map;
    const sea=lake||h<.2||shore.shoreDistance(state)<span;
    const wasActive=active;
    active=close&&sea&&(scene.diveDepth||0)<48;
    u.awLive=active?2:3;u.uTime=t*.001;
    if(active){
      if(!wasActive)waves.reset();
      patch??=displaced(C,scene,u);
      const changed=waves.center(state,surface,q=>{
        const z=ground(q.lon,q.lat);
        return Number.isFinite(z)&&(lake?lakes.contains(q.lon,q.lat)&&Math.abs(z-surface)<.6:z<.2);
      },t-lastMask>850);
      if(changed)lastMask=t;
      waves.step(dt,state,state.windAt,lake,lake?null:shore.sampleFlow);
      if(!scene.diveDepth&&air.particles.length<380){
        for(let i=0;i<128;i++){
          sample=(sample+6563)%waves.h.length;
          const strength=waves.foam[sample]-.14;
          if(strength<=0||waves.wet[sample]<.6)continue;
          const x=(sample%size-mid)*cell,y=(Math.floor(sample/size)-mid)*cell;
          const q=point(waves.anchor,x,y);
          air.entrain(q,surface+height(q),.03,strength*dt*1.7,
            .18*state.air.u,.18*state.air.v,waves.v[sample]);
        }
      }
      const write=changed||t-lastUpload>=(mobile?40:24);
      // The sky pass handles the underside and Snell window. A second
      // opaque draw would mask that window when the camera looks up.
      patch.draw(waves,state,changed,write);
      if(scene.diveDepth)patch.off();
      const i=waves.index(state);
      if(i>=0&&scene.diveDepth){
        scene.waterSlope.x=(waves.h[i+1]-waves.h[i-1])/(2*cell);
        scene.waterSlope.y=(waves.h[i+size]-waves.h[i-size])/(2*cell);
      }
      if(write){lastUpload=t;info.frames++}
    }else{
      patch?.off();
      C.Cartesian3.fromDegrees(lon,lat,0,C.Ellipsoid.WGS84,scratch);
      const frame=C.Transforms.eastNorthUpToFixedFrame(scratch);
      C.Cartesian3.fromElements(frame[0],frame[1],frame[2],u.awEast);
      C.Cartesian3.fromElements(-frame[4],-frame[5],-frame[6],u.awSouth);
      C.Cartesian3.subtract(scene.camera.positionWC,scratch,scratch);
      u.awCamera.x=C.Cartesian3.dot(scratch,u.awEast);u.awCamera.y=C.Cartesian3.dot(scratch,u.awSouth);
      u.liveOrigin.x=lon*111195*Math.cos(lat*Math.PI/180)%2048;u.liveOrigin.y=lat*111195%2048;
    }
    const player=close&&state.body,depth=player?.depth||0;
    const feet=player&&runoff().at(state);
    const wet=!!player?.swimming||!!(feet&&feet.depth>.016&&feet.ice<.02);
    if(prior&&dt>0&&player&&(wet||prior.wet)){
      const [x,y]=offset(prior,state),s=Math.hypot(x,y)/dt;
      if(s<35&&Math.abs(depth-prior.depth)<2){
        const rise=(prior.depth-depth)/dt,exit=!wet&&prior.wet;
        if(exit||s>.08||Math.abs(rise)>.1){
          const m=exit?.09:dt*(.058+.048*Math.min(s,6));
          disturb(exit?prior:state,feet?Math.min(m,feet.depth*.12):m,x/dt,y/dt,exit?Math.max(2,rise):rise,depth);
        }
      }
    }
    prior=player?{lon,lat,wet,depth}:null;
    air.tick(dt,state,state.air,q=>runoff().at(q)?.level??(active||sea?surface+height(q):NaN));
    mist(close);info.air=air.particles.length;info.wind=[state.air.u,state.air.v];
  }
  const scratch=new C.Cartesian3();
  return {tick,info,height,disturb,waves,air,riverSlopes:()=>context.defaultTexture,rippleStrength:()=>0};
}
