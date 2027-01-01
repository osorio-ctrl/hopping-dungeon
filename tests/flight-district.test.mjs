import test from 'node:test';
import assert from 'node:assert/strict';
import {M} from '../web/fauna/ecology.js';
import {stride} from '../web/moth/travel.js';
import {Steering,MothBack} from '../web/moth/steering.js';
import {coverThreshold} from '../web/mage/cover.js';
import {lakeSheet} from '../web/leviatham/voxelHull.js';
import {ground} from '../web/leviatham/chart.js';
import {frontage} from '../web/leviatham/v7/paving.js';

test('Foreground aperture requires 70 percent coverage, then hysteresis',()=>{
  assert.equal(coverThreshold(69,99),false);
  assert.equal(coverThreshold(70,99),true);
  assert.equal(coverThreshold(66,99,true),true);
  assert.equal(coverThreshold(65,99,true),false);
  assert.equal(coverThreshold(0,0),false);
});

test('A piloted moth climbs and descends faces shorter and taller than its chest clearance',()=>{
  for(const rise of [4,12,58])for(const direction of [1,-1]){
    const terrain=p=>p.lat>0?rise:0;
    const a={lat:-direction*36/M,lon:0,heading:direction===1?0:Math.PI,speed:0,pitch:0,bank:0,turn:0};
    a.altitude=terrain(a)+26;
    let attached=false;
    for(let i=0;i<800;i++){
      const prev=a.altitude;
      stride(a,1/60,{x:0,y:1,boost:true},2,terrain);
      attached||=!!a.cliff;
      assert.ok(Math.abs(prev-a.altitude)<.45);
    }
    assert.ok(attached&&!a.cliff&&direction*a.lat>0);
    assert.ok(Math.abs(a.altitude-(direction===1?rise:0)-26)<.02);
  }
});

test('Steering crosses north by the shortest arc and climbing bends the abdomen',()=>{
  const spine=new Steering(),back=new MothBack();
  spine.yaws.fill(Math.PI-.02);
  spine.step(.12,-Math.PI+.02);
  assert.ok(Math.abs(spine.links[2])<.05);
  const pose=back.step(.22,0,{spine,pitch:1.5,air:0},true);
  assert.ok(Math.abs(pose[6*12+7]-pose[2*12+7])>.25);
  for(let i=1;i<7;i++){
    const k=i*12+9;
    const len=Math.hypot(...[0,1,2].map(j=>pose[k+j]-pose[k+j-12]));
    assert.ok(Math.abs(len-8)<.001);
  }
});

test('Wet voxel runs cap the whole cell, keep dry islands, preserve river triangles',()=>{
  const mesh={points:new Float32Array([948,948,948,949].flatMap((y,i)=>[i%2,y,i>>1,0,0,0,4,0,1,0,0])),indices:[0,1,2,1,2,3]};
  const water=lakeSheet(mesh,(x,z)=>x<6670&&z>0&&z<14&&!(x===6631&&z===3));
  const sample=ground(water);
  assert.deepEqual(Array.from(water.indices.slice(0,3)),[1,2,3]);
  for(const x of [6620.01,6629.99,6632.01,6652,6669.99])assert.equal(sample(x,3),948);
  assert.equal(sample(6631,3),undefined);
  assert.equal(sample(6670.01,3),undefined);
});

test('Pavements connect to the local street and avoid bridges, other floors and obstacles',()=>{
  const p={floor:20,foot:[[0,0],[10,0],[10,8],[0,8]]};
  const lane={x:0,y:20,z:16,len:10,dx:10,dz:0,dy:0,street:true};
  const paths=[{...lane,y:120},{...lane,z:11,guide:true},{...lane,z:12,kind:'Puente'},lane];
  const t=frontage(p,paths,()=>false);
  assert.equal(t.z+t.dz,16);
  assert.equal(frontage(p,paths,()=>true),undefined);
});

test('Adjacent V7 storeys never replace the local verge or leave a hole in the road', async()=>{
  const {survey}=await import('../web/leviatham/v7/survey.js');
  const {readFileSync}=await import('node:fs');
  const city=await survey(readFileSync('web/leviatham/v7/atlas.html','utf8'));
  for(const [id,x,z] of [['V0001',4493.81,-1214.83],['V0116',3871.53,-486.94],
    ['V0129',4095.8,656.45],['C0079',2959.5,-721.45],['V1479',4447.8,-1244.16]]){
    const p=city.plots.find(p=>p.id===id);
    city.focus(x,p.floor,z,'calle');
    const a=city.chart.sample(x,z),b=city.chart.sample(x+.5,z);
    assert.ok(Math.abs(a.height-b.height)<=1,id);
    assert.ok(Math.abs(a.height-p.floor)<=4,id);
  }
});
