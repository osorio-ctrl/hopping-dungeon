import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import assert from 'node:assert/strict';

const [before='prev',after='done']=process.argv.slice(2);
const cases=['hielo','cordillera','valle','italia','fiordo'];
const results={};
for(const place of cases){
  const load=(tag,extension)=>readFileSync('outputs/ab/'+tag+'-'+place+extension);
  const [a,b]=[before,after].map(tag=>JSON.parse(load(tag,'.json')));
  for(const key of ['hash','height','triangles','tiles','eye'])assert.deepEqual(a[key],b[key],place+' '+key);
  for(const record of [a,b])assert.ok(record.triangles>0&&!record.firstError&&!record.error);
  const [old,now]=[before,after].map(tag=>PNG.sync.read(load(tag,'-0.png')));
  assert.equal(old.width,now.width);
  assert.equal(old.height,now.height);
  assert.notDeepEqual(old.data,now.data);
  const colors=new Set();
  for(let i=0;i<now.data.length;i+=4)colors.add(now.data.readUInt32BE(i));
  assert.ok(colors.size>100,place+' missing material');
  if(['italia','fiordo'].includes(place)){
    assert.ok(b.shore.active&&!b.shore.pending&&b.water>=8);
    assert.notDeepEqual(load(after,'-0.png'),load(after,'-1.png'));
  }
  results[place]={tiles:b.tiles,triangles:b.triangles,height:b.height,meshSHA256:b.hash};
}
console.log(JSON.stringify(results,null,2));
