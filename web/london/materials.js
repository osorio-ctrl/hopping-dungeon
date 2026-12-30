// Mipmaps replace fine joints by their average colour at a distance.
export function materials(){
 const tiles=[],cache=new Map();
 let n=475;
 const rnd=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
 function tile(fn){
   const c=document.createElement('canvas');c.width=c.height=256;
   const g=c.getContext('2d');fn(g);return tiles.push(c)-1;
 }
 const rect=(g,col,x=0,y=0,w=256,h=256)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 tiles.push(null);
 for(const [cols,rows,joint,tone] of [[8,13,2,186],[4,4,1.8,170],[2,8,1.5,160],[1,1,0,225],[9,12,1,145]])tile(g=>{
   rect(g,'rgb('+[tone,tone,tone]+')');
   let w=256/cols,h=256/rows;
   for(let i=0;i<rows;i++)for(let j=-1;j<cols;j++){
     const k=Math.round(209+32*rnd()),x=w*j+(i%2&&rows!==4?w/2:0);
     rect(g,'rgb('+[k,k,k]+')',x+joint,i*h+joint,w-joint,h-joint);
   }
   for(let j=0;j<4800;j++)rect(g,rnd()<.6?'#00000010':'#ffffff24',rnd()*256,rnd()*256,rows===8?9:1,1);
 });
 tiles.push(null,null);
 function sign(label,bg='#153633',fg='#ffedbd',font='Georgia',border=true){
   const id=[label,bg,fg,font,border].join('/');
   if(!cache.has(id))cache.set(id,tile(g=>{
     rect(g,bg);g.fillStyle=g.strokeStyle=fg;
     if(border){g.lineWidth=3;g.strokeRect(6,17,244,222)}
     const lines=label.split('|'),h=195/lines.length;
     g.font='bold '+h*.79+'px '+font;g.textAlign='center';g.textBaseline='middle';
     lines.forEach((s,i)=>{g.save();g.translate(128,128+h*(i-(lines.length-1)*.5));g.scale(216/g.measureText(s).width,1);g.fillText(s,0,0);g.restore()});
   }));
   return cache.get(id);
 }
 const clock=tile(g=>{
   rect(g,'#373944');g.translate(128,128);
   const ring=(r,c)=>{g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle=c;g.fill()};
   ring(127,'#e5b667');ring(119,'#222f3b');ring(114,'#fff7dc');ring(83,'#293442');ring(80,'#fff8db');
   for(let i=0;i<60;i++){g.rotate(Math.PI/30);rect(g,'#36404a',-1,-115,2,6)}
   g.textAlign='center';g.font='bold 23px Georgia';g.fillStyle='#2a3541';
   for(const hour of 'XII I II III IV V VI VII VIII IX X XI'.split(' ')){
     g.fillText(hour,0,-87,41);g.rotate(Math.PI/6);
   }
   g.rotate(-1.01);rect(g,'#1e2c38',-5,-65,10,76);g.rotate(2.09);rect(g,'#1e2c38',-3,-87,6,104);ring(10,'#9f6524');
 });
 const poster=tile(g=>{
   rect(g,'#191e38');g.fillStyle='#e2ac64';g.beginPath();g.arc(153,90,59,0,7);g.fill();
   for(let i=0;i<14;i++)rect(g,'#6c2f40',i*20,94+26*rnd(),22,100);
   for(let i=0;i<30;i++)rect(g,'#2c1e35',i*9,116+21*rnd(),10,90);
   g.textAlign='center';g.fillStyle='#ffe6a6';g.font='bold 34px Georgia';g.fillText('MIDNIGHT',128,186);
   g.font='italic 24px Georgia';g.fillText('on the Thames',128,217);
   g.font='bold 12px Arial';g.fillText('A   W E S T   E N D   P L A Y',128,20);
 });
 return {sign,tiles,clock,poster,rnd};
}
