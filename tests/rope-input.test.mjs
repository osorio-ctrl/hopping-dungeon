import test from 'node:test';
import assert from 'node:assert/strict';
import {anchorDelay,ropeInput} from '../web/mage/tether.js';

function event(timeStamp,button=0,buttons=1,pointerId=1){
 return {timeStamp,button,buttons,pointerId,currentTarget:{setPointerCapture(){}},preventDefault(){}};
}
test('quick taps reel only on release, even just before the deadline',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const events=[],input=ropeInput(x=>events.push(x));
 input.down(event(0));t.mock.timers.tick(anchorDelay-1);
 assert.deepEqual(events,[]);
 assert.equal(input.up(event(20,0,0,2)),false);
 input.up(event(anchorDelay-1,0,0));t.mock.timers.tick(1000);
 assert.deepEqual(events,['reel']);
});
test('hold pins once, including when release beats a late timer',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const events=[],input=ropeInput(x=>events.push(x));
 input.down(event(0));t.mock.timers.tick(anchorDelay);
 assert.deepEqual(events,['pin']);
 input.up(event(800,0,0));input.down(event(900));
 input.up(event(900+anchorDelay,0,0));t.mock.timers.tick(1000);
 assert.deepEqual(events,['pin','pin']);
});
test('right click, chord, lost capture and resets cannot leave a pending anchor',t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const events=[],input=ropeInput(x=>events.push(x));
 input.down(event(0,2,2));
 input.down(event(100));input.move(event(130,2,3));input.up(event(150,0,0));
 input.down(event(200));input.lost(event(240));
 input.down(event(260));input.clear();
 t.mock.timers.tick(1000);
 assert.deepEqual(events,['cancel','cancel']);
});
