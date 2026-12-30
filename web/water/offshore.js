// Simplify only proven flat water. Keep every seam vertex, the entire skirt,
// GlobeSurfaceTile metadata and the 65x65 CPU lookup intact. Never change
// coastal risers or lake geometry. A fan joins each decimated interior cell
// to its original edge samples. The globe still supplies the curved surface.
const cache=new Map()
export function offshore(mesh,z){
 if(z<10||mesh.vertexCountWithoutSkirts!==4225||mesh.indexCountWithoutSkirts!==24576||
    !(Math.abs(mesh.maximumHeight)<.01&&Math.abs(mesh.minimumHeight)<.01))return mesh
 const step=z>=13?16:z>=11?8:4
 let core=cache.get(step)
 if(!core){
   const a=[]
   for(let j=0;j<64;j+=step)for(let i=0;i<64;i+=step){
     const v=i+j*65,center=v+33*step
     function edge(from,stride,outer){
       const count=outer?step:1,delta=stride*step/count
       for(let k=0;k<count;k++)a.push(center,from+k*delta,from+(k+1)*delta)
     }
     edge(v,65,i===0);edge(v+65*step,1,j+step===64)
     edge(v+66*step,-65,i+step===64);edge(v+step,-1,j===0)
   }
   core=new Uint16Array(a);cache.set(step,core)
 }
 const tail=mesh.indices.subarray(mesh.indexCountWithoutSkirts)
 const indices=new Uint16Array(core.length+tail.length)
 indices.set(core);indices.set(tail,core.length)
 mesh.indices=indices;mesh.indexCountWithoutSkirts=core.length
 return mesh
}
