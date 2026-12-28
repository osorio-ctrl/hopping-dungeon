// Read SpaceTime's SPC1 catalogue and NASA LROC + LOLA map, without modifying either.
// node scripts/pack-sky.mjs ../spacetime/app/src/main/assets
import {inflateSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
const source=name=>readFileSync(process.argv[2]+'/'+name);
const input=source('catalog.bin');
if(input.toString('ascii',0,4)!=='SPC1')throw Error('Expected SpaceTime SPC1');
const raw=inflateSync(input.subarray(8));
let p=0;
const segments=Array.from({length:15},()=>{
  const start=raw.readDoubleLE(p),step=raw.readDoubleLE(p+8);
  const count=raw.readUInt32LE(p+16),order=raw.readUInt32LE(p+20),stride=(order||2)*24;
  p+=24;
  const bytes=raw.subarray(p,p+count*stride);
  p+=bytes.length;
  return {start,step,count,order,stride,bytes};
});
const bodies=Array.from({length:14},()=>{
  const length=raw[p++],name=raw.toString('utf8',p,p+length);
  p+=length;
  const radius=raw.readDoubleLE(p),mass=raw.readDoubleLE(p+8);
  p+=16;
  return {name,radius,mass};
});
writeFileSync('web/sky/catalog.js','// SpaceTime native/catalog.cpp · radii in AU, masses in kg\nexport const catalog='+JSON.stringify(bodies,null,2)+';\n');
// Pack separately so visiting one date only downloads ~450 kB of ephemerides.
for(let year=2000;year<=2048;year+=4){
  const day=y=>(Date.UTC(y,0)-Date.UTC(2026,0))/86400000;
  const out=[];
  for(const {start,step,count,order,stride,bytes} of segments){
    const lo=Math.max(0,Math.floor((day(year)-start-2)/step));
    const end=Math.min(count,Math.ceil((day(year+4)-start+2)/step)+2);
    const header=Buffer.alloc(24);
    header.writeDoubleLE(start+lo*step);header.writeDoubleLE(step,8);
    header.writeUInt32LE(end-lo,16);header.writeUInt32LE(order,20);
    out.push(header,bytes.subarray(lo*stride,end*stride));
  }
  writeFileSync('web/sky/'+year+'.bin',Buffer.concat(out));
}
// Keep topography in alpha, avoiding browser premultiplication.
const moon=source('moon.rgba'),out=Buffer.alloc(512*256*4);
if(moon.length!==2048*1024*4)throw Error('Expected RGBA8 LROC/LOLA');
for(let i=0;i<out.length;i++){
  const x=(i>>2)%512,y=i>>11;
  let sum=0;
  for(let j=0;j<16;j++)sum+=moon[((y*4+(j>>2))*2048+x*4+(j%4))*4+(i%4)];
  out[i]=Math.round(sum/16);
}
writeFileSync('web/sky/moon.bin',out);
