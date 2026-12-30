import {offset} from '../magic/coordinates.js';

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
    sum+=max(0.,1.-dot(q,q))*smoothstep(.14,.72,grain);
  }
  float alpha=(1.-exp(-sum*span*4./float(SAMPLES)))*smoothstep(0.,.08,t)*(1.-smoothstep(.19,1.,t));
  alpha*=smoothstep(.7,2.2,d)*.76;
  vec3 color=mix(vec3(.24,.21,.23),vec3(.87,.72,.52),daylight)*(.85+.24*span);
  out_FragColor=vec4(color*alpha,alpha);
}`;

export function pawDust(C,scene,mobile){
  const {context}=scene,cap=mobile?16:36,clouds=[];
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
    const n=mobile?4:7;
    for(let i=0;i<n;i++){
      const a=(i+Math.random()*.5)*Math.PI*2/n;
      clouds.push({q,h,r,jump,age:0,life:(jump?3.7:2.6)+Math.random()*.7,
        x:Math.sin(a),y:Math.cos(a),seed:Math.random()*17});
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
      const reach=b.r*(.56+(b.jump?2:1.23)*(1-Math.exp(-3*t)));
      const r=b.r*(.24+Math.sqrt(t)*(b.jump?1.12:.75))*(.83+.021*b.seed);
      const x=dx+b.x*reach+(w?.u||0)*b.age,y=dy+b.y*reach+(w?.v||0)*b.age,z=b.h-h+r*(.18+t);
      cmd.boundingVolume.radius=Math.max(cmd.boundingVolume.radius,Math.hypot(x,y,z)+2*r);
      for(let j=0;j<12;j+=2)data.set([x,y,z,r,corners[j],corners[j+1],t,b.seed],8*count++);
    }
  }
  return {emit,step,get count(){return clouds.length}};
}
