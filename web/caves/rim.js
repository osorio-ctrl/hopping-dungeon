// Same vertex format and draw as the rest of the cave. Keep the boundary
// contiguous so a change of terrain tile never rebuilds the whole network.
export function attachRim(edges,step,vertices,indices,sample){
  const start=vertices.length,parts=Math.ceil(step/.4),span=step/parts;
  const segments=[];
  for(const {c,near,dx,dy,d} of edges){
    const z=c.cap?c.ground:near?Math.max(c.floor,near.ceiling):c.floor;
    const fallback=near?.land??c.rim?.[d]??c.land;
    const heights=new Float64Array(parts);
    if(!near&&c.open)(c.treads??={})[d]=heights;
    for(let i=0;i<parts;i++){
      const s=(i+.5)*span-step/2;
      const x=c.x+dx*step/2+dy*s,y=c.y+dy*step/2+dx*s;
      const at=vertices.length,k=at/6;
      const h=sample?.(x+dx*.025,y+dy*.025);
      const level=heights[i]=Number.isFinite(h)?h:fallback;
      const shade=c.cap?1:Math.max(.45,c.light);
      // A small return behind the uncut tread covers raster precision at
      // grazing angles. The underground wall never crosses the passage.
      function corner(side,depth,height){
        vertices.push(x+dy*side+dx*depth,y+dx*side+dy*depth,height,c.cap?8:0,shade,.38);
      }
      const a=span/2;
      corner(-a,0,z);corner(a,0,z);
      corner(-a,0,level);corner(a,0,level);
      corner(-a,.045,level-.035);corner(a,.045,level-.035);
      indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4,k+4,k+3,k+5);
      segments.push({at,x:x+dx*.025,y:y+dy*.025,heights,i});
    }
  }
  let cursor=0;
  return function refresh(buffer,budget=segments.length){
    if(!sample||!segments.length)return;
    let lo=buffer.length,hi=start;
    for(let n=0;n<Math.min(segments.length,budget);n++){
      const {at,x,y,heights,i}=segments[cursor];
      cursor=(cursor+1)%segments.length;
      const h=sample(x,y);
      if(!Number.isFinite(h)||Math.abs(h-heights[i])<.015)continue;
      heights[i]=h;
      buffer[at+14]=buffer[at+20]=h;
      buffer[at+26]=buffer[at+32]=h-.035;
      lo=Math.min(lo,at+14);hi=Math.max(hi,at+33);
    }
    if(hi>lo)return {data:buffer.subarray(lo,hi),offset:lo*4};
  };
}

export function outerTread(c,d,x,y,step){
  const t=c.treads?.[d];
  if(!t)return c.rim?.[d];
  const along=Math.abs(d)===1?(y-c.y)*d:(x-c.x)*Math.sign(d);
  return t[Math.max(0,Math.min(t.length-1,Math.floor((along/step+.5)*t.length)))];
}
