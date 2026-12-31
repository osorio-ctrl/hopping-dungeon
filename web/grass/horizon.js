import {terraceAt} from '../terrain/voxel.js';
// Angular height profiles, in camera-local metres. Walk each ray through
// the DEM, recording the highest intervening angle before each sample.
// A ridge may hide a valley and still leave the mountains beyond it visible.
const tau=Math.PI*2;
export function traceHorizon(view,heading,horizontalFov,ground,mobile=false,maxDistance=12000){
  const half=horizontalFov/2;
  const span=Math.min(Math.PI,half+Math.PI/3);
  const n=mobile?15:25;
  const rays=[];
  let samples=0,furthest=0;
  for(let i=0;i<n;i++){
    const angle=heading+span*(2*i/(n-1)-1);
    const dx=Math.sin(angle),dy=Math.cos(angle);
    const steps=[];
    let skyline=-Infinity;
    for(let d=5;d<=maxDistance;d+=Math.max(7,d*.23)){
      const h=ground(view.x+d*dx,view.y+d*dy);
      samples++;
      if(!Number.isFinite(h))continue;
      const elevation=(h-view.z)/d;
      steps.push({d,h,skyline});
      if(elevation>=skyline){
        skyline=elevation;
        furthest=Math.max(furthest,d);
      }
    }
    rays.push(steps);
  }
  function classify(x,y){
    const dx=x-view.x,dy=y-view.y,d=Math.hypot(dx,dy);
    const a=Math.atan2(dx,dy)-heading;
    const offset=a-tau*Math.round(a/tau);
    // Include the whole 16 m patch and leave an angular guard band for turns.
    const radius=Math.atan2(12,d);
    if(Math.abs(offset)>span+radius)return 'behind';
    const index=Math.round((offset/span+1)*(n-1)*.5);
    let hidden=true;
    for(let j=Math.max(0,index-1);j<=Math.min(n-1,index+1);j++){
      const row=rays[j],s=row.find(p=>p.d>=d);
      // Unknown heights and silhouettes are always kept. Conservative padding
      // allows for terrain error, cell footprint, and metre-high blades.
      if(!s||(s.h+12-view.z)/s.d>=s.skyline-.05){hidden=false;break;}
    }
    if(hidden)return 'hidden';
    return Math.abs(offset)<half+radius?'visible':'margin';
  }
  return {samples,furthest,classify};
}

// The inner disk is resident in every direction. Outside it, prepare a
// wider fan than the viewport and retain previous patches during turns.
export function grassPlan(player,profile,mobile,size=16,limit=3*(mobile?96:142)){
  const reach=limit+22,ring=Math.min(limit*.8,mobile?108:140);
  const px=Math.floor(player.x/size),py=Math.floor(player.y/size);
  const r=Math.ceil(reach/size)+1;
  const plan=[];
  for(let j=py-r;j<=py+r;j++)for(let i=px-r;i<=px+r;i++){
    const x=(i+.5)*size,y=(j+.5)*size;
    const d=Math.hypot(x-player.x,y-player.y);
    if(d>reach)continue;
    const zone=profile.classify(x,y);
    if(d>ring&&(zone==='behind'||zone==='hidden'))continue;
    // Around the player, preload in all directions before filling the fan.
    const priority=d+(d<35||zone==='visible'?0:zone==='margin'?8:16);
    plan.push({i,j,x,y,d,zone,priority,key:i+'/'+j});
  }
  return plan.sort((a,b)=>a.priority-b.priority);
}

// Read already-created children only. Cesium 1.127's getHeight casts against
// every triangle of a tile. A heightmap can resolve the same cell directly,
// including for cached neighbours outside the viewport. Never request tiles.
export function surfaceHeight(C,globe,position,rayFallback=true,continuous=false){
  const contains=t=>t&&C.Rectangle.contains(t.rectangle,position);
  let tile=globe._surface?._levelZeroTiles?.find(contains),best;
  while(tile){
    if(tile.data?.vertexArray&&tile.data.terrainData?.interpolateHeight)best=tile;
    const west=position.longitude<(tile.rectangle.west+tile.rectangle.east)*.5;
    const north=position.latitude>(tile.rectangle.north+tile.rectangle.south)*.5;
    tile=north?(west?tile._northwestChild:tile._northeastChild)
      :(west?tile._southwestChild:tile._southeastChild);
  }
  const height=(continuous?undefined:terraceAt(best,position))??best?.data.terrainData.interpolateHeight(best.rectangle,position.longitude,position.latitude);
  return Number.isFinite(height)||!rayFallback?height:globe.getHeight(position);
}
