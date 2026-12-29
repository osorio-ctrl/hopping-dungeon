import {spectral,spectralIn,spectralOut} from './spectral.js';
import {orbit} from './escort.js';
import {sub} from './geometry.js';

export function spiritViewer(gl,program,camera){
 const batch=spectral();
 const shader=program(gl,'#version 300 es\n'+camera+spectralIn+`
 void main(){
   vec3 v=motePosition-eye;
   float depth=dot(v,look),nearZ=max(.65,range*.0004);
   gl_Position=vec4(dot(v,right)*size.y/size.x/zoom,dot(v,up)/zoom,depth*(1.+nearZ/66000.)-2.*nearZ,depth);
   eyeVector=v;tint=moteColor;dotSize=moteSize;gl_PointSize=max(1.,moteSize);
 }`,'#version 300 es\nprecision highp float;\n'+spectralOut+'out vec4 col;void main(){col=spiritColor();}');
 const vao=gl.createVertexArray(),buf=gl.createBuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 for(const [name,n,offset] of [['motePosition',3,0],['moteColor',4,12],['moteSize',1,28]]){
   const i=gl.getAttribLocation(shader,name);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);
 }
 gl.bindVertexArray(null);
 const pulse=gl.getUniformLocation(shader,'ghostPhase'),submerged=gl.getUniformLocation(shader,'ghostDive');
 let last=0;
 return (use,sim,eye)=>{
   const t=sim.time,dt=Math.min(.12,t-last);last=t;batch.clear(t);
   for(const a of sim.escort){
     const {pos,F,R,U}=orbit(a,sim.spine,t),d=Math.hypot(...sub(pos,eye));
     batch.put(a,pos,R,F,U,d,t,dt);
   }
   use(shader);
   gl.uniform1f(pulse,Math.sin(t*1.7));gl.uniform1f(submerged,eye[1]<0?1:0);
   gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   for(let i=0;i<3;i++){
     const data=batch.layers[i].data;if(!data.length)continue;
     gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
     if(i===1){
       gl.colorMask(false,false,false,false);gl.drawArrays(gl.TRIANGLES,0,data.length/8);
       gl.colorMask(true,true,true,true);gl.depthFunc(gl.EQUAL);
     }
     if(i===1)gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
     if(i)gl.enable(gl.BLEND);
     if(i===2)gl.depthMask(false);
     gl.drawArrays(i===2?gl.POINTS:gl.TRIANGLES,0,data.length/8);
     if(i===1)gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
     gl.depthMask(true);gl.depthFunc(gl.LESS);gl.disable(gl.BLEND);
   }
 };
}
