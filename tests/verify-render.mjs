// Compare captured standalone builds. The reference prefix can include the
// WebGL2 R8 fix for the two locations affected by the old texture upload.
import {readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import assert from 'node:assert/strict';
const [before='old',after='new',corrected]=process.argv.slice(2);
const read=file=>readFileSync(new URL('../outputs/ab/'+file,import.meta.url));
const median=a=>a.slice(1).sort((x,y)=>x-y)[Math.floor((a.length-1)/2)];
let failures=0;
for(const name of ['pradera','mar','alpes','orbita']){
  const info=label=>JSON.parse(read(label+'-'+name+'.json'));
  const a=info(before),b=info(after);
  for(const key of ['hash','tiles','triangles','eye']){
    assert.deepEqual(b[key],a[key],name+' '+key);
  }
  assert.equal(b.error,0);
  assert.equal(b.firstError,0);
  console.log(name,a.tiles,'tiles',a.triangles,'triangles',a.instances,b.instances,
    'plants',a.queries,b.queries,'queries',median(a.times),median(b.times),'ms');
  const control=corrected&&['pradera','alpes'].includes(name)?corrected:before;
  for(let frame=0;frame<2;frame++){
    const load=label=>PNG.sync.read(read(label+'-'+name+'-'+frame+'.png'));
    const next=load(after);
    for(const label of new Set([before,control])){
      const original=load(label);
      assert.equal(next.width,original.width);
      assert.equal(next.height,original.height);
      let changed=0,total=0,max=0;
      for(let i=0;i<original.data.length;i+=4){
        let diff=0;
        for(let c=0;c<4;c++){
          const d=Math.abs(next.data[i+c]-original.data[i+c]);
          diff=Math.max(diff,d);total+=d;
        }
        max=Math.max(max,diff);
        if(diff)changed++;
      }
      const pixels=next.width*next.height;
      console.log(label,frame,{changed,pixels,max,mean:total/(3*pixels)});
      if(label===control&&changed)failures++;
    }
  }
}
assert.equal(failures,0,'Inspect pixel differences against the control');
