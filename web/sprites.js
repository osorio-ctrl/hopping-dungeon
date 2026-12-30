const cloak=[
 '  d           d  ',
 '   y         y   ',
 '   ddwwwwwwwdd   ',
 '   wwwwwwwwwww   ',
 '  wwwwwwwwwwwww  ',
 '  wwwrrwwrrwww   ',
 '  wwwkrwrkrwww   ',
 '   wrrrrrrrrw    ',
 '    wddyyddw     ',
 '   bwbbddbbwbb   ',
 '  bbwbbbybbwbbb  ',
 '  bbbbbbbbbbbbb  ',
 ' ybybybybybybyby ',
 ' vvvvvvvvvvvvvvv ',
 '  d yyddddddd d  ',
 '     dd   dd     ',
 '     dd   dd     ',
 '     yy   yy     ',
 '     dd   dd     ',
 '    bbb   bbb    '
];
const colors={k:'#241e22',d:'#3c3231',v:'#57796f',w:'#f8ecd3',r:'#fbdabb',y:'#ecb46e',b:'#765745'};
function block(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
function shade(c,x,y,w){block(c,x-w+2,y-2,w*2-4,5,'#14223748');block(c,x-w,y-1,w*2,3,'#14223740');}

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
export function sprite(kind){
 const canvas=document.createElement("canvas");
 canvas.width=canvas.height=40;
 const c=canvas.getContext("2d");
 if(kind.startsWith("hero")||kind.startsWith("boat"))hero(c,20,34,0,false,kind.startsWith("boat"),kind.endsWith("L")?-1:1);
 return canvas;
}
