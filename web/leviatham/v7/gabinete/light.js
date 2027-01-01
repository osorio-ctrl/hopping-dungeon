// Shared by the file:// cabinet and the Cesium draw command. Coordinates are
// metres in the building, before any camera cutaway. Each texel stores local
// irradiance (RGB) and transmitted direct sunlight (A). No per-lamp draw calls.
(()=>{
 const {abs,max,min,ceil,floor,round,hypot}=Math;
 const solid=1,pane=2,opening=3;
 // Keep the original order for picking and exports. Submit glazing after
 // opaque surfaces so the backdrop contributes to the colour of each pane.
 function ordered(data){
  const out=new Float32Array(data.length);
  let at=0;
  for(const glass of [false,true])for(let i=0;i<data.length;i+=16){
   if((data[i+11]===5)!==glass)continue;
   for(let j=0;j<16;j++)out[at++]=data[i+j];
  }
  return out;
 }
 function bake(g,inside=true,sun=[-1,.84,1],isolated=false){
  const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x),sources=new Map();
  for(let i=0;i<g.length;i+=16){
   if(g[i+11]===12)continue; // infinite display plinth
   const c=abs(g[i+9]),s=abs(g[i+10]),w=g[i+3],d=g[i+5];
   for(let j=0;j<3;j++){
    const half=.5*(j===0?c*w+s*d:j===1?g[i+4]:c*d+s*w);
    lo[j]=min(lo[j],g[i+j]-half);hi[j]=max(hi[j],g[i+j]+half);
   }
   if(g[i+11]!==6)continue;
   // Merge contiguous runs of the same luminous object. A tiny indicator
   // should not have the range of a pendant or a large illuminated sign.
   const key=[0,1,2].map(j=>floor(g[i+j]/.85)).join(',');
   const a=sources.get(key)||[0,0,0,0,0,0,0];
   const weight=max(w*d,g[i+4]*max(w,d));
   for(let j=0;j<3;j++){a[j]+=weight*g[i+j];a[j+3]+=weight*g[i+j+6]}
   a[6]+=weight;sources.set(key,a);
  }
  if(!isFinite(lo[0]))lo.fill(0),hi.fill(1);
  const pad=inside?.55:isolated?3:2.4;
  const ext=hi.map((v,j)=>v-lo[j]+2*pad);
  let step=max(inside?.115:isolated?.085:.32,max(...ext)/236);
  const budget=inside?620000:260000;
  while(ext.reduce((a,v)=>a*ceil(v/step),1)>budget)step*=1.06;
  const [X,Y,Z]=ext.map(v=>ceil(v/step)),origin=lo.map(v=>v-pad+step*.5);
  const plane=X*Z,N=plane*Y,mask=new Uint8Array(N);
  const cols=ceil(Math.sqrt(Y*Z/X)),width=X*cols,height=Z*ceil(Y/cols);
  const bytes=new Uint8Array(width*height*4),windows=[];
  function index(x,y,z){return 4*(x+X*(y%cols)+width*(z+Z*floor(y/cols)))}
  // OBB rasterization. Thin muntins keep their fractional width so that
  // several sub-cell bars do not turn into a solid sheet at distance.
  for(let i=0;i<g.length;i+=16){
   const m=g[i+11];if(m===6||m===12)continue;
   const mat=m===5?((g[i+12]===1||isolated)?opening:pane):solid;
   const x=(g[i]-origin[0])/step,y=(g[i+1]-origin[1])/step,z=(g[i+2]-origin[2])/step;
   const c=g[i+9],s=g[i+10];
   const w=g[i+3]/(2*step),h=g[i+4]/(2*step),d=g[i+5]/(2*step);
   const a=max(w,d>.8?.51:0),b=max(d,w>.8?.51:0);
   const dx=abs(c)*a+abs(s)*b,dz=abs(s)*a+abs(c)*b;
   const y0=max(0,ceil(y-h)),y1=min(Y-1,floor(y+h));
   for(let r=max(0,ceil(z-dz));r<=min(Z-1,floor(z+dz));r++)
    for(let u=max(0,ceil(x-dx));u<=min(X-1,floor(x+dx));u++){
     if(abs((u-x)*c+(r-z)*s)>a||abs((r-z)*c-(u-x)*s)>b)continue;
     for(let v=y0;v<=y1;v++){
      const k=u+X*r+plane*v;
      if(mask[k]===solid)continue;
      if(mat===opening&&mask[k]!==opening&&(inside||isolated))windows.push(u,v,r,-s,c);
      mask[k]=mat;
     }
    }
  }
  // Local emitters cast through glass. Evaluate at cell centres once, stopping
  // at the first opaque voxel. Exclude the shell immediately around the bulb.
  for(const a of sources.values()){
   const area=a[6],radius=min(10,1.5+9*Math.sqrt(area))/step;
   const x=(a[0]/area-origin[0])/step,y=(a[1]/area-origin[1])/step,z=(a[2]/area-origin[2])/step;
   const power=min(1,area*5+.11),shell=max(1,.29/step);
   const R=a[3]/area,G=a[4]/area,B=a[5]/area;
   for(let v=max(0,ceil(y-radius));v<=min(Y-1,y+radius);v++)
    for(let r=max(0,ceil(z-radius));r<=min(Z-1,z+radius);r++)
     for(let u=max(0,ceil(x-radius));u<=min(X-1,x+radius);u++){
      if(mask[u+r*X+v*plane]===solid)continue;
      const dx=u-x,dy=v-y,dz=r-z,d2=dx*dx+dy*dy+dz*dz;
      if(d2>=radius*radius)continue;
      const dist=Math.sqrt(d2),steps=ceil(max(abs(dx),abs(dy),abs(dz)));
      let t=1,glass=false;
      for(let j=ceil(shell);j<steps;j++){
       const f=j/steps,k=round(x+f*dx)+X*round(z+f*dz)+plane*round(y+f*dy);
       if(mask[k]===solid){t=0;break}
       if(mask[k]&&!glass)t*=.72;
       glass=!!mask[k];
      }
      if(!t)continue;
      const f=power*255*t*(1-dist/radius)/(1+d2*step*step*.135),k=index(u,v,r);
      bytes[k]=min(255,bytes[k]+f*R);bytes[k+1]=min(255,bytes[k+1]+f*G*.83);bytes[k+2]=min(255,bytes[k+2]+f*B*.67);
     }
  }
  const f=restore({width,height,bytes,origin,step,grid:[X,Y,Z,cols],inside,sourceCount:sources.size,
   mask:windows.length?mask:null,windows:new Float32Array(windows)});
  f.sunlight(sun);
  return f;
 }
 function restore(volume){
  const {width,bytes,origin,step,grid:[X,Y,Z,cols],mask,windows}=volume;
  const plane=X*Z;
  function index(x,y,z){return 4*(x+X*(y%cols)+width*(z+Z*floor(y/cols)))}
  function sunlight(dir){
   if(!windows.length)return false;
   const len=hypot(...dir)||1,D=dir.map(n=>n/len);
   if(volume.previous&&D.reduce((a,n,j)=>a+n*volume.previous[j],0)>.996)return false;
   volume.previous=D;
   for(let i=3;i<bytes.length;i+=4)bytes[i]=0;
   if(D[1]<=0)return true;
   const scale=.73/max(...D.map(abs)),dx=D[0]*scale,dy=D[1]*scale,dz=D[2]*scale;
   for(let i=0;i<windows.length;i+=5){
    const x=windows[i],y=windows[i+1],z=windows[i+2];
    const incidence=windows[i+3]*D[0]+windows[i+4]*D[2];
    if(incidence<=.03||mask[x+X*z+plane*y]!==opening)continue;
    // Test the sky-facing half of the ray first (reveals, awnings, backing).
    let light=255*min(1,incidence*1.9);
    for(let j=1;;j++){
     const u=round(x+j*dx),v=round(y+j*dy),r=round(z+j*dz);
     if(u<0||u>=X||v>=Y||r<0||r>=Z)break;
     if(mask[u+X*r+plane*v]===solid){light=0;break}
    }
    if(!light)continue;
    let glass=true;
    for(let j=0;;j++){
     const u=round(x-j*dx),v=round(y-j*dy),r=round(z-j*dz);
     if(u<0||u>=X||v<0||r<0||r>=Z)break;
     const m=mask[u+X*r+plane*v];if(m===solid)break;
     if(m&&!glass)light*=.67;
     glass=!!m;
     const k=index(u,v,r);
     bytes[k+3]=max(bytes[k+3],light);
     light*=1-.023*step*scale;
    }
   }
   return true;
  }
  function sample(x,y,z){
   const u=round((x-origin[0])/step),v=round((y-origin[1])/step),r=round((z-origin[2])/step);
   return u<0||u>=X||v<0||v>=Y||r<0||r>=Z?-1:index(u,v,r);
  }
  return Object.assign(volume,{sunlight,sample});
 }
 const shader=`
uniform highp sampler2D radianceMap;
uniform vec4 volumeGrid,volumeBase;
uniform vec3 switches;
vec2 tileUV(vec3 g,float layer){
 vec2 tile=vec2(mod(layer,volumeGrid.w),floor(layer/volumeGrid.w));
 return (tile*volumeGrid.xz+g.xz+.5)/vec2(textureSize(radianceMap,0));
}
vec4 fieldAt(vec3 g){
 if(any(lessThan(g,vec3(0.)))||any(greaterThan(g,volumeGrid.xyz-1.)))return vec4(0.);
 float y=floor(g.y);
 return mix(texture(radianceMap,tileUV(g,y)),texture(radianceMap,tileUV(g,min(volumeGrid.y-1.,y+1.))),fract(g.y));
}
vec3 softPeak(vec3 v){
 vec3 over=max(v-.68,vec3(0.));
 return min(v,vec3(.68))+over/(1.+2.8*over);
}
vec3 illuminate(vec3 base,vec3 albedo,vec3 pos,vec3 norm,vec3 viewDir,float dusk,float diffuse,bool emitter){
 vec3 g=(pos-volumeBase.xyz)/volumeBase.w;
 vec4 irradiance=fieldAt(g+norm*.85);
 float day=(1.-dusk)*switches.y;
 vec3 honey=vec3(1.,.82,.51);
 if(!emitter){
  if(switches.z==1.)base*=.59;
  base+=albedo*(irradiance.rgb*switches.x*(.75+.78*dusk)+honey*irradiance.a*day*(.39+.98*diffuse));
 }
 if(switches.z<.5)return softPeak(base);
 // Integrate scattering only within the volume between the visible surface
 // and the eye. The cutaway has no influence on the paths of the light.
 vec3 endPoint=mix(vec3(0.),volumeGrid.xyz-1.,step(vec3(0.),viewDir));
 vec3 travel=abs(endPoint-g)/max(abs(viewDir),vec3(.0001));
 float path=min(min(travel.x,travel.y),min(travel.z,12./volumeBase.w));
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
 vec4 sum=vec4(0.);
 for(int i=0;i<14;i++)sum+=fieldAt(g+viewDir*((float(i)+jitter)*path/14.));
 return softPeak(base+(sum.rgb*switches.x*.025+honey*sum.a*day*.17)*(path*volumeBase.w/14.));
}
`;
 globalThis.V7Light={bake,restore,shader,ordered};
 if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  self.onmessage=({data:{id,data,inside,sun}})=>{
   const {sample,sunlight,...volume}=bake(data,inside,sun);
   self.postMessage({id,volume},[volume.bytes.buffer,volume.windows.buffer,...(volume.mask?[volume.mask.buffer]:[])]);
  };
 }
})();
