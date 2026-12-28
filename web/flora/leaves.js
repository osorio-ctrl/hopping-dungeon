// Alpha silhouettes for GPU particles. Each spray contains overlapping, curved
// leaves with a lighter fold, small gaps and an irregular, translucent margin.
let atlas;
export function leafAtlas(){
  if(atlas)return atlas;
  atlas=document.createElement('canvas');
  atlas.width=atlas.height=1024;
  const g=atlas.getContext('2d');
  let state=1528;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const gray=v=>'rgb('+[v,v,v].map(x=>Math.min(255,Math.round(x))).join(',')+')';
  function leaf(x,y,a,h,w,v,bend=0){
    g.save();g.translate(x,y);g.rotate(a);
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(-w,-h*.43,-w+bend,-h*.61,bend,-h);
    g.quadraticCurveTo(w+bend,-h*.51,0,0);
    g.fillStyle=gray(v);g.fill();
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(-w,-h*.43,-w+bend,-h*.61,bend,-h);
    g.quadraticCurveTo(bend*.5,-h*.53,0,0);
    g.fillStyle=gray(v*1.17);g.fill();
    if(h>40){
      g.strokeStyle=gray(v*1.3);g.lineWidth=1.4;
      g.beginPath();g.moveTo(0,0);g.lineTo(bend*.86,-h*.89);g.stroke();
    }
    g.restore();
  }
  function spray(x,y,a,len,n,spread){
    g.save();g.translate(x,y);g.rotate(a);
    g.strokeStyle=gray(133);g.lineWidth=len*.023;
    g.beginPath();g.moveTo(0,0);g.lineTo(0,-len);g.stroke();
    for(let j=1;j<=n;j++){
      const f=j/n,w=len*spread*(.48+.58*Math.sin(f*3.2))*(1.25-f*.67);
      for(const k of [-1,1])leaf(0,-len*f*.95,k*(1.47-.8*f),w,w*(n>10?.13:.34),130+rand()*94,k*5);
    }
    leaf(0,-len*.94,0,len*.18,len*.035,231);
    g.restore();
  }
  for(let tile=0;tile<16;tile++){
    g.save();g.translate((tile%4)*256+128,Math.floor(tile/4)*256+128);
    if(tile<4||tile===15){
      const groups=tile===15?103:tile===3?21:52;
      const seeds=[];
      for(let i=0;i<groups;i++){
        const a=i*2.4,d=Math.sqrt(rand())*85;
        seeds.push([d*Math.cos(a),d*Math.sin(a),d]);
      }
      for(const [cx,cy,d] of seeds.sort((a,b)=>b[1]-a[1])){
        const light=176-cy*.45-d*.27+rand()*42;
        for(let j=0;j<(tile===15?34:24);j++){
          const t=rand()*6.28,s=rand()*20;
          const h=(tile===15?6:tile===3?15:10)*(1+rand()*.94);
          const x=cx+Math.cos(t)*s,y=cy+Math.sin(t)*s;
          if(Math.hypot(x,y)+h>124)continue;
          leaf(x,y,t+rand()*.9,h,h*(tile===2?.29:.49),light+rand()*48-21);
        }
      }
    }else if(tile===4){
      for(let i=-5;i<=5;i++)spray(0,55,i*.245,128-rand()*37,16,.19);
    }else if(tile===5)spray(0,108,0,184,24,.35);
    else if(tile===6)spray(0,93,.14,164,5,.43);
    else if(tile===7)leaf(-22,105,0,210,72,203,46);
    else if(tile===8)spray(0,109,-.09,188,16,.38);
    else if(tile===9)leaf(0,112,.12,214,19,213,-48);
    else if(tile===10){
      for(let j=0;j<27;j++)leaf(0,0,j*2.4,111-j*2.5,21,106+j*5);
    }else if(tile===11){
      for(let j=0;j<58;j++)leaf(rand()*88-44,100,(rand()-.5)*.68,90+rand()*123,4+rand()*6,112+rand()*119,rand()*44-22);
    }else if(tile===13){
      const gradient=g.createRadialGradient(-27,-28,5,0,0,94);
      gradient.addColorStop(0,'white');gradient.addColorStop(.55,'#dcdcdc');gradient.addColorStop(1,'#777');
      g.fillStyle=gradient;g.beginPath();g.arc(0,0,94,0,Math.PI*2);g.fill();
    }else{
      const petals=tile===12?5:10;
      for(let j=0;j<petals;j++)leaf(0,0,j*6.283/ petals,114,petals===5?72:39,187+rand()*60);
      g.fillStyle='#ffe573';g.beginPath();g.arc(0,0,29,0,6.283);g.fill();
    }
    g.restore();
  }
  return atlas;
}

export function leafPixels(){
  // Preserve leaf colour at mip boundaries instead of averaging with black.
  const rgba=leafAtlas().getContext('2d').getImageData(0,0,1024,1024);
  const texels=new Uint8Array(rgba.data.buffer);
  for(let i=0;i<texels.length;i+=4)if(!texels[i+3])texels[i]=texels[i+1]=texels[i+2]=161;
  return texels;
}
