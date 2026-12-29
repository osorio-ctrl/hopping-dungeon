import {sprite} from './sprites.js';
import {seed,wrap,clamp} from './world.js';

// Sprite canvases only supply textures to the 3D scene. All positions are ECEF.
export function actors(C,scene,getHeight,inLake,stones=false){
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
  function* refresh(lon,lat,time){
    // Grid indices are fixed to the Earth. Retain nearby billboards as the
    // camera moves and release only those leaving the guard ring.
    const x=Math.floor((lon+180)*5000),y=Math.floor((lat+90)*5000);
    const wanted=new Set();
    // Scan in rings. Centre work finishes first and outer rings are sliced.
    for(let ring=0;ring<=24;ring++){
      if(ring>3)yield;
      for(let row=y-ring;row<=y+ring;row++)for(let col=x-ring;col<=x+ring;col++){
        if(Math.max(Math.abs(col-x),Math.abs(row-y))!==ring)continue;
        if(row<0||row>=900000)continue;
        const i=(col+1800000)%1800000,k=seed(i,row,1);
        if(k>.36)continue;
        const key=i+'/'+row;
        if(found.has(key))continue;
        const lng=(i+.5)/5000-180,phi=(row+.5)/5000-90;
        const d=Math.hypot(wrap(lng-lon)*Math.cos(lat*rad),phi-lat)*111195;
        if(d>459)continue;
        work.longitude=lng*rad;work.latitude=phi*rad;
        const h=getHeight(work);
        if(!Number.isFinite(h))continue;
        const kind=k<.045?'gem':h<3||inLake(lng,phi)?null:h>2700||(Math.abs(phi)>67&&h>850)?'ice':stones?null:Math.abs(phi)>67||h>1850||k<.105?'rock':null;
        if(!kind)continue;

        wanted.add(key);
        let entry=active.get(key);
        if(!entry){entry={sprite:make(),lng,phi};active.set(key,entry);}
        const b=entry.sprite;
        b.show=d>3;
        const size=kind==='gem'?4.5:6;
        if(entry.kind!==kind){
          image(b,kind);
          b.sizeInMeters=true;
          b.width=b.height=size;
        }
        if(kind==='gem'||entry.kind!==kind||entry.height!==h){
          b.position=C.Cartesian3.fromDegrees(lng,phi,h-size*.09+(kind==='gem'?.28*Math.sin(time/350):0));
          entry.height=h;
          entry.kind=kind;
        }
      }
    }
    for(const [id,entry] of active)if(!wanted.has(id)){
      collection.remove(entry.sprite);
      active.delete(id);
    }
  }
  let playerImage;
  let last=-Infinity,job,anchor;
  function tick({lon,lat,range,deck},height,t,moving,left,hasModel=false,detached=false,lift=0){
    collection.show=!deck&&range<7500;
    if(!collection.show){job=null;return found.size}
    const water=height<.2||inLake(lon,lat);
    const id=(water?'boat':'hero')+(left?'L':'R');
    if(playerImage!==id){image(player,id);playerImage=id;}
    player.show=range<2500&&!hasModel&&!detached;
    const pixels=clamp(3200/range,18,140)*clamp((2400-range)/1600,0,1);
    player.width=player.height=pixels;
    player.pixelOffset=new C.Cartesian2(0,pixels*(.13-(moving?.07*Math.abs(Math.sin(t/110)):0)));
    player.position=C.Cartesian3.fromDegrees(lon,lat,height+.1+lift);
    if(job&&Math.hypot(wrap(lon-anchor.lon),lat-anchor.lat)>.0005)job=null;
    if(!job&&t-last>120){
      job=refresh(lon,lat,t);last=t;anchor={lon,lat};
    }
    if(job){
      const until=performance.now()+.75;
      do{if(job.next().done){job=null;break}}while(performance.now()<until);
    }
    // Only the mage can collect, never a moving map centre.
    if(!detached&&lift<=1.5)for(const [id,item] of active){
      if(item.kind!=='gem'||Math.abs(item.phi-lat)*111195>=3.5)continue;
      if(Math.hypot(wrap(item.lng-lon)*Math.cos(lat*rad),item.phi-lat)*111195<3.5){
        found.add(id);collection.remove(item.sprite);active.delete(id);
      }
    }
    return found.size;
  }
  return {tick};
}
