// Software path for devices that cannot create or retain a WebGL2 context.
// Use the same voxel batches, spine, eye tracking and camera as the GPU.
import {sub,unit,cross} from './geometry.js';
import {count,spacing} from './motion.js';
import {gazeAt} from './gaze.js';
import {clamp,seed} from '../world.js';

const {min,max,abs,sin,cos}=Math;
export function rasterizer(model,w,h){
 const joints=new Float32Array(count*12),axes=new Float32Array(9);
 const depth=new Float32Array(w*h),shell=new Uint8ClampedArray(w*h*4);
 const batches=model.batches.filter(b=>!b.lod).sort((a,b)=>(a.layer===1)-(b.layer===1));
 return function paint(pixels,{spine,beat},{eye,aim,vertical,zoom,cut=0,opacity=.46}){
   const look=unit(sub(aim,eye)),right=unit(cross(look,vertical)),up=cross(look,right);
   const view=[right,up,look],f=h/(zoom*2),gaze=gazeAt(spine,eye);
   // Transform each joint just once. Camera axes are rows of a 3x4 matrix.
   for(let j=0;j<count;j++)for(let r=0;r<3;r++){
     const a=view[r],k=j*12+4*r;
     for(let c=0;c<4;c++){
       const i=16*j+c*4;
       joints[k+c]=a[0]*spine[i]+a[1]*spine[i+1]+a[2]*spine[i+2];
     }
     joints[k+3]-=a[0]*eye[0]+a[1]*eye[1]+a[2]*eye[2];
   }
   depth.fill(Infinity);shell.fill(0);
   for(const {layer,values:v} of batches){
     if(cut&&(layer===0||layer>5||layer===1||cut===2&&layer!==2))continue;
     if(layer===1&&!opacity)continue;
     const out=layer===1?shell:pixels;
     for(let i=0;i<v.length;i+=18){
       let x=v[i],y=v[i+1],z=v[i+2];
       if(cut===1&&layer===2&&z>0)continue;
       const water=v[i+15]===-100;
       if(water)y+=1.3*sin(beat+x*.008+z*.014);
       const pin=v[i+16],n=clamp(Math.round((pin<0?x:pin)/spacing),0,count-1),k=n*12;
       x-=n*spacing;
       if(v[i+17]){
         const s=clamp((abs(z)-1180)/3530,0,1);
         y+=s*s*(670*sin(beat*.71-1.5*s+v[i+17]*.17)+165);
         x+=s*270*cos(beat*.71-s);
       }
       if(layer===12){
         const j=z<0?0:2;
         x+=gaze[j];y+=gaze[j+1];
         z+=Math.sign(z)*(.11*gaze[j]-.12*gaze[j+1]-.0006*gaze[j+1]**2);
       }
       const d=joints[k+8]*x+joints[k+9]*y+joints[k+10]*z+joints[k+11];
       if(d<2)continue;
       const scale=f/d;
       const cx=w*.5+scale*(joints[k]*x+joints[k+1]*y+joints[k+2]*z+joints[k+3]);
       const cy=h*.5+scale*(joints[k+4]*x+joints[k+5]*y+joints[k+6]*z+joints[k+7]);
       // Orthographic within one voxel, perspective between voxels.
       let rx=0,ry=0;
       for(let a=0;a<9;a+=3){
         const u=v[i+a+3],b=v[i+a+4],c=v[i+a+5];
         axes[a]=(joints[k]*u+joints[k+1]*b+joints[k+2]*c)*scale;
         axes[a+1]=(joints[k+4]*u+joints[k+5]*b+joints[k+6]*c)*scale;
         axes[a+2]=joints[k+8]*u+joints[k+9]*b+joints[k+10]*c;
         rx+=abs(axes[a]);ry+=abs(axes[a+1]);
       }
       if(cx+rx<0||cx-rx>w||cy+ry<0||cy-ry>h)continue;
       for(let a=0;a<9;a+=3){
         const b=(a+3)%9,c=(a+6)%9;
         const det=axes[b]*axes[c+1]-axes[c]*axes[b+1];
         if(abs(det)<.05)continue;
         const side=axes[a+2]>0?-.5:.5;
         const midX=cx+side*axes[a],midY=cy+side*axes[a+1],midD=d+side*axes[a+2];
         const dx=.5*(abs(axes[b])+abs(axes[c])),dy=.5*(abs(axes[b+1])+abs(axes[c+1]));
         const x0=max(0,Math.ceil(midX-dx)),x1=min(w-1,midX+dx);
         const y0=max(0,Math.ceil(midY-dy)),y1=min(h-1,midY+dy);
         const light=(a===3?1.25:a===0?.8:1.02)+(water?.18*sin(beat+x*.061+z*.005):clamp(v[i+15],0,1)*.78);
         const red=255*v[i+12]*light,green=255*v[i+13]*light,blue=255*v[i+14]*light;
         for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
           const u=((col-midX)*axes[c+1]-(row-midY)*axes[c])/det;
           const t=((row-midY)*axes[b]-(col-midX)*axes[b+1])/det;
           if(abs(u)>.501||abs(t)>.501)continue;
           const z0=midD+u*axes[b+2]+t*axes[c+2],index=row*w+col;
           if(depth[index]<=z0)continue;
           depth[index]=z0;
           const o=index*4;
           out[o]=red;out[o+1]=green;out[o+2]=blue;out[o+3]=255;
         }
       }
     }
   }
   // One translucent fragment per pixel, even where the fins overlap.
   if(!cut&&opacity)for(let i=0;i<shell.length;i+=4)if(shell[i+3]){
     const a=pixels[i+3]?opacity:max(.77,opacity);
     for(let c=i;c<i+3;c++)pixels[c]=pixels[c]*(1-a)+shell[c]*a;
     pixels[i+3]=255;
   }
 };
}

function backdrop(ctx,w,h,wet,world){
 const sky=ctx.createLinearGradient(0,0,0,h);
 const stops=wet?['#137d95','#074161','#031630']:world?['#112846','#85c9df','#236089']:['#070d23','#245474','#0a1936'];
 stops.forEach((c,i)=>sky.addColorStop(i*.5,c));
 ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
 if(!world&&!wet){
   ctx.fillStyle='#b2ece8';
   ctx.beginPath();ctx.arc(.72*w,.19*h,.08*h,0,7);ctx.fill();
   ctx.fillStyle='#132d4b';
   ctx.beginPath();ctx.arc(.738*w,.166*h,.078*h,0,7);ctx.fill();
 }
 for(let i=0;i<390;i++){
   ctx.fillStyle='rgba(215,255,253,'+seed(i,3)*.7+')';
   ctx.fillRect(seed(i,4)*w,seed(i,5)*h,1+i%2,1);
 }
 if(!world)for(let j=0;j<4;j++){
   ctx.fillStyle=['#376584','#244762','#132e47','#0b223e'][j];
   ctx.beginPath();ctx.moveTo(0,h);
   for(let x=0;x<w;x+=3){
     const a=x/h;
     ctx.lineTo(x,h*(.69+.087*j-.18*abs(sin(a*8+j*53))**11-.065*sin(a*19+j*43)-seed(x,j)*.022));
   }
   ctx.lineTo(w,h);ctx.fill();
   const mist=ctx.createLinearGradient(0,h*(.46+.09*j),0,h*(.8+.09*j));
   mist.addColorStop(0,'#80e2ee00');mist.addColorStop(1,'#63b8ce48');
   ctx.fillStyle=mist;ctx.fillRect(0,0,w,h);
 }
}

export function software(canvas,model,earth){
 const ctx=canvas.getContext('2d',{alpha:false});
 const layer=document.createElement('canvas'),foreground=layer.getContext('2d');
 const sky=document.createElement('canvas');
 let image,paint,wet;
 function resize(){
   const scale=min(1,960/max(canvas.clientWidth,canvas.clientHeight));
   const w=canvas.width=layer.width=sky.width=max(1,Math.round(canvas.clientWidth*scale));
   const h=canvas.height=layer.height=sky.height=max(1,Math.round(canvas.clientHeight*scale));
   paint=rasterizer(model,w,h);image=foreground.createImageData(w,h);wet=null;
 }
 resize();new ResizeObserver(resize).observe(canvas);
 return (actor,camera)=>{
   if(wet!==(actor.height<0)){
     wet=actor.height<0;backdrop(sky.getContext('2d'),sky.width,sky.height,wet,!!earth);
   }
   ctx.drawImage(sky,0,0);
   if(earth)earth(ctx,actor,camera);
   image.data.fill(0);paint(image.data,actor,camera);
   foreground.putImageData(image,0,0);
   const {width:w,height:h}=canvas;
   // A flattened silhouette anchored to the current pose on clouds or sea.
   ctx.save();
   ctx.translate(w*.08,h*.74);ctx.scale(.88,.18);ctx.globalAlpha=.36;
   ctx.filter='brightness(0.12) blur(4px)';ctx.drawImage(layer,0,0);
   ctx.restore();
   ctx.drawImage(layer,0,0);
   ctx.save();ctx.globalCompositeOperation='screen';
   ctx.globalAlpha=.23;ctx.filter='brightness(1.1) blur(4px)';
   ctx.drawImage(layer,0,0);ctx.restore();
 };
}
