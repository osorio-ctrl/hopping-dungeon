import test from 'node:test';
import assert from 'node:assert/strict';
import {crossings,faceJoins,joinPerimeters} from '../web/joins.js';
import {bbox,mercator} from '../web/terrain/dem.js';
const width=65,offset=width*64*4;
function tile(x,y,level,base=0){
  const mesh={x,y,level,data:new Float32Array(width*68*4)};
  mesh.data.fill(37,0,offset);
  mesh.point=i=>{
    const scale=2**(18-level);
    const u=(64*x+i%width)*scale,v=(64*y+Math.floor(i/width))*scale;
    return [u,v,base+v*v*.000001,base+v*v*.000001];
  };
  return mesh;
}
test('los bordes del mismo nivel coinciden, incluidas las esquinas',()=>{
  const cells=[tile(2,2,18),tile(3,2,18,1),tile(2,3,18,2),tile(3,3,18,3)];
  assert.ok(joinPerimeters(cells)>0);
  const [nw,ne,sw,se]=cells;
  assert.deepEqual(nw.edges[1],ne.edges[3]);
  assert.deepEqual(nw.edges[2],sw.edges[0]);
  assert.deepEqual(ne.edges[2],se.edges[0]);
  assert.deepEqual(sw.edges[1],se.edges[3]);
  assert.deepEqual(nw.edges[2][64],se.edges[0][0]);
  for(const t of cells)assert.ok(t.data.subarray(0,offset).every(v=>v===37));
});
test('los vértices finos quedan sobre el segmento grueso, sin alterar el interior',()=>{
  for(const ratio of [2,4,8]){
    const coarse=tile(2,3,18-Math.log2(ratio));
    const fine=Array.from({length:ratio},(_,i)=>tile(3*ratio,3*ratio+i,18,10));
    joinPerimeters([coarse,...fine]);
    for(const [j,t] of fine.entries()){
      for(let i=0;i<=64;i++){
        const q=(64*j+i)/ratio,a=Math.floor(q),u=q-a;
        const h=(1-u)*coarse.edges[1][a][3]+u*coarse.edges[1][Math.ceil(q)][3];
        assert.ok(Math.abs(t.edges[3][i][3]-h)<1e-12);
        assert.ok(Math.abs(t.point(i*65)[3]+t.data[offset+3*260+i*4+3]-h)<.00001);
      }
      assert.ok(t.data.subarray(0,offset).every(v=>v===37));
    }
    joinPerimeters([fine[0]]);
    assert.ok(fine[0].data.subarray(offset).every(v=>v===0));
  }
});
test('los vecinos se encuentran a través del antimeridiano',()=>{
  const first=tile(0,2,18),last=tile(2**19-1,2,18);
  joinPerimeters([first,last]);
  assert.deepEqual(first.edges[3],last.edges[1]);
});
test('una línea de muestras exacta solo afecta a las dos caras colindantes',()=>{
  const cols=crossings(Array.from({length:65},(_,i)=>.5+i/32));
  assert.deepEqual(cols.flatMap((entry,i)=>entry?[i]:[]),[15,16,47,48]);
});
test('el sombreado de la cuadrícula alpina queda limitado al borde de la muestra',()=>{
  const [x,y,z]=[273132,64086,18], [w,s,e,n]=bbox(z,x,y);
  const h=Float32Array.from({length:65*65},(_,i)=>3200+(i%65>=16?7:0));
  const before=h.slice(),data=new Float32Array(68*260);
  assert.ok(faceJoins(x,y,z,h,data)>0);
  assert.deepEqual(h,before);
  const axis=Array.from({length:65},(_,i)=>mercator(w+(e-w)*i/64,n-(n-s)*i/64,12));
  for(let j=0;j<64;j++)for(let i=0;i<64;i++){
    if(!data[4*(j*65+i)+2])continue;
    const touches=(a,k)=>Math.ceil(axis[Math.max(0,a-1)][k])<=axis[Math.min(64,a+2)][k];
    assert.ok(touches(i,0)||touches(j,1));
  }
  assert.equal(faceJoins(x,y,z,h.fill(0),new Float32Array(68*260)),0);
});
