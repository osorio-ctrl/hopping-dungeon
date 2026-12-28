import {build} from 'esbuild';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const result=await build({entryPoints:['web/leviatham/viewer.js'],bundle:true,write:false,format:'iife',target:'es2022'});
const css=await readFile('web/leviatham/viewer.css','utf8');
export const whalePage=(await readFile('web/leviatham.html','utf8'))
 .replace('<link rel="stylesheet" href="./leviatham/viewer.css">',()=>'<style>'+css+'</style>')
 .replace('<script type="module" src="./leviatham/viewer.js"></script>',()=>'<script>'+result.outputFiles[0].text+'</script>');
await mkdir('outputs',{recursive:true});
await writeFile('outputs/Leviatham.html',whalePage);
