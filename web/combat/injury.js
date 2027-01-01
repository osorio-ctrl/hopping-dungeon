import {drop,creatureLoot} from '../items/yields.js';
import {wildlifeGrid} from './volume.js';
import {point,offset} from '../magic/coordinates.js';
import {species,worldScale} from '../fauna/species.js';

// Scene bindings stay out of the IndexedDB ecology record.
const frames=new WeakMap(),fallback=new Map(),woundGrids=new WeakMap();
// Saved wounds and damage from unstreamed actors use the same lattice, but
// the detailed mesh may not occupy all cells of the coarse proxy.
function reconcile(a,g){
  const w=a.wound;
  if(!w?.queue||woundGrids.get(w)===g)return;
  woundGrids.set(w,g);
  let dirty=false;
  for(const id of w.holes)if(!g.cells.has(id)||w.heart&&id===g.heart.id){
    w.holes.delete(id);dirty=true;
  }
  if(dirty)w.queue=w.queue.filter(id=>w.holes.has(id));
  if(w.heart)checkExposure(w,g);
  refresh(a,g);
}
export function bindBody(actor,grid,anchor,scale,transform,emit){
  const frame={grid,anchor,scale,transform,emit};
  reconcile(actor,grid);
  frames.set(actor,frame);
  return frame;
}
export function bodyFrame(a){
  const frame=frames.get(a);
  if(frame){
    // A culled actor still moves while its previous pose is out of view.
    if(a.kind&&Number.isFinite(a.lon)&&!(frame.renderedUntil>performance.now())){
      const [x,y]=offset(frame.anchor,a);
      if(Math.abs(x)+Math.abs(y)>.25*frame.scale){
        frame.anchor.lon=a.lon;frame.anchor.lat=a.lat;
        // On the dorsal chart a.z is horizontal, never altitude.
        if(!a.dorsal)frame.anchor.z=(a.z??frame.anchor.z)+(a.alt||0)-frame.grid.heart.z*frame.scale;
      }
    }
    return frame;
  }
  const s=species[a.kind];
  if(!s)return;
  if(!fallback.has(s.id))fallback.set(s.id,wildlifeGrid(s));
  const grid=fallback.get(s.id),scale=a.size??s.size*worldScale;
  const h=a.heading||0,c=Math.cos(h),t=Math.sin(h);
  const z=(a.z||0)+(a.alt||0)-(a.mode||a.alt<0?scale*grid.heart.z:0);
  return {grid,scale,anchor:{lon:a.lon,lat:a.lat,z},transform:p=>[(p.x*c+p.y*t)*scale,(p.y*c-p.x*t)*scale,p.z*scale]};
}
export function worldCell(frame,cell){
  const [x,y,z]=frame.transform(cell);
  return {...point(frame.anchor,x,y),z:frame.anchor.z+z};
}
export const mobility=a=>a.dead?0:a.wound?.speed??1;
export const hasArm=(a,side)=>!a.dead&&!a.wound?.lost['arm'+side];
export const canCast=a=>hasArm(a,'R')||hasArm(a,'L');
function missingParts(w,g){
  const removed={};
  for(const id of w.holes){
    const part=g.cells.get(id)?.part;
    removed[part]=(removed[part]||0)+1;
  }
  return removed;
}
export function refresh(a,g,removed=missingParts(a.wound,g)){
  const w=a.wound;
  const fraction=part=>(removed[part]||0)/(g.counts[part]||1);
  for(const part of ['armL','armR','legL','legR'])w.lost[part]=fraction(part)>=.55;
  const drag=fraction('tail')*.69+fraction('fin')*.51+fraction('legs')*.42+
    (fraction('legL')+fraction('legR'))*.43+(fraction('armL')+fraction('armR'))*.045;
  a.hp=w.heart?Math.max(.01,1-w.holes.size/g.cells.size):0;
  w.speed=Math.max(.08,1-drag-(1-a.hp)*.35);
  w.version++;
}
// Sweep in east/north/up metres. Test occupied voxels in their animated pose.
// A hole lets the next shot travel farther, including on a twisted tail.
export function contact(a,q,radius=Infinity,travel=[0,0,0],cache){
  if(a.dead||!Number.isFinite(q.lon+q.lat+q.z))return;
  const frame=bodyFrame(a);
  if(!frame)return;
  const {anchor,transform,grid,scale}=frame,[dx,dy]=offset(anchor,q);
  const dz=q.z-anchor.z,[u,v,w]=travel,len2=u*u+v*v+w*w;
  const reach=radius+grid.step*scale*.84;
  let best=Infinity,cell,time;
  let groups;
  if(!Number.isFinite(dx+dy+dz+len2))return;
  const h=Math.max(.4,grid.step*scale*2);
  if(cache&&!len2&&reach>=0&&reach/h<32){
    let bins=cache.get(a);
    if(!bins){
      bins=new Map();cache.set(a,bins);
      for(const c of grid.cells.values()){
        const p=transform(c);
        const key=Math.floor(p[0]/h)+4096*Math.floor(p[1]/h);
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push({c,p});
      }
    }
    const local=[];
    for(let j=Math.floor((dy-reach)/h);j<=Math.floor((dy+reach)/h);j++)
      for(let i=Math.floor((dx-reach)/h);i<=Math.floor((dx+reach)/h);i++){
        const bin=bins.get(i+4096*j);
        if(bin)local.push(bin);
      }
    groups=local;
  }
  for(const cells of groups??[grid.cells.values()])for(const item of cells){
    const c=groups?item.c:item;
    if(a.wound?.holes.has(c.id))continue;
    const p=groups?item.p:transform(c);
    const x=p[0]-dx+u,y=p[1]-dy+v,z=p[2]-dz+w;
    const dot=x*u+y*v+z*w;
    const t=len2?Math.max(0,Math.min(1,dot/len2)):0;
    const d=(x-t*u)**2+(y-t*v)**2+(z-t*w)**2;
    if(d>reach*reach)continue;
    const entry=len2?Math.max(0,(dot-Math.sqrt(len2*Math.max(0,reach*reach-(x*x+y*y+z*z-dot*dot/len2))))/len2):0;
    const score=entry*len2+d*.0001+(len2?Math.max(0,dot)*.000001:0);
    if(score<best){best=score;cell=c;time=entry}
  }
  if(cell)return {cell,time,frame};
}
export function damage(a,hit,power=1,impulse=[0,0,0]){
  if(!hit||a.dead||!(power>0))return false;
  if(a.mealGuard)power*=Math.max(.42,1-a.mealGuard);
  if(a.mealStatus?.id===11)power*=1+a.mealStatus.n*.62;
  const {frame,cell}=hit,{grid:g,emit,scale}=frame;
  if(a.wound)reconcile(a,g);
  const w=a.wound??={holes:new Set(),queue:[],lost:{},heart:true,version:0};
  if(!w.heart)return false;
  woundGrids.set(w,g);
  if(species[a.kind]?.body==='fungus')w.fungus=true;
  const step=g.step,heart=g.heart;
  const radius=Math.min(5.2,1.05+power*3.2);
  const dist=c=>((c.x-cell.x)**2+(c.y-cell.y)**2+(c.z-cell.z)**2)/(step*step);
  const candidates=[],removed=missingParts(w,g);
  // Protect the heart until a previous hit has opened its immediate casing.
  const exposed=w.exposed;
  const drop=c=>{
    if(w.holes.has(c.id))return;
    w.holes.add(c.id);w.queue.push(c.id);
    removed[c.part]=(removed[c.part]||0)+1;
    if(c===heart){w.heart=false;return}
    if((c.x-heart.x)**2+(c.y-heart.y)**2+(c.z-heart.z)**2<step*step*2.1)w.exposed=true;
    candidates.push(c);
  };
  const limb=g.counts.chest&&(cell.part.startsWith('arm')||cell.part.startsWith('leg'));
  const cut=c=>{
    if(!c||limb&&cell.part!==c.part||c===heart&&!exposed||dist(c)>radius*radius)return;
    drop(c);
  };
  // Iterate only the impact neighbourhood on large bodies. Clamp each
  // axis separately so that a strike at the edge never wraps to another row.
  const n=Math.floor(radius),{width,depth}=g,plane=width*depth;
  if((2*n+1)**3<g.cells.size){
    const x=cell.id%width,y=Math.floor(cell.id/width)%depth,z=Math.floor(cell.id/plane);
    for(let k=Math.max(0,z-n);k<=Math.min(31,z+n);k++)
    for(let j=Math.max(0,y-n);j<=Math.min(depth-1,y+n);j++)
    for(let i=Math.max(0,x-n);i<=Math.min(width-1,x+n);i++)cut(g.cells.get(k*plane+j*width+i));
  }else for(const c of g.cells.values())cut(c);
  if(g.counts.chest)for(const part of ['armL','armR','legL','legR']){
    if(!w.lost[part]&&removed[part]>=g.counts[part]*.55)
      for(const c of g.cells.values())if(c.part===part)drop(c);
  }
  if(w.heart&&candidates.some(c=>c.bone)){
    const q=worldCell(frame,cell);
    if(a.dorsal){const [x,y]=offset({lon:0,lat:0},q);drop({x,y,z:q.z},'bone',1,'skeleton')}
    else drop(q,'bone',1,'skeleton');
  }
  if(!w.heart){
    if(g.leviathan)creatureLoot(a,null,worldCell(frame,cell));
    if(!w.fungus)emit?.(worldCell(frame,heart),step*scale*1.65,0xff2348,impulse,true);
    // Only detach occupied cells. Keep the corpse intact outside the
    // impact except for the limited secondary fracture budget.
    if(candidates.length<92){
      const stride=Math.max(7,Math.floor(g.cells.size/(92-candidates.length)));
      let i=0;
      for(const c of g.cells.values()){
        if(i++%stride===0)drop(c);
        if(candidates.length>=92)break;
      }
    }
  }
  const count=Math.min(candidates.length,w.heart?42:92);
  if(emit)for(let i=0;i<count;i++){
    const c=candidates[Math.floor(i*candidates.length/count)];
    emit(worldCell(frame,c),step*scale,c.color,impulse,false);
  }
  if(w.heart){
    const distance=id=>{
      const p=g.cells.get(id);
      return p.coreDistance??=(p.x-heart.x)**2+(p.y-heart.y)**2+(p.z-heart.z)**2;
    };
    w.queue.sort((a,b)=>distance(b)-distance(a));
  }
  w.peak=Math.max(w.peak||0,w.queue.length);
  w.delay=3;w.credit=0;w.rebuilding=false;
  refresh(a,g,removed);
  return !w.heart;
}
// Exposed walls are part of the moving model, independent of flying debris.
// Cache by wound revision. No scan of intact actors or complete meshes.
const linings=new WeakMap();
export function lining(grid,w){
 const old=linings.get(w);
 if(old?.version===w.version&&old.grid===grid)return old.cells;
 const cells=[],seen=new Set();
 const step=grid.step;
 for(const id of w.holes){
   const c=grid.cells.get(id);
   if(!c)continue;
   for(const stride of [1,grid.width,grid.width*grid.depth])for(const sign of [-1,1]){
     const key=id+stride*sign;
     if(seen.has(key)||w.holes.has(key))continue;
     const b=grid.cells.get(key);
     if(!b||b===grid.heart||Math.abs(c.x-b.x)+Math.abs(c.y-b.y)+Math.abs(c.z-b.z)>step*1.01)continue;
     seen.add(key);cells.push(b);
   }
 }
 linings.set(w,{grid,version:w.version,cells});
 return cells;
}
// The same IDs move from absent to growing to solid. Position is resolved
// from the current skeleton on every frame, including while swimming.
export function reconstruct(frame,w,draw){
  if(!w?.heart||!w.rebuilding||w.delay>0)return;
  const span=w.rate*.24;
  for(let i=w.queue.length-1;i>=0;i--){
    const t=1+(w.credit-(w.queue.length-i))/span;
    if(t<=0)break;
    const cell=frame.grid.cells.get(w.queue[i]);
    if(cell)draw(cell,t*t*(3-2*t));
  }
}
export function mend(a,dt){
  const w=a.wound;
  if(!w?.heart||a.dead||dt<=0)return;
  if(w.delay>0){const wait=Math.min(w.delay,dt);w.delay-=wait;dt-=wait}
  if(dt<=0)return;
  const f=bodyFrame(a);
  if(!f)return;
  w.rate=Math.max(8,Math.min(f.grid.cells.size*.046,w.peak*.65),w.peak*.15);
  if(!w.rebuilding){w.credit=1-w.rate*.24;w.rebuilding=true}
  w.credit+=dt*w.rate;
  if(w.credit<1)return;
  while(w.credit>=1&&w.queue.length){
    w.holes.delete(w.queue.pop());w.credit--;
  }
  if(!w.queue.length){delete a.wound;a.hp=1;return}
  checkExposure(w,f.grid);
  refresh(a,f.grid);
}
function checkExposure(w,g){
  const h=g.heart;
  w.exposed=false;
  for(const id of w.holes){
    const p=g.cells.get(id);
    if(p&&(p.x-h.x)**2+(p.y-h.y)**2+(p.z-h.z)**2<g.step**2*2.1){w.exposed=true;break}
  }
}
