// Positions stay in world space until upload so steering doesn't swing
// the old trail around with the camera. Subtract the current tip in doubles.
const capacity=80,life=.29,stride=9;
export function trailStream(){
 const points=Array.from({length:capacity},()=>({x:0,y:0,z:0,time:0,power:0}));
 const data=new Float32Array(capacity*2*stride);
 let head=0,count=0,used=0,time=0;
 const at=i=>points[(head+i)%capacity];
 function clear(){count=used=0}
 function sample(tip,dt,power){
   time+=dt;used=0;
   while(count&&time-at(count-1).time>=life)count--;
   if(count){
     const p=at(0),step=Math.hypot(p.x-tip.x,p.y-tip.y,p.z-tip.z);
     if(step>Math.max(5,dt*230+2))clear();
     else if(power>.01&&(step<.015||dt===0)){
       count--;head=(head+1)%capacity;
     }
   }
   if(power>.01){
     head=(head+capacity-1)%capacity;
     const p=at(0);
     p.x=tip.x;p.y=tip.y;p.z=tip.z;p.time=time;p.power=power;
     count=Math.min(count+1,capacity);
   }
   if(count<2)return;
   let arc=0;
   for(let i=0;i<count;i++){
     const p=at(i),a=at(Math.max(0,i-1)),b=at(Math.min(i+1,count-1));
     arc+=Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z);
     const fade=1-(time-p.time)/life;
     for(let side=-1;side<=1;side+=2){
       data[used++]=p.x-tip.x;data[used++]=p.y-tip.y;data[used++]=p.z-tip.z;
       data[used++]=b.x-a.x;data[used++]=b.y-a.y;data[used++]=b.z-a.z;
       data[used++]=side;data[used++]=arc;data[used++]=p.power*fade*fade;
     }
   }
 }
 return {sample,clear,array:()=>data.subarray(0,used),bytes:data.byteLength,get time(){return time}};
}

const vertex=`
in vec3 position;
in vec3 tangent;
in vec3 trail;
out vec4 ribbon;
void main(){
 vec4 eye=czm_modelView*vec4(position,1.);
 vec3 side=cross(mat3(czm_modelView)*tangent,eye.xyz);
 float width=(.17+.23*smoothstep(0.,1.9,trail.y))*sqrt(trail.z);
 vec3 axis=dot(side,side)<1.e-9?vec3(1.,0.,0.):normalize(side);
 eye.xyz+=axis*width*trail.x;
 ribbon=vec4(trail,-eye.z);
 gl_Position=czm_projection*eye;
}`;
const fragment=`
in vec4 ribbon;
uniform float seconds;
void main(){
 float x=ribbon.x, d=ribbon.y, t=seconds;
 float fade=ribbon.z*smoothstep(.8,2.7,ribbon.w);
 float pulse=.5+.5*cos(d*4.6-t*16.);
 float core=1.-smoothstep(.04,.16+.04*pulse,abs(x));
 float halo=exp(-5.*x*x);
 float phase=d*2.35-t*8.;
 float curl=(.22+.32*smoothstep(0.,2.,d))*sin(phase);
 float thread=1.-smoothstep(.012,.062,abs(abs(x)-abs(curl)));
 float spark=pow(max(0.,cos(d*3.4-t*13.)),18.)*thread;
 vec3 blue=mix(vec3(.11,.35,1.),vec3(.06,1.,.89),halo);
 vec3 color=mix(blue,vec3(.95,1.,1.),min(1.,core+.43*thread+spark));
 float opacity=min(1.,.67*halo+core+.72*thread+spark);
 out_FragColor=vec4(color,opacity*fade);
}`;

export function turboTrail(C,scene){
 const stream=trailStream(),context=scene.context;
 const buffer=C.Buffer.createVertexBuffer({context,sizeInBytes:stream.bytes,usage:C.BufferUsage.DYNAMIC_DRAW});
 const vertexArray=new C.VertexArray({context,attributes:[0,1,2].map(index=>({
   index,vertexBuffer:buffer,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,
   strideInBytes:stride*4,offsetInBytes:index*12
 }))});
 const shaderProgram=C.ShaderProgram.fromCache({context,attributeLocations:{position:0,tangent:1,trail:2},
   vertexShaderSource:vertex,fragmentShaderSource:fragment});
 const command=new C.DrawCommand({vertexArray,shaderProgram,pass:C.Pass.TRANSLUCENT,
   primitiveType:C.PrimitiveType.TRIANGLE_STRIP,uniformMap:{seconds:()=>stream.time},
   renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:false,blending:C.BlendingState.ALPHA_BLEND}),
   boundingVolume:new C.BoundingSphere(),modelMatrix:new C.Matrix4()});
 let dead=false;
 scene.primitives.add({isDestroyed:()=>dead,destroy(){dead=true;vertexArray.destroy();shaderProgram.destroy()},
   update(frame){
     const data=stream.array();
     if(!frame.passes.render||!data.length)return;
     buffer.copyFromArrayView(data);command.count=data.length/stride;frame.commandList.push(command);
   }});
 return {clear:stream.clear,draw(tip,dt,power){
   stream.sample(tip,dt,power);
   C.Matrix4.fromTranslation(tip,command.modelMatrix);
   C.Cartesian3.clone(tip,command.boundingVolume.center);
   command.boundingVolume.radius=60;
 }};
}
