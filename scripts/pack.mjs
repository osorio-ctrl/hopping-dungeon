import {readFile,writeFile} from 'node:fs/promises';
const dir='web/terrain/tiles';
const globalPack=process.argv.includes('--global');
const names=JSON.parse(await readFile(dir+(globalPack?'/global.json':'/manifest.json')));
const data=[];
for(const key of names){
  const bytes=await readFile(dir+'/'+key.replaceAll('/','-')+'.png');
  const header=Buffer.alloc(9);
  const [z,x,y]=key.split('/').map(Number);
  header[0]=z;header.writeUInt16LE(x,1);header.writeUInt16LE(y,3);header.writeUInt32LE(bytes.length,5);
  data.push(header,bytes);
}
await writeFile(globalPack?'web/terrain/global.bin':'web/terrain/local.bin',Buffer.concat(data));
