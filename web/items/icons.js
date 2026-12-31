import {model,tint} from './models.js';
// Project only the three visible faces of each solid into the card. Resolve
// intersections per pixel, including the inset rings on the ends of logs.
export function portrait(canvas,id){
 const size=canvas.width=canvas.height=144,ctx=canvas.getContext('2d');
 const image=ctx.createImageData(size,size),depth=new Float32Array(size*size).fill(-Infinity);
 const c=.81,s=Math.sqrt(1-c*c),l=.5,m=Math.sqrt(1-l*l);
 const axes=[[c,s*l,s*m],[s,-c*l,-c*m],[0,-m,l]];
 const boxes=model(id);let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 const faces=[];
 for(const [x,y,z,w,d,h,col] of boxes){
   const half=[w/2,d/2,h/2],p=[x*c+y*s,(x*s-y*c)*l-z*m,(x*s-y*c)*m+z*l];
   for(let i=0;i<3;i++){
     const a=(i+1)%3,b=(i+2)%3;
     const u=axes[a].map(k=>k*half[a]),v=axes[b].map(k=>k*half[b]);
     const q=p.map((k,j)=>k+axes[i][j]*half[i]*Math.sign(axes[i][2]));
     const dx=Math.abs(u[0])+Math.abs(v[0]),dy=Math.abs(u[1])+Math.abs(v[1]);
     x0=Math.min(x0,q[0]-dx);x1=Math.max(x1,q[0]+dx);
     y0=Math.min(y0,q[1]-dy);y1=Math.max(y1,q[1]+dy);
     faces.push({q,u,v,dx,dy,col:tint(col,[.74,.92,1.09][i],i===2?10:0)});
   }
 }
 const scale=size*.87/Math.max(x1-x0,y1-y0);
 for(const {q,u,v,dx,dy,col} of faces){
   const px=size/2+(q[0]-(x0+x1)/2)*scale,py=size/2+(q[1]-(y0+y1)/2)*scale;
   const det=(u[0]*v[1]-u[1]*v[0])*scale;
   for(let j=Math.ceil(py-dy*scale);j<=py+dy*scale;j++)for(let i=Math.ceil(px-dx*scale);i<=px+dx*scale;i++){
     const a=((i-px)*v[1]-(j-py)*v[0])/det,b=((j-py)*u[0]-(i-px)*u[1])/det;
     if(Math.abs(a)>1.00001||Math.abs(b)>1.00001)continue;
     const k=j*size+i,z=q[2]+a*u[2]+b*v[2];
     if(z<depth[k])continue;
     depth[k]=z;
     image.data[k*4]=col>>16;image.data[k*4+1]=col>>8&255;image.data[k*4+2]=col&255;image.data[k*4+3]=255;
   }
 }
 ctx.putImageData(image,0,0);
}
