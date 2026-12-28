import {wrap} from '../world.js';

// Rings include islands. Bounding boxes reject distant lakes before rasterization.
export function lakePolygons(buffer){
  const data=new Uint8Array(buffer),polygons=[];
  let i=0;
  function read(){
    let v=0;
    for(let shift=0;shift<=28&&i<data.length;shift+=7){
      const b=data[i++];
      v|=(b&127)<<shift;
      if(b<128)return (v>>>1)^-(v&1);
    }
    throw Error('Invalid lake geometry');
  }
  while(i<data.length){
    const rings=[],count=read();
    let w=180,e=-180,s=90,n=-90;
    for(let j=0;j<count;j++){
      const ring=new Float64Array(read()*2);
      let x=0,y=0;
      for(let k=0;k<ring.length;k+=2){
        x+=read();y+=read();
        const a=ring[k]=x/1e5,b=ring[k+1]=y/1e5;
        w=Math.min(w,a);s=Math.min(s,b);e=Math.max(e,a);n=Math.max(n,b);
      }
      rings.push(ring);
    }
    polygons.push({rings,w,e,s,n});
  }
  return polygons;
}

// Cache one raster for the visible region. Share it with the boat, grass and
// billboards. Advancing the wave clock never requires rebuilding the mask.
export function lakeMap(C,scene,material,buffer){
  const polygons=lakePolygons(buffer),size=512,u=material.uniforms;
  const canvas=document.createElement('canvas');
  canvas.width=size;canvas.height=size*2;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  let x,y,span,pixels,texture;
  function contains(lon,lat){
    if(!pixels)return false;
    const a=Math.floor(size*(.5+wrap(lon-x)/span)),b=Math.floor(size*(.5+(lat-y)/span));
    return a>=0&&a<size&&b>=0&&b<size&&pixels[4*(b*size+a)+3]>127;
  }
  function update({lon,lat,range}){
    const scale=Math.min(360,.03125*2**Math.max(0,Math.ceil(Math.log2(range/(280*Math.max(.14,Math.cos(lat*Math.PI/180)))))));
    if(span===360&&scale===360)return;
    if(span===scale&&Math.abs(wrap(lon-x))<span*.18&&Math.abs(lat-y)<span*.18)return;
    span=scale;
    x=span===360?0:Math.round(lon*4/span)*span/4;
    y=span===360?0:Math.round(lat*4/span)*span/4;
    pixels=null;
    u.lakeWindow.w=0;
    // The lower half carries a wider view of the same polygons all the
    // way to the horizon. Keep both levels in one texture on mobile.
    const wide=Math.min(360,span*32);
    for(const extent of [span,wide]){
      const row=extent===span?0:size;
      ctx.save();
      ctx.beginPath();ctx.rect(0,row,size,size);ctx.clip();
      ctx.clearRect(0,row,size,size);
      for(const p of polygons){
        if(p.n<y-extent/2||p.s>y+extent/2)continue;
        const origin=x+360*Math.round(((p.e+p.w)/2-x)/360);
        if(p.e<origin-extent/2||p.w>origin+extent/2)continue;
        ctx.beginPath();
        for(const ring of p.rings){
          for(let i=0;i<ring.length;i+=2){
            const a=size*(.5+(ring[i]-origin)/extent),b=row+size*(.5+(ring[i+1]-y)/extent);
            if(i===0)ctx.moveTo(a,b);else ctx.lineTo(a,b);
          }
          ctx.closePath();
        }
        ctx.fill('evenodd');
        u.lakeWindow.w=1;
      }
      ctx.restore();
      if(span===wide)break;
    }
    if(!u.lakeWindow.w)return;
    pixels=ctx.getImageData(0,0,size,size*2).data;
    const source={arrayBufferView:new Uint8Array(pixels.buffer),width:size,height:size*2};
    if(texture)texture.copyFrom({source});
    else u.lakeMap=texture=new C.Texture({context:scene.context,source,flipY:false});
    C.Cartesian4.fromElements(x,y,1/span,1/wide,u.lakeWindow);
  }
  return {update,contains};
}
