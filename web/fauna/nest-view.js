import {weaponRenderer} from '../mage/weapons.js';
import {offset} from '../magic/coordinates.js';

export function nestView(C,scene){
  let view;
  function clear(){view?.mesh.clear()}
  function update(cells,observer,h){
    clear();
    const visible=[];
    for(const c of cells)for(const items of [c.nests,c.rookery?.nests]){
      if(!items)continue;
      for(const n of items){
        const [x,y]=offset(observer,n),d=Math.hypot(x,y,n.z-h);
        if(d<46)visible.push({n,x,y,d});
      }
    }
    if(!visible.length)return;
    view??=weaponRenderer(C,scene,26000,52,true,true);
    view.setFrame(C.Transforms.eastNorthUpToFixedFrame(C.Cartesian3.fromDegrees(observer.lon,observer.lat,h)));
    const {mesh}=view;
    for(const {x,y,n} of visible.sort((a,b)=>a.d-b.d).slice(0,20)){
      const r=n.radius,z=n.z-h,beach=n.kind==='green-turtle',pebble=['adelie','humboldt','rockhopper'].includes(n.kind);
      const tone=beach?0xc4995b:pebble?0x7b7470:0x825032;
      const cube=(u,v,w,l,b,t,color)=>mesh.segment([x+(u-l/2)*r,y+v*r,z+w*r],[x+(u+l/2)*r,y+v*r,z+w*r],b*r,t*r,color);
      if(n.kind!=='emperor'){
        cube(0,0,0,1.57,1.57,.29,tone);
        for(let i=0;i<12;i++){
          const a=i*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);
          const at=t=>[x+(dx*.83-dy*t)*r,y+(dy*.83+dx*t)*r,z+(.21+.06*(i%2))*r];
          mesh.segment(at(-.34),at(.34),.31*r,.36*r,tone+(i%3)*0x0c0a07);
        }
      }
      const count=Math.min(6,n.eggs);
      for(let i=0;i<count;i++){
        const a=i*6.283/count,v=count>1?.42:0,u=v*Math.cos(a),w=v*Math.sin(a);
        const size=count===1?.46:.29;
        cube(u,w,.35,size*1.23,size*1.23,size*1.15,0xeadfc9);
        cube(u,w,.35,size*.85,size*.85,size*1.6,0xfff7de);
      }
    }
  }
  return {update,clear};
}
