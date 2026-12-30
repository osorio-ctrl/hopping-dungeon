import {offset,point} from '../magic/coordinates.js';

// Integrate density through each expanding ball in eye space. Sample noise
// in world axes so that orbiting the camera does not rotate the dust.
const vs=`
in vec4 center;
in vec4 shape;
out vec3 ray;
flat out vec3 originEye;
flat out vec3 cloud;
void main(){
  originEye=(czm_modelView*vec4(center.xyz,1.)).xyz/center.w;
  ray=originEye+vec3(shape.xy*1.32,0.);
  cloud=vec3(shape.zw,center.w);
  gl_Position=czm_projection*vec4(ray*center.w,1.);
}`;
const fs=`
in vec3 ray;
flat in vec3 originEye;
flat in vec3 cloud;
uniform float daylight;
float hash3(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}
float haze(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
  return mix(mix(mix(hash3(i),hash3(i+x),f.x),mix(hash3(i+y),hash3(i+y+x),f.x),f.y),
    mix(mix(hash3(i+z),hash3(i+x+z),f.x),mix(hash3(i+y+z),hash3(i+y+x+z),f.x),f.y),f.z);
}
void main(){
  vec3 dir=normalize(ray);
  float d=dot(dir,originEye),h=1.-dot(originEye,originEye)+d*d;
  if(h<=0.||d<.7)discard;
  float t=cloud.x,span=sqrt(h),sum=0.;
  vec3 stepDir=czm_inverseViewRotation*dir;
  vec3 p=czm_inverseViewRotation*(dir*d-originEye);
  for(int i=0;i<SAMPLES;i++){
    vec3 q=p+stepDir*span*((float(i)+.5)*2./float(SAMPLES)-1.);
    float grain=haze(q*3.6+vec3(cloud.y,t*1.7,0.));
    float core=1.-smoothstep(.16,.65,dot(q,q));
    sum+=max(0.,1.-dot(q,q))*mix(.44*core,1.,smoothstep(.14,.72,grain));
  }
  float alpha=(1.-exp(-sum*span*4./float(SAMPLES)))*smoothstep(0.,.08,t)*(1.-smoothstep(.54,1.,t));
  alpha*=smoothstep(.7,1.7,d)*.68;
  vec3 color=mix(vec3(.24,.21,.23),vec3(.87,.72,.52),daylight)*(.85+.24*span);
  out_FragColor=vec4(color*alpha,alpha);
}`;

// Metres, measured from the local floor. Keep the inner 40% of each
// rising lobe dense. A second faster ring rolls out along the terrain.
export function plume(paw,jump,t,seed=0,skirt=false){
  const size=Math.max(115,90+.82*paw)*(jump?1.48:1);
  const spread=1-Math.exp(-5*t);
  const reach=paw*.68+size*spread*(skirt?1.88:1.15);
  const radius=size*(.12+.94*(1-Math.exp(-6*t)))*(1+.012*seed)*(skirt?.53:1);
  const height=radius*(skirt?.23+.22*t:.76+.30*t);
  return {reach,radius,height};
}

export function pawDust(C,scene,mobile,terrain){
  const {context}=scene,cap=mobile?28:52,clouds=[];
  const data=new Float32Array(cap*6*8);
  const buffer=C.Buffer.createVertexBuffer({context,typedArray:data,usage:C.BufferUsage.DYNAMIC_DRAW});
  const va=new C.VertexArray({context,attributes:[0,1].map(index=>({vertexBuffer:buffer,index,
    componentsPerAttribute:4,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:32,offsetInBytes:index*16}))});
  const shader=C.ShaderProgram.fromCache({context,attributeLocations:{center:0,shape:1},
    vertexShaderSource:vs,fragmentShaderSource:fs.replaceAll('SAMPLES',mobile?'3':'6')});
  let light=1,count=0;
  const cmd=new C.DrawCommand({vertexArray:va,shaderProgram:shader,uniformMap:{daylight:()=>light},
    primitiveType:C.PrimitiveType.TRIANGLES,pass:C.Pass.TRANSLUCENT,modelMatrix:new C.Matrix4(),
    boundingVolume:new C.BoundingSphere(),renderState:C.RenderState.fromCache({
      depthTest:{enabled:true},depthMask:false,blending:C.BlendingState.PRE_MULTIPLIED_ALPHA_BLEND})});
  scene.primitives.add({isDestroyed:()=>va.isDestroyed(),destroy(){va.destroy();shader.destroy()},
    update(frame){
      if(!count||!frame.passes.render)return;
      cmd.count=count;
      buffer.copyFromArrayView(data.subarray(0,count*8));
      frame.commandList.push(cmd);
    }});
  function emit(q,h,r,jump){
    const phase=Math.random()*Math.PI*2;
    for(const skirt of [false,true]){
      const n=skirt?(mobile?3:5):(mobile?4:8);
      for(let i=0;i<n;i++){
        const a=phase+(i+Math.random()*.23+(skirt?.5:0))*Math.PI*2/n;
        const x=Math.sin(a),y=Math.cos(a),seed=Math.random()*17;
        const {reach}=plume(r,jump,.55,seed,skirt),p=point(q,x*reach,y*reach);
        const floor=terrain(p.lon,p.lat);
        const rise=Number.isFinite(floor)?floor-h:0;
        clouds.push({q,h,r,jump,skirt,rise,x,y,seed,age:0,
          life:(jump?6.8:4.9)*(skirt?.77:1)+Math.random()*.85,windX:0,windY:0});
      }
    }
    if(clouds.length>cap)clouds.splice(0,clouds.length-cap);
  }
  const corners=[-1,-1,1,-1,1,1,-1,-1,1,1,-1,1];
  function step(dt,p,beam){
    count=0;
    for(let i=clouds.length-1;i>=0;i--)if((clouds[i].age+=dt)>=clouds[i].life)clouds.splice(i,1);
    if(!clouds.length||p.range>3000)return;
    light=Math.max(.08,Math.min(1,beam.w));
    const {q,h}=clouds[0];
    const center=C.Cartesian3.fromDegrees(q.lon,q.lat,h,undefined,cmd.boundingVolume.center);
    C.Transforms.eastNorthUpToFixedFrame(center,C.Ellipsoid.WGS84,cmd.modelMatrix);
    cmd.boundingVolume.radius=0;
    for(const b of clouds){
      const [dx,dy]=offset(q,b.q),t=b.age/b.life,w=p.air;
      const {reach,radius:r,height}=plume(b.r,b.jump,t,b.seed,b.skirt);
      b.windX+=(w?.u||0)*dt;b.windY+=(w?.v||0)*dt;
      const x=dx+b.x*reach+b.windX,y=dy+b.y*reach+b.windY;
      const z=b.h-h+height+b.rise*(1-Math.exp(-5*t));
      cmd.boundingVolume.radius=Math.max(cmd.boundingVolume.radius,Math.hypot(x,y,z)+2*r);
      for(let j=0;j<12;j+=2)data.set([x,y,z,r,corners[j],corners[j+1],t,b.seed],8*count++);
    }
  }
  return {emit,step,get count(){return clouds.length}};
}
