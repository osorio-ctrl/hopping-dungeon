import test from 'node:test';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import {readFileSync} from 'node:fs';
import {depthAt} from '../web/anywater/depth.js';
import {reefAt} from '../web/anywater/bed.js';
import {sandBed,stoneReef} from '../web/anywater/reef.js';
import {plantReef} from '../web/anywater/kelp.js';
import {offset,point} from '../web/magic/coordinates.js';

const data=PNG.sync.read(readFileSync('web/maps/terrain.png')).data;
const here={lon:-38.6,lat:-3.5};

function build(anchor,mobile=false){
  const v=[],i=[],step=mobile?2:1.5,n=mobile?44:64;
  const bed=sandBed(v,i,(x,y)=>-depthAt(data,point(anchor,x,y)),step,n);
  const end=v.length,reef=stoneReef(v,i,anchor,bed,mobile,false);
  const items=reefAt(data,anchor);
  reef.contacts(end,items);
  plantReef(v,i,anchor,items.concat(reef.gardens),step,n,mobile,bed);
  assert.ok(v.every(Number.isFinite)&&i.every(k=>k>=0&&k<v.length/6));
  assert.ok(v.slice(0,end).some((c,k)=>k%6===5&&c>.1));
  return {bed,reef,triangles:i.length/3};
}

test('A stepped seafloor keeps the bathymetry and only exposes the risers',()=>{
  const v=[],i=[],bed=sandBed(v,i,x=>x<0?-9.11:-10.21,1,2);
  assert.equal(bed(-.01,0),-9);
  assert.equal(bed(.01,0),-10.25);
  assert.equal(i.length/6,12);
  for(let k=0;k<v.length;k+=24){
    const abc=[0,1,2].map(j=>new Set([0,6,12,18].map(d=>v[k+j+d])).size);
    assert.equal(abc.filter(n=>n===1).length,1);
  }
});

test('Shallow coral gardens have distinct forms and palettes, separated from freshwater plants',()=>{
  const plants=reefAt(data,here),fresh=reefAt(data,here,true);
  const corals=['antler','cups','table','fan','bloom'];
  for(const form of [...corals,'grass','ribbon','kelp'])assert.ok(plants.some(a=>a.form===form));
  assert.equal(new Set(plants.filter(a=>corals.includes(a.form)).map(a=>a.palette)).size,7);
  assert.ok(fresh.length>0&&!fresh.some(a=>corals.includes(a.form)));
  assert.equal(stoneReef([],[],here,()=>-18,false,true).stats.columns,0);
  assert.equal(stoneReef([],[],here,()=>-115,false,false).stats.columns,0);
});

test('An arch stays open beneath its roof, with the same geographical footprint after streaming',()=>{
  const {reef,bed,triangles}=build(here),next=point(here,12,0);
  const moved=build(next),mobile=build(here,true);
  assert.ok(reef.stats.arch&&reef.stats.mesa&&reef.stats.terrace);
  assert.ok(mobile.triangles<triangles&&triangles<240000);
  for(const p of reef.gardens){
    const [x,y]=offset(here,p);
    assert.equal(reef.passage(x,y,0).floor,p.root);
  }
  let opening=0;
  for(let y=8;y<19;y+=.25){
    const z=bed(0,y)+3,space=reef.passage(0,y,z,.4);
    if(space.ceiling<Infinity&&space.ceiling>z+2&&space.floor===-Infinity){
      const [x2,y2]=offset(next,point(here,0,y));
      assert.deepEqual(moved.reef.passage(x2,y2,z,.4),space);
      assert.ok(reef.passage(0,y,0).floor>space.ceiling);
      opening++;
    }
  }
  assert.ok(opening>5);
});
