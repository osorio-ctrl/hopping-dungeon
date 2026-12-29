import {reefNames} from '../web/fauna/soft.js';
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {marine} from '../web/fauna/marine.js';
const html=await readFile('web/mar.html','utf8');
const css=await readFile('web/fauna/gallery.css','utf8');
const bundle=await build({entryPoints:['web/fauna/gallery.js'],bundle:true,write:false,format:'iife',target:'es2022'});
const files={};
for(const path of ['mage/maga.glb',...Object.keys({...marine,...reefNames}).map(id=>'fauna/models/'+id+'.bin')]){
 files[path]='data:application/octet-stream;base64,'+(await readFile('web/'+path)).toString('base64');
}
export const seaPage=html.replace('<link rel="stylesheet" href="./fauna/gallery.css">',()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="./fauna/gallery.js"></script>',()=>'<script>window.HD_FILES=SEA_ASSETS;'+bundle.outputFiles[0].text+'</script>');
await mkdir('outputs',{recursive:true});
await writeFile('outputs/Fauna-marina.html',seaPage.replace('SEA_ASSETS',()=>JSON.stringify(files)));
