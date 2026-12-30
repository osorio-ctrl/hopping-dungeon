import test from 'node:test';
import assert from 'node:assert/strict';
import {moveStone,stoneBody,shove} from '../web/rocks/dynamics.js';
import {stoneImpact} from '../web/combat/world.js';
import {bindBody} from '../web/combat/injury.js';
import {point,offset} from '../web/magic/coordinates.js';

const origin={lon:0,lat:0,z:0},flat=()=>0;
function player(speed=0){
  const p={...origin,walkZ:0,travel:Math.PI/2,body:{speed,lift:0}};
  const cells=new Map([[1,{id:1,x:0,y:0,z:.08}],[2,{id:2,x:0,y:0,z:1.6}]]);
  bindBody(p,{cells,step:.08},origin,1,c=>[c.x,c.y,c.z]);
  return p;
}

test('walking, running and repeatedly kicking a loose stone move it without hurting the player',()=>{
  for(const hz of [15,60,120])for(const speed of [1,5,12])for(const r of [.14,.3,.85]){
    const p=player(speed),b=stoneBody(point(p,.04,0),r,0,-.19*r);
    for(let i=0;i<hz;i++){
      moveStone(b,1/hz,flat,p);
      assert.equal(stoneImpact(p,b),undefined);
      assert.ok(Math.hypot(b.u,b.v,b.w)<8);
      Object.assign(p,point(b,-.04,0));
    }
    assert.ok(offset(origin,b)[0]>.1);
  }
});

test('low speed, distance travelled and overlap do not count as a new high speed strike',()=>{
  const p=player();
  for(const u of [0,-2.6,-6,-7.99,12]){
    const b=stoneBody(point(p,u>0?.1:.36,0),.25,0,0);
    Object.assign(b,{u,moved:true,travelled:300});
    moveStone(b,1/30,flat,p);
    assert.equal(stoneImpact(p,b),undefined);
  }
});

test('the 8 m/s threshold uses the incoming velocity before ground friction',()=>{
  const p=player();
  for(const speed of [7.999,8,8.001]){
    const b=stoneBody(point(p,.31,0),.25,0,-.19*.25);
    Object.assign(b,{u:-speed,moved:true});
    moveStone(b,1/60,flat,p);
    assert.equal(!!stoneImpact(p,b),speed>=8);
  }
});

test('fast incoming stones strike a moving player even when they cross a whole foot in one frame',()=>{
  for(const hz of [15,30,60,120]){
    const p=player(6),b=stoneBody(point(p,.68,0),.2,0,0);
    shove(b,-24,0);
    let hits=0;
    for(let i=0;i<hz/2;i++){
      moveStone(b,1/hz,flat,p);
      const impact=stoneImpact(p,b);
      if(impact){
        assert.ok(impact.push[0]<-8&&impact.power>0);
        assert.equal(impact.hit.cell.id,1);
        hits++;
      }
    }
    assert.equal(hits,1);
  }
});

test('a small stone needs enough fall speed and loses its previous strike after bouncing',()=>{
  for(const height of [.52,5]){
    const p=player(),b=stoneBody(origin,.2,0,height);
    const hits=[];
    for(let i=0;i<120;i++){
      moveStone(b,1/60,flat,p);
      const impact=stoneImpact(p,b);
      if(impact)hits.push(impact);
    }
    assert.equal(hits.length>0,height>1);
    if(hits.length)assert.ok(hits[0].push[2]<=-8);
    assert.equal(stoneImpact(p,b),undefined);
  }
});

test('a heavy rock retains its existing threshold and damage scaling',()=>{
  const p=player(),b=stoneBody(origin,1,0,0);
  b.u=2.49;
  assert.equal(stoneImpact(p,b),undefined);
  b.u=3;
  assert.equal(stoneImpact(p,b).power,3*.086);
});
