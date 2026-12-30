import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const result=await build({entryPoints:['web/london/view.js'],bundle:true,format:'iife',write:false,charset:'utf8'});
const html=readFileSync('web/londres.html','utf8');
mkdirSync('../outputs',{recursive:true});
writeFileSync('../outputs/Londres-Leviathan.html',html.replace('<script type="module" src="./london/view.js"></script>',()=>'<script>'+result.outputFiles[0].text+'</script>'));
