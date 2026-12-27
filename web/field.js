import {TILE,wrapX,limitY,fromDegrees,toDegrees,sample,seed} from './world.js';

const palette=[
 ['#136ca6','#1c84b6','#26a8ca','#8ae0eb'],
 ['#337e53','#47974d','#72b749','#add960'],
 ['#71af43','#8dc650','#a7d557','#deec79'],
 ['#c58548','#e8ad5b','#f3c878','#ffe395'],
 ['#785769','#986f66','#bf8f70','#edbe88'],
 ['#7eabc9','#a4cde2','#d4ecf6','#fbfff8'],
 ['#9b9945','#bdb74c','#dacf64','#ffec91']
];
const cloak=[
 '        kk       ',
 '       kvvk      ',
 '      kvvlvkk    ',
 '     kvvllvvvk   ',
 '    kvllvvvkk    ',
 '    kllllvvk     ',
 '   klllwwllvk    ',
 '  krrrryyrrrvk   ',
 ' klllvvvvvvvvvk  ',
 'kvvvvvvvvvvvvvvk ',
 ' kkkddddddddkkk  ',
 '   kddyddyddk    ',
 '   kddwddwddk    ',
 ' rrkddddddddk    ',
 'rykrrrrryrrrk    ',
 ' kkklllyylvvk    ',
 '   klvllllvvk    ',
 '  kvvvvllvvvvk   ',
 '  kkkkkyykkkkk   ',
 '    kbbkkbbk     ',
 '    kkk  kkk     '
];
const colors={k:'#221b36',d:'#312545',v:'#50379a',l:'#926af0',w:'#fbf9de',r:'#ed523e',y:'#ffd464',b:'#ab654a'};
function block(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
function shade(c,x,y,w){block(c,x-w+2,y-2,w*2-4,5,'#14223748');block(c,x-w,y-1,w*2,3,'#14223740');}

function tree(c,x,y,cold,dry){
  shade(c,x,y,10);
  block(c,x-3,y-11,6,12,'#453146');
  block(c,x-2,y-10,3,10,'#976342');
  block(c,x-2,y-6,1,4,'#e1a859');
  const p=cold?['#284b65','#43778a','#8fc5c9','#ecfafc']:dry?
    ['#5a4939','#987739','#dcab46','#ffe680']:['#143f43','#1a6053','#2c9460','#78c34b'];
  const clusters=[[0,-14,11],[-5,-18,7],[6,-18,6],[0,-23,8],[-2,-27,5]];
  for(const [dx,dy,r] of clusters){
    const left=x+dx-r,top=y+dy-4;
    block(c,left+2,top-2,2*r-4,13,p[0]);
    block(c,left,top,2*r,9,p[0]);
    block(c,left+1,top,2*r-2,7,p[1]);
    block(c,left+2,top-1,2*r-5,6,p[2]);
    block(c,left+2,top,3,3,p[3]);
    block(c,left+4,top-1,3,2,p[3]);
    block(c,left+r,top+5,3,2,p[2]);
  }
}
function stone(c,x,y,ice){
  shade(c,x,y,7);
  const s=ice?['#365270','#6397b9','#d1f5ff']:['#493c50','#827181','#cec2ae'];
  block(c,x-5,y-6,10,7,s[0]);block(c,x-3,y-8,6,3,s[0]);
  block(c,x-4,y-5,7,5,s[1]);block(c,x-2,y-7,4,5,s[1]);
  block(c,x-3,y-6,4,2,s[2]);block(c,x-4,y-4,2,2,s[2]);
}
function cactus(c,x,y){
  shade(c,x,y,6);
  for(const [dx,dy,w,h] of [[-3,-17,6,17],[-7,-12,5,8],[1,-14,6,7]]){
    block(c,x+dx,y+dy,w,h,'#334c42');
    block(c,x+dx+1,y+dy+1,w-2,h-2,'#529854');
    block(c,x+dx+1,y+dy+1,1,h-3,'#9dd86f');
  }
  block(c,x-2,y-19,4,3,'#e94c61');
}
function hero(c,x,y,t,moving,sailing,side){
  shade(c,x,y,9);
  const jump=moving?Math.round(Math.abs(Math.sin(t/112))*4):0;
  const bob=Math.round(Math.sin(t/360));
  if(sailing){
    block(c,x-13,y+1,26,2,'#a7ffef');block(c,x-9,y+3,18,2,'#58c8d7');
    block(c,x-11,y-4,22,5,'#462843');block(c,x-8,y,16,3,'#462843');
    block(c,x-10,y-4,20,3,'#e5a24a');block(c,x-8,y-1,16,2,'#a4603d');
  }
  const bottom=y-(sailing?4+bob:jump);
  cloak.forEach((row,j)=>{
    for(let i=0;i<row.length;i++){
      const col=colors[row[i]];
      if(col)block(c,x+side*(i-8),bottom+j-20+(j<14?bob:0),1,1,col);
    }
  });
}
function gem(c,x,y,t){
  shade(c,x,y,5);
  y+=Math.round(Math.sin(t/260)*2)-8;
  for(let i=-5;i<=5;i++){
    const w=Math.floor((5-Math.abs(i))*.85);
    block(c,x-w,y+i,2*w+1,1,'#4e3046');
    if(w>0)block(c,x-w+1,y+i,w*2-1,1,i<0?'#fff493':'#ff9c38');
    if(w>1)block(c,x-1,y+i,1,1,'#fffce1');
  }
  if(Math.sin(t/260)>0){block(c,x+5,y-6,3,1,'#fff');block(c,x+6,y-7,1,3,'#fff');}
}
function texture(id,variant){
  const tile=document.createElement('canvas');
  tile.width=tile.height=TILE;
  const c=tile.getContext('2d'),p=palette[id];
  block(c,0,0,16,16,p[1]);
  for(let i=0;i<15;i++){
    const x=Math.floor(seed(i,variant,4)*16),y=Math.floor(seed(i,variant,5)*16);
    block(c,x,y,1+i%4,1+(i%2),i%3?p[2]:p[0]);
    if(i%5===0)block(c,x+1,y-1,1,2,p[3]);
  }
  if(id===1||id===2||id===6){
    block(c,5,10,5,1,p[0]);block(c,6,8,1,2,p[0]);block(c,8,7,1,3,p[0]);
    if(variant===4){block(c,7,6,2,2,'#fff4d5');block(c,6,7,1,1,'#ff9a48');}
  }
  return tile;
}
export function createField(canvas,data){
  const c=canvas.getContext('2d',{alpha:false});
  // Blend the last few pixels of neighbouring ground materials, retaining the
  // coastline of the geographic cell and the same seams across the dateline.
  const tiles=palette.map((_,id)=>Array.from({length:10},(_,i)=>texture(id,i)));
  const keys=new Set(),found=new Set();
  let pos,side=1,target=null,active=false,pointer=null;
  const get=(x,y)=>sample(data,x,y).id;
  const heading=()=>toDegrees(pos.x,pos.y);
  const stop=()=>{keys.clear();target=null;pointer=null;};
  const key=e=>e.key.toLowerCase();
  window.addEventListener('keydown',e=>{
    if(!active||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog').open)return;
    if(['w','s','a','d','arrowup','arrowleft','arrowright','arrowdown','shift'].includes(key(e))){
      e.preventDefault();keys.add(key(e));target=null;
    }
  });
  window.addEventListener('keyup',e=>keys.delete(key(e)));
  window.addEventListener('blur',stop);
  function aim(e){
    const dx=(e.clientX/innerWidth-.5)*canvas.width/TILE,dy=(e.clientY/innerHeight-.5)*canvas.height/TILE;
    target={x:pos.x+dx,y:pos.y+dy};
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointer=e.pointerId;aim(e);};
  canvas.onpointermove=e=>{if(e.pointerId===pointer)aim(e);};
  canvas.onpointerup=e=>{if(e.pointerId===pointer)pointer=null;};
  canvas.onpointercancel=stop;
  function tick(t,dt){
    const scale=Math.max(2,Math.round(Math.min(innerWidth,innerHeight)/210));
    const w=Math.ceil(innerWidth/scale),h=Math.ceil(innerHeight/scale);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;c.imageSmoothingEnabled=false;}
    const press=(a,b)=>Number(keys.has(a)||keys.has(b));
    let dx=press('d','arrowright')-press('a','arrowleft');
    let dy=press('s','arrowdown')-press('w','arrowup');
    if(target){dx=target.x-pos.x;dy=target.y-pos.y;}
    const dist=Math.hypot(dx,dy),speed=(keys.has('shift')?10:5)*dt;
    if(dist>.01){
      const step=Math.min(dist,speed)/dist;
      pos.x+=dx*step;pos.y=limitY(pos.y+dy*step);
      if(Math.abs(dx)>.01)side=dx<0?-1:1;
    }
    if(target&&(dist<speed||pos.y===0||pos.y>=7199.99999))target=null;
    const px=Math.round(w/2),py=Math.round(h/2);
    const ox=px-Math.round(pos.x*TILE),oy=py-Math.round(pos.y*TILE);
    const sprites=[],here=get(pos.x,pos.y);
    for(let y=Math.floor(-oy/TILE)-1;y<=(h-oy+40)/TILE;y++){
      for(let x=Math.floor(-ox/TILE)-1;x<=(w-ox+16)/TILE;x++){
        const u=x*TILE+ox,v=y*TILE+oy,id=get(x,y),k=seed(x,y,1);
        const a=u+8,b=v+8;
        if(id===0){
          const left=get(x-1,y),right=get(x+1,y),top=get(x,y-1),bottom=get(x,y+1);
          const shore=left||right||top||bottom;
          const near=shore||get(x-2,y)||get(x+2,y)||get(x,y-2)||get(x,y+2);
          block(c,u,v,16,16,shore?'#25adba':near?'#1d9abf':k>.68?'#198bc3':'#1687bd');
          const wave=Math.floor((t/380+seed(x,y)*9)%6);
          block(c,u+wave,v+3+Math.floor(k*9),6,1,shore?'#87e4d8':'#46bcda');
          block(c,u+wave+4,v+2+Math.floor(k*9),3,1,'#5ed7e3');
          for(const [cx,cy] of [[-1,-1],[-1,1],[1,-1],[1,1]]){
            if((cx<0?left:right)&&(cy<0?top:bottom)){
              for(let j=0;j<14;j++){
                const len=14-j;
                block(c,u+(cx<0?0:16-len),v+(cy<0?j:15-j),len,1,'#cbf8eb');
                if(len>2)block(c,u+(cx<0?0:18-len),v+(cy<0?j:15-j),len-2,1,'#f7d783');
              }
            }
          }
          for(const [adj,sx,sy] of [[top,0,-1],[bottom,0,1],[left,-1,0],[right,1,0]]){
            if(!adj)continue;
            for(let f=0;f<16;f+=2){
              const n=2+Math.floor(seed(x,y,f)*3);
              for(const [len,col] of [[n+3,'#cbf8eb'],[n+2,'#f7d783'],[n,'#e8b865']]){
                block(c,u+(sx===1?16-len:sx===-1?0:f),v+(sy===1?16-len:sy===-1?0:f),sx?len:2,sy?len:2,col);
              }
            }
          }
        }else{
          c.drawImage(tiles[id][Math.floor(k*10)],u,v);
          for(const [ax,ay] of [[0,-1],[-1,0],[1,0],[0,1]]){
            const neighbour=get(x+ax,y+ay);
            if(neighbour>=id)continue;
            const p=neighbour?palette[neighbour]:['#cb964c','#d7ab59','#ebc66a','#fce194'];
            for(let q=0;q<16;q+=2){
              const n=1+Math.floor(seed(x,y,15+q)*(neighbour?6:3));
              block(c,u+(ax===1?16-n:ax===-1?0:q),v+(ay===1?16-n:ay===-1?0:q),ax?n:2,ay?n:2,p[1+q%3]);
            }
          }
        }
        const token=wrapX(x)+','+y;
        if(y>=0&&y<7200&&seed(x,y,9)<.019){
          if(!found.has(token)){
            if(Math.hypot(x+.5-pos.x,y+.5-pos.y)<.68)found.add(token);
            else sprites.push({a,b,kind:'gem'});
          }
        }else if(id&&k<([0,.19,.055,.055,.15,.06,.08][id])){
          sprites.push({a,b,kind:id===3?'cactus':id===4||seed(x,y,3)<.22?'rock':'tree',id});
        }
      }
    }
    sprites.sort((a,b)=>a.b-b.b);
    for(const {a,b,kind,id} of sprites){
      if(kind==='gem')gem(c,a,b,t);
      else{
        if(Math.abs(a-px)<17&&b>=py-5&&b<py+33)continue;
        if(kind==='tree')tree(c,a,b,id===5,id===6);
        if(kind==='rock')stone(c,a,b,id===5);
        if(kind==='cactus')cactus(c,a,b);
        c.globalAlpha=1;
      }
    }
    hero(c,px,py,t,dist>.01,here===0,side);
    return {...heading(),count:found.size};
  }
  return {enter(lon,lat){pos=fromDegrees(lon,lat);active=true;stop();},leave(){active=false;stop();},stop,tick};
}
