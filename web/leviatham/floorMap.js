import {X,Z,dirs,N,neighbour,H} from './homes.js';

// The directory reads the navigation plan, including newly opened shortcuts.
export function floorMap(button,canvas){
 const ctx=canvas.getContext('2d'),colors=['#375575','#574a67','#265961','#684e48','#485a51'];
 let open=false,last='';
 button.onclick=()=>{
   open=!open;button.setAttribute('aria-expanded',String(open));last='';
   canvas.hidden=!open;
 };
 return (homes,room,q,damage)=>{
   button.disabled=!room;
   canvas.hidden=!open||!room;
   if(canvas.hidden)return;
   const {p,i,j}=room,stamp=[p.id,j,Math.round(q.x*5),Math.round(q.z*5),Math.round(q.travel*12),damage.version].join('/');
   if(stamp===last)return;
   last=stamp;
   const plan=homes.plan(p,j),tiles=[...plan.cells.keys()],here=plan.cells.get(i)?.room;
   const xs=tiles.map(X),zs=tiles.map(Z),x0=Math.min(...xs),z0=Math.min(...zs);
   const w=Math.max(...xs)-x0+5,h=Math.max(...zs)-z0+5;
   const s=Math.min(408/w,304/h,15),r=2.5*s,ox=224-s*(x0+w/2-2.5),oz=205-s*(z0+h/2-2.5);
   ctx.clearRect(0,0,448,416);
   ctx.fillStyle='#ffefd2';ctx.font='bold 23px system-ui';
   ctx.fillText((here?.name||'Planta')+'  ·  P'+(j+1),18,33);
   ctx.fillStyle='#94d5d9';ctx.font='bold 20px system-ui';ctx.fillText('N ↑',392,32);
   for(const [a,f] of plan.cells){
     const x=ox+X(a)*s,y=oz+Z(a)*s;
     ctx.fillStyle=f.room===here?'#388578':colors[f.room.cells[0]%colors.length];
     ctx.fillRect(x-r,y-r,2*r+.5,2*r+.5);
     if(p.stair&&[0,1,-1].includes((a-p.stair.i)/p.stair.d)){
       ctx.fillStyle='#ffd182';
       for(let n=-1;n<=1;n++)ctx.fillRect(x-r*.68,y+r*(n*.53-.13),r*1.36,r*.26);
     }else if(f.kind!=='aisle'){
       ctx.save();ctx.translate(x,y);ctx.rotate(dirs.indexOf(f.d)*Math.PI/2);
       ctx.fillStyle='#ffffff52';ctx.fillRect(.44*r,-.61*r,.38*r,1.22*r);ctx.restore();
     }
   }
   for(const [a,f] of plan.cells)for(const d of dirs){
     const b=neighbour(a,d),outer=!plan.cells.has(b),wall=outer?2:plan.wall(a,b);
     if(!wall)continue;
     const u=Math.abs(d)===1?Math.sign(d):0,v=Math.abs(d)===N?Math.sign(d):0;
     const x=X(a)+u*2.5,z=Z(a)+v*2.5,exit=outer&&f.entrance&&d===p.dir;
     const gap=wall===1||exit||damage.clear(x,p.base+j*H+.18,z,p.base+j*H+3.65);
     ctx.save();ctx.translate(ox+x*s,oz+z*s);ctx.rotate(u?0:Math.PI/2);
     ctx.fillStyle=outer?'#c0e0df':'#101e30';
     const l=gap?r*.48:r;
     ctx.fillRect(-1.35,-r,2.7,l);ctx.fillRect(-1.35,r-l,2.7,l);
     if(exit){ctx.fillStyle='#72ffbb';ctx.fillRect(-3,-r*.55,6,1.1*r)}
     ctx.restore();
   }
   ctx.save();ctx.translate(ox+q.x*s,oz+q.z*s);ctx.rotate(q.travel||0);
   ctx.fillStyle='white';ctx.strokeStyle='#102635';ctx.lineWidth=2;ctx.beginPath();
   ctx.moveTo(0,-14);ctx.lineTo(10,10);ctx.lineTo(0,6);ctx.lineTo(-10,10);
   ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
   ctx.fillStyle='#72ffbb';ctx.fillText('▰ Entrada',18,398);
   ctx.fillStyle='#ffd182';ctx.fillText('≡ Escaleras',151,398);
   ctx.fillStyle='#ffffffbb';ctx.fillText('▪ Muebles',307,398);
 };
}
