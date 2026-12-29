import {errantGlb} from '../web/mage/errant.js';
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';

const model=Buffer.from(errantGlb(await readFile('web/mage/maga.glb')));
const html=await readFile('web/maga.html','utf8');
const css=await readFile('web/mage/viewer.css','utf8');
const result=await build({entryPoints:['web/mage/viewer.js'],bundle:true,write:false,format:'iife',target:'es2022'});
export const magePage=html
  .replace('<link rel="stylesheet" href="./mage/viewer.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./mage/viewer.js"></script>',()=>'<script>window.HD_ERRANT=true;window.HD_FILES={"mage/errante.glb":"data:model/gltf-binary;base64,'+model.toString('base64')+'"};'+result.outputFiles[0].text+'</script>');
await mkdir('outputs',{recursive:true});
await writeFile('outputs/Hopping-Dungeon-Errante.html',magePage);
