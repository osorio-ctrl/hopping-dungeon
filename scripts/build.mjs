import {cp,rm,mkdir,readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const site='outputs/site';
await mkdir(site,{recursive:true});
// Incremental builds must also retire assets removed from the game.
for(const file of ['book','effects','elements','interior','menu','patterns','system','walls','writing','wizard/symbols','wizard/trace']){
  await rm(site+'/magic/'+file+'.js',{force:true});
}
await cp('web',site,{
  recursive:true,
  filter:path=>!path.endsWith('.test.mjs')&&!path.endsWith('.md')&&!/[\\/]tiles$/.test(path)
});
// Keep shader code and its Cesium uniform providers on the same revision.
// The import map also covers relative imports in nested ES modules. Leave
// the paths intact so import.meta.url still resolves local game assets.
const modules=(await readdir('web',{recursive:true})).filter(p=>p.endsWith('.js')).sort();
const imports={};
for(const file of modules){
  const key='./'+file.replaceAll('\\','/');
  const hash=createHash('sha256').update(await readFile(site+'/'+file)).digest('hex').slice(0,16);
  imports[key]=key+'?v='+hash;
}
let html=await readFile(site+'/index.html','utf8');
// Keep the live HUD and the styles it was built against in sync.
for(const file of ['style.css','dawn.css']){
  const hash=createHash('sha256').update(await readFile(site+'/'+file)).digest('hex').slice(0,16);
  html=html.replace('href="'+file+'"','href="'+file+'?v='+hash+'"');
}
const entry='<script type="module" src="./app.js"></script>';
if(!html.includes(entry))throw Error('Missing game entry point');
await writeFile(site+'/index.html',html.replace(entry,
  '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
  '<script type="module" src="'+imports['./app.js']+'"></script>'));
// The bestiary is a separate document and cannot inherit the globe's import map.
const character=await readFile(site+'/maga.html','utf8');
const characterEntry='<script type="module" src="./mage/viewer.js"></script>';
if(!character.includes(characterEntry))throw Error('Missing character entry point');
await writeFile(site+'/maga.html',character.replace(characterEntry,
  '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
  '<script type="module" src="'+imports['./mage/viewer.js']+'"></script>'));
const gallery=await readFile(site+'/mar.html','utf8');
const viewer='<script type="module" src="./fauna/gallery.js"></script>';
if(!gallery.includes(viewer))throw Error('Missing bestiary entry point');
await writeFile(site+'/mar.html',gallery.replace(viewer,
  '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
  '<script type="module" src="'+imports['./fauna/gallery.js']+'"></script>'));
// Leviathan's own page loads independently from the globe too.
const whale=await readFile(site+'/leviatham.html','utf8');
const whaleEntry='<script type="module" src="./leviatham/viewer.js"></script>';
if(!whale.includes(whaleEntry))throw Error('Missing Leviathan entry point');
await writeFile(site+'/leviatham.html',whale.replace(whaleEntry,
  '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
  '<script type="module" src="'+imports['./leviatham/viewer.js']+'"></script>'));
const citizens=await readFile(site+'/ciudadanos.html','utf8');
const citizenEntry='<script type="module" src="./citizens/viewer.js"></script>';
if(!citizens.includes(citizenEntry))throw Error('Missing citizens entry point');
await writeFile(site+'/ciudadanos.html',citizens.replace(citizenEntry,
  '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
  '<script type="module" src="'+imports['./citizens/viewer.js']+'"></script>'));
// The prey viewer is opened as its own document from the boss picker.
const prey=await readFile(site+'/polilla.html','utf8');
const preyEntry='<script type="module" src="./moth/viewer.js"></script>';
if(!prey.includes(preyEntry))throw Error('Missing prey entry point');
await writeFile(site+'/polilla.html',prey.replace(preyEntry,
  '<script type="importmap">'+JSON.stringify({imports})+'</script>\n'+
  '<script type="module" src="'+imports['./moth/viewer.js']+'"></script>'));
await cp('node_modules/cesium/Build/Cesium',site+'/cesium',{recursive:true});
await cp('node_modules/cesium/LICENSE.md',site+'/cesium/LICENSE.md');
