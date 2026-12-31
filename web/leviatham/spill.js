// Shared by the dorsal aqueduct and the bestiary cutaway.
import {waves} from './waves.js';
export function spillTexture(C,context){
 // Cesium's unsigned-byte texture path uses an unsized internal format.
 // Expand the 64x64 height tile to portable RGBA instead of unsized RED.
 const samples=atob(waves),rgba=new Uint8Array(samples.length*4);
 for(let i=0;i<samples.length;i++)rgba[4*i]=samples.charCodeAt(i);
 const tile=new C.Texture({context,flipY:false,
   source:{arrayBufferView:rgba,width:64,height:64},
   sampler:new C.Sampler({wrapS:C.TextureWrap.REPEAT,wrapT:C.TextureWrap.REPEAT,
     minificationFilter:C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR})});
 tile.generateMipmap();
 return tile;
}
export const spillVertex=`p.z+=spray.y*(1.3*sin(p.x*1.78-clock*3.)+.6*sin(p.y*.2+clock*4.));`;
export const spillFragment=`vec2 uv=vec2(detail.x*1.3,detail.y*1.5-clock*.64);
     float flow=texture(waterTile,uv).r+.34*texture(waterTile,uv*2.8).r;
     if(detail.y>.8&&flow<(detail.y-.8)*1.4)discard;
     col=coastTint(col,2.45,.24*flow,.18*flow,.14,flow);`;
