import './audio.mjs';
import {soundFiles,notice} from './audio-files.mjs';
import {seaPage} from './marine.mjs';
import {whalePage} from './leviatham.mjs';
import {bedFiles} from '../web/rocks/relief.js';
import {magePage} from './mage.mjs';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises';

const cesium='node_modules/cesium/Build/Cesium/';
const text=path=>readFile(path,'utf8');
async function url(path){
  const data=await readFile(path);
  const type=path.endsWith('.png')?'image/png':path.endsWith('.json')?'application/json':'application/octet-stream';
  return 'data:'+type+';base64,'+data.toString('base64');
}
async function bundle(file){
  // These URLs are module-relative in the hosted build. An inline classic
  // script has no import.meta.url, so use the portable resource tables.
  const portableUrls={name:'portable-urls',setup(build){
    build.onLoad({filter:/(arrow-fx|wild-view)\.js$/},async({path})=>({
      contents:(await text(path))
        .replace("new URL('./particles/'+n+'.png',import.meta.url).href","window.HD_FILES['mage/particles/'+n+'.png']")
        .replace("new URL('./wild-worker.js',import.meta.url)","window.HD_WORKERS['wild-worker.js']")
    }));
  }};
  const result=await build({entryPoints:['web/'+file],bundle:true,write:false,format:'iife',target:'es2022',plugins:[portableUrls]});
  return result.outputFiles[0].text;
}
const files=soundFiles();
for(const name of await readdir('web/mage/particles')){
  if(name.endsWith('.png'))files['mage/particles/'+name]=await url('web/mage/particles/'+name);
}
for(const file of await readdir('web/fauna/models')){
  const path='fauna/models/'+file;files[path]=await url('web/'+path);
}
for(let i=0;i<32;i++){const path='flora/woods/'+i+'.bin';files[path]=await url('web/'+path);}
for(const file of [...(await readdir('web/flora')).filter(n=>n.endsWith('.bin')).map(n=>'flora/'+n),'sky/moon.bin',...Array.from({length:13},(_,i)=>'sky/'+(2000+i*4)+'.bin'),
  ...bedFiles,'leviatham/valley.bin','rocks/scree.bin',
  'mage/maga.glb','anywater/lakes.bin','weather/gfs0.bin','weather/gfs1.bin','weather/gfs2.bin','grass/grass-atlas.png','maps/surface.png','maps/terrain.png','terrain/polar-etopo.bin','terrain/local.bin','terrain/global.bin',
  ...['chamonix','regions/aconcagua'].flatMap(dir=>['metadata.json','elevation.bin'].map(name=>'terrain/'+dir+'/'+name))
])files[file]=await url('web/'+file);
const workers={'sim-worker.js':await bundle('weather/sim-worker.js'),'grass-worker.js':await bundle('grass/grass-worker.js')};
workers['wild-worker.js']=await bundle('moth/wild-worker.js');
for(const name of ['procedural-worker.js','dem-decode-worker.js'])workers[name]=await bundle('terrain/'+name);
const assets={};
for(const file of ['approximateTerrainHeights.json',...(await readdir(cesium+'Assets/IAU2006_XYS')).map(name=>'IAU2006_XYS/'+name)])
  assets[file]=JSON.parse(await text(cesium+'Assets/'+file));
// Inline Cesium 1.127's worker bundle in each worker instead of a nested blob
// importScripts, which browsers reject on a local file with an opaque origin.
const engine=await text(cesium+'Cesium.js');
const portable=engine.replace(/importScripts\("\$\{\w+\(CESIUM_WORKERS\)\}"\);/,()=>'${CESIUM_WORKERS};');
if(engine===portable)throw Error('Revisar empaquetado de workers de Cesium');
const mothCode=await bundle('moth/viewer.js');
const mothPage=(await text('web/polilla.html')).replace('<script type="module" src="./moth/viewer.js"></script>',()=>'<script>'+mothCode+'</script>');
const setup=`
const staticJson=${JSON.stringify(assets)};
const fetchJson=Cesium.Resource.prototype.fetchJson;
Cesium.Resource.prototype.fetchJson=function(...args){
  const key=this.url.split('/Assets/')[1];
  if(Object.hasOwn(staticJson,key))return Promise.resolve(staticJson[key]);
  return fetchJson.apply(this,args);
};
window.HD_FILES=${JSON.stringify(files)};
window.HD_SEA=${JSON.stringify(seaPage)};
window.HD_WHALE=${JSON.stringify(whalePage)};
window.HD_MOTH=${JSON.stringify(mothPage)};
window.HD_MAGE=${JSON.stringify(magePage.replace(files["mage/maga.glb"].split(",")[1],"EMBED_MODEL"))}.replace("EMBED_MODEL",window.HD_FILES["mage/maga.glb"].split(",")[1]);
window.HD_LOGO=${JSON.stringify(await url(cesium+'Assets/Images/ion-credit.png'))};
window.HD_WORKERS={};
for(const [name,code] of Object.entries(${JSON.stringify(workers)})){
  HD_WORKERS[name]=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
}`;
const script=s=>'<script>'+s.replace(/<\\?\/script/gi,'<\\/script')+'</script>';
const style=css=>'<style>'+css+'</style>';
let dawn=await text('web/dawn.css');
for(const name of ['dawn.webp','materials.webp']){
  dawn=dawn.replaceAll('./'+name,'data:image/webp;base64,'+(await readFile('web/'+name)).toString('base64'));
}
const parts=[
  ['<link rel="stylesheet" href="dawn.css">',style(dawn)],
  ['<link rel="stylesheet" href="./cesium/Widgets/CesiumWidget/CesiumWidget.css">',style(await text(cesium+'Widgets/CesiumWidget/CesiumWidget.css'))],
  ['<link rel="stylesheet" href="style.css">',style(await text('web/style.css'))],
  ['<script src="./cesium/Cesium.js"></script>',script(portable)],
  ['<script type="module" src="./app.js"></script>',script(setup)+script(await bundle('app.js'))]
];
let html=(await text('web/index.html')).replace('./sonidos.html','./Hopping-Dungeon-Sonidos.html')+notice;
for(const [needle,replacement] of parts){
  if(!html.includes(needle))throw Error(needle);
  html=html.replace(needle,()=>replacement);
}
const license=await text('node_modules/cesium/LICENSE.md');
html+='\n<!-- CesiumJS 1.127.0, portable build with inline worker initialization\n'+license.replaceAll('--','- -')+'\n-->';
for(const path of ['web/grass/LICENSE.txt','web/anywater/LICENSE.txt','web/anywater/ultra-water.txt']){
  const notice=await text(path);
  html+='\n<!-- '+path+'\n'+notice.replaceAll('--','- -')+'\n-->';
}
await mkdir('outputs',{recursive:true});
await writeFile('outputs/Hopping-Dungeon-3D.html',html);
