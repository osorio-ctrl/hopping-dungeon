import {uplift} from '../rocks/relief.js';
import {SIZE,MAX_Z,MAX_LITHIC_Z,bbox,measuredGrid,diagnostics,tileAt} from './dem.js';
import {matchingRegions,regionalGuide,regionalTile} from './regional-terrain.js';
import {modelTile} from './procedural-client.js';
import {createTileStream,terrainKey,terrainPlan} from './terrain-stream.js';

// The measured grid, regional guide, calibrated model and final LiDAR blend
// run in the same order and at the same vertical scale as the original globe.
export function terrainProvider(C,base,mobile,rocks){
  const options={bathy:false,calibrated:true,strength:.65};
  const available=(x,y,z)=>z<=MAX_Z||
    (z<=MAX_LITHIC_Z&&Math.abs(90-(y+.5)*180/2**z)<80)||
    matchingRegions(bbox(z,x,y),z).length>0;
  const stream=createTileStream(async(x,y,z)=>{
    const grid=await measuredGrid(z,x,y,{model:true,base});
    const guide=await regionalGuide(grid,z);
    const modeled=await modelTile(guide,options);
    const original=await regionalTile(modeled,x,y,z,true);
    return rocks?uplift(original,grid.bounds,SIZE,base,rocks.fields,rocks.lake):original;
  },{concurrency:mobile?6:10,speculative:2,budget:mobile?220:480});
  C.TerrainProvider.heightmapTerrainQuality=.58;
  const provider=new C.CustomHeightmapTerrainProvider({
    width:SIZE,height:SIZE,credit:'Mapzen / AWS Terrain Tiles · NOAA ETOPO · IGN LiDAR HD · Copernicus DEM',
    callback:(x,y,z)=>stream.request(x,y,z)
  });
  provider.getTileDataAvailable=available;
  function plan(lon,lat,height,heading,descending){
    const focus=[];
    // Follow the centre of the descending camera ahead of Cesium's visible LOD.
    const first=Math.max(5,Math.min(18,Math.round(Math.log2(20000000/Math.max(60,height)))));
    if(descending)for(let z=first;z<=18;z++){
      const [x,y]=tileAt(lon,lat,z);
      if(available(x,y,z))focus.push({x,y,level:z,key:terrainKey(x,y,z)});
    }
    stream.setPlan([...focus,...terrainPlan({lon,lat,height,heading},mobile).filter(t=>available(t.x,t.y,t.level))]);
  }
  return {provider,stream,plan,diagnostics};
}
