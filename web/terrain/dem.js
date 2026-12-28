import {localDEM,baseGrid} from './local.js';
import {decodeDEM} from './dem-decode-client.js';
import {mergePolar} from './polar-terrain.js';
export const SIZE=65, MAX_Z=13, MAX_LITHIC_Z=18;
const LIMIT=96, cache=new Map(), active=new Map();let running=0;const queue=[];
export const diagnostics={requests:0,hits:0,local:0,fallback:0,errors:0,sourceZoom:0,tiles:0};
function schedule(fn){return new Promise((resolve,reject)=>{queue.push({fn,resolve,reject});pump()})}
function pump(){while(running<6&&queue.length){const t=queue.shift();running++;Promise.resolve().then(t.fn).then(t.resolve,t.reject).finally(()=>{running--;pump()})}}
export function terrarium(r,g,b){return r*256+g+b/256-32768}
export function mercator(lon,lat,z){const n=256*2**z,phi=Math.max(-85.05112878,Math.min(85.05112878,lat))*Math.PI/180;return [((lon+180)/360*n-.5+n)%n,Math.max(0,Math.min(n-1,(1-Math.asinh(Math.tan(phi))/Math.PI)/2*n-.5))]}
// Keep the terrain queue responsive on captive networks and slow connections.
// A failed server must not delay every new patch when the device says "online".
let failures=0,retryAt=0;
async function download(key){
  if(Date.now()<retryAt)throw Error('DEM temporarily unavailable');
  diagnostics.requests++;
  try{
    const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+key+'.png';
    const res=await fetch(url,{signal:AbortSignal.timeout(3500),mode:'cors',cache:'force-cache'});
    if(!res.ok)throw Error('DEM HTTP '+res.status);
    const blob=await res.blob();
    failures=retryAt=0;
    return blob;
  }catch(error){
    if(++failures>=3)retryAt=Date.now()+15000;
    throw error;
  }
}
// East Cape, NZ. These intermediate Terrarium rasters contain displaced
// positive heights offshore. Every sample of all 192 z11 children was
// checked by scripts/verify-ocean.mjs. Correct BEFORE filtering across seams.
export const oceanTiles=new Set([
  '8/255/156','8/255/157','8/255/158','9/510/313','9/510/314','9/510/315',
  '10/1020/627','10/1020/628'
]);
export function checkOcean(key,heights){
  if(oceanTiles.has(key))for(let i=0;i<heights.length;i++)if(heights[i]>0)heights[i]=0;
  return heights;
}
async function pixels(z,x,y){
 const key=[z,x,y].join('/');
 if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);diagnostics.hits++;return v}
 if(active.has(key))return active.get(key);
 const packed=localDEM(key);
 if(!packed&&(globalThis.navigator?.onLine===false||globalThis.HD_OFFLINE||Date.now()<retryAt))
   throw Error('offline');
 const run=async()=>{
   if(packed)diagnostics.local++;
   const blob=packed?new Blob([packed],{type:'image/png'}):await download(key);
   const heights=checkOcean(key,await decodeDEM(blob));
   cache.set(key,heights);
   while(cache.size>LIMIT)cache.delete(cache.keys().next().value);
   diagnostics.tiles=cache.size;
   return heights;
 };
 const job=packed?run():schedule(run);
 active.set(key,job);
 try{return await job}
 catch(e){diagnostics.errors++;throw e}
 finally{active.delete(key)}
}
export function bbox(z,x,y){const span=180/2**z;return [-180+x*span,90-(y+1)*span,-180+(x+1)*span,90-y*span]}
export function tileAt(lon,lat,z){const span=180/2**z;return [Math.max(0,Math.min(2**(z+1)-1,Math.floor((lon+180)/span))),Math.max(0,Math.min(2**z-1,Math.floor((90-lat)/span)))]}
// A geographic Cesium tile spans 180 / 2^level degrees. At source
// zoom level-1 its width is 64 Terrarium pixels, matching 64 mesh segments.
export function sourceZoomForLevel(level) {
  return Math.max(0, Math.min(12, level - 1));
}

// Integrate a small symmetric footprint when decimating. The footprint is
// computed from the vertex position and mesh spacing, including at tile edges.
export function filterTaps(spacing) {
  if (spacing <= 1.25) return [[0, 1]];
  const offset = Math.min(8, spacing * 0.4);
  return [[-offset, 0.25], [0, 0.5], [offset, 0.25]];
}

export async function readGrid(bounds, z, side=SIZE, getPixels=pixels, cubic=false) {
  const [w,s,e,n]=bounds,worldPixels=256*2**z;
  const dx=(e-w)/(side-1),dy=(n-s)/(side-1);
  const horizontal=filterTaps(dx*worldPixels/360);
  const rows=[],columns=[],keys=new Map();
  const wrap=x=>((x%worldPixels)+worldPixels)%worldPixels;
  const limit=y=>Math.max(0,Math.min(worldPixels-1,y));

  // Mercator is separable. Project and prepare the taps once per axis instead
  // of allocating four source references per tap at every output vertex.
  function taps(position,filter,bound){
    const list=[];
    function pair(i,f,weight){
      const a=bound(i),b=bound(i+1);
      list.push({tile0:a>>8,tile1:b>>8,p0:a&255,p1:b&255,f,weight});
    }
    for(const [offset,weight] of filter){
      const coordinate=position+offset,first=Math.floor(coordinate),t=coordinate-first;
      if(!cubic){pair(first,t,weight);continue;}
      // Cubic B-spline in source pixels. Two linear taps per axis yield
      // continuous derivatives even across Terrarium PNG boundaries.
      const q=1-t,a=q**3/6,b=2/3-t*t+.5*t**3,c=2/3-q*q+.5*q**3,d=t**3/6;
      pair(first-1,b/(a+b),weight*(a+b));
      pair(first+1,d/(c+d),weight*(c+d));
    }
    return list;
  }
  const xTiles=new Set(),yTiles=new Set();
  for(let i=0;i<side;i++){
    const [x]=mercator(w+dx*i,0,z);
    const col=taps(x,horizontal,wrap);
    for(const {tile0,tile1} of col){xTiles.add(tile0);xTiles.add(tile1)}
    columns.push(col);
  }
  for(let j=0;j<side;j++){
    const lat=n-dy*j,[,y]=mercator(0,lat,z);
    const phi=Math.min(85.05112878,Math.abs(lat))*Math.PI/180;
    const row=taps(y,filterTaps(dy*worldPixels/(360*Math.cos(phi))),limit);
    for(const {tile0,tile1} of row){yTiles.add(tile0);yTiles.add(tile1)}
    rows.push(row);
  }
  if(xTiles.size*yTiles.size>48)throw Error('Ventana DEM demasiado grande');
  const stride=2**z;
  await Promise.all([...yTiles].flatMap(y=>[...xTiles].map(async x=>{
    keys.set(y*stride+x,await getPixels(z,x,y));
  })));
  const grid=new Float32Array(side*side);
  for(let j=0;j<side;j++){
    // Resolve source rows once per output row, not once per sample.
    const bands=rows[j].map(y=>({y,upper:new Map(),lower:new Map()}));
    for(const {y,upper,lower} of bands)for(const x of xTiles){
      upper.set(x,keys.get(y.tile0*stride+x).subarray(y.p0*256,(y.p0+1)*256));
      lower.set(x,keys.get(y.tile1*stride+x).subarray(y.p1*256,(y.p1+1)*256));
    }
    for(let i=0;i<side;i++){
      let height=0;
      for(const {y,upper,lower} of bands)for(const x of columns[i]){
        const a=upper.get(x.tile0)[x.p0],b=upper.get(x.tile1)[x.p1];
        const c=lower.get(x.tile0)[x.p0],d=lower.get(x.tile1)[x.p1];
        height+=x.weight*y.weight*((a*(1-x.f)+b*x.f)*(1-y.f)+(c*(1-x.f)+d*x.f)*y.f);
      }
      grid[j*side+i]=height;
    }
  }
  return grid;
}

// The coastline mask depends on the original elevation, even on a cliff.
export function blendGuide(raw,smooth){
  for(let i=0;i<raw.length;i++){
    const t=Math.max(0,Math.min(1,(raw[i]-20)/100));
    raw[i]+=(smooth[i]-raw[i])*t*t*(3-2*t);
  }
}

export async function measuredGrid(z,x,y,{inspection=false,model=false,base=null,smoothGuide=false,border=false}={}) {
  const tile=bbox(z,x,y),d=(tile[2]-tile[0])/(SIZE-1);
  const bounds=border?tile.map((p,i)=>p+(i<2?-d:d)):tile;
  const width=border?SIZE+2:SIZE;
  const sourceZoom=inspection?Math.min(14,z+1):sourceZoomForLevel(z);
  // Use the same padded sampling grid for the signed ETOPO fallback.
  const padded=model&&z>=8;
  const b=padded?bounds.map((p,i)=>p+(i<2?-d:d)):bounds;
  const side=padded?width+2:width;
  const fullyPolar=b[1]>=85||b[3]<=-85;
  let raw=null;
  if(!fullyPolar){
    try{
      raw=await readGrid(b,sourceZoom,side);
      if(smoothGuide&&padded&&z>=13&&raw.some(h=>h>20)){
        // Keep the ordinary footprint if the wider stencil lacks a neighbour.
        const smooth=await readGrid(b,sourceZoom,side,pixels,true).catch(()=>null);
        if(smooth)blendGuide(raw,smooth);
      }
    }
    catch(e){
      if(!base)throw e;
      diagnostics.fallback++;
      raw=baseGrid(base,b,side);
    }
  }
  const samples=await mergePolar(b,side,raw);
  const values=padded?Float32Array.from({length:width*width},(_,i)=>
    samples[(Math.floor(i/width)+1)*side+(i%width)+1]):samples;
  diagnostics.sourceZoom=sourceZoom;
  return {values,bounds,side:width,halo:padded?samples:null,sourceZoom,requestedZoom:sourceZoom};
}

export function globeGrid(grid,bathy=false) {
  return bathy ? grid.values : Float32Array.from(grid.values, height=>Math.max(0,height));
}
export function modeledHeight(h,lon,lat,amp){if(!amp||h<=0)return h;const phi=lat*Math.PI/180,theta=lon*Math.PI/180,R=6371000,x=R*Math.cos(phi)*Math.cos(theta),y=R*Math.sin(phi),z=R*Math.cos(phi)*Math.sin(theta);const wave=f=>Math.sin(x/f+Math.sin(y/f*.73))*Math.cos(z/f+Math.sin(x/f*.53));const mask=Math.min(1,h/100),roughness=.25+.75*Math.min(1,h/1800);return Math.max(0,h+amp*mask*roughness*(.7*wave(2200)+.22*wave(310)+.08*wave(63)))}
export function renderGrid(grid,{detail=0,bathy=false}={}){const [w,s,e,n]=grid.bounds;return Float32Array.from(grid.values,(v,k)=>{const h=modeledHeight(v,w+(e-w)*(k%SIZE)/(SIZE-1),n-(n-s)*Math.floor(k/SIZE)/(SIZE-1),detail);return bathy?h:Math.max(0,h)})}
export function stats(values){let min=Infinity,max=-Infinity,sum=0,n=0;for(const v of values){if(!Number.isFinite(v))throw Error('DEM contains non-finite values');min=Math.min(min,v);max=Math.max(max,v);sum+=v;n++}return {min,max,range:max-min,mean:sum/n,count:n}}
