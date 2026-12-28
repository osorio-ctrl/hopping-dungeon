// Preserve each face and its winding, including discontinuities in vertex
// colours, leaf rotations and atlas UVs. Only bit-identical tuples can merge.
export function indexTriangles(vertices,stride){
  const bits=new Uint32Array(vertices.buffer,vertices.byteOffset,vertices.length);
  const size=vertices.length/stride,table=new Int32Array(2**Math.ceil(Math.log2(size*2)));
  const ids=new Uint32Array(size),unique=new Float32Array(vertices.length);
  let n=0;
  for(let i=0,k=0;i<size;i++,k+=stride){
    let hash=2166136261;
    for(let j=0;j<stride;j++)hash=Math.imul(hash^bits[k+j],16777619);
    let slot=(hash^(hash>>>16))&(table.length-1);
    while(table[slot]){
      const p=table[slot]-1;
      let j=0;
      while(j<stride&&bits[p*stride+j]===bits[k+j])j++;
      if(j===stride)break;
      slot=(slot+1)&(table.length-1);
    }
    if(table[slot])ids[i]=ids[table[slot]-1];
    else{
      table[slot]=i+1;ids[i]=n;
      for(let j=0;j<stride;j++)unique[n*stride+j]=vertices[k+j];
      n++;
    }
  }
  return {vertices:unique.slice(0,n*stride),indices:n<65536?new Uint16Array(ids):ids};
}

export function meshBuffers(C,context,source,stride){
  const {vertices,indices}=indexTriangles(source,stride);
  const usage=C.BufferUsage.STATIC_DRAW;
  return {vertex:C.Buffer.createVertexBuffer({context,typedArray:vertices,usage}),
    indexBuffer:C.Buffer.createIndexBuffer({context,typedArray:indices,usage,
      indexDatatype:indices.BYTES_PER_ELEMENT===2?C.IndexDatatype.UNSIGNED_SHORT:C.IndexDatatype.UNSIGNED_INT})};
}

// Four side planes in the same tangent frame as the instances. Far and near
// split planes belong to Cesium's depth passes, not the full camera.
export function viewPlanes(C){
  const planes=Array.from({length:4},()=>new C.Cartesian4());
  const previous=planes.map(()=>new C.Cartesian4()),transpose=new C.Matrix4();
  let frame;
  return {planes,update(matrix,side){
    if(frame===matrix&&previous.every((p,i)=>C.Cartesian4.equals(p,side[i])))return false;
    frame=matrix;
    C.Matrix4.transpose(matrix,transpose);
    for(let i=0;i<4;i++){
      C.Cartesian4.clone(side[i],previous[i]);
      C.Matrix4.multiplyByVector(transpose,side[i],planes[i]);
    }
    return true;
  }};
}

export function visibleStones(src,planes,out){
  let n=0;
  next:for(let i=0;i<src.length;i+=8){
    const x=src[i],y=src[i+1],z=src[i+2],r=src[i+3]*3.5;
    for(let j=0;j<planes.length;j++){
      const p=planes[j];
      if(x*p.x+y*p.y+z*p.z+p.w < -r)continue next;
    }
    for(let j=0;j<8;j++)out[n++]=src[i+j];
  }
  return n;
}
