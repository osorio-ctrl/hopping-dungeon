// Measure directional coherence of luminance gradients. A surface with
// parallel stripes approaches 1. Isotropic texture approaches 0.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';

function gradients({data,width,height},[x0,y0,x1,y1]){
  assert.ok(x0>=2&&x1<=width-2&&y0>=2&&y1<=height-2);
  const lum=(x,y)=>{
    const i=4*(y*width+x);
    return .2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
  };
  let xx=0,xy=0,yy=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    // Sobel gradients cancel the alternating pixel-art dither.
    const dx=(lum(x+1,y-1)+2*lum(x+1,y)+lum(x+1,y+1)
             -lum(x-1,y-1)-2*lum(x-1,y)-lum(x-1,y+1))/8;
    const dy=(lum(x-1,y+1)+2*lum(x,y+1)+lum(x+1,y+1)
             -lum(x-1,y-1)-2*lum(x,y-1)-lum(x+1,y-1))/8;
    xx+=dx*dx;xy+=dx*dy;yy+=dy*dy;
  }
  const energy=xx+yy;
  return {coherence:Math.hypot(xx-yy,2*xy)/energy,rms:Math.sqrt(energy/((x1-x0)*(y1-y0)))};
}
const [before='ref',after='after']=process.argv.slice(2);
for(const [name,area] of Object.entries({llanura:[10,600,380,825],meseta:[6,200,190,410]})){
  const load=(tag,ext)=>readFileSync('outputs/ab/'+tag+'-'+name+ext);
  const a=JSON.parse(load(before,'.json')),b=JSON.parse(load(after,'.json'));
  for(const key of ['hash','tiles','triangles','height','eye','instances','submitted']){
    assert.deepEqual(a[key],b[key],name+' '+key);
  }
  assert.ok(a.triangles>0&&!a.firstError&&!a.error&&!b.firstError&&!b.error);
  for(const frame of [0,1]){
    const [old,now]=[before,after].map(tag=>gradients(PNG.sync.read(load(tag,'-'+frame+'.png')),area));
    console.log(name,frame,old,now);
    assert.ok(now.rms>1,name+' lost texture');
    assert.ok(now.coherence<old.coherence*.6,name+' visible directional stripes');
  }
}
