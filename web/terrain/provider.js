import {installTerraces} from './voxel.js';
import {carveWalls} from '../rocks/walls.js';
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
    const border=!!rocks?.walls&&z>=14;
    const grid=await measuredGrid(z,x,y,{model:true,base,smoothGuide:!!rocks,border});
    const guide=await regionalGuide(grid,z);
    const modeled=await modelTile(guide,options);
    const {bounds,side}=grid;
    const original=await regionalTile(modeled,x,y,z,true,bounds,side);
    if(!rocks)return original;
    const ground=uplift(original,bounds,side,base,rocks.fields,rocks.lake);
    return border?carveWalls(ground,bounds,side):ground;
  },{concurrency:mobile?6:10,speculative:2,budget:mobile?440:900});
  C.TerrainProvider.heightmapTerrainQuality=.58;
  const provider=new C.CustomHeightmapTerrainProvider({
    width:SIZE,height:SIZE,credit:'Mapzen / AWS Terrain Tiles · NOAA ETOPO · IGN LiDAR HD · Copernicus DEM',
    callback:(x,y,z)=>stream.request(x,y,z)
  });
  // The physical size of a step is smaller than the provider's
  // generic error estimate. Avoid keeping whole rings of metre-resolution
  // tiles around a close camera once their treads project to a few pixels.
  const error=provider.getLevelMaximumGeometricError.bind(provider);
  provider.getLevelMaximumGeometricError=z=>error(z)*(z>=17?.38:z>=15?.57:.81);
  installTerraces(C,provider);
  // Cesium can synthesize children even where getTileDataAvailable is
  // false. Stop at the last physical DEM instead of re-tessellating it.
  function limitRefinement(globe){
    const surface=globe._surface?._tileProvider;
    if(!surface?.canRefine)return;
    const canRefine=surface.canRefine;
    surface.canRefine=function(tile){
      if(tile.level>=MAX_LITHIC_Z)return false;
      if(tile.level>=MAX_Z){
        const x=tile.x*2,y=tile.y*2,z=tile.level+1;
        if(!available(x,y,z)&&!available(x,y+1,z)&&!available(x+1,y,z)&&!available(x+1,y+1,z))return false;
      }
      return canRefine.call(this,tile);
    };
  }
  provider.getTileDataAvailable=available;
  let previous;
  function plan(lon,lat,height,heading,descending,flight){
    const now=performance.now(),target={lon,lat,height,heading};
    if(previous){
      const dt=(now-previous.now)*.001;
      const east=((lon-previous.lon+540)%360-180)*111195*Math.cos(lat*Math.PI/180);
      const north=(lat-previous.lat)*111195;
      const speed=Math.hypot(east,north)/dt;
      // Reject jumps, suspended tabs and stationary heading changes.
      if(dt>.05&&dt<2&&speed>.5&&speed<1000){
        target.travel=Math.atan2(east,north);target.speed=speed;
      }
    }
    if(flight){
      target.travel=flight.heading;
      target.speed=Math.max(0,flight.speed*Math.cos(flight.pitch||0));
    }
    previous={lon,lat,now};
    const focus=[];
    // Follow the centre of the descending camera ahead of Cesium's visible LOD.
    const first=Math.max(5,Math.min(18,Math.round(Math.log2(20000000/Math.max(60,height)))));
    if(descending)for(let z=first;z<=18;z++){
      const [x,y]=tileAt(lon,lat,z);
      if(available(x,y,z))focus.push({x,y,level:z,key:terrainKey(x,y,z)});
    }
    const ring=terrainPlan(target,mobile);
    const far=descending?terrainPlan(target,mobile,3):[];
    const warm=new Map();
    for(const tile of [...focus,...ring,...far]){
      if(!warm.has(tile.key)&&available(tile.x,tile.y,tile.level))warm.set(tile.key,tile);
    }
    stream.setPlan([...warm.values()]);
  }
  return {provider,stream,plan,diagnostics,limitRefinement};
}
