import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {bbox,tileAt,readGrid,blendGuide,terrarium} from '../web/terrain/dem.js';
import {guidedGrid} from '../web/terrain/procedural-terrain.js';
import {carveWalls} from '../web/rocks/walls.js';
import {fly} from '../web/free-camera.js';

function alpineRaster(){
  const pack=readFileSync('web/terrain/local.bin');
  for(let p=0;p<pack.length;){
    const size=pack.readUInt32LE(p+5);
    if(pack[p]===12&&pack.readUInt16LE(p+1)===2127&&pack.readUInt16LE(p+3)===1459){
      const {data}=PNG.sync.read(pack.subarray(p+9,p+9+size));
      return Float32Array.from({length:65536},(_,i)=>terrarium(data[i*4],data[i*4+1],data[i*4+2]));
    }
    p+=9+size;
  }
  throw Error('Missing Alpine fixture');
}

test('Alpine DEM guide suppresses isolated steps before any shading, preserves the slope',async()=>{
  const pixels=alpineRaster(),z=17,[x,y]=tileAt(6.9933,45.8804,z);
  const bounds=bbox(z,x,y),step=(bounds[2]-bounds[0])/64;
  const padded=bounds.map((v,i)=>v+(i<2?-step:step));
  async function model(cubic){
    const halo=await readGrid(padded,12,67,(level,col,row)=>{
      assert.deepEqual([level,col,row],[12,2127,1459]);return pixels;
    },cubic);
    const values=Float32Array.from({length:65*65},(_,i)=>halo[(1+Math.floor(i/65))*67+1+i%65]);
    return guidedGrid({values,halo,bounds,side:65});
  }
  function measure(h){
    let curvature=0;
    for(let j=1;j<64;j++)for(let i=1;i<64;i++){
      const k=j*65+i;
      for(const d of [1,65])curvature+=(h[k+d]+h[k-d]-2*h[k])**2;
    }
    return {curvature,range:Math.max(...h)-Math.min(...h)};
  }
  const before=measure(await model(false)),after=measure(await model(true));
  assert.ok(after.curvature<.2*before.curvature,JSON.stringify({before,after}));
  assert.ok(after.range>.75*before.range,JSON.stringify({before,after}));
});

test('cubic guidance blends above the coast and respects a shared source PNG boundary',async()=>{
  const h=Float32Array.of(-25,0,20,70,120,140);
  blendGuide(h,new Float32Array(6).fill(200));
  assert.deepEqual([...h],[-25,0,20,135,200,200]);
  const tile=x=>Float32Array.from({length:65536},(_,i)=>x*256+i%256);
  const a=tile(2047),b=tile(2048);
  const raster=(_,x)=>x===2047?a:b;
  const left=await readGrid([-.001,0,0,.001],12,65,raster,true);
  const right=await readGrid([0,0,.001,.001],12,65,raster,true);
  for(let i=0;i<65;i++)assert.equal(left[i*65+64],right[i*65]);
  assert.equal(left[64],524287.5);
});

test('wall trial carves a steep mesh continuously and leaves low slopes alone',()=>{
  const delta=1/111195;
  function pane(x,y,slope){
    const bounds=[x-1,-y-65,x+65,-y+1].map(v=>v*delta);
    const h=Float32Array.from({length:67*67},(_,i)=>900+slope*(x+i%67-1));
    return carveWalls(h,bounds,67);
  }
  const a=pane(0,0,3),b=pane(64,0,3),c=pane(0,64,3);
  assert.equal(a.length,65*65);
  assert.deepEqual(a,pane(0,0,3));
  for(let i=0;i<65;i++){
    assert.equal(a[i*65+64],b[i*65]);
    assert.equal(a[64*65+i],c[i]);
  }
  assert.ok(a.some((h,i)=>Math.abs(h-900-3*(i%65))>1));
  assert.ok(a.every((h,i)=>Math.abs(h-900-3*(i%65))<15));
  assert.ok(pane(0,0,.25).every((h,i)=>h===900+.25*(i%65)));
});

test('moving the camera releases the fixed starting clearance',()=>{
  const p={initialAGL:12,clearance:12,pitch:0,heading:0,altitude:450,lon:6.9933,lat:45.88};
  fly(p,0,0,0,.1,false);
  assert.equal(p.initialAGL,12);
  fly(p,0,0,1,.1,false);
  assert.equal(p.initialAGL,undefined);
  assert.ok(p.altitude>450);
});
