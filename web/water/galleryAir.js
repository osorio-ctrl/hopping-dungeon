import {aeration} from './aeration.js';
import {waterFlags} from './coast.js';
// Orthographic presentation, same rise/entrainment/expiry as the globe.
export function galleryAir(gl,program){
 const flags=waterFlags(),pool=aeration(Math.random,88),origin={lon:0,lat:0}
 let last=0
 if(!flags.bubbles)return ()=>{}
 const p=program(`#version 300 es
 layout(location=0)in vec4 a;
 out float visibility;
 void main(){gl_Position=vec4(a.xy,0.,1.);gl_PointSize=a.z;visibility=a.w;}`,
 `#version 300 es
 precision highp float;
 in float visibility;
 out vec4 color;
 void main(){
   vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>=1.)discard;
   float rim=smoothstep(.3,1.,d);
   float fleck=1.-smoothstep(.02,.27,length(p+vec2(.33,.51)));
   color=vec4(.7+.3*fleck,.94,1.,visibility*(.075+.52*rim+.9*fleck));
 }`)
 const vao=gl.createVertexArray(),buf=gl.createBuffer(),data=new Float32Array(88*4)
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW)
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.bindVertexArray(null)
 return (t,wet,speed,h,x=0,y=0)=>{
   const dt=Math.min(.09,Math.max(0,t-last));last=t
   if(!wet||t===0){pool.reset();return}
   if(dt&&speed>.005)pool.entrain(origin,1.2,1.2,dt*Math.min(.42,speed*.16),-.9,0,.22)
   pool.tick(dt,origin,{u:0,v:0},()=>1.2)
   let i=0
   for(const a of pool.particles){
     data[i++]=x+a.x*.31;data[i++]=y+a.z*.89;data[i++]=Math.max(2,a.r*h*.12)
     data[i++]=Math.min(1,(a.life-a.age)*2)*Math.max(0,1-a.z*.75)
   }
   if(!i)return
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,i))
   gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
   gl.useProgram(p);gl.drawArrays(gl.POINTS,0,i/4);gl.disable(gl.BLEND);gl.bindVertexArray(null)
 }
}
