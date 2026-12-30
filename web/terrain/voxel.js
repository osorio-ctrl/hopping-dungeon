// The terrain provider retains its continuous heightmap for upsampling, DEM
// queries and modelling. Only the mesh returned to the globe is terraced.
import {terraceStep,terraceHeight} from './terraces.js';
import {offshore} from '../water/offshore.js';
const N=64,W=N+1;
export function terraceMesh(C,source,level){
  if(source.vertexCountWithoutSkirts!==W*W||source.maximumHeight<.3)return source;
  const {vertices:src,encoding:e,indices:old}=source;
  const base=src.length/e.stride;
  // Preserve every coastal triangle and every near-field sample. Interior
  // terraces further away reuse a coarser grid over the same heightmap.
  const stride=source.minimumHeight<.3||level>=18||level<6?1:level>=16?2:level>=8?4:2;
  const side=N/stride;
  const vertices=new Float32Array(src.length+4*side*side*e.stride);
  vertices.set(src);
  const heights=new Float64Array(W*W);
  for(let k=0;k<heights.length;k++)heights[k]=e.decodeHeight(src,k);
  const tops=new Float32Array(side*side);
  const indices=new Uint16Array(18*side*side+24*N+old.length-source.indexCountWithoutSkirts);
  const p=new C.Cartesian3(),up=new C.Cartesian3(),uv=new C.Cartesian2();
  const ellipsoid=C.Ellipsoid.WGS84;
  const step=terraceStep(level);
  const packed=e.quantization===C.TerrainQuantization.BITS12;
  const m=e.fromScaledENU;
  const verticalScale=packed?4095/Math.hypot(m[8],m[9],m[10]):0;
  const pack12=value=>Math.max(0,Math.min(4095,Math.round(value)));
  let count=6*side*side;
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
  // Close the rim against all 65 original edge vertices, including when
  // a neighbouring tile uses a different stride. Keep the original skirts.
  function rim(a,b,k,delta){
    for(let i=0;i<stride;i++,k+=delta){
      indices[count++]=a;indices[count++]=k;indices[count++]=k+delta;
    }
    indices[count++]=a;indices[count++]=k;indices[count++]=b;
  }
  const row=W*stride;
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const k=j*row+i*stride,q=j*side+i,a=base+4*q;
    const nw=heights[k],ne=heights[k+stride],sw=heights[k+row],se=heights[k+row+stride];
    const mean=(nw+ne+sw+se)*.25;
    const elevation=stride===1?mean:.5*(mean+heights[k+(row+stride)/2]);
    tops[q]=Math.min(nw,ne,sw,se)<.3?NaN:
      Math.max(.3,source.minimumHeight,Math.min(source.maximumHeight,terraceHeight(elevation,step)));
    const h=tops[q];
    vertex(a,k,h);vertex(a+1,k+row,h);vertex(a+2,k+row+stride,h);vertex(a+3,k+stride,h);
    const t=6*q;
    indices[t]=a;indices[t+1]=a+1;indices[t+2]=a+3;
    indices[t+3]=a+3;indices[t+4]=a+1;indices[t+5]=a+2;
    if(!i)rim(a,a+1,k,W);
    else if(!Object.is(tops[q-1],h))wall(a,a+1,a-1,a-2);
    if(!j)rim(a+3,a,k+stride,-1);
    else if(!Object.is(tops[q-side],h))wall(a+3,a,a-4*side+2,a-4*side+1);
    if(i===side-1)rim(a+2,a+3,k+row+stride,-W);
    if(j===side-1)rim(a+1,a+2,k+row,1);
  }
  const skirts=old.subarray(source.indexCountWithoutSkirts);
  indices.set(skirts,count);
  const result=Object.assign(Object.create(Object.getPrototypeOf(source)),source,{
    vertices,indices:indices.slice(0,count+skirts.length),indexCountWithoutSkirts:count,
    vertexCountWithoutSkirts:W*W+4*side*side,voxelTops:tops,voxelSide:side
  });
  return result;
}

export function installTerraces(C,provider){
  const request=provider.requestTileGeometry;
  provider.requestTileGeometry=function(x,y,z,req){
    const task=request.call(this,x,y,z,req);
    return task?.then(data=>decorate(data,z));
  };
  // Fallback children are produced by the parent's upsample function, not
  // by requestTileGeometry. Keep its original continuous interpolation.
  function decorate(data,z){
    if(!data)return data;
    const create=data.createMesh,upsample=data.upsample;
    data.createMesh=function(options){
      return create.call(this,options)?.then(mesh=>offshore(terraceMesh(C,mesh,z),z));
    };
    if(upsample)data.upsample=function(...args){
      return upsample.apply(this,args)?.then(child=>decorate(child,args[6]??z+1));
    };
    return data;
  }
}

// Fast contact lookup in the display mesh. Do not modify interpolateHeight.
export function terraceAt(tile,position){
  const tops=tile?.data?.mesh?.voxelTops;
  if(!tops)return;
  const r=tile.rectangle,side=tile.data.mesh.voxelSide??N;
  const x=Math.floor(side*(position.longitude-r.west)/(r.east-r.west));
  const y=Math.floor(side*(r.north-position.latitude)/(r.north-r.south));
  if(x<0||x>side||y<0||y>side)return;
  const h=tops[Math.min(y,side-1)*side+Math.min(x,side-1)];
  if(Number.isFinite(h))return h;
}
