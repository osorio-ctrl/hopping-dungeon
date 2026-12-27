const fs=require('node:fs'),vm=require('node:vm'),{createCanvas}=require('@napi-rs/canvas'),assert=require('assert/strict')
const html=fs.readFileSync(__dirname+'/dist/Dungeon-Elemental.html','utf8');
const arr=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]; assert.equal(arr.length,2)
const dummy=()=>({children:[],setPointerCapture(){},setAttribute(){},add(v){this.children.push(v)},append(...nodes){this.children.push(...nodes)},classList:{toggle(){}}})
const nodes={};for(let [_,id] of html.matchAll(/id="(\w+)"/g))nodes[id]=dummy()
nodes.form.value='3';nodes.level.value='1'
nodes.game=Object.assign(createCanvas(480,416),dummy(),{getBoundingClientRect:()=>({left:0,top:0,width:240,height:208})})
const doc={getElementById:id=>nodes[id],createElement:el=>el==='canvas'?createCanvas(1,1):dummy()}
let raf;
const ctx=vm.createContext({devicePixelRatio:1,Option:class{constructor(txt,value){this.txt=txt;this.value=value}},document:doc,atob,Blob,Response,DecompressionStream,console,performance:{now:()=>0},addEventListener(){},requestAnimationFrame:f=>{raf=f}})
async function test(){
for(const a of arr)await vm.runInContext(a[1],ctx)
assert.equal(nodes.recipe.children.length,120);assert.equal(nodes.spells.children.length,16)
let t=0;const steps=n=>{while(n--)raf(t+=34)}
steps(5);console.log(nodes.title.textContent,nodes.info.textContent)
const tap={pointerId:1,clientX:120,clientY:64,preventDefault(){}}
nodes.fire.onpointerdown(tap);nodes.fire.onpointerup(tap);steps(29);console.log(nodes.count.textContent,nodes.health.textContent);assert(parseInt(nodes.count.textContent)>50)
nodes.recipe.value=10;nodes.recipe.onchange();steps(3);
nodes.game.onpointerdown(tap);steps(45);nodes.game.onpointerup(tap);console.log(nodes.title.textContent,nodes.count.textContent)
nodes.draw.onclick();nodes.game.onpointerdown({...tap,clientX:40,clientY:115});for(let i=1;i<21;i++){nodes.game.onpointermove({...tap,clientX:40+i*4,clientY:35+Math.abs(i-10)*8});steps(1)}nodes.game.onpointerup({...tap,clientX:120,clientY:115});steps(4);console.log(nodes.title.textContent)
assert.equal(nodes.title.textContent,'Llama')
nodes.mode.onclick();await new Promise(res=>setImmediate(res));steps(120);console.log(nodes.health.textContent)
}
test().catch(e=>{console.error(e.stack.slice(-630));process.exitCode=1})
