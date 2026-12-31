import {veins} from './geology.js';
import {ores} from './models.js';
import {closest} from '../combat/carve.js';

export function mineralize(net,history){
 const deposits=veins(net);
 net.deposits=deposits;
 for(const node of deposits){
   const {c,id,key,x,y,z,dx,dy}=node;
   if(history.remaining(id)===0)continue;
   c.ore=node;
   const blocks=node.blocks=[],material=10+ores.indexOf(key);
   for(let i=-1;i<=1;i++){
     const u=x+dy*i*.3,v=y+dx*i*.3;
     const h=i===0?.68:.26+.28*net.rand(c.i+i,c.j,547);
     blocks.push([u,v,z-.03+h/2,.29,.29,h+.09,material],
       [u,v,z+h+.085,.18,.18,.14,material]);
     if(!i)blocks.push([u-.22*dx,v-.22*dy,z+.12,.25,.25,.36,material]);
   }
 }
}
export function extract(net,x,y,z,r,history){
 const c=net.sample(x,y),node=c?.ore;
 if(!node||!closest(node.blocks,[x,y,z],r))return;
 history.cut(node.id,1);delete c.ore;
 node.mined=true;
 return node;
}
