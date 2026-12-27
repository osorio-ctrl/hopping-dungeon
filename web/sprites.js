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
export function sprite(kind){
 const canvas=document.createElement("canvas");
 canvas.width=canvas.height=40;
 const c=canvas.getContext("2d");
 if(kind==="gem")gem(c,20,34,400);
 else if(kind==="rock"||kind==="ice")stone(c,20,34,kind==="ice");
 else if(kind==="cactus")cactus(c,20,34);
 else if(kind.startsWith("hero")||kind.startsWith("boat"))hero(c,20,34,0,false,kind.startsWith("boat"),kind.endsWith("L")?-1:1);
 else tree(c,20,34,kind==="pine",kind==="dry");
 return canvas;
}
