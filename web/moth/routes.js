import {delta,distance,shift} from '../fauna/ecology.js';

// Local A* on a moving, metre-based grid. One yield per expansion, so a
// herd encountering a fjord never performs a map search in one frame.
function* search(origin,target,r,air,land,blocked){
  const stride=air?300:Math.max(100,r*.85);
  const start={x:0,y:0,p:origin,g:0,h:distance(origin,target),cost:0};
  const queue=[start],nodes=new Map([[0,start]]);
  const rank=(x,y)=>x+128*y;
  function sample(x,y){
    const key=rank(x,y);
    if(nodes.has(key))return nodes.get(key);
    const p=shift(origin,x*stride,y*stride),s=land(p);
    let valid=s&&Number.isFinite(s.h)&&!blocked?.(p);
    if(valid&&!air){
      valid=!s.wet&&s.h>1;
      for(const [dx,dy] of [[r,0],[-r,0],[0,r],[0,-r]]){
        if(!valid)break;
        const q=land(shift(p,dx,dy));
        valid=q&&!q.wet&&Math.abs(q.h-s.h)<r*.9;
      }
    }
    const n=valid?{p,x,y,z:s.top??s.h,h:distance(p,target),g:Infinity}:null;
    nodes.set(key,n);
    return n;
  }
  start.z=land(origin)?.h??0;
  let best=start;
  for(let i=0;i<72&&queue.length;i++){
    queue.sort((a,b)=>b.cost-a.cost);
    const cur=queue.pop();
    cur.done=true;
    if(cur.h<best.h)best=cur;
    if(cur.h<stride*.78||cur.g>stride*18)break;
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){
      if(!x&&!y)continue;
      const n=sample(cur.x+x,cur.y+y);
      if(!n||n.done)continue;
      if(x&&y&&(!sample(cur.x+x,cur.y)||!sample(cur.x,cur.y+y)))continue;
      const grade=Math.abs(n.z-cur.z);
      if(!air&&grade>stride*.93)continue;
      const g=cur.g+stride*Math.hypot(x,y)+grade*(air?.32:1.6);
      if(g>=n.g)continue;
      if(!Number.isFinite(n.g))queue.push(n);
      n.g=g;n.cost=g+1.24*n.h;n.parent=cur;
    }
    yield;
  }
  const path=[];
  while(best.parent){path.push(best.p);best=best.parent}
  return path.reverse();
}

export function plan(a,ctx,v,target,r){
  const air=!a.rabbit,goal={lon:target.lon,lat:target.lat};
  if(!v.goal||distance(v.goal,goal)>r*2||a.clock>=v.expiry||v.reason!==a.intent){
    v.reason=a.intent;v.goal=goal;v.expiry=a.clock+(air?11:17);
    v.path=[];
    v.search=search({lon:a.lon,lat:a.lat},goal,r,air,ctx.land,
      ctx.blocked?p=>ctx.blocked(a,p,r):null);
  }
}

export function followRoute(a,ctx,v,r){
  if(v.search&&(ctx.budget??1)>0){
    if(ctx.budget!=null)ctx.budget--;
    const next=v.search.next();
    if(next.done){
      v.path=next.value;v.search=null;
      if(!v.path.length&&distance(a,v.goal)>r*1.4){
        v.expiry=a.clock+2;
        v.unreachable=true;
      }
    }
  }
  if(!v.goal||a.avoid>0||a.leap)return;
  const near=a.rabbit?Math.max(32,r*.29):145;
  while(v.path.length&&distance(a,v.path[0])<near)v.path.shift();
  const d=delta(a,v.path[0]??v.goal);
  a.course=Math.atan2(d.dx,d.dy);
}
