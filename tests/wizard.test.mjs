import test from 'node:test';
import assert from 'node:assert/strict';
import {S,divide} from './fixtures/elemental/wizard/symbols.js';
import {readRune,bearing,writing} from './fixtures/elemental/writing.js';
import {Fluido} from '../web/magic/wizard/fluid.js';
import {wizardVolume} from '../web/magic/wizard/volume.js';
import {recipe} from './fixtures/elemental/book.js';
import {rotationForTravel} from '../web/mage/world.js';

test('16 elemental templates tolerate minor jitter in both directions',()=>{
  for(const {f,i} of S.slice(0,16)){
    const pts=divide(f[0],55).map(([x,y],n)=>[42*x+Math.cos(n)*.18,42*y+Math.sin(n)*.1]);
    assert.equal(readRune(pts,true)?.s,i);
    assert.equal(readRune(pts.reverse(),true)?.s,i);
    assert.equal(recipe(i).a,i);
  }
  assert.equal(readRune([[1,0],[20,0],[60,0]],true),null);
});

test('Swipes project along the same screen direction at every heading and pitch',()=>{
  for(const heading of [0,.81,Math.PI,-1.4]){
    for(const pitch of [.21,.6,1.15,Math.PI/2]){
      for(const dx of [-28,0,28])for(const dy of [-28,0,28]){
        if(!dx&&!dy)continue;
        const a=bearing({heading,pitch},dx,dy)-heading;
        const x=Math.sin(a),y=-Math.cos(a)*Math.sin(pitch);
        const alignment=(dx*x+dy*y)/Math.hypot(dx,dy)/Math.hypot(x,y);
        assert.ok(alignment>1-1e-12);
      }
    }
    assert.equal(rotationForTravel(heading,1,'Idle'),rotationForTravel(heading,-2,'Charge'));
  }
  assert.equal(rotationForTravel(undefined,0),rotationForTravel(undefined,1));
});

test('Drawing, holding, cancellation, instant swipes and the same-finger release',()=>{
  const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},
    {get:(target,key)=>target[key]||(()=>{})});
  const canvas={getContext:()=>ctx};
  Object.assign(globalThis,{window:{addEventListener(){}},innerWidth:360,innerHeight:720,
    document:{createElement:()=>canvas,body:{append(){}}}});
  let t=0,loaded=false;
  const launches=[],created=[],targets=[];
  const view={heading:.5,pitch:Math.PI/2};
  const pen=writing({face:()=>-1.9,view:()=>view,ready:()=>loaded,now:()=>t,notify(){},hand:()=>[150,250],
    create(id){created.push(id);loaded=true},
    launch(dir,held,distance,area){targets.push({distance,area});launches.push([dir,held]);loaded=false}});
  const pt=(clientX,clientY)=>({clientX,clientY,pointerId:2});
  const sign=()=>{
    pen.down(pt(40,250));pen.move(pt(140,100));pen.move(pt(240,250));
    pen.tick(.04);
  };
  sign();pen.up(pt(240,250));
  assert.deepEqual(created,[0]);assert.equal(launches.length,0);
  pen.down(pt(90,230));t+=150;pen.tick(.04);pen.move(pt(190,230));
  assert.equal(pen.direction,.5+Math.PI/2);
  pen.cancel();pen.up(pt(190,230));assert.equal(launches.length,0);
  pen.down(pt(100,300));pen.up(pt(100,130));
  assert.deepEqual(launches,[[.5,false]]);
  sign();t+=300;pen.tick(.04);pen.up(pt(240,250));
  assert.equal(launches.length,1);assert.equal(created.length,2);
  pen.down(pt(160,320));t+=150;pen.tick(.04);pen.up(pt(60,320));
  assert.deepEqual(launches[1],[.5-Math.PI/2,true]);
  sign();t+=300;pen.tick(.04);pen.up(pt(240,130));
  assert.deepEqual(launches[2],[.5,true]);assert.equal(created.length,3);
  // Even without a rendered frame, the hold must precede the first drag.
  sign();pen.up(pt(240,250));
  pen.down(pt(90,300));t+=151;pen.move(pt(90,240));
  assert.equal(pen.direction,.5);
  assert.ok(Math.abs(pen.distance-14.4)<1e-6);
  pen.move(pt(270,300));
  assert.equal(pen.distance,40);
  assert.equal(pen.direction,.5+Math.PI/2);
  assert.equal(pen.adjustArea(1),true);
  assert.equal(pen.area,1.1);
  pen.adjustArea(50);assert.equal(pen.area,2);
  pen.adjustArea(-50);assert.equal(pen.area,.5);
  pen.move(pt(90,300));assert.equal(pen.distance,2);
  assert.equal(pen.direction,.5+Math.PI/2);
  pen.up(pt(90,150));
  assert.deepEqual(targets.at(-1),{distance:36,area:.5});
  assert.equal(pen.adjustArea(1),false);
  assert.equal(pen.area,1);
  // Preview, release and instant swipe share one live screen basis.
  loaded=true;
  pen.down(pt(160,320));t+=141;pen.tick(.04);pen.move(pt(240,240));
  view.heading=2.4;view.pitch=.7;pen.tick(.04);
  const dir=pen.direction;
  assert.ok(Math.abs(dir-bearing(view,80,-80))<1e-12);
  pen.up(pt(240,240));assert.deepEqual(launches.at(-1),[dir,true]);
  loaded=true;
  pen.down(pt(60,160));pen.up(pt(140,80));
  assert.ok(Math.abs(launches.at(-1)[0]-dir)<1e-12);
  assert.equal(launches.at(-1)[1],false);
});

test('Six original material pairs react on contact',()=>{
  let pair=0;
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++){
    const f=new Fluido(23,23);
    for(const n of [i,j])f.sopra(11,11,3,0,0,n,.62);
    f.passo();f.chao();
    assert.ok(f.conta[pair++]>0);
    if(i===0&&j===1)assert.ok(f.q[4].some(v=>v>0));
    if(i===0&&j===3)assert.ok(f.lava.some(v=>v>0));
    if(i===1&&j===2)assert.ok(f.gelo.some(v=>v>0));
    if(i===1&&j===3)assert.ok(f.lama.some(v=>v>0));
  }
});

test('3D density rises, settles, respects ground and ends after emission stops',()=>{
  for(const n of [0,1,2,3]){
    const vol=wizardVolume(),tick=()=>vol.step(()=>[0,0,0],()=>0);
    const p={x:0,y:0,z:3.25,u:0,v:0};
    for(let i=0;i<12;i++){vol.emit(p,recipe(n),0);tick()}
    assert.ok(vol.visible.length>0);
    let sum=0,weight=0;
    for(const v of vol.visible){
      assert.ok(v.z>=-.2);
      sum+=v.z*v.value;weight+=v.value;
    }
    if(n===0)assert.ok(sum/weight>p.z);
    if(n===1||n===3)assert.ok(sum/weight<p.z);
    vol.emit({...p,x:8,y:-3},recipe(n),0);tick();
    assert.ok(vol.visible.some(v=>Math.abs(v.x)<2));
    for(let i=0;i<105;i++)tick();
    assert.equal(vol.active,false);assert.equal(vol.visible.length,0);
  }
});
