import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {buildSync} from 'esbuild';
import {credits,soundFiles} from './audio-files.mjs';
const {outputFiles}=buildSync({entryPoints:['web/audio/audition.js'],bundle:true,write:false,format:'esm',minify:true});
const clips=Object.fromEntries(Object.entries(soundFiles()).map(([p,s])=>[p.split('/').pop().slice(0,-4),s]));
const script='window.hdSamples='+JSON.stringify(clips)+';window.hdCredits='+JSON.stringify(credits)+';'+outputFiles[0].text;
mkdirSync('outputs',{recursive:true});
write('outputs/Hopping-Dungeon-Sonidos.html',read('web/sonidos.html','utf8').replace('<script type="module" src="./audio/audition.js"></script>',()=>'<script type="module">'+script.replaceAll('</script','<\\/script')+'</script>'));
