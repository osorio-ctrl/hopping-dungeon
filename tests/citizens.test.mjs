import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atlasData} from '../web/leviatham/v7/read.js';
import {crownPlan} from '../web/leviatham/v7/crownPlan.js';
import {building,survey} from '../web/leviatham/v7/survey.js';
import {Trial} from '../web/leviatham/v7/sim.js';
import {wardrobe,trade,agenda,now_at,steer} from '../web/citizens/program.js';
import {register,neighbourhood} from '../web/citizens/life.js';
import {actor,clone,surfaces} from '../web/citizens/actor.js';
import {errantGlb} from '../web/mage/errant.js';
import {decode} from '../web/mage/skin.js';

const read=name=>readFileSync(new URL('../web/'+name,import.meta.url));
const raw=read('leviatham/v7/atlas.html').toString();
const plots=await atlasData(raw,true),dorsal=crownPlan().plots;
const city=register(plots),crown=register(dorsal);
test('Each lot has residents or staff and every shop, police station and church has its second role',()=>{
  const all=[...city.people,...crown.people];
  assert.equal(new Set(all.map(c=>c.id)).size,all.length);
  assert.equal(new Set(all.map(c=>c.name)).size,all.length);
  assert.equal(new Set(all.map(c=>wardrobe(c).palette.accent)).size,all.length);
  for(const [registry,lots] of [[city,plots],[crown,dorsal]]){
    const {people}=registry;
    assert.ok(people.some(c=>c.age<13)&&people.some(c=>c.age>=80));
    assert.equal(new Set(people.map(c=>c.kind)).size,8);
    for(const {id,use} of lots){
      const [key,staff,guest,suit]=trade(use);
      assert.ok(key,use);
      if(suit==='casa')assert.ok(people.some(c=>c.home===id));
      else assert.ok(people.some(c=>c.job===id&&c.role===staff),id+' '+staff);
      if(guest==='Cliente')assert.ok(people.some(c=>c.visit===id&&c.guest===guest),id);
      if(staff==='Policía')assert.ok(registry.at(id,2,600).some(a=>a.activity==='Preso'));
      if(staff==='Sacerdote')assert.ok(registry.at(id,0,600).some(a=>a.activity==='Creyente'));
    }
  }
});
test('A shopkeeper keeps one identity on Sunday. No prisoner goes home. All weeks are chronological',()=>{
  for(const {people} of [city,crown]){
    const seller=people.find(c=>c.role==='Tendero'&&c.parish);
    assert.equal(now_at(agenda(seller,1),600)[2],seller.job);
    assert.equal(now_at(agenda(seller,0),600)[2],seller.parish);
    for(const c of people)for(let d=0;d<7;d++){
      const r=agenda(c,d);
      assert.ok(r.every(([t,,id],i)=>id&&(!i||t>r[i-1][0])&&t<1440));
      assert.ok(r.some(([,a])=>a==='Bañarse')&&r.some(([,a])=>a==='Cenar')&&r.at(-1)[1]==='Dormir');
      if(c.role==='Preso')assert.ok(r.every(([,a,id])=>id===c.job&&a!=='Caminar'));
    }
  }
});
test('Body, locks, bind matrices and cloth are shared. Limbs replant and wind moves the garment',()=>{
  const source=read('mage/maga.glb'),original=decode(errantGlb(source));
  const c=city.people.find(c=>c.role==='Panadero'),bytes=clone(source,c);
  const a=actor(bytes,c),b=actor(bytes,c);
  assert.deepEqual(a.rig.data.nodes,original.data.nodes);
  for(const r of [a.rig,original])assert.equal(r.bones.length,111);
  const bind=r=>new Float32Array((r===a.rig?bytes:base).buffer,(r===a.rig?bytes:base).byteOffset+r.offset+r.data.bufferViews[0].byteOffset,111*16);
  const base=errantGlb(source);
  assert.deepEqual(bind(a.rig),bind(original));
  for(const {attrs,indices} of surfaces(bytes,a.rig)){
    assert.ok(indices.every(i=>i<attrs[0].length/3));
    assert.ok(attrs[2].every(i=>i<111));
    for(let i=0;i<attrs[3].length;i+=4)assert.equal(attrs[3][i]+attrs[3][i+1]+attrs[3][i+2]+attrs[3][i+3],255);
  }
  for(let t=0;t<42;t++){
    for(const m of [a,b])assert.ok(m.tick(.016,'Conversar',2,0,m===a?7:0).skin.every(Number.isFinite));
  }
  assert.notDeepEqual(a.rig.bones[41].local,b.rig.bones[41].local);
  assert.notEqual(a.rig.bones[7].local[2],0);
  assert.ok(steer(3.13,0,-3.13,.016)[0]>3.13);
});
test('Check real V7 room polygons and furniture during a service, a lesson, a shift and a visit',async()=>{
  const atlas=await survey(raw,false);
  assert.deepEqual(atlas.plots.map(p=>p.id),plots.map(p=>p.id));
  const v={atlas,level:0},town=neighbourhood(v);
  for(const [id,day,time,roles] of [['V0030',1,600,['Panadero']],['V0052',0,600,['Sacerdote','Creyente']],['V0031',1,600,['Policía','Preso']],['V0045',1,600,['Escolar','Docente']],['V0082',1,920,['Tendero','Cliente']],['V0019',1,1190,['Familia']]]){
    const p=atlas.plots.find(q=>q.id===id),m=building(p);
    for(const f of m.floors)f.scene=Trial.scene(m,f);
    v.room={p,m};const [x,y,z]=m.originXYZ,q={x,y,z};
    const t=Date.UTC(2027,0,3+day,0,time);
    for(let i=0;i<120;i++){
      const live=town.tick(q,t,.05,3);
      for(const role of roles)assert.ok(live.some(a=>a.activity===role),id+' '+role);
      for(const a of live){
        a.yaw=a.goal;
        assert.ok(a.valid(a.x,a.z));
        if(a.c.role==='Preso')assert.equal(m.floors[0].rooms.find(r=>r.id===a.room).kind,'Custodia');
      }
    }
  }
});
