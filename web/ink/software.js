// Fallback for browsers without WebGL 2. Cache the whale's colour and depth
// between camera moves. World-space particles remain live at a fixed time step.
export function software(canvas,model,blocks){
 const {sin,cos,abs,min,max,ceil,floor,sqrt}=Math;
 canvas.classList?.add('software');
 const ctx=canvas.getContext('2d',{alpha:false});
 const parts=[];
 for(const {mesh:m} of model.landscape){
   if(m.indices&&![4,5,7].includes(m.points[6]))parts.push([m.points,m.indices,11]);
 }
 const N=blocks.length/16,verts=new Float32Array(N*8*6),ids=new Uint32Array(N*36);
 const faces=[0,1,3,3,2,0,4,5,7,7,6,4,0,1,5,5,4,0,2,3,7,7,6,2,0,2,6,6,4,0,1,3,7,7,5,1];
 for(let i=0;i<N;i++){
   const j=i*16;
   for(let k=0;k<8;k++)for(let c=0;c<3;c++){
     const t=48*i+6*k+c;
     verts[t]=blocks[j+c]+((k&1)-.5)*blocks[j+3+c]+(((k>>1)&1)-.5)*blocks[j+6+c]+((k>>2)-.5)*blocks[j+9+c];
     verts[t+3]=blocks[j+12+c]*(1+.43*(blocks[j+15]-20));
   }
   for(let k=0;k<36;k++)ids[i*36+k]=8*i+faces[k];
 }
 parts.push([verts,ids,6]);
 const q=new Float32Array(max(...parts.map(([p,id,k])=>p.length/k))*3);
 let w,h,sky,base,depth,out,img,density,foam,front,tmp,touched,prev='';
 const rgb=(r,g,b)=>0xff000000|(min(255,b)<<16)|(min(255,g)<<8)|min(255,r);
 function init(W,H){
   w=canvas.width=W;h=canvas.height=H;prev='';
   const g=ctx.createLinearGradient(0,0,0,h);
   for(const [p,c] of [[0,'#091e38'],[.31,'#265d79'],[.54,'#96c6cb'],[.61,'#598fa1'],[1,'#06182d']])g.addColorStop(p,c);
   ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
   const x=w*.79,y=h*.23,r=h*.35,s=ctx.createRadialGradient(x,y,0,x,y,r);
   for(const [p,c] of [[0,'#fffbe4'],[.128,'#ffefd3'],[.133,'#ffdeb682'],[.3,'#ffdeae44'],[1,'#ffdaaa00']])s.addColorStop(p,c);
   ctx.fillStyle=s;ctx.fillRect(0,0,w,h);
   let seed=560;
   const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
   for(let i=0;i<w*.38;i++){
     ctx.fillStyle='rgba(220,249,255,'+(rand()*.73)+')';
     ctx.fillRect(rand()*w,rand()*h*.43,rand()*1.8,1.3);
   }
   for(let i=0;i<180;i++){
     const X=rand()*w,Y=(.53+rand()*.34)*h,R=h*(.02+rand()*.06);
     ctx.fillStyle='rgba(213,250,255,'+rand()*.046+')';
     ctx.beginPath();ctx.ellipse(X,Y,R*3,R*.7,0,0,7);ctx.fill();
   }
   img=ctx.getImageData(0,0,w,h);out=new Uint32Array(img.data.buffer);
   sky=out.slice();base=sky.slice();depth=new Float32Array(w*h);
   density=new Float32Array(w*h);foam=new Float32Array(w*h);front=new Float32Array(w*h).fill(-1e9);tmp=new Float32Array(w*h);touched=new Int32Array(w*h);
 }
 function mesh(p,id,k,X,Y,Z,px,py,pz,ux,uy,uz,fx,fy,fz,scale){
   for(let i=0,j=0;i<p.length;i+=k,j+=3){
     const x=p[i]-X,y=p[i+1]-Y,z=p[i+2]-Z;
     q[j]=w/2+(x*px+y*py+z*pz)*scale;
     q[j+1]=h/2-(x*ux+y*uy+z*uz)*scale;
     q[j+2]=(x*fx+y*fy+z*fz)*scale;
   }
   for(let i=0;i<id.length;i+=3){
     const a=id[i]*3,b=id[i+1]*3,c=id[i+2]*3;
     const x=q[a],y=q[a+1],z=q[a+2],X1=q[b],X2=q[c],Y1=q[b+1],Y2=q[c+1];
     const left=max(0,ceil(min(x,X1,X2))),right=min(w-1,floor(max(x,X1,X2)));
     if(right<left)continue;
     const top=max(0,ceil(min(y,Y1,Y2))),bottom=min(h-1,floor(max(y,Y1,Y2)));
     if(top>bottom)continue;
     const dx=X1-x,dy=Y1-y,ex=X2-x,ey=Y2-y,det=dx*ey-dy*ex;
     if(abs(det)<.0001)continue;
     const dz=q[b+2]-z,ez=q[c+2]-z;
     const hx=(dz*ey-ez*dy)/det,hy=(ez*dx-dz*ex)/det;
     const light=max(0,(.45*hx+.72*hy+.54)/sqrt(1+hx*hx+hy*hy));
     const j=id[i]*k+3;
     const col=rgb(6+p[j]*(142+175*light),11+p[j+1]*(160+145*light),18+p[j+2]*(184+108*light));
     const sign=det<0?-1:1;
     for(let r=top;r<=bottom;r++){
       const t=r-y;
       let u=((left-x)*ey-t*ex)*sign,v=(t*dx-(left-x)*dy)*sign,d=z+hx*(left-x)+t*hy;
       for(let l=left+r*w,end=right+r*w;l<=end;l++,u+=ey*sign,v-=dy*sign,d+=hx){
         if(u<-.0001||v<-.0001||u+v>abs(det)+.0001||depth[l]>d)continue;
         depth[l]=d;base[l]=col;
       }
     }
   }
 }
 return function draw(sim,cam){
   const ratio=min(1.5,devicePixelRatio,sqrt(1120000/(innerWidth*innerHeight)));
   const W=Math.round(innerWidth*ratio),H=Math.round(innerHeight*ratio);
   if(w!==W||h!==H)init(W,H);
   const A=cos(cam.yaw),B=sin(cam.yaw),C=cos(cam.pitch),D=sin(cam.pitch),c=cos(sim.angle),s=sin(sim.angle),m=h/cam.span;
   const key=[cam.x,cam.y,cam.z,cam.yaw,cam.pitch,cam.span,sim.angle].join(',');
   if(prev!==key){
     prev=key;base.set(sky);depth.fill(-1e10);
     for(const [p,id,k] of parts)mesh(p,id,k,cam.x,cam.y,cam.z,A,-B*s,-B*c,-B*D,C*c-A*D*s,-C*s-A*D*c,B*C,D*c+A*C*s,-D*s+A*C*c,m);
   }
   out.set(base);
   const radius=max(cam.grains?1.15:1.55,(cam.grains?10:34)*m),inv=1/(radius*radius);
   let count=0;
   const physical=sim.sph&&!cam.grains;
   for(let i=0;i<sim.n;i++){
     const x=sim.x[i]-cam.x,y=sim.y[i]-c*cam.y+s*cam.z,z=sim.z[i]-s*cam.y-c*cam.z;
     const X=w/2+(A*x-B*z)*m,Y=h/2+(B*D*x-C*y+A*D*z)*m,Z=(B*C*x+D*y+A*C*z)*m;
     const f=sim.foam[i]+min(.5,sim.life[i]*.24);
     for(let r=max(0,ceil(Y-radius));r<=min(h-1,Y+radius);r++){
       const t=1-(r-Y)*(r-Y)*inv;
       for(let l=max(0,ceil(X-radius));l<=min(w-1,X+radius);l++){
         const idx=r*w+l,d=t-(l-X)*(l-X)*inv;
         if(d<=.01||depth[idx]>Z+radius*sqrt(d))continue;
         if(physical)front[idx]=max(front[idx],Z+radius*sqrt(d));
         if(!density[idx])touched[count++]=idx;
         density[idx]+=.46*d*d;
         foam[idx]+=.46*d*d*(cam.grains?.55+(X+Y-r-l)*.33/radius:f);
       }
     }
   }
   // Separable depth-aware smoothing, with a capped sample count for CPU.
   if(physical){
     const zScale=1/(68*m)**2, stride=max(1,Math.round(radius*.45));
     for(const step of [1,w]){
       const src=step===1?front:tmp,dest=step===1?tmp:front;
       for(let i=0;i<count;i++){
         const j=touched[i],z=src[j];
         let sum=0,weights=1;
         for(let k=-3;k<=3;k++){
           if(!k)continue;
           const t=j+k*step*stride;
           if(!density[t])continue;
           const dz=src[t]-z,weight=Math.exp(-k*k*.22-dz*dz*zScale);
           sum+=dz*weight;weights+=weight;
         }
         dest[j]=z+sum/weights;
       }
     }
   }
   for(let i=0;i<count;i++){
     const j=touched[i],d=density[j];if(d<.025)continue;
     const f=min(1,foam[j]/d);
     if(cam.grains){
       const light=max(0,f)*135;
       out[j]=rgb(3+light,126+light,238-37*min(1,d*.85)+light);
       continue;
     }
     // Break up the specular grid on the lake, retaining individual drops.
     const px=j%w,py=h-1-floor(j/w),time=sim.time;
     const u=sin(px*.066+py*.14+time*1.42);
     const v=sin(px*.041-py*.27+time*1.1+u*1.5);
     const crest=sin(py*.56+px*.13-time*2.1+v*1.6);
     const calm=min(1,max(0,(d-.21)/.34)),weight=.82-.66*calm;
     let dx=((density[j+1]||0)-(density[j-1]||0))*weight+calm*(.023*u+.014*v);
     let dy=((density[j+w]||0)-(density[j-w]||0))*weight+calm*(.042*v+.028*crest+.024*u);
     if(physical){
       const off=max(1,Math.round(m*8)),z=front[j],r=.057/off;
       const L=front[j-off]-z,R=front[j+off]-z,U=front[j-off*w]-z,D=front[j+off*w]-z;
       dx=r*((abs(L)<95*m?L:0)-(abs(R)<95*m?R:0));
       dy=r*((abs(D)<95*m?D:0)-(abs(U)<95*m?U:0));
       // Fine capillary detail only perturbs lighting. The crest is SPH.
       dx+=.017*u+.012*v;
       dy+=.023*v+.017*crest+.013*u;
     }
     const invNorm=1/sqrt(.013+dx*dx+dy*dy);
     const l=min(1,max(0,(dx*(physical?.36:.49)+dy*.66+(physical?.075:.068))*invNorm));
     const bend=min(6,max(1,m*15))*invNorm;
     const offset=j-Math.round(dx*bend)-w*Math.round(dy*bend);
     const bed=density[offset]>.015 && depth[offset]>-1e9 && depth[j]>-1e9 ? base[offset]:base[j];
     const thick=min(1.55,d*(physical?.82:1.25));
     const transmission=max(.0001,cam.clarity)**(.28+1.32*thick);
     const t=min(1,thick*.88);
     const reflection=.08+.32*(1-.114*invNorm)**2;
     const spray=.83*max(0,(f-.36)/.64);
     const shine=physical?100*l**30:135*l**24;
     const edge=min(1,(d-.006)/.104);
     const k=edge*edge*(3-2*edge);
     const through=k*(1-spray)*(1-reflection)*transmission;
     const tint=k*(1-spray)*(1-reflection)*(1-transmission);
     const skyWeight=k*(1-spray)*reflection;
     const high=k*((1-spray)*shine+240*spray);
     const here=base[j],a=1-k+.38*through,b=.62*through;
     out[j]=rgb(
       (here&255)*a+(bed&255)*b+(12-11*t)*tint+138*skyWeight+high+k*8*l,
       ((here>>8)&255)*a+((bed>>8)&255)*b+(219-120*t)*tint+232*skyWeight+high+k*25*l,
       ((here>>16)&255)*a+((bed>>16)&255)*b+(232-56*t)*tint+255*skyWeight+high+k*31*l
     );
   }
   for(let i=0;i<(sim.whiteN||0);i++){
     const t=i*8,p=sim.white,x=p[t]-cam.x,y=p[t+1]-c*cam.y+s*cam.z,z=p[t+2]-s*cam.y-c*cam.z;
     const X=w/2+(A*x-B*z)*m,Y=h/2+(B*D*x-C*y+A*D*z)*m,Z=(B*C*x+D*y+A*C*z)*m;
     const r=max(.9,m*6*p[t+7])*min(1,4*p[t+6]);
     for(let a=max(0,ceil(Y-r));a<=min(h-1,Y+r);a++)for(let b=max(0,ceil(X-r));b<=min(w-1,X+r);b++){
       const j=a*w+b;
       if((b-X)**2+(a-Y)**2<=r*r&&Z>depth[j]&&Z>front[j]-45*m)
         {
           const blend=.86-.52*((b-X)**2+(a-Y)**2)/(r*r);
           const back=out[j],cold=p[t+7]<.5;
           out[j]=rgb((back&255)*(1-blend)+blend*(cold?141:230),((back>>8)&255)*(1-blend)+blend*251,((back>>16)&255)*(1-blend)+blend*255);
         }
     }
   }
   for(let i=0;i<count;i++){
     const j=touched[i];density[j]=foam[j]=0;front[j]=-1e9;
   }
   ctx.putImageData(img,0,0);
 };
}
