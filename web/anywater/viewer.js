// WebGL binding for the bestiary. Use the game's stock AnyWater passes,
// retaining the 12 m short-wave band for sheltered inland water.
import {N,LENGTHS,LOOP,jonswap,INIT_FRAG,EVOLVE_FRAG,FFT_FRAG,ASSEMBLE_FRAG} from './fft.js';

export function viewerSlopes(gl,program,full){
 const bind=(slot,map)=>{
   gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,map);
 };
 // No float render targets: use the common wind/optical path alone.
 if(!gl.getExtension('EXT_color_buffer_float')){
   bind(3,gl.createTexture());
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
   gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
   return ()=>{};
 }
 const size=64,band=2;
 function target(count,height=size*4){
   const fb=gl.createFramebuffer(),maps=[],attachments=[];
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   for(let i=0;i<count;i++){
     const t=gl.createTexture(),slot=gl.COLOR_ATTACHMENT0+i;
     bind(3,t);maps.push(t);attachments.push(slot);
     gl.texStorage2D(gl.TEXTURE_2D,height===size?7:1,height===size?gl.RGBA16F:gl.RGBA32F,size,height);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,height===size?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,height===size?gl.LINEAR:gl.NEAREST);
     gl.framebufferTexture2D(gl.FRAMEBUFFER,slot,gl.TEXTURE_2D,t,0);
   }
   gl.drawBuffers(attachments);
   return {fb,maps,height};
 }
 const h0=target(1),a=target(2),b=target(2),result=target(1,size);
 function pass(source){
   const p=program(gl,full,'#version 300 es\n'+source.replace('#define N '+N,'#define N '+size));
   const loc=k=>gl.getUniformLocation(p,k);
   gl.useProgram(p);
   gl.uniform4fv(loc('uLength'),LENGTHS);
   gl.uniform1i(loc('uH0'),4);gl.uniform1i(loc('uIn0'),4);gl.uniform1i(loc('uIn1'),5);
   return {p,loc};
 }
 function draw(step,dest,src){
   gl.useProgram(step.p);
   if(src)src.maps.forEach((m,i)=>bind(4+i,m));
   gl.bindFramebuffer(gl.FRAMEBUFFER,dest.fb);
   gl.viewport(0,0,size,dest.height);gl.drawArrays(gl.TRIANGLES,0,3);
 }
 const evolve=pass(EVOLVE_FRAG),fft=pass(FFT_FRAG);
 const slopes=pass('#define SLOPE_ONLY\n'+ASSEMBLE_FRAG);
 gl.uniform1i(slopes.loc('uCascade'),band);gl.uniform1f(slopes.loc('uLambda'),.85);
 const init=pass(INIT_FRAG),wind=jonswap(11,150),swell=jonswap(7,900);
 gl.uniform4fv(init.loc('uSpecA[0]'),[1,.34,.85,.25,.7,-.26,1,1]);
 gl.uniform4fv(init.loc('uSpecB[0]'),[wind.alpha,wind.peakOmega,3.3,.04,swell.alpha,swell.peakOmega,3.3,.04]);
 gl.uniform4fv(init.loc('uCut'),[...LENGTHS.slice(1).map(l=>12*Math.PI/l),0]);
 gl.uniform1f(init.loc('uCapFade'),.08);
 draw(init,h0);
 gl.activeTexture(gl.TEXTURE0);
 let previous=-Infinity;
 const time=evolve.loc('uTime'),side=fft.loc('uVertical'),width=fft.loc('uSub');
 return clock=>{
   if(Math.abs(clock-previous)<.05)return;
   previous=clock;
   gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
   gl.useProgram(evolve.p);gl.uniform1f(time,clock%LOOP);draw(evolve,a,h0);
   let input=a,output=b;
   gl.useProgram(fft.p);
   for(let axis=0;axis<2;axis++){
     gl.uniform1i(side,axis);
     for(let k=2;k<=size;k*=2){
       gl.uniform1i(width,k);draw(fft,output,input);
       [input,output]=[output,input];
     }
   }
   draw(slopes,result,input);
   bind(3,result.maps[0]);gl.generateMipmap(gl.TEXTURE_2D);
   gl.activeTexture(gl.TEXTURE0);gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
 };
}
