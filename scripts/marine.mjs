import {soundFiles,notice} from './audio-files.mjs';
import {catalog} from '../web/fauna/species.js';
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const html=await readFile('web/mar.html','utf8');
const css=await readFile('web/fauna/gallery.css','utf8');
const bundle=await build({entryPoints:['web/fauna/gallery.js'],bundle:true,write:false,format:'iife',target:'es2022'});
const files=soundFiles(true);
for(const path of ['mage/maga.glb',...catalog.filter(s=>!s.procedural).map(({id})=>'fauna/models/'+id+'.bin')]){
 files[path]='data:application/octet-stream;base64,'+(await readFile('web/'+path)).toString('base64');
}
export const seaPage=html.replace('<link rel="stylesheet" href="./fauna/gallery.css">',()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="./fauna/gallery.js"></script>',()=>'<script>window.HD_FILES=SEA_ASSETS;'+bundle.outputFiles[0].text+'</script>')+notice;
await mkdir('outputs',{recursive:true});
await writeFile('outputs/Fauna-marina.html',seaPage.replace('SEA_ASSETS',()=>JSON.stringify(files)));
