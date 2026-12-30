import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {species,catalog} from '../web/fauna/species.js';
import {bones,decode,pose} from '../web/fauna/rig.js';
import {animal,advanceCell,cellAt,day,delta,die,distance,habitat,migration,season,seedCell,shift,simulate,suitable,vicinity} from '../web/fauna/ecology.js';

const alpine={lon:6.911,lat:45.926},env={biome:5,realm:'P'},utc=Date.UTC(2026,6,4,12);
const cell=cellAt(alpine.lon,alpine.lat);
const far=shift(cell,600,0),dry=()=>({water:false,h:2000});
const wet=()=>({water:true,h:0,depth:35});
const build=()=>seedCell(cell,env,0,35,false,utc);
const make=(kind,i,x=0,y=0)=>animal(species[kind],'t'+i,shift(cell,x,y),utc,.53,i%2);
test('every animal retains a valid texture, indexed LODs and articulated joints',()=>{
  assert.equal(catalog.length,153);
  assert.equal(new Set(catalog.map(s=>s.id)).size,catalog.length);
  for(const s of catalog){
    const file=s.procedural?null:readFileSync('web/fauna/models/'+s.id+'.bin');
    if(file)assert.match(gunzipSync(file).subarray(0,4).toString(),/^HDW[23]$/,s.id);
    const m=decode(file?Uint8Array.from(gunzipSync(file)).buffer:null,s);
    if(s.procedural)assert.ok(m.colors.length===12&&m.colors.every(Number.isInteger));
    else assert.equal(Buffer.from(m.texture.subarray(8,12)).toString(),'WEBP');
    assert.ok(m.levels[1].indices.length<m.levels[0].indices.length);
    const {joints}=m.rig;
    assert.ok(joints.length<=bones&&joints.every((b,i)=>b.parent<i));
    const used=new Set();
    for(const {vertices,indices} of m.levels){
      assert.ok(vertices.every(Number.isFinite)&&indices.length%3===0);
      assert.ok(indices.every(i=>i<vertices.length/11));
      for(let j=0;j<vertices.length;j+=11){
        const [a,b,w]=[vertices[j+8],vertices[j+9],vertices[j+10]];
        assert.ok(a<joints.length&&b<joints.length&&w>=0&&w<=1);
        if(w<1)used.add(a);
        if(w>0)used.add(b);
      }
    }
    assert.deepEqual(joints.filter((_,i)=>!used.has(i)).map(j=>j.name),[],s.id);
    const a=make(s.id,0),matrix=new Float32Array(bones*12);
    a.speed=2;
    pose(s,m.rig,a,0,matrix,0);
    const rest=matrix.slice();a.phase+=1;
    pose(s,m.rig,a,.67,matrix,0);
    assert.ok(matrix.every(Number.isFinite));
    assert.notDeepEqual(matrix,rest,s.id);
  }
});
test('range preferences select actual land, ocean, reef and freshwater habitats',()=>{
  assert.equal(habitat(env,2280,alpine),'alpine');
  assert.equal(habitat(env,146,alpine,true),'lake');
  assert.equal(habitat(env,0,{lat:18},false,4300),'ocean');
  assert.equal(habitat(env,0,{lat:18},false,70),'reef');
  assert.ok(suitable(species.walrus,'polar','P',{lat:74}));
  assert.ok(!suitable(species.walrus,'polar','P',{lat:-74}));
  assert.ok(!catalog.some(s=>suitable(s,'lake','P',alpine)));
  const sea=seedCell(cellAt(-70,16),{biome:0,realm:'X'},0,3800,false,utc);
  assert.ok(sea.animals.some(a=>species[a.kind].water));
  assert.ok(sea.animals.every(a=>species[a.kind].water));
});
test('same world cell has the same identities, with a full guard ring across the dateline',()=>{
  assert.deepEqual(build(),build());
  for(const pos of [alpine,{lon:179.99995,lat:-32}]){
    const keys=new Set(vicinity(pos).map(c=>c.key));
    assert.equal(keys.size,25);
    for(const c of vicinity(shift(pos,165,0)))if(!keys.has(c.key))assert.ok(distance(c,pos)>326);
  }
});
test('a pair courts in season, produces one identifiable juvenile and keeps both parents',()=>{
  const c=build(),a=make('bottlenose-dolphin',0),b=make('bottlenose-dolphin',1,.31);
  c.animals=[a,b];
  for(let i=0;i<35;i++)simulate([c],far,utc,.1,wet);
  assert.equal(a.mate,b.id);assert.equal(a.due,utc+360*day);
  advanceCell(c,a.due+1);assert.equal(c.animals.length,3);
  const kid=c.animals[2];
  assert.equal(kid.mother,a.id);assert.equal(kid.father,b.id);
  assert.equal(a.due,0);
});
test('predation, scavenging and nutrient recycling use the same remains',()=>{
  const c=build(),hunter=make('orca',0),prey=make('yellowfin-tuna',1,.22);
  hunter.energy=.2;prey.hp=.08;c.animals=[hunter,prey];
  simulate([c],far,utc,.125,wet);
  assert.ok(!prey.dead&&prey.wound.heart);
  for(let n=0;n<80&&!prey.dead;n++){
    Object.assign(prey,shift(hunter,.22,0),{alt:hunter.alt});
    simulate([c],far,utc,.125,wet);
  }
  assert.equal(prey.wound.heart,false);
  assert.ok(prey.dead);assert.ok(hunter.energy>.2);
  const shark=make('great-white-shark',2);shark.energy=.38;
  const food=prey.mass;c.animals=[prey,shark];
  simulate([c],far,utc,.13,wet);
  assert.equal(shark.action,'carroñeo');assert.ok(prey.mass<food);
  advanceCell(c,utc+2*day);
  assert.ok(c.fertility>.44);
  advanceCell(c,utc+60*day);
  assert.ok(!c.animals.includes(prey));
});
test('seasonal routes reverse by hemisphere, animals migrate and dry land blocks swimming',()=>{
  const april=Date.UTC(2026,3,2,12);
  assert.equal(season(april,-28),10);
  assert.equal(migration(species['blue-whale'],4,60),1);
  assert.equal(migration(species['blue-whale'],10,60),-1);
  assert.equal(migration(species['blue-whale'],7,60),0);
  const a=make('blue-whale',0),c=build();
  a.heading=0;a.energy=.91;c.animals=[a];
  const before={...a};
  for(let i=0;i<28;i++)simulate([c],far,april,.18,wet);
  assert.equal(a.action,'migración');
  assert.ok(delta(before,a).dy>5);
  const old={...a};
  simulate([c],far,april,.2,dry);
  assert.equal(distance(old,a),0);
});
test('a saved, emptied patch is not repopulated and a spectator cannot scare the pod',()=>{
  const c=build(),a=make('bottlenose-dolphin',0);c.animals=[a];
  simulate([c],cell,utc,.15,wet,far);
  assert.notEqual(a.action,'huida');
  simulate([c],cell,utc,.15,wet,{...shift(a,1,0),body:{depth:-a.alt}});
  assert.equal(a.action,'huida');
  die(a,utc);const saved=structuredClone(c);advanceCell(saved,utc+85*day);
  assert.equal(saved.animals.length,0);
});
