import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {PNG} from 'pngjs';
import {levels, uplift, lakeIndex, deposits} from '../web/rocks/relief.js';
import {scatter, decodeScree, stoneTop} from '../web/rocks/scree.js';
import {bbox,tileAt,SIZE} from '../web/terrain/dem.js';

const fields=Array.from({length:4},(_,i)=>{
  const b=gunzipSync(readFileSync('web/rocks/bed'+i+'.bin'));
  return levels(new Uint16Array(b.buffer,b.byteOffset,b.length/2));
});
const base=PNG.sync.read(readFileSync('web/maps/terrain.png')).data;
const dry=lakeIndex([]),lng=-109.484805,lat=36.197093;
const [x,y]=tileAt(lng,lat,14);
function tile(i,j,h=1900,lake=dry){
  return uplift(new Float32Array(SIZE*SIZE).fill(h),bbox(14,i,j),SIZE,base,fields,lake);
}

test('four distinct massifs have continuous margins, high relief and small fractures',()=>{
  for(const pyramid of fields){
    const a=pyramid[0];
    assert.equal(pyramid.length,6);
    let peak=0,fine=0;
    for(let i=0;i<a.length;i++){
      peak=Math.max(peak,a[i]);
      if(i<513||i>=a.length-513||i%513===0||i%513===512)assert.equal(a[i],0);
      else if(a[i]>8000&&Math.abs(2*a[i]-a[i-1]-a[i+1])>800)fine++;
    }
    assert.ok(peak>23000&&fine>1000);
  }
  assert.equal(new Set(fields.map(f=>f[0].reduce((a,b)=>a+b,0))).size,4);
  const range=[...deposits(bbox(14,x,y),base,dry,3400)];
  assert.ok(range.some(d=>d.radius>1400&&d.rise>300));
});

test('independent adjacent terrain tiles share the same elevated vertices',()=>{
  const a=tile(x,y),east=tile(x+1,y),south=tile(x,y+1);
  assert.ok(Math.max(...a)>2000);
  let raised=0;
  for(let i=0;i<SIZE;i++){
    if(a[(i+1)*SIZE-1]>1900)raised++;
    assert.equal(a[(i+1)*SIZE-1],east[i*SIZE]);
    assert.equal(a[(SIZE-1)*SIZE+i],south[i]);
  }
  assert.ok(raised>0);
  assert.deepEqual(a,tile(x,y));
});

test('the ocean, low shore and lake bounds are protected',()=>{
  for(const h of [-100,0,7])assert.ok(tile(x,y,h).every(z=>z===h));
  const lake=lakeIndex([{w:lng-.1,e:lng+.1,s:lat-.1,n:lat+.1}]);
  assert.ok(tile(x,y,1800,lake).every(z=>z===1800));
});

test('ten solid meshes and deterministic fragment fans at several scales',()=>{
  const b=readFileSync('web/rocks/scree.bin');
  const meshes=decodeScree(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
  assert.equal(meshes.length,10);
  for(const v of meshes){
    let volume=0;
    for(let k=0;k<v.length;k+=9){
      const [a,b,c,d,e,f,g,h,i]=v.subarray(k,k+9);
      volume+=(a*(e*i-f*h)+b*(f*g-d*i)+c*(d*h-e*g))/6;
    }
    assert.ok(volume>.4);
    assert.ok(stoneTop(v,0,0)>.25);
    assert.equal(stoneTop(v,4,4),-Infinity);
  }
  const stones=[...scatter(lng,lat,24)];
  assert.deepEqual(stones,[...scatter(lng,lat,24)]);
  assert.equal(new Set(stones.map(s=>s.mesh)).size,10);
  assert.ok(stones.some(s=>s.radius<.06)&&stones.some(s=>s.radius>2));
  assert.equal([...scatter(lng,lat,501)].length,0);
});

test('a steep plane shares the analytic gradient across both triangles',async()=>{
  const {slopeField}=await import('../web/rocks/relief.js');
  const step=64/111195;
  const a=Float32Array.from({length:65*65},(_,k)=>600+2*(k%65)-Math.floor(k/65)*3);
  const out=new Float32Array(65*68*4);
  assert.equal(slopeField([0,-step/2,step,step/2],a,out),64*64);
  assert.deepEqual([...out.slice(0,3)],[2,3,2]);
  assert.ok(out.subarray(65*64*4).every(v=>v===0));
});
