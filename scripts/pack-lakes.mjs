// Natural Earth 1:10m lakes, public domain. Pass the unzipped polygon .shp.
// Store closed rings with delta-coded coordinates in hundred-thousandths of a degree.
import {readFile,writeFile} from 'node:fs/promises';
const shp=await readFile(process.argv[2]);
if(shp.readInt32LE(32)!==5)throw Error('Expected polygons');
const packed=[];
function put(n){
  let k=(n<<1)^(n>>31);
  while(k>=128){packed.push(128|(k&127));k>>>=7;}
  packed.push(k);
}
for(let p=100;p<shp.length;){
  const end=p+8+shp.readInt32BE(p+4)*2;
  if(shp.readInt32LE(p+8)!==5)throw Error('Bad polygon');
  const parts=shp.readInt32LE(p+44),points=shp.readInt32LE(p+48);
  put(parts);
  let offset=p+52+4*parts;
  for(let j=0;j<parts;j++){
    const first=shp.readInt32LE(p+52+j*4);
    const last=j+1===parts?points:shp.readInt32LE(p+56+j*4);
    put(last-first);
    let x=0,y=0;
    for(let i=first;i<last;i++,offset+=16){
      const a=Math.round(shp.readDoubleLE(offset)*1e5),b=Math.round(shp.readDoubleLE(offset+8)*1e5);
      put(a-x);put(b-y);x=a;y=b;
    }
  }
  if(offset!==end)throw Error('Unexpected record length');
  p=end;
}
await writeFile('web/anywater/lakes.bin',Uint8Array.from(packed));
