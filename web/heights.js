import {rayBlocks} from './rayBlocks.js';
import {terraceAt} from './terrain/voxel.js';
// Follow the same resident child order and renderedMesh selection as
// Cesium 1.127 Globe.getHeight, including temporary fill geometry. Traversing
// public child getters would allocate quadtree nodes outside the current view.
function residentTile(C,globe,position){
  const roots=globe._surface?._levelZeroTiles;
  if(!roots)return;
  const contains=t=>t&&C.Rectangle.contains(t.rectangle,position);
  let tile=roots.find(contains),best;
  while(tile){
    if(tile.data?.renderedMesh)best=tile;
    tile=contains(tile._southwestChild)?tile._southwestChild:
      contains(tile._southeastChild)?tile._southeastChild:
      contains(tile._northwestChild)?tile._northwestChild:tile._northeastChild;
  }
  return best;
}

// Same geodetic ray, decoded positions and intersection as Globe.getHeight.
// On regular geographic DEM tiles the hit is in the projected grid cell or
// one of its neighbours (quantization). Keep Cesium's pick for skirts, fill
// meshes, coarse tiles and any ray that misses the local triangles.
function localPick(C,globe){
  const scheme=globe._surface?._tileProvider?.tilingScheme;
  if(!scheme||!(scheme instanceof C.GeographicTilingScheme))return;
  const earth=scheme.ellipsoid,ray=new C.Ray(),point=new C.Cartesian3();
  const hit=new C.Cartographic(),decoded=new WeakMap();
  return (tile,mesh,p)=>{
    if(tile.level<12||tile.data.mesh!==mesh||(!mesh.voxelTops&&mesh.vertexCountWithoutSkirts!==65*65)||
       Math.abs(p.latitude)>1.4)return;
    const r=tile.rectangle;
    const x=64*(p.longitude-r.west)/(r.east-r.west),y=64*(r.north-p.latitude)/(r.north-r.south);
    if(x<.1||y<.1||x>63.9||y>63.9)return;
    C.Cartesian3.fromRadians(p.longitude,p.latitude,0,earth,point);
    earth.geodeticSurfaceNormal(point,ray.direction);
    if(!earth.getSurfaceNormalIntersectionWithZAxis(point,11500,ray.origin))return;
    const col=Math.floor(x),row=Math.floor(y),{encoding,vertices,indices}=mesh;
    let cells=decoded.get(mesh);
    if(!cells)decoded.set(mesh,cells=new Map());
    let near=Infinity;
    for(let j=Math.max(0,row-1);j<=Math.min(63,row+1);j++){
      for(let i=Math.max(0,col-1);i<=Math.min(63,col+1);i++){
        const k=6*(j*64+i);
        let v=cells.get(k);
        if(!v){
          if(cells.size>=128)cells.clear();
          v=[];
          for(let b=0;b<6;b++){
            const point=new C.Cartesian3();
            encoding.getExaggeratedPosition(vertices,indices[k+b],point);
            v.push(point);
          }
          cells.set(k,v);
        }
        for(let a=0;a<6;a+=3){
          const t=C.IntersectionTests.rayTriangleParametric(ray,v[a],v[a+1],v[a+2],false);
          if(t>=0&&t<near)near=t;
        }
      }
    }
    if(near<Infinity)return earth.cartesianToCartographic(C.Ray.getPoint(ray,near,point),hit)?.height;
  };
}

export function heightSampler(C,globe){
  const pick=localPick(C,globe);
  const coarse=pick&&rayBlocks(C,globe._surface._tileProvider.tilingScheme.ellipsoid);
  // Retain only exact hits. The key changes on refinement, eviction or LOD
  // fallback. A moving camera must not accumulate an unbounded trail of keys.
  const meshes=new WeakMap();
  const stats={hits:0,misses:0};
  function get(position,clearance){
    const tile=residentTile(C,globe,position),mesh=tile?.data.renderedMesh;
    if(!mesh)return globe.getHeight(position);
    if(clearance!=null&&clearance>upper(position,tile,mesh))return -Infinity;
    // Voxel tops already are a dense, exact height cache. Avoid turning
    // every moving projectile or fragment into two strings and a Map entry.
    const tread=terraceAt(tile,position);
    if(tread!==undefined){stats.hits++;return tread}
    let points=meshes.get(mesh);
    if(!points){points=new Map();meshes.set(mesh,points);}
    const key=position.longitude+'/'+position.latitude;
    if(points.has(key)){
      stats.hits++;
      return points.get(key);
    }
    stats.misses++;
    // Preserve Cesium's edge/skirts fallback on fine regular DEMs.
    const regular=tile.level>=12&&tile.data.mesh===mesh&&mesh.vertexCountWithoutSkirts===4225;
    const height=pick?.(tile,mesh,position)??(regular?undefined:coarse?.(mesh,position))??globe.getHeight(position);
    if(Number.isFinite(height)){
      if(points.size>=256)points.delete(points.keys().next().value);
      points.set(key,height);
    }
    return height;
  }
  // Broad phase only. Cache a conservative ceiling over the same nine
  // triangle pairs as localPick. Never approximate a collision height.
  const bounds=new WeakMap();
  function upper(position,tile,mesh){
    if(!pick||Math.abs(position.latitude)>1.4)return Infinity;
    if(!mesh||tile.level<12||tile.data.mesh!==mesh||mesh.vertexCountWithoutSkirts!==4225)return Infinity;
    const r=tile.rectangle;
    const x=Math.floor(64*(position.longitude-r.west)/(r.east-r.west));
    const y=Math.floor(64*(r.north-position.latitude)/(r.north-r.south));
    if(x<1||y<1||x>62||y>62)return Infinity;
    let cache=bounds.get(mesh);
    if(!cache)bounds.set(mesh,cache=new Map());
    const key=y*64+x;
    if(cache.has(key))return cache.get(key);
    const earth=globe._surface._tileProvider.tilingScheme.ellipsoid;
    const v=new C.Cartesian3(),geo=new C.Cartographic();
    let top=-Infinity;
    for(let j=y-1;j<=y+2;j++)for(let i=x-1;i<=x+2;i++){
      mesh.encoding.getExaggeratedPosition(mesh.vertices,j*65+i,v);
      top=Math.max(top,earth.cartesianToCartographic(v,geo)?.height??Infinity);
    }
    cache.set(key,top+.06);
    return top+.06;
  }
  // Scenery has to sit on the LOD currently drawn by the globe. A finer
  // cached child (or a temporary fill) can differ from it by many metres.
  function planted(position){
    const drawn=globe._surface?._tilesToRender;
    const tile=drawn?.find(t=>C.Rectangle.contains(t.rectangle,position))??residentTile(C,globe,position);
    if(!tile||tile.level<12||!tile.data?.mesh||tile.data.mesh!==tile.data.renderedMesh)return;
    return terraceAt(tile,position);
  }
  return {get,planted,stats};
}
