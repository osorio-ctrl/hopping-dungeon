import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance,locomotion} from '../web/mage/motion.js';
import {offset,point} from '../web/magic/coordinates.js';
import {apertureRadius,placeWindow,lensDepth} from '../web/mage/visibility.js';
import {plantReef} from '../web/anywater/kelp.js';

const origin={lon:86.925,lat:27.9879};
function climb(profile,fps=60,input={}){
  const p={...origin},body=locomotion(),takeoffs=[];
  const sample=(lon,lat)=>({terrain:true,...profile(offset(origin,{lon,lat})[1])});
  for(let frame=0;frame<fps*6;frame++){
    const before=body.autoJump;
    advance(body,p,{direction:0,strength:1,...input},1/fps,sample);
    if(!before&&body.autoJump)takeoffs.push(sample(p.lon,p.lat).height);
  }
  return {takeoffs,body,north:offset(origin,p)[1]};
}
test('walk a metre, jump 1.5 and 2 m risers, then pull up over a 2.25 m wall',()=>{
  for(const fps of [15,30,60,120]){
    const result=climb(y=>({height:y<1?0:y<3?1:y<6?2.5:y<9?4.5:6.75}),fps);
    assert.deepEqual(result.takeoffs,[1,2.5]);
    assert.ok(result.north>9.4);
    assert.equal(result.body.lift,0);
    assert.equal(result.body.autoJump,false);
  }
});
test('approaching a diagonal edge does not turn the jump into a sideways slide',()=>{
  const body=locomotion(),p={...origin};
  const sample=(lon,lat)=>{
    const [x,y]=offset(origin,{lon,lat});
    return {terrain:true,height:y+x>=1?1.75:0};
  };
  for(let i=0;i<120;i++)advance(body,p,{direction:0,strength:1},1/60,sample);
  const [x,y]=offset(origin,p);
  assert.ok(Math.abs(x)<.001&&y>3);
  assert.equal(body.lift,0);
});
test('no automatic takeoff into roofs, water, missing tiles, narrow ledges or props',()=>{
  for(const hazard of [{ceiling:4},{terrain:false},{height:Infinity},{water:true}]){
    assert.deepEqual(climb(y=>y<1?{height:0}:{height:1.5,...hazard}).takeoffs,[]);
  }
  assert.deepEqual(climb(y=>({height:y<1?0:y<1.15?1.5:4})).takeoffs,[]);
  assert.deepEqual(climb(y=>({height:y<1?0:1.75}),60,{mobility:.6}).takeoffs,[]);
  assert.deepEqual(climb(y=>({water:y<1,height:y<1?0:1.5})).takeoffs,[]);
});
test('the opening uses the short drawing-buffer dimension and is off in free flight or underwater',()=>{
  assert.equal(apertureRadius(640,360),apertureRadius(360,640));
  assert.equal(apertureRadius(1000,800),400);
  assert.equal(apertureRadius(1000,800,true),432);
  const u={mageWindow:{z:12}};
  placeWindow(null,null,u,{free:true},1,true);
  assert.equal(u.mageWindow.z,0);
  u.mageWindow.z=10;
  placeWindow(null,null,u,{},1,false);
  assert.equal(u.mageWindow.z,0);
});
test('only objects at the lens fade and the cutaway stays wide at every pixel scale',()=>{
  assert.equal(lensDepth(11),1.25);
  assert.ok(lensDepth(2)<1);
  for(const [width,height] of [[1360,640],[640,1360],[1920,1080],[768,768]]){
    for(const block of [1,2,4]){
      const w=width/block,h=height/block;
      for(const deck of [false,true]){
        const radius=apertureRadius(w,h,deck);
        assert.equal(radius*block,apertureRadius(width,height,deck));
        assert.ok(radius*1.4>=Math.min(w,h)*(deck?.75:.7));
      }
    }
  }
});
test('reef plants are closed blocks seated on the rendered floor with fewer faces in the distance',()=>{
  const cells=64,base=[];
  for(let y=-cells;y<=cells;y++)for(let x=-cells;x<=cells;x++)base.push(x,y,-10+.1*x-.2*y,0,0,0);
  const geometry=(x,variation)=>{
    const v=base.slice(),i=[];
    const plant={...point(origin,x,.75),heading:1,phase:1,variation};
    const n=plantReef(v,i,origin,[plant],1,cells,false);
    assert.equal(n,1);
    assert.ok(v.every(Number.isFinite));
    assert.equal(i.length%36,0);
    assert.equal((v.length-base.length)/48,i.length/36);
    assert.ok(i.every(k=>k>=base.length/6&&k<v.length/6));
    assert.ok(Math.abs(v[base.length+2]-(-10+.1*x-.15-.09))<1e-6);
    return i.length;
  };
  for(const variant of [.1,.5,.9])assert.ok(geometry(.4,variant)>geometry(40,variant));
});
