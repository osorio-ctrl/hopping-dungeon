import test from 'node:test';
import assert from 'node:assert/strict';
import {projection,readPins,installChart} from '../web/chart.js';

test('inverse click projection at different scales, poles and date line',()=>{
 for(const [w,h] of [[360,780],[1280,720],[844,390]]){
   for(const lat of [-89,0,46,85]){
     for(const scale of [.00045,.027,10,240,360]){
       const p=projection({lon:179.9999,lat},scale,w,h);
       const [x,y]=p.pixel(p.point(w*.71,h*.49));
       assert.ok(Math.abs(x-w*.71)<.001&&Math.abs(y-h*.49)<.001);
     }
   }
   const globe=projection({lon:0,lat:0},360,w,h);
   assert.deepEqual(globe.point(0,0),{lon:-180,lat:90});
   assert.ok(Math.abs(globe.point(w/2,h).lat+90)<1e-6);
 }
});
test('invalid or corrupted pin storage does not break boot',()=>{
 assert.deepEqual(readPins('broken'),[]);
 assert.deepEqual(readPins('[null,{},{"lon":-99,"lat":12},{"lon":200,"lat":3}]'),[{lon:-99,lat:12}]);
 assert.equal(readPins(JSON.stringify(Array(400).fill({lon:0,lat:0}))).length,200);
});
test('map opens, pans and zooms without dropping pins, then adds and deletes a persistent pin',t=>{
 let previews=0;
 const ctx=new Proxy({
   createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
   putImageData(){previews++}
 },{get:(o,k)=>o[k]??(()=>{})});
 const element=()=>({style:{},children:[],hidden:true,width:0,clientWidth:360,clientHeight:720,offsetWidth:360,
   getBoundingClientRect(){return {width:360,height:720,left:0,top:0}},animate(){},focus(){},
   append(...kids){this.children.push(...kids)},replaceChildren(){this.children=[]},
   setPointerCapture(){},getContext(){return ctx},setAttribute(){},classList:{toggle(){}}});
 const nodes={};for(const s of ['canvas','.a-status','.a-list','.a-ruler','.a-zoom','.a-actions'])nodes[s]=element();
 nodes['.a-zoom'].children=[element(),element()];
 nodes['.a-actions'].children=Array.from({length:4},element);
 const root=element();root.querySelector=s=>nodes[s];
 const map=new Map(),events={},mocks={document:{createElement:tag=>tag==='section'?root:element(),body:element()},
   window:{addEventListener:(name,fn)=>events[name]=fn},localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)},
   matchMedia:()=>({matches:false}),devicePixelRatio:1,setInterval(){},requestAnimationFrame(){},
   ResizeObserver:class{constructor(f){this.fit=f}observe(){this.fit()}}};
 for(const [k,v] of Object.entries(mocks)){
   const old=Object.getOwnPropertyDescriptor(globalThis,k);
   Object.defineProperty(globalThis,k,{value:v,configurable:true});
   t.after(()=>old?Object.defineProperty(globalThis,k,old):delete globalThis[k]);
 }
 const state={lon:179.9999,lat:30};
 const chart=installChart({state,residentHeight:()=>450,lakes:{contains:()=>false},markers:()=>[],expand:()=>chart.setOpen(true),close:()=>chart.setOpen(false)});
 assert.equal(previews,1);
 const c=nodes.canvas,pt=(clientX,clientY,pointerId=1)=>({button:0,clientX,clientY,pointerId});
 c.onpointerdown(pt(10,20));c.onpointerup(pt(10,20));
 c.onpointerdown(pt(100,100));c.onpointermove(pt(140,150));c.onpointerup(pt(140,150));
 c.onpointerdown(pt(90,50));c.onpointerdown(pt(200,60,2));c.onpointermove(pt(110,65));
 c.onpointerup(pt(110,65));c.onpointerup(pt(200,60,2));
 assert.equal(map.size,0);
 chart.setOpen(false);state.lon=state.lat=0;chart.setOpen(true);
 for(let i=0;i<20;i++)c.onwheel({...pt(180,360),deltaY:7000,preventDefault(){}});
 c.onpointerdown(pt(270,180));c.onpointerup(pt(270,180));
 assert.deepEqual(readPins(map.get('hd.chart.pins.1')),[{lon:90,lat:45}]);
 c.onpointerdown(pt(270,180));c.onpointerup(pt(270,180));
 assert.equal(readPins(map.get('hd.chart.pins.1')).length,1);
 c.oncontextmenu({...pt(270,180),preventDefault(){}});
 assert.equal(map.get('hd.chart.pins.1'),'[]');
 chart.setOpen(false);
});
