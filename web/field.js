import {sprite} from './sprites.js';
import {seed,wrap,clamp,sample} from './world.js';

// Sprite canvases only supply textures to the 3D scene. All positions are ECEF.
export function actors(C,scene,base){
  const collection=scene.primitives.add(new C.BillboardCollection({scene}));
  const art=new Map(),active=new Map(),found=new Set();
  function image(billboard,id){
    if(!art.has(id))art.set(id,sprite(id));
    billboard.setImage(id,art.get(id));
  }
  function make(){
    return collection.add({verticalOrigin:C.VerticalOrigin.BOTTOM,show:false,
      position:C.Cartesian3.ZERO,scale:1});
  }
  const player=make();
  player.disableDepthTestDistance=Number.POSITIVE_INFINITY;
  const rad=Math.PI/180;
  const work=new C.Cartographic();
  function refresh(lon,lat,range,time){
    // Grid indices are fixed to the Earth. Retain nearby billboards as the
    // camera moves and release only those leaving the guard ring.
    const x=Math.floor((lon+180)*5000),y=Math.floor((lat+90)*5000);
    const wanted=new Set();
    for(let row=y-6;row<=y+6;row++)for(let col=x-8;col<=x+8;col++){
      if(row<0||row>=900000)continue;
      const i=(col+1800000)%1800000,k=seed(i,row,1);
      if(k>.36)continue;
      const key=i+'/'+row;
      if(found.has(key))continue;
      const lng=(i+.5)/5000-180,phi=(row+.5)/5000-90;
      const d=Math.hypot(wrap(lng-lon)*Math.cos(lat*rad),phi-lat)*111195;
      if(d>153)continue;
      work.longitude=lng*rad;work.latitude=phi*rad;
      const h=scene.globe.getHeight(work);
      if(!Number.isFinite(h))continue;
      const id=sample(base,lng,phi).id;
      const kind=k<.045?'gem':h<.2?null:h>2700||id===5?'ice':h>1850||k<.105?'rock':id===3?'cactus':id===6?'dry':h>1000?'pine':'tree';
      if(!kind)continue;
      if(kind==='gem'&&d<3.5){found.add(key);continue;}
      wanted.add(key);
      let b=active.get(key);
      if(!b){b=make();active.set(key,b);}
      image(b,kind);
      b.show=d>3;
      b.sizeInMeters=true;
      const size=kind==='gem'?4.5:kind==='rock'||kind==='ice'?6:11;
      b.width=b.height=size;
      b.position=C.Cartesian3.fromDegrees(lng,phi,h-size*.09+(kind==='gem'?.28*Math.sin(time/350):0));
    }
    for(const [id,b] of active)if(!wanted.has(id)){collection.remove(b);active.delete(id);}
  }
  let last=-Infinity;
  function tick({lon,lat,range},height,t,moving,left){
    collection.show=range<2500;
    if(!collection.show)return found.size;
    const water=height<.2;
    image(player,(water?'boat':'hero')+(left?'L':'R'));
    player.show=true;
    const pixels=clamp(3200/range,18,140)*clamp((2400-range)/1600,0,1);
    player.width=player.height=pixels;
    player.pixelOffset=new C.Cartesian2(0,pixels*(.13-(moving?.07*Math.abs(Math.sin(t/110)):0)));
    player.position=C.Cartesian3.fromDegrees(lon,lat,height+.1);
    if(t-last>120){refresh(lon,lat,range,t);last=t;}
    return found.size;
  }
  return {tick};
}
