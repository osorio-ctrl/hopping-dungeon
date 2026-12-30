// The terrain provider retains its continuous heightmap for upsampling, DEM
// queries and modelling. Only the mesh returned to the globe is terraced.
import {offshore} from '../water/offshore.js';
const N=64,W=N+1;
export function terraceMesh(C,source,level){
  if(level<15||source.vertexCountWithoutSkirts!==W*W||source.maximumHeight<.3)return source;
  const {vertices:src,encoding:e,indices:old}=source;
  const base=src.length/e.stride;
  const vertices=new Float32Array(src.length+4*N*N*e.stride);
  vertices.set(src);
  const heights=new Float64Array(W*W);
  for(let k=0;k<heights.length;k++)heights[k]=e.decodeHeight(src,k);
  const tops=new Float32Array(N*N);
  const indices=new Uint16Array(18*N*N+12*N+old.length);
  const p=new C.Cartesian3(),up=new C.Cartesian3(),uv=new C.Cartesian2();
  const ellipsoid=C.Ellipsoid.WGS84;
  const step=.25*2**Math.max(0,18-level);
  const packed=e.quantization===C.TerrainQuantization.BITS12;
  const m=e.fromScaledENU;
  const verticalScale=packed?4095/Math.hypot(m[8],m[9],m[10]):0;
  const pack12=value=>Math.max(0,Math.min(4095,Math.round(value)));
  let count=6*N*N;
  function vertex(id,k,h){
    const offset=id*e.stride;
    if(packed||!Number.isFinite(h)){
      const at=k*e.stride;
      for(let j=0;j<e.stride;j++)vertices[offset+j]=src[at+j];
      if(packed&&Number.isFinite(h)){
        // Cesium 1.127 packs XY, Z/height, then UV. Preserve XY exactly
        // across the entire column. Repacking XY separately for each height
        // can shift adjacent risers by one quantization unit and open slits.
        const z=pack12(Math.floor(src[at+1]/4096)+(h-heights[k])*verticalScale);
        const altitude=pack12((h-e.minimumHeight)*4095/(e.maximumHeight-e.minimumHeight));
        vertices[offset+1]=z*4096+altitude;
      }
      return;
    }
    e.decodePosition(src,k,p);
    ellipsoid.geodeticSurfaceNormal(p,up);
    const dz=h-heights[k];
    p.x+=up.x*dz;p.y+=up.y*dz;p.z+=up.z*dz;
    e.encode(vertices,offset,p,e.decodeTextureCoordinates(src,k,uv),h,
      e.hasVertexNormals?e.getOctEncodedNormal(src,k):undefined,
      e.hasWebMercatorT?e.decodeWebMercatorT(src,k):0,up);
  }
  // Top boundary A -> B runs counterclockwise in east/north coordinates.
  // Reversing the height difference automatically reverses the face normal.
  function wall(a,b,c,d){
    indices[count++]=a;indices[count++]=c;indices[count++]=b;
    indices[count++]=b;indices[count++]=c;indices[count++]=d;
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const k=j*W+i,q=j*N+i,a=base+4*q;
    const nw=heights[k],ne=heights[k+1],sw=heights[k+W],se=heights[k+W+1];
    // Keep the sea intersection and beach line from the original triangles.
    const mean=(nw+ne+sw+se)*.25;
    tops[q]=Math.min(nw,ne,sw,se)<.3?NaN:
      Math.max(.3,source.minimumHeight,Math.min(source.maximumHeight,Math.round(mean/step)*step));
    const h=tops[q];
    vertex(a,k,h);vertex(a+1,k+W,h);vertex(a+2,k+W+1,h);vertex(a+3,k+1,h);
    const t=6*q;
    indices[t]=a;indices[t+1]=a+1;indices[t+2]=a+3;
    indices[t+3]=a+3;indices[t+4]=a+1;indices[t+5]=a+2;
    if(!i)wall(a,a+1,k,k+W);
    else if(tops[q-1]!==h)wall(a,a+1,a-1,a-2);
    if(!j)wall(a+3,a,k+1,k);
    else if(tops[q-N]!==h)wall(a+3,a,a-4*N+2,a-4*N+1);
    if(i===N-1)wall(a+2,a+3,k+W+1,k+1);
    if(j===N-1)wall(a+1,a+2,k+W,k+W+1);
  }
  const skirts=old.subarray(source.indexCountWithoutSkirts);
  indices.set(skirts,count);
  const result=Object.assign(Object.create(Object.getPrototypeOf(source)),source,{
    vertices,indices:indices.slice(0,count+skirts.length),indexCountWithoutSkirts:count,
    vertexCountWithoutSkirts:W*W+4*N*N,voxelTops:tops
  });
  return result;
}

export function installTerraces(C,provider){
  const request=provider.requestTileGeometry;
  provider.requestTileGeometry=function(x,y,z,req){
    const task=request.call(this,x,y,z,req);
    if(!task||z<10)return task;
    return task.then(data=>{
      const create=data.createMesh;
      data.createMesh=function(options){
        return create.call(this,options)?.then(mesh=>offshore(terraceMesh(C,mesh,z),z));
      };
      return data;
    });
  };
}

// Fast contact lookup in the display mesh. Do not modify interpolateHeight.
export function terraceAt(tile,position){
  const tops=tile?.data?.mesh?.voxelTops;
  if(!tops)return;
  const r=tile.rectangle;
  const x=Math.floor(N*(position.longitude-r.west)/(r.east-r.west));
  const y=Math.floor(N*(r.north-position.latitude)/(r.north-r.south));
  if(x<0||x>64||y<0||y>64)return;
  const h=tops[Math.min(y,63)*N+Math.min(x,63)];
  if(Number.isFinite(h))return h;
}
