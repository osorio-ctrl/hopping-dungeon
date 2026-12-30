import {seed} from '../world.js';
import {offset,point} from '../magic/coordinates.js';

// Each column is an interval, not a height map. A suspended interval
// leaves room for a swimmer under the cap or through the arch.
export function stoneReef(verts,indices,anchor,bed,mobile,lake,cuts){
  const gardens=[],cells=new Map(),stats={arch:0,mesa:0,terrace:0,columns:0};
  const stride=256,key=(x,y)=>Math.floor(x)+stride*Math.floor(y);
  function register(x,y,lo,hi,w=1,d=1){
    const column={x,y,lo,hi,w,d};
    for(let i=0;i<=1;i++)for(let j=0;j<=1;j++){
      const k=key(x+(i-.5)*w,y+(j-.5)*d);
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(column);
    }
    stats.columns++;
  }
  function passage(x,y,z,r=0){
    let floor=-Infinity,ceiling=Infinity;
    for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(y-r);j<=y+r;j++){
      const columns=cells.get(i+j*stride);
      if(!columns)continue;
      for(const c of columns){
        if(Math.abs(c.x-x)>c.w*.5+r||Math.abs(c.y-y)>c.d*.5+r)continue;
        if(z<c.lo)ceiling=Math.min(ceiling,c.lo);
        else floor=Math.max(floor,c.hi);
      }
    }
    return {floor,ceiling};
  }
  // Bake broad contact shade into sand vertices once per bed rebuild.
  const shade=new Float32Array(193*193);
  function shadeAt(x,y,r,strength){
    for(let j=Math.ceil(y-r);j<=y+r;j++)for(let i=Math.ceil(x-r);i<=x+r;i++){
      const a=1-((i-x)**2+(j-y)**2)/(r*r);
      if(a<=0)continue;
      const k=(j+96)*193+i+96;
      shade[k]=Math.max(shade[k],strength*a*a);
    }
  }
  function contacts(end,plants){
    for(const p of plants){
      const [x,y]=offset(anchor,p);
      shadeAt(x,y,2.3,.37);
    }
    for(let i=0;i<end;i+=6){
      const k=(Math.round(verts[i+1])+96)*193+Math.round(verts[i])+96;
      verts[i+5]=shade[k];
    }
  }
  const reef={gardens,stats,passage,contacts};
  if(lake)return reef;
  function face(x,y,z,dx,dy,dz,ex,ey,ez,tone){
    const k=verts.length/6;
    verts.push(x,y,z,0,-1,tone, x+dx,y+dy,z+dz,0,-1,tone,
      x+dx+ex,y+dy+ey,z+dz+ez,0,-1,tone, x+ex,y+ey,z+ez,0,-1,tone);
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const pitch=26,row=Math.round(anchor.lat*111195/pitch);
  for(let j=row-3;j<=row+3;j++){
    const lat=j*pitch/111195,scale=111195*Math.max(.0001,Math.cos(lat*Math.PI/180));
    const mid=Math.round(anchor.lon*scale/pitch);
    for(let i=mid-3;i<=mid+3;i++){
      const random=k=>seed(i,j,k);
      const [cx,cy]=offset(anchor,{lat:lat+(random(4)-.5)*4/111195,lon:(i*pitch+(random(3)-.5)*4)/scale});
      const distance=Math.hypot(cx,cy);
      if(distance>(mobile?61:76)||random(5)<.11)continue;
      const base=bed(cx,cy);
      if(base> -5||base< -66)continue;
      const type=base> -12?'terrace':random(6)<.31?'arch':random(6)<.63?'mesa':'terrace';
      const swap=random(7)<.5,high=Math.min(-base-3,(type==='arch'?11:type==='mesa'?9:2.4)*(1+random(8)*.48));
      const rim=Math.round((base+high)*2)/2;
      const columns=new Map(),radius=5+random(9)*3;
      for(let u=-10;u<=10;u++)for(let v=-9;v<=9;v++){
        const x=cx+(swap?v:u),y=cy+(swap?u:v),k=1000+(u+10)*23+v;
        const a=Math.abs(u),b=Math.abs(v),noise=random(k),ground=bed(x,y);
        if(ground> -4||ground< -72)continue;
        const range=Math.hypot(u,v*1.12)+noise*1.18;
        let top,bottom=Math.min(ground,bed(x-.5,y-.5),bed(x+.5,y-.5),bed(x-.5,y+.5),bed(x+.5,y+.5))-.6;
        if(type==='arch'){
          const pier=Math.hypot(a-6.5,(v-.12*u)*1.12)+noise;
          const crest=rim+.5*Math.floor(2.7-.055*u*u-.45*b+noise);
          if(pier<3.1){
            top=crest+.5*Math.floor(1.7-pier*.55);
          }else if(a<9&&Math.abs(v-.12*u)+noise<2.58+.13*a){
            top=crest;
            bottom=crest-2.5-.5*Math.floor(a*a*.27+b*.32+noise);
          }else if(pier<6.2&&a>3)top=ground+Math.max(.4,(6.3-pier)*(u<0?1.85:1.21));
          else continue;
        }else if(type==='mesa'){
          if(range>radius){
            if(range>radius+1.8)continue;
            top=ground+.5+2.5*noise;
          }else{
            top=rim-.5*Math.floor(Math.max(0,range-radius*.44)*.98+noise);
            if(range>radius*.53)bottom=top-1.5-.5*Math.floor((radius-range)*1.5+noise);
          }
        }else{
          const d=Math.min(range,Math.hypot(u+4,v-3)*1.15+2+noise);
          if(d>radius)continue;
          top=base+high*(1-.76*(d/radius)**2)+.35*noise;
        }
        top=Math.min(-2.25,Math.round(top*2)/2);
        if(top<ground+.26||top<=bottom)continue;
        if(bottom<ground+.7)bottom=Math.min(bottom,ground-1.1);
        columns.set(u+v*32,{x,y,top,bottom,tone:random(k+600),k,ground});
      }
      // Keep only connected stone. Irregular shores may erase one of
      // the supports and leave isolated bits of a cap above open water.
      const attached=new Set();
      for(const [id,c] of columns)if(c.bottom<=c.ground)attached.add(id);
      for(const id of attached){
        const a=columns.get(id);
        for(const d of [1,-1,32,-32]){
          const b=columns.get(id+d);
          if(b&&a.top>b.bottom&&a.bottom<b.top)attached.add(id+d);
        }
      }
      for(const id of columns.keys())if(!attached.has(id))columns.delete(id);
      if(!columns.size)continue;
      stats[type]++;
      for(const [index,c] of columns){
        const {x,y,top,bottom,tone,k,ground}=c;
        const pieces=cuts?.split([x,y,(bottom+top)/2,1,1,top-bottom,0]);
        if(pieces){
          for(const [u,v,t,w,d,h] of pieces){
            const a=u-w/2,b=v-d/2,z=t-h/2;
            register(u,v,z,z+h,w,d);
            for(const s of [0,1]){
              face(a,b,z+h*s,w,0,0,0,d,0,tone);
              face(a+w*s,b,z,0,d,0,0,0,h,tone);
              face(a,b+d*s,z,w,0,0,0,0,h,tone);
            }
          }
          continue;
        }
        register(x,y,bottom,top);
        shadeAt(x,y,3.6,bottom<ground?.74:.48);
        face(x-.5,y-.5,top,1,0,0,0,1,0,tone);
        if(bottom>ground)face(x-.5,y-.5,bottom,0,1,0,1,0,0,tone);
        let edge=false;
        for(const step of [-1,1,-32,32]){
          const other=columns.get(index+step);
          const dx=(Math.abs(step)===1)!==swap?Math.sign(step):0,dy=dx?0:Math.sign(step);
          function wall(lo,hi){
            if(hi<=lo)return;
            face(x+dx*.5+dy*.5,y+dy*.5-dx*.5,lo,-dy,dx,0,0,0,hi-lo,tone);
          }
          if(!other){wall(bottom,top);edge=true}
          else{
            wall(Math.max(other.top,bottom),top);
            wall(bottom,Math.min(other.bottom,top));
            if(other.top<top)edge=true;
          }
        }
        // Seed colonies along lit lips. Coarser distant shelves keep the
        // large silhouettes while dropping the small secondary growth.
        const near=distance<(mobile?27:42),chance=(edge?.24:.085)*(near?1:.34);
        if(random(k+1200)>chance)continue;
        const form=random(k+1800)<.2?'kelp':['antler','cups','table','fan','bloom'][Math.floor(random(k+2400)*5)];
        gardens.push({...point(anchor,x,y),form,variation:random(k+3000),heading:random(k+3600)*6.28,
          phase:random(k+4200)*6.28,palette:(Math.floor(random(500)*7)+Math.floor(random(k+4800)*3))%7,root:top});
      }
    }
  }
  return reef;
}

// Sample the same depth function as swimming. Replace the sloping triangles
// with one stepped surface, merging level runs and omitting buried faces.
export function sandBed(verts,indices,sample,step,half,deformation){
  const n=half*2,depths=new Float32Array(n*n);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const z=sample((i+.5-half)*step,(j+.5-half)*step);
    depths[j*n+i]=Math.min(-.12,Math.round(z*4)*.25);
  }
  const index=x=>Math.min(n-1,Math.max(0,Math.floor(x/step+half)));
  const bed=(x,y)=>depths[index(x)+index(y)*n]-(deformation?.(x,y)??0);
  function face(x,y,z,dx,dy,ey,ez){
    const k=verts.length/6;
    verts.push(x,y,z,0,0,0, x+dx,y+dy,z,0,0,0, x+dx,y+dy+ey,z+ez,0,0,0, x,y+ey,z+ez,0,0,0);
    if(deformation)for(let i=k*6;i<verts.length;i+=6)
      verts[i+2]-=deformation(verts[i],verts[i+1]);
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  for(let j=0;j<n;j++){
    const y=(j-half)*step;
    let start=0;
    for(let i=0;i<n;i++){
      const k=i+j*n,x=(i-half)*step,z=depths[k];
      // End a run at every displaced corner and its neighbours. Keep
      // undisturbed stretches merged, without flattening a sloping face.
      const split=deformation&&(deformation(x,y)||deformation(x,y+step)||
        deformation(x+step,y)||deformation(x+step,y+step)||
        deformation(x+2*step,y)||deformation(x+2*step,y+step));
      if(split||i===n-1||i-start===2||depths[k+1]!==z){
        face((start-half)*step,y,z,(i+1-start)*step,0,step,0);
        start=i+1;
      }
      if(i&&depths[k-1]!==z)face(x,y,z,0,step,0,depths[k-1]-z);
      if(j&&depths[k-n]!==z)face(x,y,z,step,0,0,depths[k-n]-z);
    }
  }
  return bed;
}
