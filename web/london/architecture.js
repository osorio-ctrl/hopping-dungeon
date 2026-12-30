// All lengths are in metres. Nothing in this module depends on a scene or a renderer.
const {max,min,floor,hypot,abs}=Math;
export const iron=0x26313a,stone=0xe2d3b5,bone=0xf8efda,oak=0x885039,brass=0xc59950,red=0xb92128,ink=0x17262c,moss=0x244842;
export function plot(x,s){
 const i=floor(x/10);
 return !(i===9||i===25||i===33||s>0&&i>=11&&i<=24||s<0&&(i>=13&&i<=24||i>=28&&i<=33));
}

export function architecture(palette,site={}){
 const {tiles,sign,rnd,clock,poster}=palette;
 const batches=new Map(),cells=new Map(),stats={voxels:0,solids:0,buildings:0};
 function index(a,b){return a*10000+b}
 function block(x,y,z,w,h,d,col,mat=0,solid=true,yaw=0,pitch=0,slope=null){
   if(!(w>0&&h>0&&d>0&&Number.isFinite(x+y+z+col+mat+yaw+pitch)))throw Error('Dimensiones inválidas en '+[x,y,z,w,h,d]);
   stats.voxels++;
   const size=max(w,h,d),range=mat>=8||size>4?410:size>.85?215:size>.29?99:50;
   const ix=floor(x/16),iz=floor(z/16),iy=floor(y/16),id=[ix,iz,iy,range,mat===7].join('/');
   if(!batches.has(id))batches.set(id,{glass:mat===7,data:[],x:ix*16+8,y:iy*16+8,z:iz*16+8,r:14,size:range});
   const b=batches.get(id);b.r=max(b.r,14+hypot(w,h,d)*.5);b.data.push(x,y,z,w,h,d,col,mat,yaw,pitch);
   if(!solid)return;
   stats.solids++;
   const c=Math.cos(yaw),s=Math.sin(yaw),wx=(abs(c)*w+abs(s)*d)/2,wz=(abs(s)*w+abs(c)*d)/2;
   const part={x,z,c,s,w:w/2,d:d/2,lo:y-h*.5,hi:y+h*.5,slope};
   for(let i=floor((x-wx-.3)/3);i<=floor((x+wx+.3)/3);i++)for(let j=floor((z-wz-.3)/3);j<=floor((z+wz+.3)/3);j++){
     const k=index(i,j);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(part);
   }
 }
 function beam(a,b,t,color){
   const [x,y,z]=b.map((v,i)=>v-a[i]);
   block(a[0]+x/2,a[1]+y/2,a[2]+z/2,hypot(x,y,z)+.01,t,t,color,0,false,Math.atan2(z,x),Math.atan2(y,hypot(x,z)));
 }
 function sample(x,z,feet,step=.29,cut=null,radius=.208){
   let height=-Infinity,ceiling=Infinity;
   for(const p of cells.get(index(floor(x/3),floor(z/3)))||[]){
     const u=x-p.x,v=z-p.z;
     const dx=max(0,abs(u*p.c+v*p.s)-p.w),dz=max(0,abs(v*p.c-u*p.s)-p.d);
     if(dx*dx+dz*dz>=radius*radius)continue;
     const surface=p.slope?p.slope.top+max(-p.slope.span,min(p.slope.span,p.slope.across?z-p.slope.z:x-p.slope.x))*p.slope.grade:p.hi;
     if(cut&&cut(x,z,p.lo,surface,feet))continue;
     if(surface<=feet+step)height=max(height,surface);
     else ceiling=min(ceiling,p.lo);
   }
   return {height,ceiling};
 }
 function local(x,y,z,side=1){
   return (a,b,c,w,h,d,col,mat=0,solid=true,yaw=0,pitch=0)=>block(x+a,y+b,z+c*side,w,h,d,col,mat,solid,yaw*side,pitch);
 }
 const addresses=[];
 const api={block,local,sign,beam,clock,poster,rnd,stats,addresses,...site};
 return {api,tiles,batches,stats,sample,addresses};
}
