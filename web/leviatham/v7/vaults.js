// Original V7 vault bit fields (2 m) and V2 organ masks (8 m).
// Index vertical columns once. Both contact and meshes read the same spans.
export function vaults(A,bytes,masks,atlas){
 const blocks=new Map(),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 for(let i=0;i<bytes.length;i+=68)blocks.set(view.getInt32(i,true),bytes.subarray(i+4,i+68));
 for(const [j,o] of atlas.org.entries()){
  const [nx,ny,nz]=o.dims,[ox,oy,oz]=o.origin,mask=masks[j],stride=ny*nz;
  if(mask.length!==nx*stride)throw Error(o.name);
  for(let i=0;i<mask.length;i++)if(mask[i]){
   const x=ox+Math.floor(i/stride)*8,y=oy+(Math.floor(i/nz)%ny)*8,z=oz+i%nz*8;
   const k=(Math.floor(x/16)*200+100+Math.floor(z/16))*144+Math.floor(y/16)+72;
   if(A[k]===1)continue;
   if(!blocks.has(k))blocks.set(k,new Uint8Array(64));
   const bits=blocks.get(k);
   for(let u=0;u<4;u++)for(let v=0;v<4;v++)bits[((x/2&7)+u)*8+(z/2&7)+v]|=15<<(y/2&7);
  }
 }
 const tiles=new Map();
 for(const [k,bits] of blocks){
  const tile=Math.floor(k/144);
  if(!tiles.has(tile))tiles.set(tile,[]);
  tiles.get(tile).push([(k%144-72)*16,bits]);
 }
 const cache=new Map();
 function column(x,z){
  const key=Math.floor(x/16)*200+100+Math.floor(z/16),tile=tiles.get(key);
  if(!tile)return;
  let cells=cache.get(key);
  if(!cells){
   if(cache.size>1100)cache.delete(cache.keys().next().value);
   cells=Array.from({length:64},()=>[]);
   tile.sort((a,b)=>a[0]-b[0]);
   for(const [y,b] of tile)for(let k=0;k<64;k++){
    let mask=b[k];if(!mask)continue;
    const spans=cells[k];
    for(let i=0;i<8;i++)if(mask&(1<<i)){
     const h=y+2*i,last=spans.at(-1);
     if(last&&last.ceiling===h)last.ceiling+=2;
     else spans.push({height:h,ceiling:h+2});
    }
   }
   cache.set(key,cells);
  }
  return cells[(Math.floor(x/2)&7)*8+(Math.floor(z/2)&7)];
 }
 function at(x,z,y){
  let best=Infinity,out;
  for(const span of column(x,z)||[]){
   const d=Math.max(0,span.height-y,y-span.ceiling);
   if(d<best&&span.ceiling-span.height>=4){best=d;out=span}
  }
  if(best<22)return out;
 }
 return {at,tiles};
}
