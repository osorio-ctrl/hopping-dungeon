import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {catalogText,zoneText} from '../web/leviatham/v7/gabinete.js';
import '../web/leviatham/v7/gabinete/food.js';
import '../web/leviatham/v7/gabinete/kitchen.js';
const read=file=>readFileSync(new URL('../web/leviatham/v7/gabinete/'+file,import.meta.url),'utf8');
const html=read('Abrir.html');
function fragment(start,end){
 const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,start);return html.slice(a,b);
}
function catalog(){
 const decode=s=>JSON.parse(gunzipSync(Buffer.from(s,'base64')));
 const base=catalogText(read('datos/catalogo.js')),crown=catalogText(read('crown/catalogo.js'));
 const [models,inventory,mapping]=decode(base.lib);
 Object.assign(models,decode(crown.lib)[0]);
 const load=new Function('INDEX','models','inventory','mapping',[
 'const baseCount='+base.index.length+';let mode=0,batch=[],center=[],radius=0,count=0;',
 fragment('const unit=.043,pi=Math.PI','function home(){'),
 fragment('const rad=Math.PI/180','let yaw='),
 fragment('function frameScene(','function entrance()'),
 fragment('function projectVoxels(','function draw()'),
 fragment('const features=','const opt='),
 fragment('const idLookup=','let frameId='),
 'lib=models;inv=inventory;assets=mapping;selected=INDEX[0];',
 read('catalogue.js').replace('return {start,open,food,describe,','return {indexModels,start,open,food,describe,'),
 'V7Gallery.indexModels();return {gallery:V7Gallery,projectVoxels};'
 ].join('\n'));
 const zones=new Map();
 const record=i=>{
  if(i<0)return null;
  const [folder,n]=i<base.index.length?['datos',i]:['crown',i-base.index.length];
  const file=folder+'/zona'+(n>>5)+'.js';
  if(!zones.has(file))zones.set(file,zoneText(read(file)));
  return decode(zones.get(file)[n%32]);
 };
 return {...load([...base.index,...crown.index],models,inventory,mapping),record,models,mapping};
}
test('Cabinet index covers every model key, both districts and all food with real preview geometry',()=>{
 const {gallery,record,models,mapping,projectVoxels}=catalog(),keys=new Set(),counts={};
 const full=process.env.V7_AUDIT==='1';
 const frame={width:112,height:70,data:new Uint8ClampedArray(112*70*4)},depth=new Float32Array(112*70);
 let rendered=0;const failures=[];
 for(const row of gallery.rows){
  assert.ok(!keys.has(row.key),row.key);keys.add(row.key);
  counts[row.type]=(counts[row.type]||0)+1;
  if(!full&&counts[row.type]>3&&row.index>=0&&row.type!=='sign'&&row.type!=='text')continue;
  const g=gallery.geometry(row,row.type==='text'?null:record(row.index));
  assert.ok(g.data.length>0&&g.span>0&&Number.isFinite(g.span),row.key);
  if(full||counts[row.type]<=3){
   projectVoxels(g.data,frame,depth,g.type,g.at,g.az,g.el,g.span,[0,.9,.4],1,1,0,0,null);
   if(!depth.some(z=>z>-1e8))failures.push(row.key);
   rendered++;
  }
  if(full&&rendered%1000===0)console.log('Checked',rendered);
 }
 console.log(counts,rendered,failures.length,failures.slice(0,10));
 assert.equal(failures.length,0);
 for(const k of Object.keys(models))assert.ok(keys.has(k)||mapping[k.slice(4)]===k&&keys.has(k.slice(4)),k);
 assert.equal(counts.house,2408);assert.equal(counts.room,2408);
 assert.equal(counts.dish,585);assert.equal(counts.raw,36);assert.equal(counts.sign,434);
});
