import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {guidedGrid} from './procedural-terrain.js';
import {bbox} from './dem.js';
import {samplePolar} from './polar-terrain.js';
const polarBytes=await readFile(new URL('./polar-etopo.bin',import.meta.url));
const side=65;
function grid(bounds, height) {
 const [w,s,e,n]=bounds,dx=(e-w)/64,dy=(n-s)/64;
 const halo=Float32Array.from({length:67*67},(_,i)=>height(w+(i%67-1)*dx,n-(Math.floor(i/67)-1)*dy));
 const values=Float32Array.from({length:side*side},(_,i)=>halo[(Math.floor(i/65)+1)*67+(i%65)+1]);
 return {bounds,side,halo,values};
}
const opts={strength:1,bathy:true};
test('guided generation is reproducible, changes the shape and stays bounded',()=>{
 const g=grid(bbox(12,4200,950),(lon,lat)=>1800+48000*(lon-4.6)+500*(lat-48));
 const generated=guidedGrid(g,opts);
 assert.deepEqual(generated,guidedGrid(g,opts));
 assert.notDeepEqual(generated,guidedGrid(g,{...opts,seed:44}));
 assert.deepEqual(g.values,guidedGrid(g,{...opts,strength:0}));
 const delta=generated.map((v,i)=>Math.abs(v-g.values[i]));
 assert.ok(delta.some(d=>d>10));
 assert.ok(delta.every(d=>d<=145.001));
});
test('tile boundaries match in procedural mode, including the dateline',()=>{
 const z=12,y=1223;
 const height=(lon,lat)=>2300+900*Math.sin(lon*Math.PI/180*60)+190*Math.sin(lat*Math.PI/180*420);
 for(const x of [4345,8191]){
  const west=guidedGrid(grid(bbox(z,x,y),height),opts);
  const east=guidedGrid(grid(bbox(z,(x+1)%8192,y),height),opts);
  for(let i=0;i<65;i++)assert.ok(Math.abs(west[i*65+64]-east[i*65])<.001);
 }
});
test('ocean, shoreline and polar heights keep their guide',()=>{
 for(const h of [-400,0,12]){
  const g=grid(bbox(12,4000,800),()=>h);
  assert.deepEqual(guidedGrid(g,opts),g.values);
 }
 const b=polarBytes;
 const data=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const poles=[-4300,2835];
 assert.equal(samplePolar({data,poles},89,90),-4300);
 assert.equal(samplePolar({data,poles},-31,-90),2835);
 assert.ok(Number.isFinite(samplePolar({data,poles},149,-86)));
});
test('fine Montenvers-calibrated geometry moves vertices and joins the neighboring tile',()=>{
 const z=18,x=215760,y=178770;
 const floor=bbox(z,x,y)[0];
 const height=lon=>2400+111000*(lon-floor);
 const westGrid=grid(bbox(z,x,y),height);
 const west=guidedGrid(westGrid,opts);
 const uncalibrated=guidedGrid(westGrid,{...opts,calibrated:false});
 const east=guidedGrid(grid(bbox(z,x+1,y),height),opts);
 assert.ok(west.some((h,i)=>Math.abs(h-uncalibrated[i])>1));
 for(let row=0;row<65;row++)assert.ok(Math.abs(west[row*65+64]-east[row*65])<.001);
});
