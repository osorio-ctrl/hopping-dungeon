import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {ghostCatalog,hasGhost,species,worldScale} from '../web/fauna/species.js';
import {decode,bones,pose} from '../web/fauna/rig.js';
import {anatomy,ghostSize} from '../web/fauna/anatomy.js';
import {escort,orbit,guard,lifeCycle,wound,hitEscort} from '../web/leviatham/escort.js';
const chain=new Float32Array(73*16);
for(let i=0;i<73;i++)chain.set([1,0,0,0,0,1,0,0,0,0,1,0,i*200-7000,0,0,1],16*i);
const p={lon:0,lat:0,z:6800,pitch:0,heading:0};
test('preserved spirits, never new profiles or scenery, with valid anatomy bindings in both poses',()=>{
 const group=escort();
 assert.equal(group.length,153);
 assert.deepEqual(group.map(a=>a.kind),ghostCatalog.map(s=>s.id));
 assert(!hasGhost({id:'new-bird',body:'bird',water:true}));
 assert(hasGhost(species.scarlet)&&hasGhost(species.orca));
 assert.equal(new Set(group.map(a=>a.kind)).size,group.length);
 for(const a of group){
   const s=species[a.kind];
   assert.ok(s.water);assert.equal(a.size,ghostSize(s)*worldScale);
   assert.equal(s.size<2,a.size>s.size*worldScale);
   const raw=s.procedural?null:gunzipSync(readFileSync(new URL('../web/fauna/models/'+s.id+'.bin',import.meta.url)));
   const m=decode(raw?.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),s);
   const {vertices:v,indices:ix,label}=anatomy(s,m);
   assert.ok(v.length&&label&&ix.every(n=>n*11<v.length)&&v.every(Number.isFinite),a.kind);
   for(let i=0;i<v.length;i+=11){
     assert.ok(v[i+6]<0&&m.rig.joints[v[i+8]]&&m.rig.joints[v[i+9]]&&v[i+10]>=0&&v[i+10]<=1,a.kind);
   }
   // Keep the interior inside the body's extents, allowing half a voxel
   // for the stepped silhouette of the flukes, jaw and outer wing tips.
   const skin=m.levels[0].vertices;
   for(let axis=0;axis<3;axis++){
     let lo=Infinity,hi=-Infinity;
     for(let n=axis;n<skin.length;n+=11){lo=Math.min(lo,skin[n]);hi=Math.max(hi,skin[n])}
     for(let n=axis;n<v.length;n+=11)assert.ok(v[n]>=lo-.006&&v[n]<=hi+.006,a.kind+' axis '+axis);
   }
   const palette=new Float32Array(bones*12);
   for(let i=0;i<2;i++){
     a.openMouth=!!i;pose(s,m.rig,a,i,palette,0,.016);
     assert.ok(palette.every(Number.isFinite),a.kind);
   }
   const first=orbit(a,chain,0),second=orbit(a,chain,2.9);
   assert.ok(second.pos.every(Number.isFinite));assert.notDeepEqual(first.pos,second.pos);
 }
});
test('one pass attacks animals and the physical player with low, bounded damage',()=>{
 let bites=0;
 const r=guard((hit,power)=>{assert.ok(power<=.15);bites++}),player={lon:0,lat:0,walkZ:0};
 const animal={kind:'clownfish',lon:0,lat:.00015,alt:-2,z:0,hp:1};
 const fungus={...animal,kind:'brown-mushroom'};
 for(let i=0;i<600;i++)r.update(p,chain,[animal,fungus],player,null,1/60,1);
 assert.ok(bites>0&&bites<=15);assert.ok(animal.hp>.7&&animal.hp<1);assert.equal(fungus.hp,1);
 assert.ok(animal.panic>0);
 for(let i=0;i<30;i++)r.update(p,chain,[],null,null,.05,1);
 assert.ok(!r.group.some(a=>a.mode==='chase'));
});
test('a swept spell kills once, water disperses and reassembles at the moving whale',()=>{
 const a=escort()[1];Object.assign(a,{lon:0,lat:0,z:5});
 const ball={radius:.05,u:100,v:0,w:0,z:5,op:'fire'};
 const q={lon:.00005,lat:0};
 assert.ok(hitEscort([a],q,ball,.1));assert.ok(a.hp>0);
 assert.ok(hitEscort([a],q,ball,.1));assert.ok(a.wound.heart);
 // The original ray crossed the flank. Target the heart through the opening.
 for(let i=0;i<3&&a.hp;i++)wound(a,.75);
 assert.equal(a.wound.heart,false);assert.equal(a.mode,'burst');
 assert.ok(!wound(a,1));const first=a.drops[0].z;
 lifeCycle(a,.1,p);assert.notEqual(first,a.drops[0].z);
 const modes=new Set();
 for(let i=0;i<760;i++){
   lifeCycle(a,1/60,{...p,lat:i*.0001});modes.add(a.mode);
   for(const particle of a.drops||[])assert.ok(Object.values(particle).every(Number.isFinite));
 }
 assert.deepEqual([...modes],['burst','lost','forming','orbit']);
 assert.equal(a.hp,1);assert.ok(a.lat>0);assert.equal(a.drops,null);
});
test('no friendly fire or aggro on camera, no pursuit started from outer space',()=>{
 const r=guard();for(let i=0;i<60;i++)r.update(p,chain,[],null,null,.05,i);
 assert.ok(r.group.every(a=>a.mode==='orbit'&&a.hp===1));
 r.update({...p,z:82000},chain,[],{lon:0,lat:0,walkZ:0},null,.05,1);
 assert.ok(r.group.every(a=>a.mode==='orbit'));
});

test('bestiary Disipar still previews the full burst without a globe position',()=>{
 const a=escort()[0];
 assert.ok(wound(a,1));
 assert.equal(a.mode,'burst');
 assert.equal(a.wound.heart,false);
});
