const assert=require('node:assert/strict');
require('./dist/combat.js');
const D=globalThis.DungeonCombat;
const duel=()=>{
  const r=new D.Room({width:80,height:86,seed:42});
  r.addActor({x:40,y:65,hp:5000});
  r.addActor({x:40,y:26,hp:5000,team:1});
  return r;
};
function fuse(r,a,b,n){
  r.setForm(r.actors[0],a,b,n);
  r.glyph(a); r.glyph(b);
  const events=[];
  for(let i=0;i<4;i++) events.push(...r.tick([{aimY:-1,fire:i===3}]));
  assert(events.some(e=>e.t==='mistura'&&e.k===D.key(a,b)&&e.fn===n),[a,b,n].join('/'));
}
function castTests(){
  assert.equal(new Set(D.recipes.map(f=>D.key(f.a,f.b))).size,120);
  let checks=0;
  for(const {a,b} of D.recipes){
    for(let n=1;n<=3;n++){
      const r=duel();
      fuse(r,a,b,n);
      for(let t=0;t<45;t++)r.tick();
      for(const m of r.actors) assert(Number.isFinite(m.x+m.y+m.hp), [a,b,n].join('/'));
      checks++;
    }
  }
  console.log('Casts + 45 follow-up ticks:', checks);
}
function glyphTests(){
  D.symbols.forEach((points,i)=>{
    const path=[];
    for(let k=1;k<points.length;k++){
      for(let j=0;j<8;j++)path.push(points[k-1].map((x,d)=>60*(x+(points[k][d]-x)*j/8)));
    }
    path.push(points.at(-1).map(v=>v*60));
    assert.equal(D.recognize(path),i);
  });
  for(const gap of [59,60]){
    const r=duel();r.glyph(0);
    for(let j=0;j<gap;j++) r.tick();
    r.glyph(1);
    assert.equal(r.tick().some(e=>e.fus===D.key(0,1)),gap===59);
  }
  const r=duel();
  r.glyph(0);r.glyph(0);r.advance(2/30);
  assert.equal(r.actors[0].mao.s2,undefined);
  console.log('Glyphs + timing OK');
}
function effects(){
  const r=duel();fuse(r,6,8,3);
  assert.equal(r.sim.vort.length,3);
  let impacts=0;
  for(let t=0;t<180;t++)impacts+=r.tick().filter(e=>e.t==='meteoro').length;
  assert.equal(impacts,9);
  const beam=duel();beam.setForm(beam.actors[0],0,10,3);beam.glyph(0);beam.glyph(10);
  beam.tick();beam.tick();
  for(let t=0;t<20;t++)beam.tick([{aimY:-1,hold:true}]);
  assert(beam.sim.f.lava.some(v=>v>0));
  const ice=duel();fuse(ice,1,2,3);
  for(let t=0;t<14;t++)ice.tick();
  assert(ice.sim.f.gelo.some(v=>v>.5));
  console.log('Storm, beam and ice OK');
}
function groundTests(){
  for(const [i,[a,b]] of [[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]].entries()){
    const r=duel(),f=r.sim.f;
    for(const el of [a,b])f.sopra(20,22,5,0,0,el,1);
    r.tick(); assert(f.conta[i]>0);
  }
  const r=duel(),g=r.ground,f=r.sim.f;
  const sample=()=>g.sample(20,20);
  f.sopra(20,20,6,0,0,3,1);
  r.tick();assert(f.q[3][20*f.W+20]>0);
  f.trinca(20,20,6,1);f.molha(20,20,6,1);
  r.tick(); assert(sample().cracks>0 && sample().moisture>0);
  const wet=sample().moisture;
  f.varre(20,20,7);assert(sample().moisture<wet);
  f.sopra(22,38,6,0,0,0,1);r.tick();
  assert(g.sample(22,38).scorch>0 && g.sample(22,38).ash>0);
  const snap=JSON.parse(JSON.stringify(g.snapshot())), other=duel();
  other.ground.restore(snap);
  assert.deepEqual(other.ground.snapshot(),snap);
  assert.throws(()=>other.ground.restore({...snap,cracks:[1,NaN]}));
  assert.deepEqual(other.ground.snapshot(),snap);
  f.lava[20*f.W+41]=1;f.sopra(41,20,4,0,0,1,1);r.tick();
  assert(g.sample(41,20).lava<1 && f.q[4][20*f.W+41]>0);
  f.gelo[20*f.W+54]=1;f.sopra(54,20,4,0,0,0,1);r.tick();
  assert(g.sample(54,20).ice<1 && g.sample(54,20).puddle>0);
  console.log('Terrain, persistence, six reactions and transitions OK');
}
glyphTests();groundTests();effects();castTests();
