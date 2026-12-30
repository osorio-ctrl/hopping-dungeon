// The globe uses a Copernicus guide before its continuous terrain pass.
// Keep the source window fixed to the island, independent of the migration.
import {decodeHeightGrid} from '../terrain/chamonix/grid.js';
import {blendPatch,samplePatch} from '../terrain/regional-height.js';
import {modelTile} from '../terrain/procedural-client.js';

const region='terrain/regions/aconcagua/';
const side=193,step=180/4096/64;
const lon=-70.009,lat=-32.676;
const boundsFor=n=>[lon-step*n,lat-step*n,lon+step*n,lat+step*n];

export async function earthBed(read){
 const [meta,buffer]=await Promise.all(['metadata.json','elevation.bin'].map(async name=>{
   const res=new Response(await read(region+name));
   return name.endsWith('json')?res.json():res.arrayBuffer();
 }));
 // This window, including the one-sample halo, is inside the measured
 // region's full-weight interior. No global fallback or network DEM needed.
 const stride=side+2,half=(side-1)/2;
 const halo=new Float32Array(stride*stride);
 blendPatch(halo,boundsFor(half+1),stride,{
   ...meta,heights:decodeHeightGrid(meta,buffer),project:(x,y)=>[x,y],fade:.012
 });
 const values=Float32Array.from({length:side*side},(_,i)=>
    halo[(Math.floor(i/side)+1)*stride+i%side+1]);
 const heights=await modelTile({values,halo,side,bounds:boundsFor(half)},
   {bathy:false,calibrated:true,strength:.65});
 // Fit the regional window to the available chart, preserving its ridgelines.
 const patch={width:side,height:side,heights,project:(x,z)=>[x,-z],
   bbox:[2100,-1760,6500,1760],fade:1};
 const low=Math.min(...heights),high=Math.max(...heights);
 return (x,z)=>{
   const h=samplePatch(patch,x,z);
   return h?(h.height-low)/Math.max(1,high-low):0;
 };
}
