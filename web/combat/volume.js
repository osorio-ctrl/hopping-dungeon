import {anatomy} from '../fauna/anatomy.js';
import {lipHeight} from '../leviatham/body.js';
// Rest-space lattice. The CPU and the three renderers use the same bit address.
// One RGBA8 texel stores a column of 32 cells. Only wounds go into saved games.
const clamp=(v,n)=>Math.max(0,Math.min(n-1,Math.floor(v)));
export function volume(step,origin,width=32,depth=32){
  const cells=new Map(),counts={};
  function key(x,y,z){
    return clamp((x-origin[0])/step,width)+width*clamp((y-origin[1])/step,depth)
      +width*depth*clamp((z-origin[2])/step,32);
  }
  function put(x,y,z,joint,part,color){
    const id=key(x,y,z);
    if(cells.has(id))return;
    const a=id%width,b=Math.floor(id/width)%depth,c=Math.floor(id/(width*depth));
    cells.set(id,{id,x:origin[0]+(a+.5)*step,y:origin[1]+(b+.5)*step,z:origin[2]+(c+.5)*step,joint,part,color});
    counts[part]=(counts[part]||0)+1;
  }
  // Fill between opposing surfaces of the same body part, never across limbs.
  function fill(axis,maxGap,jointAt){
    const bins=new Map(),stride=[1,width,width*depth][axis],name='xyz'[axis];
    for(const c of cells.values()){
      const k=c.id-stride*Math.floor((c[name]-origin[axis])/step);
      const pair=bins.get(k);
      if(!pair)bins.set(k,[c,c]);
      else if(c.id<pair[0].id)pair[0]=c;
      else if(c.id>pair[1].id)pair[1]=c;
    }
    for(const [a,b] of bins.values()){
      if(a.part!==b.part||b[name]-a[name]>maxGap)continue;
      const p=[a.x,a.y,a.z];
      for(let j=a.id+stride;j<b.id;j+=stride){
        p[axis]+=step;
        put(...p,jointAt?jointAt(a,b,p):a.joint,a.part,a.color);
      }
    }
  }
  function finish(target){
    let best=Infinity;
    for(const c of cells.values()){
      const d=(c.x-target[0])**2+(c.y-target[1])**2+(c.z-target[2])**2;
      if(d<best){best=d;grid.heart=c}
    }
    return grid;
  }
  const grid={step,origin,width,depth,cells,counts,put,key,fill,finish};
  return grid;
}
export function mageGrid(rig,bytes){
  const grid=volume(.05625,[-.9,0,-.9]);
  const {meshes,accessors,bufferViews}=rig.data;
  const attr=meshes.find(m=>m.name==='Errante'||m.name==='Maga').primitives[0].attributes;
  function view(name,T){
    const a=accessors[attr[name]],b=bufferViews[a.bufferView];
    return new T(bytes.buffer,bytes.byteOffset+rig.offset+b.byteOffset,b.byteLength/T.BYTES_PER_ELEMENT);
  }
  const p=view('POSITION',Float32Array),j=view('JOINTS_0',Uint8Array),w=view('WEIGHTS_0',Uint8Array),rgb=view('COLOR_0',Uint16Array);
  for(let k=0,i=0;k<p.length;k+=3,i+=4){
    const id=j[i+(w[i+1]>w[i]?1:0)],bone=id>=27||id>=15&&id<=18?4:id;
    const part=bone>=7&&bone<=10?'legR':bone>=19&&bone<=22?'legL':
      bone>=11&&bone<=14?'armR':bone>=23&&bone<=26?'armL':bone===3||bone===1?'chest':'body';
    const color=(rgb[i]>>8)*65536+(rgb[i+1]>>8)*256+(rgb[i+2]>>8);
    grid.put(p[k],p[k+1],p[k+2],bone,part,color);
  }
  grid.fill(2,.58);
  return grid.finish([.04,.876,.026]);
}
const colors={whale:0x58839d,fish:0x679da9,penguin:0x35485b,crab:0xc16339,star:0xeb8548,octopus:0xab625d,bird:0xb5c8cd};
export function wildlifeGrid(s,model){
  const grid=volume(1/28,[-16/28,-16/28,-1/28]);
  const long=['whale','fish','slug','snake'].includes(s.body)&&!['seahorse','leafy-seadragon'].includes(s.id);
  const up=['penguin','seahorse','leafy-seadragon'].includes(s.body)||s.id==='seahorse';
  const h=model?.height??(up?1:long?.28:.36);
  const color=colors[s.body]??0x639f89;
  function add(x,y,z,b){
    const part=long&&y<-.16?'tail':Math.abs(x)>(long?.13:.21)?'fin':z<h*.26?'legs':'body';
    grid.put(x,y,z,b,part,color);
  }
  if(model){
    const {vertices:v,indices:idx}=model.levels[0];
    // Sample large triangles too, including the broad faces of merged voxel runs.
    for(let i=0;i<idx.length;i+=3){
      const a=11*idx[i],b=11*idx[i+1],c=11*idx[i+2];
      let span=0;
      for(let j=0;j<3;j++)span=Math.max(span,Math.abs(v[a+j]-v[b+j]),Math.abs(v[a+j]-v[c+j]),Math.abs(v[b+j]-v[c+j]));
      const n=Math.max(1,Math.ceil(span*35));
      for(let u=0;u<=n;u++)for(let t=0;t<=n-u;t++){
        const r=n-u-t,k=u>r&&u>t?b:t>r?c:a;
        add((r*v[a]+u*v[b]+t*v[c])/n,(r*v[a+1]+u*v[b+1]+t*v[c+1])/n,
          (r*v[a+2]+u*v[b+2]+t*v[c+2])/n,v[k+(v[k+10]>.5?9:8)]);
      }
    }
    grid.fill(0,.5);grid.fill(2,.46);
  }else{
    // Ecology can run outside the model streaming radius.
    const rx=long?.14:up?.22:.43,ry=long?.5:up?.23:.39;
    for(let x=-rx;x<=rx;x+=grid.step)for(let y=-ry;y<=ry;y+=grid.step)
      for(let z=0;z<h;z+=grid.step)if((x/rx)**2+(y/ry)**2+(z*2/h-1)**2<=1)add(x,y,z,0);
  }
  const core=model&&s.body!=='fungus'&&anatomy(s,model,true,(x,y,z,w,l,h)=>{
    const step=grid.step;
    for(let i=0;i<=Math.floor(w/step);i++)for(let j=0;j<=Math.floor(l/step);j++)for(let k=0;k<=Math.floor(h/step);k++){
      const c=grid.cells.get(grid.key(x+(i-Math.floor(w/step)*.5)*step,y+(j-Math.floor(l/step)*.5)*step,z+(k-Math.floor(h/step)*.5)*step));
      if(c)c.bone=true;
    }
  });
  return grid.finish(core||[0,long?.15:0,model?.rig.marine?model.rig.joints[0].z-.017:h*.52]);
}
export function leviathamGrid(model){
  // Whale mesh coordinates are (station, height, port). Store height in the bits.
  const grid=volume(120,[0,-5760,-1920],128,96);
  grid.leviathan=true;
  for(const {layer,lod,values:v} of model.batches){
    if(lod||layer===6)continue;
    for(let i=0;i<v.length;i+=18){
      if(Math.abs(v[i+17])>1.5)continue;
      const x=v[i],z=v[i+1],y=v[i+2];
      grid.put(x,y,z,v[i+16]===-2?-2:0,x>10700?'tail':Math.abs(y)>1520?'fin':'body',layer===4?0xec3054:0x41728b);
      if(layer===2)grid.cells.get(grid.key(x,y,z)).bone=true;
    }
  }
  // Interior cells above the seam belong to the skull, even when the
  // ventral surface at the bottom of their column is a moving mandible.
  grid.fill(2,2500,(a,b,p)=>a.joint===-2&&p[2]>=lipHeight(p[0])?0:a.joint);
  return grid.finish([4320,64,-390]);
}
