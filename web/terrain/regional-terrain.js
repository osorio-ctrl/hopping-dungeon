import {asset} from '../assets.js';
import {lambert93,fromLambert93,blendPatch} from './regional-height.js';
import {decodeHeightGrid} from './chamonix/grid.js';
import {bbox,SIZE} from './dem.js';
export const regionalPatches=[
  {id:'montenvers',extent:[6.89496,45.91159,6.92202,45.93048],max:17,detail:'LiDAR IGN · 2,5 m',credits:'© IGN BD ORTHO / LiDAR HD'},
  {id:'aconcagua',extent:[-70.095,-32.755,-69.925,-32.594],max:14,detail:'Copernicus GLO-30 · ~30 m',credits:'ESA WorldCover / Copernicus DEM'},
];
const cached=new Map();
function intersects(a,b){return a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]}
export function matchingRegions(bounds,level){
  return regionalPatches.filter(r=>level<=r.max&&intersects(bounds,r.extent));
}
export function nearRegion(lon,lat,padding=.025) {
  return regionalPatches.find(r=>intersects([lon-padding,lat-padding,lon+padding,lat+padding],r.extent));
}
async function file(url,method){
  const r=await fetch(asset('terrain/'+url.slice(2)),{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error(url+' HTTP '+r.status);
  return r[method]();
}
function data(patch) {
  if(!cached.has(patch.id)){
    const root=patch.id==='montenvers'?'./chamonix/':('./regions/'+patch.id+'/');
    cached.set(patch.id,Promise.all([file(root+'metadata.json','json'),file(root+'elevation.bin','arrayBuffer')])
      .then(([meta,b])=>{
        const project=patch.id==='montenvers'?lambert93:(lon,lat)=>[lon,lat];
        return {...meta,project,heights:decodeHeightGrid(meta,b),fade:patch.id==='montenvers'?170:.012};
      }).catch(e=>{cached.delete(patch.id);throw e}));
  }
  return cached.get(patch.id);
}
// Reuse the measured regional raster as the guide before procedural synthesis.
export async function regionalGuide(grid,z) {
  if(z<8||!grid.halo||!intersects(grid.bounds,regionalPatches[1].extent))return grid;
  const [w,s,e,n]=grid.bounds,d=(e-w)/(grid.side-1),side=grid.side+2;
  const halo=grid.halo.slice();
  try {
    blendPatch(halo,[w-d,s-d,e+d,n+d],side,await data(regionalPatches[1]));
  } catch(error) {
    console.warn('Guía de Aconcagua no disponible',error);
    return grid;
  }
  const values=Float32Array.from(grid.values,(_,i)=>halo[(Math.floor(i/grid.side)+1)*side+i%grid.side+1]);
  return {...grid,halo,values};
}

export function regionsForMesh(bounds,level,guided){
  if(!guided)return matchingRegions(bounds,level);
  // Guided mode can request finer levels than the LiDAR spacing. Sample the
  // same regional source there instead of reverting to the global guide.
  return regionalPatches.filter(p=>p.id==='montenvers'&&intersects(bounds,p.extent));
}

export async function regionalTile(values,x,y,z,guided=false,bounds=bbox(z,x,y),side=SIZE) {
  if(z<8)return values;
  const patches=regionsForMesh(bounds,z,guided);
  if(!patches.length)return values;
  const out=values.slice();
  for(const patch of patches){
    try{blendPatch(out,bounds,side,await data(patch))}
    catch(error){if(z>13)throw error;console.warn('Detalle regional no disponible',patch.id,error);}
  }
  return out;
}
export function montenversView(){
  // Match the local Three.js camera and target in Lambert 93, projected to WGS84.
  const [lon,lat]=fromLambert93(1004300,6544030);
  const [east,north]=fromLambert93(1003100,6543290);
  return [lon,lat,2480,Math.atan2((east-lon)*Math.cos(lat*Math.PI/180),north-lat)*180/Math.PI,-13];
}
