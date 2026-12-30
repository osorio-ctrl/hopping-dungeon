import {sprite} from './sprites.js';
import {clamp} from './world.js';

// Sprite canvases only supply textures to the 3D scene. All positions are ECEF.
export function actors(C,scene,inLake){
  const collection=scene.primitives.add(new C.BillboardCollection({scene}));
  const art=new Map();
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
  let playerImage;
  function tick({lon,lat,range,deck},height,t,moving,left,hasModel=false,detached=false,lift=0){
    collection.show=!deck&&range<7500;
    if(!collection.show)return;
    const water=height<.2||inLake(lon,lat);
    const id=(water?'boat':'hero')+(left?'L':'R');
    if(playerImage!==id){image(player,id);playerImage=id;}
    player.show=range<2500&&!hasModel&&!detached;
    const pixels=clamp(3200/range,18,140)*clamp((2400-range)/1600,0,1);
    player.width=player.height=pixels;
    player.pixelOffset=new C.Cartesian2(0,pixels*(.13-(moving?.07*Math.abs(Math.sin(t/110)):0)));
    player.position=C.Cartesian3.fromDegrees(lon,lat,height+.1+lift);
  }
  return {tick};
}
