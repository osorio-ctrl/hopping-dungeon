import {W,plane} from './face.js';
// Same GLB, bone palette, weights and orthographic projection as the GPU path.
// Render only when WebGL2 is not available.
export function software(canvas,binary,data,offset,ink){
 const ctx=canvas.getContext('2d');
 let image,zbuffer;
 function read(index){
   const a=data.accessors[index],v=data.bufferViews[a.bufferView];
   const Type=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
   return new Type(binary.buffer,binary.byteOffset+offset+v.byteOffset,v.byteLength/Type.BYTES_PER_ELEMENT);
 }
 const meshes=data.meshes.map(m=>{
   const p=m.primitives[0],a=p.attributes,vertices=read(a.POSITION);
   const color=read(a.COLOR_0),rgb=new Uint8ClampedArray(vertices.length);
   const mult=color.BYTES_PER_ELEMENT===2?65535:255;
   for(let i=0;i<vertices.length;i++){
     const x=color[4*Math.floor(i/3)+i%3]/mult;
     let v=x<.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055;
     if(p.material===2)v=v*1.32+.07;
     if(p.material===1)v+=[.06,.005,.015][i%3];
     rgb[i]=v*255;
   }
   return {name:m.name,vertices,rgb,ix:read(p.indices),j:read(a.JOINTS_0),wgt:read(a.WEIGHTS_0),out:new Float32Array(vertices.length)};
 });
 return (pose,center,cx,sx,cy,sy,unit,visible)=>{
   const w=canvas.width,h=canvas.height;
   if(!image||image.width!==w||image.height!==h){
     image=ctx.createImageData(w,h);zbuffer=new Float32Array(w*h);
   }
   const pixels=image.data;
   pixels.fill(0);zbuffer.fill(-Infinity);
   for(const {name,vertices:v,rgb,ix,j,wgt,out:q} of meshes){
     if(!visible(name))continue;
     for(let i=0,g=0;i<v.length;i+=3,g+=4){
       let X=0,Y=0,Z=0;
       for(let a=g;a<g+4;a++){
         if(!wgt[a])continue;
         const k=j[a]*16,f=40*wgt[a]/255,x=v[i],y=v[i+1],z=v[i+2];
         X+=f*(x*pose[k]+y*pose[k+4]+z*pose[k+8]+pose[k+12]);
         Y+=f*(x*pose[k+1]+y*pose[k+5]+z*pose[k+9]+pose[k+13]);
         Z+=f*(x*pose[k+2]+y*pose[k+6]+z*pose[k+10]+pose[k+14]);
       }
       X-=center[0];Y-=center[1];Z-=center[2];
       let zz=cx*Z-sx*X;
       q[i]=w*.5+unit*(cx*X+sx*Z);
       q[i+1]=h*.484-unit*(cy*Y-sy*zz);
       q[i+2]=cy*zz+sy*Y;
     }
     for(let i=0;i<ix.length;i+=3){
       const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
       const ax=q[a],ay=q[a+1],bx=q[b]-ax,by=q[b+1]-ay,cx=q[c]-ax,cy=q[c+1]-ay;
       const det=bx*cy-by*cx;
       if(det>=-1e-6)continue;
       const x0=Math.max(0,Math.ceil(Math.min(ax,q[b],q[c])-.5)),x1=Math.min(w-1,Math.floor(Math.max(ax,q[b],q[c])-.5));
       if(x0>x1)continue;
       const y0=Math.max(0,Math.ceil(Math.min(ay,q[b+1],q[c+1])-.5)),y1=Math.min(h-1,Math.floor(Math.max(ay,q[b+1],q[c+1])-.5));
       const print=Math.abs(v[a+2]*40-plane)<.004;
       const color=print?4*(Math.round((v[a+1]*40-43)*6)*W+Math.round((v[a]*40+6)*6)):0;
       for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
         const u=((x+.5-ax)*cy-(y+.5-ay)*cx)/det,t=((y+.5-ay)*bx-(x+.5-ax)*by)/det;
         if(u<-.00001||t<-.00001||u+t>1.00001)continue;
         const f=1-u-t,depth=q[a+2]*f+q[b+2]*u+q[c+2]*t,p=y*w+x;
         if(depth<=zbuffer[p])continue;
         zbuffer[p]=depth;
         for(let k=0;k<3;k++)pixels[4*p+k]=print?ink[color+k]:rgb[a+k]*f+rgb[b+k]*u+rgb[c+k]*t;
         pixels[4*p+3]=255;
       }
     }
   }
   ctx.putImageData(image,0,0);
 };
}
