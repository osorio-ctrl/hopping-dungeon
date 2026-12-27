// Produce a portable build for browsers that cannot serve local ES modules.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const read=name=>readFile('web/'+name,'utf8');
let html=await read('index.html');
const images=await Promise.all(['surface','terrain'].map(async name=>{
  const file=await readFile('web/maps/'+name+'.png');
  return 'data:image/png;base64,'+file.toString('base64');
}));
const shader=(await read('render.js')).replace('export function renderer','function renderer');
const strip=code=>code.replace(/^import .*;$/gm,'').replace(/^export /gm,'');
const world=strip(await read('world.js'));
const field=strip(await read('field.js'));
const app=strip(await read('app.js'))
 .replace("fetch('./maps/'+name+'.png')","fetch(bundled[name])");
if(app.includes('import {renderer}')||!app.includes('fetch(bundled[name])'))throw Error('El visor cambió. Revisa las rutas del empaquetador.');
const embedded='const bundled='+JSON.stringify({surface:images[0],terrain:images[1]})+';';
const css=await read('style.css');
html=html.replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="./app.js"></script>',()=>'<script type="module">'+embedded+'\n'+shader+'\n'+world+'\n'+field+'\n'+app+'</script>');
if(!html.includes(embedded))throw Error('No se pudo incrustar el visor');
await mkdir('outputs',{recursive:true});
await writeFile('outputs/Hopping-Dungeon.html',html);
