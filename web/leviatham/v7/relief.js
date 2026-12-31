import {guidedGrid} from '../../terrain/procedural-terrain.js';
// A tile of the source DEM in the same metric frame as the London survey.
// Only the origin and vertical datum change. Let Earth own all the relief.
export function relief(read,sea=0){
 const tiles=new Map(),n=8,step=16;
 function tile(a,b,layer){
 const left=a*step*n+8,north=b*step*n+8;
 const sx=x=>-.13+x/69000,sy=z=>51.5-z/111195;
 const halo=new Float32Array((n+2)**2),values=new Float32Array(n*n);
 for(let i=-1;i<=n;i++)for(let j=-1;j<=n;j++){
 const h=read(left+i*step,north+j*step,layer)-sea;
 halo[(j+1)*(n+2)+i+1]=Number.isFinite(h)?h:0;
 if(j>=0&&i>=0&&j<n&&i<n)values[j*n+i]=halo[(j+1)*(n+2)+i+1];
 }
 const result=guidedGrid({side:n,halo,values,bounds:[sx(left),sy(north+step*(n-1)),sx(left+step*(n-1)),sy(north)]},{strength:.1,bathy:true});
 return result.map((y,i)=>y-values[i])
 }
 function offset(i,j,layer){
 const a=Math.floor(i/n),b=Math.floor(j/n),key=(a*1024+b)*4096+layer;
 let t=tiles.get(key);
 if(!t){if(tiles.size>=2048)tiles.delete(tiles.keys().next().value);tiles.set(key,t=tile(a,b,layer))}
 return t[(j-b*n)*n+i-a*n]
 }
 return (x,z,layer=0)=>{
 const a=x/16-.5,b=z/16-.5,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
 return (offset(i,j,layer)*(1-u)+offset(i+1,j,layer)*u)*(1-v)+(offset(i,j+1,layer)*(1-u)+offset(i+1,j+1,layer)*u)*v
 }
}
