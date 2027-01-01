import {gameStore} from '../saves.js';
import {offset,point} from '../magic/coordinates.js';
import {moveStone,shove,stoneBody} from '../rocks/dynamics.js';
import {weaponRenderer} from '../mage/weapons.js';
import {receive} from './yields.js';
import {describe,model,labels} from './models.js';
const zero={lon:0,lat:0};
const slot='hd.materials.v1';
const limit=64;
export function stock(){
 try{return JSON.parse(gameStore().getItem(slot)||'{}')||{}}catch{return {}}
}
function save(bag){
 try{gameStore().setItem(slot,JSON.stringify(bag));return true}catch{return false}
}
// Both purchases and cooking commit to the same per-save inventory.
export function trade(cook=false){return debit(cook,!cook)}
// The actual displayed item is handed over instead of a batch of provisions.
export function buyItem(){return debit(false,false)}
function debit(cook,grantProvisions){
 const bag=stock(),key=cook&&bag.provisions?'provisions':'coin';
 if(!Number.isSafeInteger(bag[key])||bag[key]<1)return false;
 if(!--bag[key])delete bag[key];
 if(grantProvisions)bag.provisions=(bag.provisions||0)+1;
 return save(bag);
}
function position(q){return q.x==null?q:{...point(zero,q.x,q.y),z:q.z}}
export function pickups(random=Math.random){
 const items=[],locks=new Map();
 let time=0;
 function add(q,id,n=1,source,manual=false){
   const p=position(q);
   if(!Number.isFinite(p.lon+p.lat+p.z)||!Number.isSafeInteger(n)||n<=0||!Object.hasOwn(labels,id.split(':')[0]))return false;
   // A swept blade may cut dozens of adjacent faces of one plant per tick.
   if(source!=null){
     const key=id+'/'+source;
     if(locks.get(key)>time)return false;
     locks.set(key,time+.45);
   }
   const deck=q.x!=null;
   if(!manual){
     const same=items.find(a=>a.id===id&&a.deck===deck&&!a.manual&&Math.abs(a.z-p.z)<.9&&Math.hypot(...offset(a,p))<.85);
     if(same){same.n+=n;return true}
   }
   if(items.length>=limit)return false;
   const count=manual?Math.min(n,12,limit-items.length):1;
   for(let i=0;i<count;i++){
     const angle=random()*Math.PI*2;
     const b=stoneBody(p,.21,angle,p.z+.09);
     Object.assign(b,{id,n:Math.floor((n+i)/count),age:0,born:time,deck,manual,roll:0,yaw:angle});
     shove(b,Math.cos(angle)*1.25,Math.sin(angle)*1.25,1.6+random()*1.9);
     items.push(b);
   }
   return true;
 }
 function tick(dt,origin,floor,onCollect){
   const player=position(origin),deck=origin.x!=null;
   time+=dt;
   for(const [k,t] of locks)if(time>=t)locks.delete(k);
   const take=[];
   for(let i=items.length-1;i>=0;i--){
     const a=items[i];
     if(!a.manual&&time-a.born>120&&(a.deck!==deck||Math.hypot(...offset(player,a))>140)){
       items.splice(i,1);continue;
     }
     if(a.deck!==deck)continue;
     const [x,y]=offset(player,a),d=Math.hypot(x,y);
     if(d>140)continue;
     a.age+=dt;
     if(a.manual&&!a.released){
       a.owner??={lon:player.lon,lat:player.lat};
       a.released=Math.hypot(...offset(a.owner,player))>.65;
     }
     if((!a.manual||a.released)&&a.age>(a.manual?1.35:.83)&&d<1.6&&Math.abs(a.z-player.z-.6)<1.55){
       take.push(a);continue;
     }
     if(a.sleep>.45&&a.check>time)continue;
     a.check=time+.55;
     const bed=p=>floor(p,a);
     // Estimate a downhill force with opposed probes, including voxel lips.
     if(a.grounded&&a.slopeAt!==time&&(a.slopeAt??0)<=time){
       a.slopeAt=time+.12;
       for(const [u,v] of [[.24,0],[0,.24]]){
         const rise=bed(point(a,-u,-v))-bed(point(a,u,v));
         if(Number.isFinite(rise)&&Math.abs(rise)>.055){
           const k=Math.sign(rise)*Math.min(6,Math.abs(rise)*14);
           shove(a,k*u,k*v);
         }
       }
     }
     const angle=a.angle;
     moveStone(a,dt,bed,player);
     a.roll+=a.angle-angle;
     if(!a.grounded)a.roll+=dt*1.7;
     else if(Math.hypot(a.u,a.v)<.18)a.roll*=Math.exp(-dt*13);
   }
   if(take.length){
     const bag=stock();
     for(const {id,n} of take)bag[id]=(Number.isSafeInteger(bag[id])?bag[id]:0)+n;
     if(save(bag)){
       for(const a of take)items.splice(items.indexOf(a),1);
       onCollect?.(take);
     }
   }
 }
 function discard(id,one,q){
   const bag=stock(),n=bag[id];
   if(!Number.isSafeInteger(n)||n<1)return false;
   const before=items.length;
   if(!add(q,id,one?1:n,null,true))return false;
   bag[id]=one?n-1:0;
   if(!save(bag)){items.length=before;return false}
   return true;
 }
 return {items,add,discard,tick};
}

export function drops(C,scene,state,ground,field,boss,lakeAt,toast){
 const pool=pickups(),view=weaponRenderer(C,scene,limit*36*40,155);
 receive(pool.add);
 function discard(id,one){
   const d=state.deck,angle=state.bearing??state.heading;
   if(state.map||state.free||state.dead||state.scout)return false;
   const x=1.95*Math.sin(angle),y=1.95*Math.cos(angle);
   const q=d?{x:d.x+x,y:-d.z+y,z:d.y+1}:{...point(state,x,y),z:state.walkZ+(state.body.lift||0)+1};
   return pool.discard(id,one,q);
 }
 function floor(p,b){
   if(b.deck){
     const [x,y]=offset(zero,p);
     const v=state.deck?.v7;
     if(v){
       const h=v.sample(x,-y,b.z).height;
       return Number.isFinite(h)?h:state.deck.y;
     }
     return boss.streets?.chart?.groundAt(x,-y)?.height;
   }
   const room=field.caves?.locate(p,b.z+.1);
   if(room)return room.height;
   const h=ground(p.lon,p.lat);
   if(h<.2||lakeAt(p.lon,p.lat))return (h<.2?0:h)-scene.waterDepth(p,h>=.2);
   return h;
 }
 function draw(dt,frame,origin){
   const mesh=view.mesh;
   mesh.clear();
   if(!pool.items.length||!origin)return;
   view.setFrame(frame);
   if(dt>0)pool.tick(Math.min(dt,.06),origin,floor,items=>{
     const {id,n}=items[0];
     toast('+'+n+' '+describe(id).name+(items.length>1?'  ·  +'+(items.length-1)+' más':''));
   });
   const player=position(origin);
   for(const a of pool.items){
     if(a.deck!==(origin.x!=null))continue;
     const [dx,dy]=offset(player,a),dz=a.z-player.z;
     if(dx*dx+dy*dy+dz*dz>115**2)continue;
     const c=Math.cos(a.yaw),s=Math.sin(a.yaw),u=Math.cos(a.roll),v=Math.sin(a.roll);
     const unit=.051;
     const pos=(x,y,z)=>{
       const t=y*u-(z-4)*v;
       return [dx+(x*c-t*s)*unit,dy+(x*s+t*c)*unit,dz+.045+(4+y*v+(z-4)*u)*unit];
     };
     const flat=[s,-c,0];
     for(const [x,y,z,w,d,h,col] of model(a.id))
       mesh.segment(pos(x,y,z-h/2),pos(x,y,z+h/2),w*unit,d*unit,col,flat);
   }
 }
 return {draw,discard,items:pool.items,add:pool.add};
}
