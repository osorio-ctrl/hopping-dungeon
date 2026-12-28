import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {species,catalog} from '../web/fauna/species.js';
import {bones,decode,pose} from '../web/fauna/rig.js';
import {animal,cellAt,distance,shift,seedCell,simulate} from '../web/fauna/ecology.js';
import {contacts,hitAnimal,strike,opacity,resistance} from '../web/fauna/physics.js';
import {stoneBody,moveStone,rockFloor} from '../web/rocks/dynamics.js';
import {uprooted} from '../web/flora/roots.js';
const origin=cellAt(6.911,45.926),utc=Date.UTC(2026,6,1,13);
const dry=()=>({h:22,water:false}),far=shift(origin,-100,0);
const empty={sources:[],walls:[],cell:()=>({})};
const make=(kind='chamois',id='a')=>animal(species[kind],id,shift(origin,0,0),utc,.51,0);
function run(a,n,field=empty,observer=origin){
  for(let i=0;i<n;i++)contacts([a],observer,far,1/60,utc,dry,field);
}
test('weak forces cause flight, strong gusts throw a body, then it lands and recovers',()=>{
  const a=make(),s=species[a.kind];
  assert.equal(strike(a,resistance(s)-1,0,0,0,utc),false);
  assert.ok(!a.ragdoll&&a.panic>0);
  run(a,1,{...empty,sources:[{}],affect:()=>({u:21,v:0,w:0})});
  assert.ok(a.ragdoll);
  run(a,24);
  assert.ok(a.alt>1&&distance(a,origin)>3);
  run(a,300);
  assert.ok(!a.ragdoll&&!a.dead&&a.alt===0);
});
test('ignition, extinguishing, death and gradual disappearance leave remains for scavengers',()=>{
  const a=make(),fire={...empty,cell:()=>({heat:1})};
  run(a,30,fire);
  assert.ok(a.hp<1&&a.burning>0);
  const hp=a.hp;
  run(a,30,{...empty,cell:()=>({wet:.8})});
  assert.equal(a.hp,hp);
  run(a,180,fire);
  assert.ok(a.dead&&a.ragdoll&&opacity(a)===1);
  run(a,660);
  assert.ok(a.ragdoll&&opacity(a)>0&&opacity(a)<1);
  run(a,540);
  assert.ok(!a.ragdoll&&a.mass>0&&opacity(a)===0);
});
test('swept projectile hits closest body even when neither endpoint overlaps',()=>{
  const a=make(),b=make('chamois','b');
  Object.assign(b,shift(a,2,0));
  assert.ok(hitAnimal([b,a],shift(a,5,0),{rock:{},radius:.23,z:22.65,u:25,v:0,w:0},.4,utc,dry));
  assert.ok(a.ragdoll&&a.hp<1&&b.hp===1);
});
test('contacts exclude the player, a second animal, a tree and a moving stone',()=>{
  const a=make(),b=make('chamois','b');
  contacts([a,b],origin,far,.02,utc,dry,empty);
  assert.ok(distance(a,b)>1);
  const player={...a,walkZ:22};
  contacts([a],origin,player,.02,utc,dry,empty);
  assert.ok(distance(a,player)>1.1);
  const tree={...a,z:22,height:8,radius:.41};
  contacts([a],origin,far,.02,utc,dry,empty,[],[tree]);
  assert.ok(distance(a,tree)>1);
  const stone={...stoneBody(a,.36,0,22),u:9};
  contacts([a],origin,far,.02,utc,dry,empty,[stone]);
  assert.ok(a.ragdoll&&a.hp<1);
});
test('every animal rig falls with finite bone transforms and articulated legs react to impact',()=>{
  for(const s of catalog){
    if(s.body==='fungus')continue;
    const bytes=gunzipSync(readFileSync('web/fauna/models/'+s.id+'.bin'));
    const {rig}=decode(Uint8Array.from(bytes).buffer,s);
    const a=make(s.id),buf=new Float32Array(bones*12);
    strike(a,30,0,7,0,utc);a.ragdoll.roll=1.3;
    pose(s,rig,a,0,buf,0);
    const old=buf.slice();
    a.ragdoll.w=-3;
    for(let n=0;n<8;n++)pose(s,rig,a,n/60,buf,0);
    assert.ok(buf.every(Number.isFinite),s.id);
    if(s.id==='chamois'){
      assert.notDeepEqual(old.slice(12,24),buf.slice(12,24));
      assert.notDeepEqual(old.slice(48,72),buf.slice(48,72));
    }
  }
});
test('a raven above food keeps flying during descent and escapes loaded tile edges',()=>{
  const c=seedCell(origin,{biome:5,realm:'P'},22,0,false,utc);
  const a=make('common-raven'),b=make();
  b.dead=utc;b.mass=1;a.energy=.3;a.alt=14;c.animals=[a,b];
  simulate([c],origin,utc,.12,dry,far);
  assert.ok(a.alt<14&&a.speed>0&&distance(a,origin)>.01);
  c.animals=[a];Object.assign(a,shift(origin,0,83.99),{heading:0,speed:7,alt:14,wait:10,target:shift(origin,0,160)});
  const before={...a};
  simulate([c],origin,utc,.12,dry,far);
  assert.ok(distance(before,a)>.1&&a.speed>0);
});
test('excavation removes roots only at open surfaces and drops stones to their new bed',()=>{
  const cut={...origin,z:16,r:2,length:9,dir:0},p=shift(origin,0,1);
  const field={cuts:[cut],delta:()=>0};
  assert.equal(uprooted(field,p,22),false);
  assert.equal(rockFloor(field,p,22),22);
  assert.equal(uprooted(field,p,17),true);
  assert.equal(rockFloor(field,p,17),16);
  assert.equal(uprooted({...field,delta:()=>-2},p,22),true);
  const b=stoneBody(p,.3,0,22);
  moveStone(b,.05,()=>16,far);
  assert.ok(b.z>16&&b.z<22);
  for(let n=0;n<120;n++)moveStone(b,.02,()=>16,far);
  assert.ok(Math.abs(b.z-16+.19*b.r)<.001);
  moveStone(b,.05,()=>16,{...p,body:{speed:3},walkZ:16});
  assert.ok(distance(p,b)>.02);
});

test('grass at an open portal is excluded while grass on the roof remains',async()=>{
  const {visibleRoots}=await import('../web/grass/visibility.js');
  const roots=new Float32Array(22);
  roots.set([0,2,17]);roots.set([0,3,22],11);
  const out=new Float32Array(22);
  assert.equal(visibleRoots(roots,{x:0,y:0},100,[],out,1,[{x:0,y:0,z:16,c:1,s:0,length:9,r:2}]),11);
  assert.equal(out[2],22);
});
test('scavenging loose organic matter without a species keeps the simulation running',()=>{
  const c=seedCell(origin,{biome:5,realm:'P'},22,0,false,utc),a=make('brown-rat');
  c.animals=[a];a.energy=.35;
  c.detritus=[{...shift(a,1,0),mass:1}];
  simulate([c],origin,utc,.2,dry,far);
  assert.ok(Number.isFinite(a.speed));
  assert.equal(a.action,'carroñeo');
});
