import {unit} from '../mage/weapons.js';
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
export const axes=v=>{
 const x=unit(cross(v,Math.abs(v[2])>.92?[0,1,0]:[0,0,1]));
 return [x,unit(cross(x,v))];
};
const {cos,sin,PI}=Math;
// A single dynamic stream for all the auras. Arc length, angle and time
// drive the mask in material space so it stays attached through camera cuts.
const vs=`
in vec3 position;
in vec4 params;
in vec3 norm;
out vec4 field;
out float rim;
void main(){
 vec4 eye=czm_modelView*vec4(position,1.);
 rim=1.-abs(dot(normalize(eye.xyz),normalize(czm_normal*norm)));
 field=params;
 gl_Position=czm_projection*eye;
}`;
const fs=`
in vec4 field;
in float rim;
uniform float seconds;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
float noise2d(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
 float t=seconds,arc=field.x,theta=field.y,mode=field.w;
 float swirl=theta+arc*.45-t*2.4+.65*sin(arc*1.41-t*4.2+theta);
 vec2 uv=vec2(arc-t*4.6+sin(swirl)*1.5,cos(swirl)*3.1+sin(theta*3.+t));
 float n=noise2d(uv)*.59+noise2d(uv*2.13+t)*.27+noise2d(uv*5.4-t*2.)*.14;
 float w=abs(n-.48),edge=pow(max(0.,rim),2.);
 float filament=1.-smoothstep(.016,.085,w);
 float mist=smoothstep(.26,.56,n);
 float power=.15+.32*mist+.66*filament+edge*.85;
 vec3 col=mix(vec3(.006,.09,.62),vec3(.025,.81,1.),smoothstep(.19,.78,power));
 float alpha=.07+.4*mist+.36*filament+.22*edge;
 if(mode>5.5){
   float hot=1.-smoothstep(.10,.83,rim+.16*(n-.5));
   vec3 body=mix(vec3(.012,.18,.92),vec3(.07,.84,1.),hot);
   float bands=smoothstep(.67,.97,hot+.12*filament+.05*sin(arc*3.-t*14.));
   float sparks=smoothstep(.76,.98,sin(theta*13.+sin(arc*2.-t*11.)+n*4.));
   body+=vec3(.24,.5,.63)*sparks*filament;
   out_FragColor=vec4(mix(body,vec3(.87,1.,1.),bands)*(.63+.37*field.z),1.);
   return;
 }
 if(mode<.5){col=mix(vec3(.23,.86,1.),vec3(1),.38+.6*n);alpha=.97;}
 else if(mode<1.5){alpha*=smoothstep(.21,.37,n);}
 else if(mode<2.5){col=mix(vec3(.012,.19,.33),vec3(.48,.99,1.),filament*.54+edge*.6);alpha=.46+.36*edge;}
 else if(mode<3.5){col=mix(vec3(.95,.09,.015),vec3(1.,.87,.41),min(1.,power));}
 else if(mode<4.5){col=vec3(.06,.49,1.);alpha=.14*(.42+mist);}
 else {
   float flow=sin(arc*3.6-theta*4.-t*8.+n*4.);
   float foam=smoothstep(.46,.85,n+.19*flow+.18*edge);
   col=mix(vec3(.008,.065,.18),vec3(.018,.58,.75),mist*.67+edge*.3);
   col=mix(col,vec3(.84,1.,1.),min(1.,foam+.42*filament));
   alpha=.24+.48*foam+.2*edge+.18*mist;
 }
 col+=vec3(.45,.42,.23)*smoothstep(.84,1.24,power);
 out_FragColor=vec4(col,min(1.,alpha*field.z));
}`;
// Reuse each strip vertex across adjacent triangles. Index and vertex
// buffers are allocated once and only their used prefixes go to Cesium.
const circles=new Map();
function circle(steps){
 if(!circles.has(steps)){
   const values=new Float32Array((steps+1)*3);
   for(let i=0;i<=steps;i++){
     const a=i*2*PI/steps;
     values.set([cos(a),sin(a),a],3*i);
   }
   circles.set(steps,values);
 }
 return circles.get(steps);
}
export function ribbons(capacity=65535){
 const data=new Float32Array(capacity*10);
 const indices=capacity>65535?new Uint32Array(capacity*6):new Uint16Array(capacity*6);
 let used=0,count=0,solid=0,opaque=0,dropped=0;
 function tube(points,radius,mode,gain=1,steps=10,phase=0){
   if(gain<.005||points.length<2)return;
   const stride=steps+1;
   if(used+stride*points.length>capacity){dropped++;return}
   const core=mode===6&&used===solid,angles=circle(steps);
   let sx=0,sy=0,sz=0,len=0;
   for(let i=0;i<points.length;i++){
     const q=points[i],a=points[i-1]||q,b=points[i+1]||q;
     let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
     const inv=1/(Math.sqrt(x*x+y*y+z*z)||1);
     x*=inv;y*=inv;z*=inv;
     if(!i||Math.abs(sx*x+sy*y+sz*z)>.97){
       if(Math.abs(z)>.92){sx=-z;sy=0;sz=x}
       else{sx=y;sy=-x;sz=0}
     }
     let ux=sy*z-sz*y,uy=sz*x-sx*z,uz=sx*y-sy*x;
     const scale=1/(Math.sqrt(ux*ux+uy*uy+uz*uz)||1);
     ux*=scale;uy*=scale;uz*=scale;
     sx=y*uz-z*uy;sy=z*ux-x*uz;sz=x*uy-y*ux;
     const r=typeof radius==='number'?radius:radius[i];
     len+=Math.hypot(q[0]-a[0],q[1]-a[1],q[2]-a[2]);
     for(let j=0;j<=steps;j++){
       const c=angles[j*3],s=angles[j*3+1],nx=sx*c+ux*s,ny=sy*c+uy*s,nz=sz*c+uz*s;
       const k=used*10;
       data[k]=q[0]+r*nx;data[k+1]=q[1]+r*ny;data[k+2]=q[2]+r*nz;
       data[k+3]=len*.002+phase;data[k+4]=angles[j*3+2];data[k+5]=gain;data[k+6]=mode;
       data[k+7]=nx;data[k+8]=ny;data[k+9]=nz;
       if(i&&j){
         const v=used-stride;
         indices[count++]=v-1;indices[count++]=v;indices[count++]=used;
         indices[count++]=v-1;indices[count++]=used;indices[count++]=used-1;
       }
       used++;
     }
   }
   if(core){solid=used;opaque=count}
 }
 return {tube,solidCount:()=>solid,opaqueIndices:()=>opaque,dropped:()=>dropped,
   clear:()=>{used=count=solid=opaque=dropped=0},array:()=>data.subarray(0,used*10),
   indices:()=>indices.subarray(0,count),bytes:data.byteLength,indexBytes:indices.byteLength};
}
export function plasma(C,scene){
 const stream=ribbons(),context=scene.context;
 const buf=C.Buffer.createVertexBuffer({context,sizeInBytes:stream.bytes,usage:C.BufferUsage.DYNAMIC_DRAW});
 const indexBuffer=C.Buffer.createIndexBuffer({context,sizeInBytes:stream.indexBytes,
   indexDatatype:C.IndexDatatype.UNSIGNED_SHORT,usage:C.BufferUsage.DYNAMIC_DRAW});
 const va=new C.VertexArray({context,indexBuffer,attributes:[0,3,7].map((offset,index)=>({index,vertexBuffer:buf,
   componentsPerAttribute:index===1?4:3,componentDatatype:C.ComponentDatatype.FLOAT,strideInBytes:40,offsetInBytes:offset*4}))});
 const shader=C.ShaderProgram.fromCache({context,attributeLocations:{position:0,params:1,norm:2},vertexShaderSource:vs,fragmentShaderSource:fs});
 let time=0,dead=false;
 const cmd=new C.DrawCommand({vertexArray:va,shaderProgram:shader,uniformMap:{seconds:()=>time},pass:C.Pass.TRANSLUCENT,
   renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:false,blending:C.BlendingState.ALPHA_BLEND}),
   boundingVolume:new C.BoundingSphere()});
 const shaft=new C.DrawCommand({vertexArray:va,shaderProgram:shader,uniformMap:cmd.uniformMap,pass:C.Pass.OPAQUE,
   renderState:C.RenderState.fromCache({depthTest:{enabled:true},depthMask:true}),
   boundingVolume:cmd.boundingVolume});
 scene.primitives.add({isDestroyed:()=>dead,destroy(){dead=true;va.destroy();shader.destroy()},
   update(frame){
     const d=stream.array();
     if(!frame.passes.render||!d.length)return;
     const indices=stream.indices();
     buf.copyFromArrayView(d);indexBuffer.copyFromArrayView(indices);
     shaft.count=stream.opaqueIndices();
     cmd.offset=shaft.count;cmd.count=indices.length-shaft.count;
     if(shaft.count)frame.commandList.push(shaft);
     if(cmd.count)frame.commandList.push(cmd);
   }});
 return {...stream,frame(m,t){shaft.modelMatrix=cmd.modelMatrix=m;time=t;C.Matrix4.getTranslation(m,cmd.boundingVolume.center);cmd.boundingVolume.radius=65000}};
}
