// Follow the same resident child order and renderedMesh selection as
// Cesium 1.127 Globe.getHeight, including temporary fill geometry. Traversing
// public child getters would allocate quadtree nodes outside the current view.
function residentMesh(C,globe,position){
  const roots=globe._surface?._levelZeroTiles;
  if(!roots)return;
  const contains=t=>t&&C.Rectangle.contains(t.rectangle,position);
  let tile=roots.find(contains),mesh;
  while(tile){
    mesh=tile.data?.renderedMesh??mesh;
    tile=contains(tile._southwestChild)?tile._southwestChild:
      contains(tile._southeastChild)?tile._southeastChild:
      contains(tile._northwestChild)?tile._northwestChild:tile._northeastChild;
  }
  return mesh;
}

export function heightSampler(C,globe){
  // Retain only exact hits. The key changes on refinement, eviction or LOD
  // fallback. A moving camera must not accumulate an unbounded trail of keys.
  const meshes=new WeakMap();
  const stats={hits:0,misses:0};
  function get(position){
    const mesh=residentMesh(C,globe,position);
    if(!mesh)return globe.getHeight(position);
    let points=meshes.get(mesh);
    if(!points){points=new Map();meshes.set(mesh,points);}
    const key=position.longitude+'/'+position.latitude;
    if(points.has(key)){
      stats.hits++;
      return points.get(key);
    }
    stats.misses++;
    const height=globe.getHeight(position);
    if(Number.isFinite(height)){
      if(points.size>=256)points.delete(points.keys().next().value);
      points.set(key,height);
    }
    return height;
  }
  return {get,stats};
}
