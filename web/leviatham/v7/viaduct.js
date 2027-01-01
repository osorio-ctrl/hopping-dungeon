// Draw a contiguous section of track. Each rail and its sleepers use
// the same arc-length sampler as the wheelsets.
import {corners,faces} from '../../blocks.js';
const {min,max,hypot,sin,cos,floor}=Math;
const vs=`in vec3 corner,origin,size,axis,tint;
out vec3 p,col;
void main(){
 vec3 lateral=normalize(vec3(-axis.z,0.,axis.x));
 p=origin+mat3(axis,cross(lateral,axis),lateral)*(size*corner);
 col=tint;
 if(tint.x<0.){
   float x=p.x,z=p.z;
   float h=31.*sin(.013*x)*cos(.026*z)+24.*sin(z*.045+x*.033)+6.*cos(x*.084-z*.071);
   p.y+=max(-14.,h);
   col=h< -13.9?vec3(.13,.37,.45):mix(vec3(.19,.32,.22),vec3(.42,.57,.32),smoothstep(-10.,40.,h));
 }
 gl_Position=czm_modelViewProjection*vec4(p.x,-p.z,p.y,1.);
}`;
const fs=`in vec3 p,col;
void main(){
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));
 float grain=fract(sin(dot(floor(p*17.7778),vec3(41.1,36.8,51.7)))*4172.);
 vec3 c=col*(.73+.36*max(0.,dot(n,normalize(vec3(-.45,.85,.32))))+.055*grain);
 if(abs(n.y)>.98&&col.r>.55&&col.g>.46&&col.b>.39){
   vec2 uv=abs(fract(p.xz*2.)-.5);
   c*=.92+.14*step(.06,fract(p.x*2.))-.18*smoothstep(.43,.5,max(uv.x,uv.y));
   if(abs(fract(length(p.xz)*.33)-.5)<.05)c*=vec3(1.14,1.06,.79);
 }
 out_FragColor=vec4(mix(c,vec3(.40,.59,.67),smoothstep(120.,850.,1./gl_FragCoord.w)),1.);
}`;
export function viaduct(C,scene){
 const context=scene.context,usage=C.BufferUsage.STATIC_DRAW;
 const mesh=C.Buffer.createVertexBuffer({context,usage,typedArray:new Float32Array(corners(0,0,0,1,1,1).flat())});
 const data=new Float32Array(17000*12),buffer=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.DYNAMIC_DRAW,sizeInBytes:data.byteLength});
 const indexBuffer=C.Buffer.createIndexBuffer({context,usage,typedArray:Uint16Array.from(faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d])),indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
 const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,1,2,3,4].map(i=>({index:i,vertexBuffer:i?buffer:mesh,instanceDivisor:+!!i,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:i?48:12,offsetInBytes:i?12*(i-1):0}))});
 const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vs,fragmentShaderSource:fs,attributeLocations:{corner:0,origin:1,size:2,axis:3,tint:4}});
 const cmd=new C.DrawCommand({vertexArray,shaderProgram,pass:C.Pass.OPAQUE,count:36,cull:false,renderState:C.RenderState.fromCache({depthTest:{enabled:true},cull:{enabled:true}})});
 const vertices=[],triangles=[],N=228;
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
   const u=(i-N/2)/N*2,v=(j-N/2)/N*2;
   vertices.push(u*(430+1640*u*u),0,v*(430+1640*v*v));
   if(i&&j){const k=j*(N+1)+i;triangles.push(k-N-2,k-1,k,k-N-2,k,k-N-1)}
 }
 const surface=C.Buffer.createVertexBuffer({context,usage,typedArray:new Float32Array(vertices)});
 const bottom=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.DYNAMIC_DRAW,sizeInBytes:48});
 const terrain=new C.VertexArray({context,indexBuffer:C.Buffer.createIndexBuffer({context,usage,typedArray:new Uint16Array(triangles),indexDatatype:C.IndexDatatype.UNSIGNED_SHORT}),
   attributes:[0,1,2,3,4].map(i=>({index:i,vertexBuffer:i?bottom:surface,instanceDivisor:+!!i,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:i?48:12,offsetInBytes:i?12*(i-1):0}))});
 const basin=new C.DrawCommand({vertexArray:terrain,shaderProgram,pass:C.Pass.OPAQUE,count:triangles.length,instanceCount:1,cull:false,renderState:C.RenderState.fromCache({depthTest:{enabled:true}})});
 let last,cell,city,used;
 function box(x,y,z,w,h,d,c,dx=1,dy=0,dz=0){
   if(used+12>data.length)return;
   data.set([x,y,z,w,h,d,dx,dy,dz,(c>>16)/255,(c>>8&255)/255,(c&255)/255],used);
   used+=12;
 }
 function build(curve,s,urban){
   used=0;
   const l=urban?-100:max(-32,s-380),end=urban?110:min(curve.length+32,s+380);
   for(let i=l;i<end;i+=2){
     const [a,h,b]=curve.at(i),[u,k,v]=curve.at(i+2);
     const dx=u-a,dy=k-h,dz=v-b,len=hypot(dx,dy,dz),r=hypot(dx,dz);
     const x=(a+u)/2,y=(h+k)/2,z=(b+v)/2;
     function beam(t,H,w,d,c){
       box(x-t*dz/r,y+H,z+t*dx/r,len+.045,w,d,c,dx/len,dy/len,dz/len);
     }
     beam(0,-.61,1.03,6.51,0x4a4950);
     beam(0,-.14,.29,5.4,0x754636);
     for(const side of [-1,1]){
       beam(1.77*side,.1,.19,.21,0x95a4a4);
       beam(3.04*side,-.14,.24,.33,0xd0aa60);
       if(!urban&&i>20&&i<curve.length-20){
         beam(3.1*side,1,.12,.12,0x244150);
         beam(3.1*side,.59,.1,.1,0x456371);
         box(x-side*3.1*dz/r,y+.51,z+side*3.1*dx/r,.14,1,.14,0xb77b44);
       }
     }
     if(!urban&&i%20===0){
       const bottom=min(curve.at(0)[1],curve.at(curve.length)[1])-165;
       box(x,(y+bottom)/2-1,z,2.5,y-bottom,2.5,0x695856);
       for(let j=0;j<5;j++)box(x,y-1.3-j*.45,z,4.8-j*.48,.51,5-j*.48,0xa07959);
       for(const side of [-1,1]){
         const X=x-side*3.15*dz/r,Z=z+side*3.15*dx/r;
         box(X,y+1.9,Z,.18,4,.18,0x283744);
         box(X,y+4,Z,.58,.97,.58,0xffd389);
         box(X,y+4.54,Z,.7,.19,.7,0x483539);
       }
     }
   }
   if(!urban){
     for(const t of [0,curve.length]){
       if(Math.abs(t-s)>395)continue;
       const [x,y,z]=curve.at(t);
       for(let i=-20;i<=20;i++){
         const d=2*Math.sqrt(441-i*i);
         box(x+i,y-1.16,z,1.01,2.27,d,0x998471);
         box(x+i,y-2.5,z,1.01,.42,d,0x394757);
         box(x+i,y-2.97,z,1.01,.48,d*.98,0xbb824d);
       }
       const foot=min(curve.at(0)[1],curve.at(curve.length)[1])-160;
       box(x,(y+foot)/2-3,z,14,y-foot,14,0x705049);
       for(let k=0;k<60;k++){
          const u=x+20.2*cos(k*Math.PI/30),w=z+20.2*sin(k*Math.PI/30);
          box(u,y-1.97,w,1.68,1.95,1.68,0x8d654b);
          box(u,y-.67,w,1.94,.21,1.94,0xc89654);
       }
     }
     // Deep valley: an unbroken bed below even the lowest turn.
     const [a,_,b]=curve.at(s),base=min(curve.at(0)[1],curve.at(curve.length)[1])-125;
     const ox=floor(a/64)*64,oz=floor(b/64)*64;
     bottom.copyFromArrayView(new Float32Array([ox,base,oz,1,1,1,1,0,0,-1,0,0]));
   }
   buffer.copyFromArrayView(data.subarray(0,used));cmd.instanceCount=used/12;
 }
 return {draw(curve,s,matrix,list,urban){
   const k=floor(s/24)*24;
   if(curve!==last||cell!==k||city!==urban){build(curve,k,urban);cell=k;last=curve;city=urban}
   cmd.modelMatrix=matrix;list.push(cmd);if(!urban){basin.modelMatrix=matrix;list.push(basin)}
 },destroy(){terrain.destroy();vertexArray.destroy();shaderProgram.destroy()}};
}
