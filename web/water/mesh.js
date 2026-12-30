import {gerstner} from './coast.js';
// Rasterise the displaced, continuous grid once in east/north space, not once
// per eye ray. Keep the globe in charge of coverage, shorelines and depth.
export function grid(n){
 const points=new Float32Array(n*n*2),index=new Uint16Array(6*(n-1)*(n-1))
 for(let i=0,j=0;i<n*n;i++){
   const x=i%n,y=(i/n)|0
   points[2*i]=(x/(n-1)-.5)*32
   points[2*i+1]=(y/(n-1)-.5)*32
   if(x&&y){index[j++]=i-n-1;index[j++]=i-n;index[j++]=i;index[j++]=i;index[j++]=i-1;index[j++]=i-n-1}
 }
 return {points,index}
}
const vs=gerstner+`
in vec2 xy;
uniform vec4 windPhase;
uniform vec2 transport;
uniform float strength,seconds;
uniform highp sampler2D parcels;
out vec3 packedWave;
void main(){
 vec4 field=textureLod(parcels,.5+xy/32.25,0.);
 float z=(dot(field.rg,vec2(256.,1.))*255.-32768.)/18000.;
 vec2 dir=windPhase.xy/max(.01,length(windPhase.xy));
 vec3 d=hdSwell(xy+transport,seconds);
 float weight=field.a*strength;
 vec2 shift=d.xy*.46+dir*.2*cos(.52359878*dot(xy,dir)+windPhase.z);
 gl_Position=vec4((xy+shift*weight)/16.125,0.,1.);
 packedWave=vec3(z+weight*d.z*.41,field.ba);
}`;
const fs=`
in vec3 packedWave;
void main(){
 float v=clamp(32768.+packedWave.x*18000.,0.,65535.);
 out_FragColor=vec4(floor(v/256.)/255.,mod(v,256.)/255.,packedWave.yz);
}`;
export function oceanMesh(C,context,mobile){
 const {points,index}=grid(mobile?65:129),usage=C.BufferUsage.STATIC_DRAW
 const vertexArray=new C.VertexArray({context,indexBuffer:C.Buffer.createIndexBuffer({context,usage,typedArray:index,indexDatatype:C.IndexDatatype.UNSIGNED_SHORT}),
  attributes:[{index:0,componentsPerAttribute:2,componentDatatype:C.ComponentDatatype.FLOAT,vertexBuffer:C.Buffer.createVertexBuffer({context,usage,typedArray:points})}]})
 const shaderProgram=C.ShaderProgram.fromCache({context,attributeLocations:{xy:0},vertexShaderSource:vs,fragmentShaderSource:fs})
 const texture=new C.Texture({context,width:129,height:129})
 const framebuffer=new C.Framebuffer({context,colorTextures:[texture]})
 const renderState=C.RenderState.fromCache({viewport:new C.BoundingRectangle(0,0,129,129),depthTest:{enabled:false},depthMask:false})
 let source,swell,t,weight
 const phase=new C.Cartesian2(),wind=new C.Cartesian4()
 const cmd=new C.DrawCommand({shaderProgram,vertexArray,framebuffer,renderState,primitiveType:C.PrimitiveType.TRIANGLES,
   uniformMap:{parcels:()=>source,windPhase:()=>wind,transport:()=>phase,seconds:()=>t,strength:()=>weight}})
 return {texture,draw(input,w,time,lake){
   source=input;swell=w;t=time;weight=lake?.19:Math.min(1,.28+.084*swell.speed)
   C.Cartesian2.fromElements(w.ox,w.oy,phase);C.Cartesian4.fromElements(w.u,w.v,w.a,w.b,wind)
   cmd.execute(context)
 },destroy(){vertexArray.destroy();shaderProgram.destroy();framebuffer.destroy()}}
}
