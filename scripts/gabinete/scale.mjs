import fs from 'node:fs';import zlib from 'node:zlib';
let url=new URL('../../web/mage/',import.meta.url),s=fs.readFileSync(new URL('errant.js',url),'utf8').replaceAll("from './","from '"+url.href);
s=s.replace('function finish(){','function finish(){for(const v of cells.values()){let {i,j,k,color}=v;globalThis.ref.push([i*step,j*step,k*step,step,tones[color]])}');
globalThis.ref=[];const m=await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'))
m.errantGlb(fs.readFileSync(new URL('maga.glb',url)))
fs.writeFileSync('ref.js','const REF="'+zlib.gzipSync(JSON.stringify(ref)).toString('base64')+'";')
console.log(ref.length)
