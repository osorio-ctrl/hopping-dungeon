// Find a pedestrian approach across the atlas surface. No new spans:
// require a real supporting floor and avoid occupied building footprints.
import {Trial} from './sim.js';
const {hypot,abs,round,min}=Math;
export function walkup(a,b,sample,nearby,step=3,budget=24000){
 const end=[round((b[0]-a[0])/step),round((b[2]-a[2])/step)];
 if(!end[0]&&!end[1])return abs(a[1]-b[1])<3?[a,b]:undefined;
 const heap=[],cost=new Map(),key=(i,j)=>i*65536+j;
 function push(n){
  let i=heap.length;
  heap.push(n);
  while(i>0){const p=(i-1)>>1;if(heap[p].rank<=n.rank)break;heap[i]=heap[p];i=p}
  heap[i]=n;
 }
 function pop(){
  const n=heap[0],tail=heap.pop();if(!heap.length)return n;
  let i=0;
  while(2*i+1<heap.length){
   let c=2*i+1;if(c+1<heap.length&&heap[c+1].rank<heap[c].rank)c++;
   if(heap[c].rank>=tail.rank)break;
   heap[i]=heap[c];i=c;
  }
  heap[i]=tail;return n
 }
 push({p:a,i:0,j:0,d:0,rank:0});cost.set(0,0);
 const cache=new Map();
 while(heap.length&&cost.size<budget){
  const n=pop();if(cost.get(key(n.i,n.j))!==n.d)continue;
  if(n.i===end[0]&&n.j===end[1]){
   const path=[];for(let t=n;t;t=t.prev)path.push(t.p);
   return path.reverse()
  }
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const i=n.i+di,j=n.j+dj,k=key(i,j),flat=hypot(di,dj)*step;
   if(cost.get(k)<=n.d+flat)continue;
   if(!cache.has(k)){
    const x=a[0]+i*step,z=a[2]+j*step,
     d=hypot(x-a[0],z-a[2]),rem=hypot(x-b[0],z-b[2]),
     y=sample(x,z,a[1]+(b[1]-a[1])*d/(d+rem));
    const valid=Number.isFinite(y)&&!nearby(x,z).some(p=>abs(p.floor-y)<6&&Trial.inside(x,z,p.foot));
    cache.set(k,i===end[0]&&j===end[1]?b:valid?[x,y,z]:null)
   }
   const p=cache.get(k);if(!p)continue;
   const delta=abs(p[1]-n.p[1]);if(delta>flat*1.1)continue;
   const d=n.d+flat+delta*2;
   if(cost.get(k)<=d)continue;
   cost.set(k,d);
   push({i,j,p,d,rank:d+1.15*hypot(p[0]-b[0],p[2]-b[2]),prev:n})
  }
 }
}

