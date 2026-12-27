// Rebuild the two global textures from the original GeoTIFFs, north up.
import {execFileSync} from 'node:child_process';
import {readFile, writeFile, mkdir, rm, mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import sharp from 'sharp';
import {PNG} from 'pngjs';

const [dem, photo] = process.argv.slice(2);
if (!dem || !photo) throw Error('npm run atlas -- ETOPO.tif BlueMarble.tif');
const hydro = 'scripts/hydro-global.png';
const width=3600, height=1800, count=width*height;
const output='web/maps';
await mkdir(output,{recursive:true});
async function digest(file) {
  const hash=createHash('sha256');
  for await (const bytes of createReadStream(file)) hash.update(bytes);
  return hash.digest('hex');
}
const sources = {etopo:await digest(dem), blueMarble:await digest(photo), naturalEarth:await digest(hydro)};
const scratch=await mkdtemp(join(tmpdir(),'hopping-'));
let values;
try {
  // One pixel per 6×6 source samples. A signed mean preserves the ocean floor.
  const file=join(scratch,'world.bin');
  execFileSync('gdal_translate',['-q','-of','ENVI','-ot','Int16','-r','average',
    '-outsize',String(width),String(height),dem,file]);
  const raw=await readFile(file);
  if(raw.length!==count*2) throw Error('DEM incompleto');
  const little=(await readFile(join(scratch,'world.hdr'),'utf8')).match(/byte order\s*=\s*(\d)/i)?.[1]==='0';
  values=new Int16Array(count);
  for(let i=0;i<count;i++) values[i]=little?raw.readInt16LE(i*2):raw.readInt16BE(i*2);
} finally {await rm(scratch,{recursive:true,force:true});}
const scale=(file,kernel)=>sharp(file).resize(width,height,{fit:'fill',kernel}).removeAlpha().raw().toBuffer();
const rgb=await scale(photo,'lanczos3'), water=await scale(hydro,'nearest');
const palette=[
  '112657 123571 124483 165a99 1876a7 2299b2 43bebf 8cddd2', // water
  '113946 12514d 176654 23815a 339761 58ae60 80c86d a3d77c', // forest
  '245253 316d56 488655 68a353 8cba57 aec95f cfdc84 e5e6a2', // grass
  '854959 a65c50 c47950 dc9557 ecb76a f4ce82 ffde9a fff0b4', // sand
  '4d405d 66536a 85676a a88274 c49d78 dcb78a eaca9d f6e0b7', // highlands
  '51577a 687ba1 829dbb 97bcd0 b5d5e0 d3eced e8f6f2 fffdf0', // ice
  '455553 5d7150 819052 a7a952 c2b85d d9c970 e9d890 f4eab2'  // savanna
].map(row=>row.split(' ').map(hex=>parseInt(hex,16)));
const surface=Buffer.alloc(count*3);
const heights=Buffer.alloc(count*3);
const totals=Array(palette.length).fill(0);
const at=(x,y)=>values[Math.min(height-1,Math.max(0,y))*width+(x+width)%width];
let min=Infinity,max=-Infinity;
for(let y=0;y<height;y++) for(let x=0;x<width;x++){
  const i=y*width+x, p=i*3, h=values[i], latitude=Math.abs(90-(y+.5)/10);
  if(h < -11500 || h>9000) throw Error('Cota fuera del rango en '+i);
  min=Math.min(min,h); max=Math.max(max,h);
  const r=rgb[p],g=rgb[p+1],b=rgb[p+2];
  const ice=latitude>65 && (y>height/2||h>900) || r>142 && b>r*.87 && g>143;
  const sea=water[p]>127, lake=water[p+1]>127, river=water[p+2]>240;
  const ocean=sea && !(latitude>64 && y>height/2 && h>80);
  let id, shade;
  if(ocean || lake || (river && !ice && h<1700)){
    id=0;
    shade=!ocean?5:h>-45?7:h>-130?6:h>-400?5:h>-1250?4:h>-2900?3:h>-4600?2:h>-5700?1:0;
  } else {
    id=ice || h>5400 ? 5 : h>2900 || (h>1400 && r>g && r<145) ? 4 :
      r>g*1.06 && r>118 ? 3 : g>r*1.11 && g<95 ? 1 : r>=g*.97 ? 6 : 2;
    const slope=at(x-1,y)+at(x,y-1)-at(x+1,y)-at(x,y+1);
    const light=Math.max(-3,Math.min(3,-slope/170));
    const brightness=id===5?4.9:id===1?2.7+(g-55)/27:id===3?3.7+(r-176)/39:3.4+(g-95)/49;
    shade=Math.round(brightness+light);
  }
  const color=palette[id][Math.min(7,Math.max(0,shade))];
  surface.writeUIntBE(color,p,3);
  heights.writeUInt16BE(h+32768,p);
  heights[p+2]=id;
  totals[id]++;
}
const save=async(name,data)=>{
  const file=output+'/'+name+'.png';
  await writeFile(file,PNG.sync.write({width,height,data},{colorType:2,inputColorType:2,inputHasAlpha:false}));
  return digest(file);
};
const manifest={width,height,bbox:[-180,-90,180,90],min,max,count,totals,sources,
  surface:await save('surface',surface),terrain:await save('terrain',heights)};
await writeFile(output+'/atlas.json',JSON.stringify(manifest,null,2)+'\n');
console.log(manifest);
