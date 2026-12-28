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
  const hit=new C.Cartographic(),v=[new C.Cartesian3(),new C.Cartesian3(),new C.Cartesian3()];
  return (tile,mesh,p)=>{
    if(tile.level<12||tile.data.mesh!==mesh||mesh.vertexCountWithoutSkirts!==65*65||
       Math.abs(p.latitude)>1.4)return;
    const r=tile.rectangle;
    const x=64*(p.longitude-r.west)/(r.east-r.west),y=64*(r.north-p.latitude)/(r.north-r.south);
    if(x<.1||y<.1||x>63.9||y>63.9)return;
    C.Cartesian3.fromRadians(p.longitude,p.latitude,0,earth,point);
    earth.geodeticSurfaceNormal(point,ray.direction);
    if(!earth.getSurfaceNormalIntersectionWithZAxis(point,11500,ray.origin))return;
    const col=Math.floor(x),row=Math.floor(y),{encoding,vertices,indices}=mesh;
    let near=Infinity;
    for(let j=Math.max(0,row-1);j<=Math.min(63,row+1);j++){
      for(let i=Math.max(0,col-1);i<=Math.min(63,col+1);i++){
        const k=6*(j*64+i);
        for(let a=k;a<k+6;a+=3){
          for(let b=0;b<3;b++)encoding.getExaggeratedPosition(vertices,indices[a+b],v[b]);
          const t=C.IntersectionTests.rayTriangleParametric(ray,v[0],v[1],v[2],false);
          if(t>=0&&t<near)near=t;
        }
      }
    }
    if(near<Infinity)return earth.cartesianToCartographic(C.Ray.getPoint(ray,near,point),hit)?.height;
  };
}

export function heightSampler(C,globe){
  const pick=localPick(C,globe);
  // Retain only exact hits. The key changes on refinement, eviction or LOD
  // fallback. A moving camera must not accumulate an unbounded trail of keys.
  const meshes=new WeakMap();
  const stats={hits:0,misses:0};
  function get(position){
    const tile=residentTile(C,globe,position),mesh=tile?.data.renderedMesh;
    if(!mesh)return globe.getHeight(position);
    let points=meshes.get(mesh);
    if(!points){points=new Map();meshes.set(mesh,points);}
    const key=position.longitude+'/'+position.latitude;
    if(points.has(key)){
      stats.hits++;
      return points.get(key);
    }
    stats.misses++;
    const height=pick?.(tile,mesh,position)??globe.getHeight(position);
    if(Number.isFinite(height)){
      if(points.size>=256)points.delete(points.keys().next().value);
      points.set(key,height);
    }
    return height;
  }
  return {get,stats};
}
