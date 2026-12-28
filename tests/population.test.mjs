import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {species,displaySize,worldScale} from '../web/fauna/species.js';
import {decode,pose,bones} from '../web/fauna/rig.js';
import {cellAt,animal,distance,shift,seedCell,simulate,vicinity} from '../web/fauna/ecology.js';
import {openingGroup,populate} from '../web/fauna/population.js';

const start={lon:6.911,lat:45.926,heading:-.7};
const local=cellAt(start.lon,start.lat);
const utc=Date.UTC(2026,6,3,14);
const alpine=()=>({realm:'P',biome:5}),dry=()=>({water:false,h:2280});
function make(c=local){
  return seedCell(c,alpine(),2280,0,false,utc);
}
test('First load fills the immediate view, while old residents and depleted saves persist',()=>{
  const c=make(),ids=c.animals.map(a=>a.id);
  populate(c,local,alpine,dry,0,utc);
  openingGroup(c,start,alpine,dry,utc,p=>-distance(start,p));
  const herd=c.animals.filter(a=>a.herd.endsWith(':arrival'));
  assert.ok(herd.length>=2&&herd.every(a=>distance(start,a)<25));
  assert.ok(ids.every(id=>c.animals.some(a=>a.id===id)));
  assert.equal(new Set(c.animals.map(a=>a.id)).size,c.animals.length);
  const saved=structuredClone(c);
  saved.animals=[];
  populate(saved,local,alpine,dry,0,utc);
  openingGroup(saved,start,alpine,dry,utc,()=>1);
  assert.equal(saved.animals.length,0);
});
test('3 km of alpine terrain have local herds, with new cells seeded out of sight',()=>{
  const seen=new Map();
  for(let i=0;i<=3000;i+=10){
    const p=shift(start,0,i);
    let near=0,far=0,air=0;
    for(const cell of vicinity(p)){
      if(!seen.has(cell.key)){
        const c=make(cell);
        populate(c,cell,alpine,dry,0,utc);
        if(i)for(const a of c.animals)assert.ok(distance(a,p)>320);
        seen.set(cell.key,c);
      }
      for(const a of seen.get(cell.key).animals){
        const s=species[a.kind],d=distance(a,p);
        if(s.air&&!s.small&&d<200)air++;
        if(s.air||s.size<.9)continue;
        if(d<40)near++;
        if(d>=80&&d<=180)far++;
      }
    }
    assert.ok(near>=2&&far>10&&air>0);
  }
});
test('Coastal schools are distributed by actual wet patches, with nearby fish on arrival',()=>{
  const center={lon:-70,lat:16,heading:0},cell=cellAt(-70,16);
  const shore=p=>p.lon<=-69.9999?{h:0,water:true}:dry();
  const c=make(cell);c.animals=[];
  populate(c,cell,alpine,shore,150,utc);
  openingGroup(c,center,alpine,shore,utc,()=>1);
  assert.ok(c.animals.some(a=>a.herd.endsWith(':arrival')&&species[a.kind].water));
  for(const a of c.animals)assert.ok(species[a.kind].air||species[a.kind].water===shore(a).water);
});
test('Height refinement under a walking animal is not a wall',()=>{
  const c=make(),a=animal(species.chamois,'walker',local,utc,.8,0);
  Object.assign(a,{heading:0,z:2200,target:shift(local,0,10),wait:12});
  c.animals=[a];
  for(let i=0;i<16;i++)simulate([c],shift(local,50,0),utc,.125,dry);
  assert.ok(distance(local,a)>1&&a.z===2280);
  const p={...a};
  for(let i=0;i<6;i++)simulate([c],shift(local,50,0),utc,.125,q=>({h:distance(q,p)>.0001?2300:2280,water:false}));
  assert.equal(distance(p,a),0);
});

test('Adult heights match the mage scale and skinned feet, head and neck actually move',()=>{
  for(const [id,height] of [['chamois',1.09],['red-deer-hind',1.63],['gray-wolf',1.02],['giraffe',5.28]]){
    const s=species[id],file=readFileSync('web/fauna/models/'+id+'.bin');
    const m=decode(Uint8Array.from(gunzipSync(file)).buffer,s);
    assert.ok(Math.abs(displaySize(s,m.height)*m.height/worldScale-height)<.001);
    const a=animal(s,'animal',local,utc,.6,0);
    const frame=(phase,t)=>{
      const b=new Float32Array(bones*12);a.phase=phase;
      pose(s,m.rig,a,t,b,0);return b;
    };
    a.speed=s.size;
    const first=frame(0,0),second=frame(1.6,.4);
    a.speed=0;a.action='alimentación';
    const grazing=frame(0,2);
    const v=m.levels[0].vertices;
    const move=(b,k,j)=>[0,4,8].map(r=>{
      const at=j*12+r;
      return b[at]*v[k]+b[at+1]*v[k+1]+b[at+2]*v[k+2]+b[at+3];
    });
    const moved=new Set();
    for(let k=0;k<v.length;k+=11){
      const joint=v[k+10]>.5?v[k+9]:v[k+8];
      const point=b=>move(b,k,v[k+8]).map((x,i)=>x*(1-v[k+10])+move(b,k,v[k+9])[i]*v[k+10]);
      const rest=point(first),now=point(joint<=2?grazing:second);
      if(Math.hypot(...rest.map((n,i)=>n-now[i]))>.025)moved.add(joint);
    }
    for(const j of [1,2,6,9,12,15])assert.ok(moved.has(j),id+' '+m.rig.joints[j].name);
  }
});
