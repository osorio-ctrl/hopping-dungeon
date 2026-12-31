import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {advance,locomotion} from '../web/mage/motion.js';
import {knockdown} from '../web/mage/impact.js';
import {pose} from '../web/mage/procedural.js';
import {decode} from '../web/mage/skin.js';
import {errantGlb} from '../web/mage/errant.js';
import {offset} from '../web/magic/coordinates.js';
const bytes=errantGlb(new Uint8Array(readFileSync('web/mage/maga.glb')));
const origin={lon:0,lat:0,range:10};

const still={direction:0,strength:0};
const scene=probe=>(lon,lat)=>probe(...offset(origin,{lon,lat}));

test('swept skull stops at thin walls regardless of impulse angle and frame rate',()=>{
 for(const fps of [15,30,60,120])for(const a of [0,.4,1.3,2.7,4,5.7]){
   const p={...origin},b=locomotion(),s=Math.sin(a),c=Math.cos(a);
   const sample=scene((x,y)=>({height:x*s+y*c>=3&&x*s+y*c<=3.1?Infinity:0}));
   knockdown(b,[26*s,26*c,2],0,-.51);
   for(let i=0;i<fps*4&&b.ragdoll;i++){
     advance(b,p,still,1/fps,sample);
     const [x,y]=offset(origin,p);
     assert.ok(x*s+y*c+.49+1.45*Math.sin(b.ragdoll?.lean||0)<=3.001);
     assert.equal(p.travel,-.51);
   }
   assert.equal(b.action,'Idle');
 }
});

test('wall contact retains tangential motion and an inside corner stops both components',()=>{
 for(const corner of [true,false]){
   const b=locomotion(),p={...origin};
   const sample=scene((x,y)=>({height:y>=3||(corner&&x>=4)?12:0}));
   knockdown(b,[13,18,2]);
   for(let i=0;i<180&&b.ragdoll;i++)advance(b,p,still,1/60,sample);
   const [x,y]=offset(origin,p);
   assert.ok(y>1&&y<2.7);
   assert.ok(corner?x<4:x>5);
   assert.equal(b.action,'Idle');
 }
});

test('recovery waits for standing clearance and seeks space without teleporting',()=>{
 const b=locomotion(),p={...origin};
 let enclosed=false;
 const sample=scene(x=>({height:0,ceiling:enclosed&&x<.35?2.55:Infinity}));
 knockdown(b,[0,15,0]);
 for(let i=0;i<360&&b.ragdoll;i++){
   const old={...p};
   if(i===34)enclosed=true;
   advance(b,p,still,1/60,sample);
   if(enclosed){
     assert.ok(Math.hypot(...offset(old,p))<.11);
     if(offset(origin,p)[0]<.35){
       assert.ok(b.ragdoll);
       assert.ok(b.ragdoll.hip+1.45*Math.cos(b.ragdoll.lean)+.52<=2.551);
     }
   }
 }
 assert.equal(b.action,'Idle');
 assert.ok(offset(origin,p)[0]>.7);
});

test('rig recovers from front, side and back using the actual joints and no animation samples',()=>{
 for(const hit of [[0,15,0],[15,0,0],[0,-16,0],[-11,12,0]]){
   const b=locomotion(),p={...origin},rig=decode(bytes);
   const step=pose({Matrix4:{fromArray:v=>v}},{getNode:()=>({})},rig);
   const dt=1/60;
   const draw=()=>step(b.action,0,dt,p,Math.PI/2,b.lift,()=>0,{},null,b).joints;
   let last=draw(),lowest=Infinity,braced=false;
   const sample=rig.sample;
   rig.sample=()=>assert.fail('sampled a clip during the fall');
   knockdown(b,hit);
   for(let i=0;i<190&&b.ragdoll;i++){
     advance(b,p,still,dt,()=>({height:0}));
     if(!b.ragdoll)rig.sample=sample;
     const joints=draw();
     assert.ok(rig.palette().every(Number.isFinite));
     lowest=Math.min(lowest,joints[1][2]);
     braced||=Math.min(joints[14][2],joints[26][2])+b.lift<.16;
     for(const id of [1,4,8,9,12,14,20,21,24,26]){
       const delta=Math.hypot(...joints[id].map((v,k)=>v-last[id][k]));
       if(i>1&&b.ragdoll?.plant>.1)assert.ok(delta<.19,'joint '+id+' moved '+delta);
       assert.ok(joints[id][2]+b.lift>.07);
     }
     for(const id of [9,21])assert.ok(joints[id][2]+b.lift>.33);
     last=joints;
   }
   assert.ok(braced&&lowest<.6&&last[1][2]>1.23);
   assert.equal(b.action,'Idle');
 }
});

test('a wall beside the shoulder constrains elbows and hands through the return to idle',()=>{
 for(const [wall,dir] of [[.53,0],[1.3,3.2],[2.6,3.2]]){
   const p={...origin},b=locomotion(),rig=decode(bytes);
   const step=pose({Matrix4:{fromArray:v=>v}},{getNode:()=>({})},rig);
   const draw=()=>step(b.action,0,1/60,p,Math.PI/2-dir,b.lift,()=>0,{},null,b).joints;
   const sample=scene(x=>({height:x>wall?Infinity:0}));
   draw();
   knockdown(b,[9,16,1],0,dir);
   for(let i=0;i<210&&b.ragdoll;i++){
     advance(b,p,still,1/60,sample);
     const joints=draw(),east=offset(origin,p)[0];
     for(const [id,[x]] of Object.entries(joints))assert.ok(x+east<=wall+.001,'joint '+id);
   }
   assert.equal(b.action,'Idle');
 }
});

test('a ledge changes support during the fall and water takes over immediately at contact',()=>{
 for(const water of [true,false]){
   const b=locomotion(),p={...origin};
   const sample=scene((x,y)=>y<3?{height:0}:{height:-4,water});
   knockdown(b,[0,15,0]);
   for(let i=0;i<210&&b.ragdoll;i++)advance(b,p,still,1/60,sample);
   assert.ok(offset(origin,p)[1]>3);
   assert.equal(b.action,water?'Swim':'Idle');
   assert.equal(b.lift,0);
 }
});

test('steep ground, terraces and narrow landings release locomotion after a real fall',()=>{
 const cases=[
   [Math.PI,(_,y)=>.55*y],
   [Math.PI/2,(_,y)=>.75*y],
   [0,(_,y)=>.95*Math.floor(y/.69)],
   [0,x=>Math.abs(x)>.61?Infinity:0],
   [2.1,(x,y)=>1.5*(Math.sin(1.5*x)+Math.sin(1.8*y))],
   [82*.77,(x,y)=>Math.round((.57*Math.cos(x*1.5+82)+.7*Math.sin(1.8*y+82))*3.4)/2]
 ];
 for(const fps of [15,30,60,120])for(const [dir,height] of cases){
   const b={...locomotion(),lift:14,vy:-5},p={...origin,bearing:dir};
   const sample=scene((x,y)=>({height:height(x,y),terrain:true}));
   let hit=false;
   for(let i=0;i<fps*6;i++){
     advance(b,p,{strength:0,direction:dir},1/fps,sample);
     if(b.ragdoll)hit=true;
     else if(hit)break;
   }
   assert.ok(hit&&!b.ragdoll&&b.action==='Idle'&&!b.lift,'blocked at '+fps+' Hz on '+height);
   advance(b,p,{strength:0,direction:dir,jump:true},1/fps,sample);
   assert.ok(b.vy>0&&b.lift>0);
 }
});

test('the last physical pose feeds the equipped, moving pose without a knee or wrist snap',()=>{
 for(const [height,id,walk,slot] of [[3,'bow',false,false],[3,'sword',true,false],
   [12,'none',false,true],[12,'bow',true,false],[12,'sword',false,false]]){
   const p={...origin,bearing:0},b={...locomotion(),lift:height,vy:-1};
   const step=pose({Matrix4:{fromArray:v=>v}},{getNode:()=>({})},decode(bytes));
   const sample=scene(x=>({height:slot&&Math.abs(x)>.61?Infinity:0}));
   const tool={id,x:.18,y:-.06,force:0,guardMix:0,guardAngle:0,pull:0};
   const dt=1/60;
   let last,landed;
   for(let i=0;i<360;i++){
     // In play, equipment is restored one frame after control returns.
     p.tool=b.ragdoll?null:tool;
     advance(b,p,{direction:0,strength:walk?1:0},dt,sample);
     if(b.action!=='Fall')landed??=i;
     const joints=step(b.action,0,dt,p,Math.PI/2,b.lift,()=>0,{},null,b).joints;
     if(last&&(landed!=null||b.ragdoll?.recovery>.5)){
       for(const [k,v] of Object.entries(joints)){
         const delta=Math.hypot(...v.map((x,j)=>x-last[k][j]));
         assert.ok(delta<.13,id+' joint '+k+' moved '+delta+' on frame '+i);
       }
     }
     last=joints;
     if(i-landed>45)break;
   }
   assert.ok(landed>0);
   assert.equal(b.action,walk?'Walk':'Idle');
 }
});

test('a fall wedged between a rock and trunk finds nearby standing space and releases controls',()=>{
 for(const fps of [15,30,60,120]){
   const p={...origin},b={...locomotion(),lift:13,vy:-5};
   const sample=scene((x,y)=>({height:y<1.15&&Math.abs(x)>.30?(x<0?2.8:Infinity):0}));
   for(let i=0;i<fps*2&&!b.ragdoll;i++)advance(b,p,still,1/fps,sample);
   assert.ok(b.ragdoll);
   for(let i=0;i<fps*5&&b.ragdoll;i++)advance(b,p,still,1/fps,sample);
   const [x,y]=offset(origin,p);
   assert.ok(!b.ragdoll&&b.action==='Idle'&&y>=1.15&&y<4&&Math.abs(x)<.31);
   advance(b,p,{...still,jump:true},1/fps,sample);
   assert.ok(b.lift>0);
 }
});

test('a blocked root and an unplanted foot both recover, without bypassing a solid wall',()=>{
 for(const blocked of [true,false]){
   const p={...origin},b=locomotion();
   const sample=scene((x,y)=>({height:x<-.65||blocked&&Math.hypot(x,y)<.32?Infinity:0}));
   knockdown(b,[0,16,0]);
   for(let i=0;i<300&&b.ragdoll;i++){
     b.ragdoll.support=0;
     advance(b,p,still,1/60,sample);
   }
   assert.equal(b.action,'Idle');
   assert.ok(!b.ragdoll&&Number.isFinite(sample(p.lon,p.lat).height));
   assert.ok(offset(origin,p)[0]>-.65);
 }
});

test('no forced recovery during a long fall or in water',()=>{
 const p={...origin},b={...locomotion(),lift:170};
 knockdown(b,[0,15,0]);
 for(let i=0;i<180;i++)advance(b,p,still,1/60,()=>({height:0,water:true}));
 assert.ok(b.ragdoll&&b.lift>0);
 for(let i=0;i<240&&b.ragdoll;i++)advance(b,p,still,1/60,()=>({height:0,water:true}));
 assert.equal(b.action,'Swim');
});

test('a closed pocket restores only a previously occupied, still clear foothold',()=>{
 const p={...origin},b=locomotion();
 const sample=scene((x,y)=>({height:0,ceiling:Math.hypot(x,y)<6?2.2:Infinity}));
 p.lat=8/111195;advance(b,p,still,1/60,sample);
 p.lat=0;knockdown(b,[0,0,14]);
 for(let i=0;i<300&&b.ragdoll;i++)advance(b,p,still,1/60,sample);
 assert.equal(b.action,'Idle');
 assert.equal(p.lat,8/111195);
});
