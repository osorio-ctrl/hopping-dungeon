// One height convention for geographic tiles and local moving terrain.
export const terraceStep=level=>Math.min(16,.25*2**Math.max(0,18-level));
export const terraceHeight=(height,step)=>Math.round(height/step)*step;

// Rasterise a survey at cell centres, keeping the upper envelope and its
// colour. The lower envelope supplies the underside of an overhanging shelf.
export function projectSurvey({points:p,indices:t},out,{x0,z0,n,m,step},rgb,lower=false){
 const {min,max,abs,floor,ceil}=Math;
 for(let j=0;j<t.length;j+=3){
   const a=11*t[j],b=11*t[j+1],c=11*t[j+2];
   const x=(p[a]-x0)/step-.5,z=(p[a+2]-z0)/step-.5;
   const u=(p[b]-p[a])/step,v=(p[b+2]-p[a+2])/step,s=(p[c]-p[a])/step,r=(p[c+2]-p[a+2])/step;
   const det=u*r-s*v;if(abs(det)<1e-6)continue;
   const right=min(n-1,floor(x+max(0,u,s))),bottom=min(m-1,floor(z+max(0,v,r)));
   const left=max(0,ceil(x+min(0,u,s)));
   for(let k=max(0,ceil(z+min(0,v,r)));k<=bottom;k++)for(let l=left;l<=right;l++){
     const f=((l-x)*r-(k-z)*s)/det,h=((k-z)*u-(l-x)*v)/det;
     if(f<-.00001||h<-.00001||f+h>1.00001)continue;
     const i=k*n+l,y=p[a+1]+f*(p[b+1]-p[a+1])+h*(p[c+1]-p[a+1]);
     if(out[i]&&(lower?y>=out[i]:y<=out[i]))continue;
     out[i]=y;
     if(rgb)for(let d=0;d<3;d++)rgb[3*i+d]=p[a+3+d]*(1-f-h)+p[b+3+d]*f+p[c+3+d]*h;
   }
 }
}

// Four shared corners per tread. Internal walls use the actual neighbour
// indices, so top, risers and rim stay welded through spine deformation.
// Arrays use zero for unsurveyed cells. Coordinates are X, up, Z.
export function localTerraces({x0,z0,n,m,step},top,rgb,base,kind=3){
 const ids=new Int32Array(n*m).fill(-1);
 let count=0,rim=0;
 for(let i=0;i<top.length;i++)if(top[i]){
   ids[i]=4*count++;
   if(!base){
     if(!(i%n)||!top[i-1])rim++;
     if(i%n===n-1||!top[i+1])rim++;
     if(!top[i-n])rim++;
     if(!top[i+n])rim++;
   }
 }
 const points=new Float32Array(11*(count*(base?8:4)+2*rim));
 const indices=new Uint32Array(6*(count*(base?6:3)+rim));
 let next=4*count,used=0;
 function quad(a,b,c,d){
   indices[used++]=a;indices[used++]=b;indices[used++]=d;
   indices[used++]=d;indices[used++]=b;indices[used++]=c;
 }
 function vertex(id,x,y,z,k,dark){
   const j=id*11;
   points[j]=x;points[j+1]=y;points[j+2]=z;
   points[j+3]=dark?.235:rgb[k*3];points[j+4]=dark?.218:rgb[k*3+1];
   points[j+5]=dark?.24:rgb[k*3+2];points[j+6]=kind;points[j+8]=1;
 }
 function flat(i,id,y,bottom){
   const x=x0+i%n*step,z=z0+Math.floor(i/n)*step;
   vertex(id,x,y,z,i,bottom);vertex(id+1,x,y,z+step,i,bottom);
   vertex(id+2,x+step,y,z+step,i,bottom);vertex(id+3,x+step,y,z,i,bottom);
   if(bottom)quad(id+3,id+2,id+1,id);else quad(id,id+1,id+2,id+3);
 }
 function edge(i,a,b,j,c,d){
   if(j>=0&&ids[j]>=0){
     if(j>i)return;
     if(top[i]!==top[j])quad(a,c,d,b);
     if(base&&base[i]!==base[j])quad(a+next,b+next,d+next,c+next);
   }else if(base)quad(a,a+next,b+next,b);
   else{
     const floor=top[i]-step*1.6;
     for(const k of [a,b])vertex(next++,points[k*11],floor,points[k*11+2],i,true);
     quad(a,next-2,next-1,b);
   }
 }
 // Store contiguous runs for the rider's frustum. The exterior and the
 // anatomical shadow still draw the same complete index buffer.
 const tiles=[],span=Math.max(1,Math.round(240/step));
 for(let row=0;row<m;row+=span)for(let col=0;col<n;col+=span){
   const start=used,endRow=Math.min(m,row+span),endCol=Math.min(n,col+span);
   for(let j=row;j<endRow;j++)for(let k=col;k<endCol;k++){
     const i=j*n+k,a=ids[i];if(a<0)continue;
     flat(i,a,top[i],false);
     if(base)flat(i,a+next,base[i],true);
     edge(i,a,a+1,i%n?i-1:-1,ids[i-1]+3,ids[i-1]+2);
     edge(i,a+3,a,i-n,ids[i-n]+2,ids[i-n]+1);
     edge(i,a+1,a+2,i+n,0,0);
     edge(i,a+2,a+3,i%n===n-1?-1:i+1,0,0);
   }
   if(used===start)continue;
   let low=Infinity,high=-Infinity;
   for(let i=start;i<used;i++){
     const y=points[indices[i]*11+1];
     low=Math.min(low,y);high=Math.max(high,y);
   }
   const center=[x0+(col+endCol)*step*.5,(low+high)*.5,z0+(row+endRow)*step*.5];
   const radius=32+.68*Math.hypot((endCol-col)*step,(endRow-row)*step,high-low);
   tiles.push({center,radius,count:used-start,offset:start});
 }
 return {tiles,points,indices:indices.subarray(0,used)};
}

// Keep the surveyed footprint, rim and lower envelope for long shots.
// Pick the occupied sample closest to the block centre, including along
// narrow shorelines where sampling only the centre would leave holes.
export function distantTerraces(grid,top,rgb,base,factor){
 const {n,m,step}=grid,w=n/factor,h=m/factor;
 if(!Number.isInteger(w)||!Number.isInteger(h))throw Error('Uneven terrace grid');
 const heights=new Float32Array(w*h),colors=new Float32Array(3*w*h);
 const lower=base&&new Float32Array(w*h),mid=(factor-1)*.5;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const k=j*w+i;
   let best=Infinity;
   for(let v=0;v<factor;v++)for(let u=0;u<factor;u++){
     const a=(j*factor+v)*n+i*factor+u;
     if(!top[a])continue;
     const d=(u-mid)**2+(v-mid)**2;
     if(d>=best)continue;
     best=d;heights[k]=top[a];
     if(lower)lower[k]=base[a];
     for(let c=0;c<3;c++)colors[3*k+c]=rgb[3*a+c];
   }
 }
 return localTerraces({...grid,n:w,m:h,step:step*factor},heights,colors,lower);
}
