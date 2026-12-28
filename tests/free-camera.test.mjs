import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compass,constrain,fly,look} from '../web/free-camera.js';
import {MIN,MAX} from '../web/world.js';

const pose=()=>({lat:0,lon:0,pitch:0,heading:0,altitude:150,clearance:50,floor:100});
test('giro continuo y límites verticales sin inversión',()=>{
  const p=pose();
  look(p,Math.PI*8,Math.PI);
  assert.equal(compass(p.heading),'N 000°');
  assert.ok(p.pitch>1.56&&p.pitch<Math.PI/2);
  look(p,-Math.PI/2,-Math.PI*2);
  assert.equal(compass(p.heading),'O 270°');
  assert.ok(p.pitch< -1.56&&p.pitch> -Math.PI/2);
  assert.deepEqual([p.lat,p.lon,p.altitude],[0,0,150]);
});
test('la dirección de vuelo y el desplazamiento lateral siguen la vista',()=>{
  const p=pose();
  look(p,Math.PI/2,Math.PI/4);
  fly(p,1,0,0,1,false);
  assert.ok(p.lon>0&&Math.abs(p.lat)<1e-10);
  assert.ok(Math.abs(p.altitude-150-32.5/Math.sqrt(2))<1e-9);
  const altitude=p.altitude;
  fly(p,0,1,0,1,false);
  assert.ok(p.lat<0);
  assert.equal(p.altitude,altitude);
  fly(p,0,0,0,0,false,-1);
  assert.ok(p.altitude<altitude);
});
test('la cámara respeta el suelo, retiene la última cota y no atraviesa el agua',()=>{
  const p=pose();
  constrain(p,260);
  assert.equal(p.altitude,261.65);
  assert.equal(p.range,MIN);
  fly(p,0,0,-1,1,true);
  constrain(p,NaN);
  assert.equal(p.altitude,261.65);
  p.altitude=-500;
  constrain(p,-700);
  assert.equal(p.altitude,1.65);
  p.altitude=MAX*2;
  constrain(p,0);
  assert.equal(p.range,MAX);
  assert.equal(p.altitude,MAX);
});
test('cruzar el antimeridiano conserva el rumbo sin mover al personaje',()=>{
  const home={...pose(),lon:179.99999,heading:Math.PI/2};
  const p={...home};
  fly(p,1,0,0,1,true);
  assert.ok(p.lon< -179);
  assert.equal(home.lon,179.99999);
  assert.equal(p.heading,home.heading);
});
