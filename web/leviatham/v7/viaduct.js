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
 gl_Position=czm_modelViewProjection*vec4(p.x,-p.z,p.y,1.);
}`;
const fs=`in vec3 p,col;
uniform vec3 rider;
void main(){
 // Peel only the gallery walls between the train and its orbiting eye.
 vec3 eye=vec3(czm_inverseModelView[3].x,czm_inverseModelView[3].z,-czm_inverseModelView[3].y);
 vec3 ray=eye-rider;
 float t=dot(p-rider,ray)/max(dot(ray,ray),.01);
 if(t>0.&&t<1.&&distance(p,rider+ray*t)<17.&&p.y>rider.y+.5)discard;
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
 const data=new Float32Array(40000*12),buffer=C.Buffer.createVertexBuffer({context,usage:C.BufferUsage.DYNAMIC_DRAW,sizeInBytes:data.byteLength});
 const indexBuffer=C.Buffer.createIndexBuffer({context,usage,typedArray:Uint16Array.from(faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d])),indexDatatype:C.IndexDatatype.UNSIGNED_SHORT});
 const vertexArray=new C.VertexArray({context,indexBuffer,attributes:[0,1,2,3,4].map(i=>({index:i,vertexBuffer:i?buffer:mesh,instanceDivisor:+!!i,componentsPerAttribute:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:i?48:12,offsetInBytes:i?12*(i-1):0}))});
 const shaderProgram=C.ShaderProgram.fromCache({context,vertexShaderSource:vs,fragmentShaderSource:fs,attributeLocations:{corner:0,origin:1,size:2,axis:3,tint:4}});
 const rider=new C.Cartesian3();
 const cmd=new C.DrawCommand({vertexArray,shaderProgram,uniformMap:{rider:()=>rider},pass:C.Pass.OPAQUE,count:36,cull:false,renderState:C.RenderState.fromCache({depthTest:{enabled:true},cull:{enabled:true}})});
 let last,cell,city,used;
 function box(x,y,z,w,h,d,c,dx=1,dy=0,dz=0){
   if(used+12>data.length)return;
   data.set([x,y,z,w,h,d,dx,dy,dz,(c>>16)/255,(c>>8&255)/255,(c&255)/255],used);
   used+=12;
 }
 function build(edge,s,cityView){
   const curve=edge.curve;
   used=0;
   function section(edge,from,to){
   const curve=edge.curve;
   for(let i=from;i<to;i+=2){
     const urban=i<23||i>curve.length-23;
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
     if(!urban&&floor(i/2)%10===0){
       // Offset pier pairs clear the rolling stock on lower spiral turns.
       const bottom=-1120;
       for(const side of [-1,1]){
         const X=x-side*5.75*dz/r,Z=z+side*5.75*dx/r;
         box(X,(y+bottom)/2-1,z+side*5.75*dx/r,1.5,y-bottom,1.5,0x695856);
         box(X,y-3.25,Z,2.35,1,2.35,0xbb895c);
       }
       beam(0,-2.23,1.33,13.25,0x85644d);
       for(let j=0;j<5;j++)box(x,y-1.3-j*.45,z,4.8-j*.48,.51,5-j*.48,0xa07959);
       for(const side of [-1,1]){
         const X=x-side*3.15*dz/r,Z=z+side*3.15*dx/r;
         box(X,y+1.9,Z,.18,4,.18,0x283744);
         box(X,y+4,Z,.58,.97,.58,0xffd389);
         box(X,y+4.54,Z,.7,.19,.7,0x483539);
       }
     }
     // Rock galleries on the approaches into the cave districts.
     // Leave the concourse open and cut observation windows in the sides.
     const portal=edge.a.cave&&i>30&&i<158||edge.b.cave&&i>curve.length-158&&i<curve.length-30;
     const vault=cityView.chart.vault.at(x,z,y);
     const natural=vault&&vault.height<=y+1&&vault.ceiling>=y+8&&vault.ceiling-y<48;
     if(portal||natural&&!urban){
       const roof=natural?max(12,vault.ceiling-y):13;
       const low=natural?min(-2,vault.height-y): -5;
       for(const side of [-1,1]){
         const c=floor(i/2)%4===0?0x795949:0x564857;
         const span=9+1.25*sin(.13*x+.17*z+side);
         if(natural||i%18<12)beam(side*(span+4),.5*(roof+low)-1,roof-low+1,8,c);
         for(let j=0;j<5;j++)beam(side*(span*(1-j*.23)),roof+min(j,3),5,3.4,c);
         if(natural)beam(side*5,low-2,4,10,0x675359);
         if(floor(i/2)%6===0){
           beam(side*7.8,roof*.5,roof+2,.63,0xad8254);
           beam(side*7.4,7,1.7,.7,0x79ffed);
         }
       }
     }
   }
   }
   section(edge,max(0,s-380),min(curve.length,s+380));
   for(const [node,dist] of [[edge.a,s],[edge.b,curve.length-s]]){
     if(dist>360)continue;
     for(const e of node.exits){
       if(e.edge===edge)continue;
       const l=e.edge.curve.length,run=min(260,l);
       section(e.edge,e.reverse?l-run:0,e.reverse?l:run);
     }
   }
   // Keep the actual blocks of the stacked districts on rock, without
   // inventing a moving ground plane beneath the carriages.
   if(cityView.between){
     for(const p of cityView.near){
       const [x,z]=p.center;
       let w=0,d=0;
       for(const [a,b] of p.foot){w=max(w,Math.abs(x-a));d=max(d,Math.abs(z-b))}
       box(x,p.floor-2.01,z,w*2+8,4,d*2+8,0x67705b);
       for(let j=0;j<4;j++)box(x,p.floor-7-j*6,z,w*(2-.34*j)+6,6.1,d*(2-.34*j)+6,0x61535a);
     }
     const [X,Y,Z]=curve.at(s);
     for(const n of cityView.atlas.rail.stops.values()){
       const [x,y,z]=n.p;
       if(hypot(X-x,Y-y,Z-z)>670)continue;
       for(let j=-14;j<=14;j++){
         const d=2*Math.sqrt(225-j*j)*(5+.23*sin(j));
         box(x+j*5,y-2.12,z,5.06,4,d,0x546d54);
         box(x+j*5,y-10,z,5.07,12,d*.96,0x675958);
         box(x+j*5,y-23,z,5.08,14,d*.74,0x504052);
       }
     }
   }
   buffer.copyFromArrayView(data.subarray(0,used));cmd.instanceCount=used/12;
 }
 return {draw(edge,s,matrix,list,v){
   C.Cartesian3.fromArray(edge.curve.at(s),0,rider);
   const k=floor(s/24)*24;
   if(edge!==last||cell!==k||city!==v.near){build(edge,k,v);cell=k;last=edge;city=v.near}
   cmd.modelMatrix=matrix;list.push(cmd);
 },destroy(){vertexArray.destroy();shaderProgram.destroy()}};
}
