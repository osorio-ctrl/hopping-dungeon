import test from 'node:test';
import assert from 'node:assert/strict';
import {expression,gaze,paint,W,H} from '../web/mage/face.js';

test('the painted eyes close, open, track and blend without a clip',()=>{
 const face=expression(),left={x:-1,y:0},right={x:1,y:0};
 const a=paint(face(.14,{look:left}));
 const closed=face(.12,{closed:true});
 assert.equal(closed.blink,1);
 assert.notDeepEqual(a,paint(closed));
 const b=face(.14,{look:right});
 assert.equal(b.blink,0);assert.ok(b.x>.7);
 assert.notDeepEqual(a,paint(b));
 const paintings=new Set();
 for(const mood of ['joy','sad','startle','anger','neutral','effort']){
   const step=expression();
   for(let i=0;i<15;i++)step(.04,{mood});
   const pixels=paint(step(0,{mood}));
   assert.equal(pixels.length,4*W*H);
   paintings.add(Buffer.from(pixels).toString('base64'));
 }
 assert.equal(paintings.size,6);
 const turn=expression();
 assert.ok(turn(.1,{danger:{left:.18}}).startle>.65);
 const v=turn(.04,{parry:1});
 assert.ok(v.joy>0&&v.startle>0);
});
test('attention favors incoming attacks, then aim, then the closest animal ahead',()=>{
 const s={lon:0,lat:0},actors=[{lon:0,lat:-.00001},{lon:.00003,lat:.00004,z:4}];
 const seen=gaze(s,actors,0,0);
 assert.ok(seen.x<0&&seen.y>0);
 assert.ok(gaze(s,actors,0,Math.PI).y<0);
 s.tool={id:'bow',x:-.55,y:.2};
 assert.deepEqual(gaze(s,actors,0,0),{x:.55,y:.2});
 s.danger={bearing:1.3};
 assert.ok(gaze(s,actors,0,0).x<0);
});
