import test from 'node:test';
import assert from 'node:assert/strict';
import {focusSettings} from '../web/sky/lens.js';

test('focus follows mage projection and depth even when camera collision shortens the orbit',()=>{
  const out={},avatar={x:640,y:270,z:32,w:7.7};
  assert.equal(focusSettings(out,avatar,1920,1080,55,true),out);
  assert.deepEqual(out,{x:1/3,y:.25,z:8,w:1});
  avatar.x=1440;avatar.w=12.7;
  assert.deepEqual(focusSettings(out,avatar,1920,1080,55,true),{x:.75,y:.25,z:13,w:1});
});

test('depth blur fades out on zoom and resets in untracked and excluded views',()=>{
  const avatar={x:380,y:220,z:12,w:0},out={};
  for(const [depth,strength] of [[45,1],[67.5,.5],[90,0],[800,0]]){
    avatar.w=depth-.3;
    assert.equal(focusSettings(out,avatar,800,600,depth,true).w,strength);
  }
  avatar.w=8;
  assert.equal(focusSettings(out,avatar,800,600,10,false).w,0);
  avatar.z=0;
  assert.deepEqual(focusSettings(out,avatar,0,0,12,true),{x:.5,y:.5,z:12,w:0});
  avatar.z=20;avatar.w=-3;
  assert.equal(focusSettings(out,avatar,800,600,10,true).w,0);
});
