import {CHUNK_SIZE as S} from './grassGrid.js';
import {touch,displace,relax} from '../flora/motion.js';

const {floor,min,max,round}=Math;
// Only build metre bins for patches that actually receive a contact.
function index(c){
  const bins=Array.from({length:S*S},()=>[]),a=c.roots;
  for(let i=0;i<a.length;i+=11){
    const x=floor(a[i])-c.i*S,y=floor(a[i+1])-c.j*S;
    bins[x+y*S]?.push(i);
  }
  return bins;
}
// Share the very same bins between footsteps and destructive contacts.
export function visitStems(c,x0,y0,x1,y1,visit){
  const bins=c.bins??=index(c),x=c.i*S,y=c.j*S;
  for(let v=max(0,y0-y);v<=min(S-1,y1-y);v++)
  for(let u=max(0,x0-x);u<=min(S-1,x1-x);u++)
  for(const k of bins[u+v*S])visit(k);
}
export function bendGrass(chunks,player,paths,dt){
  for(const p of paths){
    const r=p.r+.065,x=p.x+player.x,y=p.y+player.y;
    const x0=floor(min(x,x-p.dx)-r),x1=floor(max(x,x-p.dx)+r);
    const y0=floor(min(y,y-p.dy)-r),y1=floor(max(y,y-p.dy)+r);
    for(let j=floor(y0/S);j<=floor(y1/S);j++)for(let i=floor(x0/S);i<=floor(x1/S);i++){
      const c=chunks.get(i+'/'+j);
      if(!c?.roots||!c.draw||p.z>c.mid+c.bounds.radius+1+Math.abs(p.dz))continue;
      const a=c.roots;
      visitStems(c,x0,y0,x1,y1,k=>{
        if(a[k+4]<=0)return;
        const hit=touch(p,a[k]-player.x,a[k+1]-player.y,a[k+2],a[k+4],.065);
        if(hit)displace(c.stems??=new Map(),k,hit);
      });
    }
  }
  let count=0;
  for(const c of chunks.values())if(c.stems?.size){
    for(const [k,s] of c.stems){
      if(!relax(s,dt,29)||!c.roots[k+4])c.stems.delete(k);
      // Momentum can carry a blade beyond its loaded angle on release.
      // Saturate at a full bend before quantising so signed bytes never wrap.
      const scale=127/max(1,Math.hypot(s.x,s.y));
      const x=round(scale*s.x),y=round(scale*s.y);
      if(s.bx!==x||s.by!==y||!c.stems.has(k))c.tiltDirty=true;
      s.bx=x;s.by=y;
    }
    count+=c.stems.size;
  }
  return count;
}

// Two signed bytes per visible stem. No new draws and no repacking geometry
// while the camera is still. Rebuild slot mapping on a visibility change.
export function uploadTilts(c){
  if(!c.tiltDirty)return;
  const n=c.draw.instanceCount;
  if(!n)return;
  const data=c.tilts??=new Int8Array(c.roots.length/11*2);
  data.fill(0,0,n*2);
  if(c.stems)for(const [k,s] of c.stems){
    const i=c.slots[k/11]*2;
    if(i>=0){data[i]=s.bx;data[i+1]=s.by}
  }
  c.tiltBuffer.copyFromArrayView(data.subarray(0,n*2));
  c.tiltDirty=false;
}
