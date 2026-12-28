// Append test-only Terrarium tiles to a standalone build, leaving the shared packs untouched.
import fs from 'node:fs';
const input=process.argv[2],label=process.argv[3];
const base=process.argv.includes('--tides')?'outputs/tides/':process.argv.includes('--stripes')?'outputs/stripes/':process.argv.includes('--seams')?'outputs/seam/':'outputs/coast/',dir=base+'tiles/';
if(!input||!label||!label.match(/^[a-zA-Z0-9_-]+$/))throw Error('Use node tests/coast-fixtures.mjs input.html label');
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.png')).sort();
const data=[fs.readFileSync('web/terrain/local.bin')];
for(const name of files){
 const h=Buffer.alloc(9),[z,x,y]=name.slice(0,-4).split('-').map(Number),bytes=fs.readFileSync(dir+name);
 h[0]=z;h.writeUInt16LE(x,1);h.writeUInt16LE(y,3);h.writeUInt32LE(bytes.length,5);
 data.push(h,bytes);
}
const html=fs.readFileSync(input,'utf8'),key='"terrain/local.bin":"data:application/octet-stream;base64,',pos=html.indexOf(key)+key.length;
if(pos<key.length)throw Error('input');
fs.writeFileSync(base+label+'.html',html.slice(0,pos)+Buffer.concat(data).toString('base64')+html.slice(html.indexOf('"',pos)));
console.log(files.length,'Terrarium fixtures');
