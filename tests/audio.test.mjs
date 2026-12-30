import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {catalog} from '../web/fauna/species.js';
import {animal,profile} from '../web/audio/fauna.js';
import {birdSamples} from '../web/audio/birds.js';
import {soundFiles,credits} from '../scripts/audio-files.mjs';
import {samples} from '../web/audio/bank.js';
import {surface,nearestDoor,foley} from '../web/audio/world.js';
import {X,Z} from '../web/leviatham/homes.js';

test('Each wildlife ID and each giant has audible output and a provenance label',()=>{
 for(const s of [...catalog,...['giyerno','giant-rabbit','giant-moth','leviatham'].map(id=>({id,size:2}))]){
   const p=profile(s);
   assert.ok(p.kind&&p.label,s.id);
   let voiced=0;
   animal({clip(k){assert.ok(samples[k]);voiced++},tone(f,to,d,w){
     assert.ok(Number.isFinite(f+to+d+w)&&f>0&&to>0&&d>0&&w>0);voiced++;
   }},s);
   assert.ok(voiced,s.id);
 }
});
test('Live and spectral birds play only credited recordings at original speed',()=>{
 const used=new Set();
 for(const s of catalog.filter(s=>s.body==='bird'||s.body==='penguin')){
   const {kind,birdSource,label}=profile(s);
   assert.ok(birdSource&&label.includes(birdSource),s.id);
   assert.ok(birdSamples[kind],s.id);
   const own=birdSource===s.latin.split(' ').slice(0,2).join(' ');
   assert.equal(label.includes('otra especie'),!own,s.id);
   for(const ghost of [false,true]){
     const calls=[];
     animal({clip:(...args)=>calls.push(args)},s,.7,.3,ghost);
     assert.deepEqual(calls,[[kind,.7,1,.3]],s.id);
   }
   used.add(kind);
 }
 assert.deepEqual(used,new Set(Object.keys(birdSamples)));
 const files=soundFiles(true);
 for(const name of Object.values(birdSamples).flat()){
   assert.ok(files['audio/samples/'+name+'.ogg'].startsWith('data:audio/ogg;base64,T2dnUw'),name);
   assert.ok(credits.includes(name+' · '),name);
 }
});
test('Every bank variant has an Ogg stream and no unreferenced samples',()=>{
 const root=new URL('../web/audio/samples/',import.meta.url);
 const files=Object.values(samples).flat().map(k=>k+'.ogg');
 assert.deepEqual(files.sort(),readdirSync(root).sort());
 for(const file of files){
   const data=readFileSync(new URL(file,root));
   assert.equal(data.subarray(0,4).toString(),'OggS');
   assert.ok(data.includes('vorbis'));
 }
});
test('Foot material follows contacts, shoreline and ice',()=>{
 const at=(site={},shore=100,water,rock=false,log=false)=>surface({walkZ:2},site,shore,water,rock,log);
 assert.equal(at(),'grass');assert.equal(at({},4),'sand');assert.equal(at({},4,{depth:.1}),'water');
 assert.equal(at({},4,{depth:.1,ice:.1}),'snow');assert.equal(at({},4,null,true),'hard');
 assert.equal(at({},4,null,false,true),'wood');assert.equal(at({cover:13}),'hard');
});
test('Sliding door uses its exact facade, not just the building interior',()=>{
 const entry=1045,p={entry,base:1120,dir:1};
 const homes={doors:{[entry]:1},room:()=>({p,j:0})};
 const q={x:X(entry)+2.5,z:Z(entry),y:p.base};
 assert.equal(nearestDoor(homes,q),0);
 assert.ok(nearestDoor(homes,{...q,x:q.x+8})>7);
});
test('No phantom strides while airborne, stationary or in the menu',()=>{
 let count=0;
 const old=globalThis.fetch;
 globalThis.fetch=async()=>{count++;return {ok:false}};
 try{
   const ctx={currentTime:0},audio=foley(ctx),state={lon:0,lat:0,range:6,body:{speed:0,lift:0},walkZ:45};
   const world={state,observer:state,fauna:{actors:[]},field:{},flora:{info:{},trunks:[],logs:[]},
     shore:{shoreDistance:()=>120},waterState:{at:()=>null},scree:{bodies:[]},boss:{}};
   const run=()=>{for(let i=0;i<20;i++){ctx.currentTime+=.09;audio.tick(world,0,1,false)}};
   run();state.body.speed=4;state.body.lift=1;run();world.paused=true;state.body.lift=0;run();
   assert.equal(count,0);world.paused=false;run();assert.equal(count,0,'no contacts without a rendered pose');
 }finally{globalThis.fetch=old}
});
