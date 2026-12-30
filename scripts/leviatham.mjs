import {soundFiles,notice} from './audio-files.mjs';
import {catalog} from '../web/fauna/species.js';
import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const charts=soundFiles(true);
for(const animal of catalog.filter(s=>!s.procedural)){
 const path='fauna/models/'+animal.id+'.bin';
 charts[path]='data:application/octet-stream;base64,'+(await readFile('web/'+path)).toString('base64');
}
for(const path of ['leviatham/valley.bin','terrain/regions/aconcagua/metadata.json','terrain/regions/aconcagua/elevation.bin']){
 charts[path]='data:application/octet-stream;base64,'+(await readFile('web/'+path)).toString('base64');
}
const result=await build({entryPoints:['web/leviatham/viewer.js'],bundle:true,write:false,format:'iife',target:'es2022'});
const css=await readFile('web/leviatham/viewer.css','utf8');
export const whalePage=(await readFile('web/leviatham.html','utf8'))
 .replace('<link rel="stylesheet" href="./leviatham/viewer.css">',()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="./leviatham/viewer.js"></script>',()=>'<script>window.HD_FILES='+JSON.stringify(charts)+';'+result.outputFiles[0].text+'</script>')+notice;
await mkdir('outputs',{recursive:true});
await writeFile('outputs/Leviatham.html',whalePage);
