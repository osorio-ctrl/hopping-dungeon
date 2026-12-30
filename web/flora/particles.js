import {corners,faces,quad} from '../blocks.js';
import {optics} from './optics.js';

const rgb=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const tint=(c,t)=>c.map(v=>v*t);
const mix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
const radial=([x,y,z],a,r,h)=>[x+r*Math.cos(a),y+r*Math.sin(a),z+h];
const gold=2.399963;

// Part 0 is wood, 1 foliage, 2 petals/fruit and >2 windborne fragments.
// Keep the existing interleaved layout for the globe, herbarium and inspector.
function builder(){
  const data=[],blocks=[];
  function box(p,w,d,h,color,part=0,density=1){
    const v=corners(...p,w,d,h);
    const shade=[.78,1.09,.98,.9,.99,.9];
    for(let f=0;f<6;f++)quad(data,v,faces[f],[...tint(color,shade[f]),part,0,0,density,-1]);
    if(part<=2)blocks.push([...p,w,d,h,part,density]);
  }
  function finish(){
    const result=new Float32Array(data);
    // Approximate sky visibility at each block from overlapping blocks above.
    // The signed components retain the side open to oblique sunlight.
    for(let i=0;i<blocks.length;i++){
      const [x,y,z,w,d]=blocks[i];
      let shade=0,dx=0,dy=0;
      for(const [u,v,t,a,b,h,part,rho] of blocks){
        if(t<=z)continue;
        const spread=.52*(t-z);
        const sx=(u-x)/(.5*(a+w)+spread),sy=(v-y)/(.5*(b+d)+spread);
        const cover=Math.max(0,1-sx*sx-sy*sy)*Math.min(1,a*b/(w*d+spread*spread));
        const depth=cover*(part===0?1:rho)*.65;
        shade+=depth;dx+=depth*sx;dy+=depth*sy;
      }
      const sky=1/(1+shade);
      for(let j=i*396;j<(i+1)*396;j+=11){
        result[j+7]=-dx*sky;result[j+8]=-dy*sky;result[j+10]=-1-sky;
      }
    }
    Object.defineProperty(result,'blocks',{value:blocks});
    return result;
  }
  return {box,finish};
}

export function plantSolids(vertices,tree,dry=false){
  const boxes=[];
  vertices.blocks.forEach((b,i)=>{
    if(dry&&b[6])return;
    const k=i*396+3;
    boxes.push([...b,[vertices[k]/.78,vertices[k+1]/.78,vertices[k+2]/.78],tree&&!b[6]&&i<7]);
  });
  return boxes;
}
export function plantGeometry(boxes){
  const m=builder();
  for(const [x,y,z,w,d,h,part,density,color] of boxes)m.box([x,y,z],w,d,h,color,part,density);
  return m.finish();
}

export function foliage(_source,spec,index,far){
  const {box,finish}=builder();
  let seed=index*86561+773;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const k=spec.habit,w=spec.width*.5,tree=index%10<5;
  const green=rgb(spec.leaf),bud=spec.bud==='-'?null:rgb(spec.bud);
  const bark=k==='birch'?[.88,.82,.73]:[.47+rand()*.11,.292+rand()*.07,.189];
  const base=[0,0,0];
  const cone=['fir','pine','whorl','larch'].includes(k);
  const palm=['palm','yucca'].includes(k);
  const flat=['flat','giant'].includes(k);
  const leafy=k==='bloom'&&bud?mix(green,bud,.84):green;
  function line(p,q,width,end,n,color,part=0){
    for(let i=0;i<n;i++){
      const a=mix(p,q,i/n),b=mix(p,q,(i+1)/n);
      const r=width+(end-width)*(i+.5)/n;
      const span=a.map((x,j)=>Math.abs(x-b[j])+r);
      box(mix(a,b,.5),...span,tint(color,.87+.25*rand()),part,.84);
    }
  }
  function blossom(p,r,fruit=false){
    if(!bud)return;
    if(fruit||far){box(p,r*2,r*2,r*2,bud,2);return;}
    box(p,r*1.16,r*1.16,r*1.27,[1,.68,.09],2);
    for(let i=0;i<4;i++)box(radial(p,i*Math.PI/2,r,-r*.12),r,r,r*.96,tint(bud,1+.24*rand()),2);
  }
  // Dense core, interlocking lobes and a broken, lighter outer shell.
  function crown(p,r,h,c,n){
    box(p,r*1.58,r*1.51,h*1.53,tint(c,.87),1,.94);
    if(far)return;
    box(radial(p,.7,r*.08,h*.68),r*1.19,r*1.22,h*.61,tint(c,1.16),1,.67);
    for(let j=0;j<n;j++){
      const a=j*gold,dy=rand()-.45,s=.43+rand()*.39;
      const q=radial(p,a,r*.79,h*dy);
      const col=tint(c,.88+dy*.28+rand()*.31);
      box(q,r*s,r*s,h*(s+.09),col,1,.31+.36*rand());
      if(j%2===0){
        const m=r*(.21+rand()*.21),t=radial(q,a,m*.95,m*(rand()-.39));
        box(t,m,m,m,tint(col,1.1),1,.08+.21*rand());
        if(k==='willow'||k==='giant'&&rand()<.46){
          const len=k==='willow'?.18+.24*rand():.075+.087*rand();
          line(t,radial(t,a,.02,-len),m*.73,m*.35,4,col,1);
        }
      }
    }
  }
  if(tree){
    const width=k==='bottle'?.134:palm?.044:cone?.055:.08;
    const top=cone?.96:palm?.8:flat?.79:.71;
    const lean=(rand()-.5)*(cone?.036:.12);
    const trunk=t=>[lean*t,lean*Math.sin(t*4)*.4,t*top];
    line(trunk(-.045),trunk(1),width,width*.49,far?1:7,bark);
    if(!far){
      for(let i=0;i<5;i++){
        const angle=gold*i,r=width*(1+rand());
        line(trunk(k==='mangrove'?.48:.15),radial(base,angle,r,-.016),width*.7,width*.27,3,bark);
      }
      for(let j=0;j<7;j++){
        const p=radial(trunk(.10+j*.113),j*gold,width*(.48-j*.023),0);
        box(p,width*.28,width*.32,k==='birch'?.014:.073,tint(bark,k==='birch'?.28:.68+rand()*.56));
      }
    }
    if(cone){
      const tiers=far?4:k==='whorl'?5:7;
      for(let i=0;i<tiers;i++){
        const t=i/(tiers-1),p=trunk(.27+.71*t),r=w*(1-.8*t);
        const col=tint(green,.73+t*.51);
        box(p,1.58*r,1.58*r,far?.21:.113,col,1,.9);
        if(!far)for(let j=0;j<6;j++){
          const a=j*gold+i*1.47,q=radial(p,a,r*.76,-.031);
          box(q,r*.65,r*.65,.076,tint(col,.87+.29*rand()),1,.42);
          if(j%2===0)box(radial(q,a,r*.27,-.038),r*.39,r*.39,.062,col,1,.18);
        }
      }
    }else if(palm){
      for(let i=0;i<(far?5:11);i++){
        const a=i*gold,p=trunk(1),q=radial(p,a,w*.46,.11+rand()*.09);
        line(p,q,.067,.093,far?1:3,tint(green,1.09),1);
        line(q,radial(q,a,w*.42,-.08-rand()*.2),.098,.032,far?1:3,green,1);
        if(!far&&i<3)blossom(radial(p,a,.049,-.036),.027,true);
      }
    }else{
      const n=far?4:8;
      for(let j=0;j<n;j++){
        const a=j*gold+rand()*.38,t=j/n;
        const p=trunk(.48+.48*t);
        const q=radial(trunk(1),a,w*(.66-.22*t),flat?.015+.09*t:-.126+.284*t);
        const r=w*(.39+rand()*.14),h=flat?.096:.125+.034*rand();
        if(!far){
          const joint=radial(mix(p,q,.55),a+.6,.031,-.039);
          line(p,joint,width*.6,width*.42,3,bark);
          line(joint,q,width*.44,.014,3,bark);
        }
        crown(q,r,h,tint(leafy,.83+.37*t),7);
        if(!far&&bud&&(j%3===0||k==='fruit'||k==='bloom'))
          blossom(radial(q,a,r*1.05,-.045),k==='bloom'?.028:.021,k!=='bloom');
      }
      crown(radial(trunk(1),0,0,flat?.126:.18),w*.58,.124,tint(leafy,1.18),9);
    }
    if(!far)for(let j=0;j<6;j++){
      box(radial(trunk(.91),gold*j,w*(.39+.5*rand()),rand()*.2),.018,.014,.012,tint(green,1.24),3+13*j,.26);
    }
  }else if(k==='cactus'||k==='pads'){
    box([0,0,.42],.21,.21,.89,green,1);
    for(let j=0;j<(far?2:4);j++){
      const a=j*gold,p=radial(base,a,w*.63,.25+j*.097);
      line([0,0,p[2]],p,.11,.13,1,green,1);
      const q=radial(p,a,0,k==='pads'?.16:.27);
      line(p,q,k==='pads'?.21:.14,.12,1,tint(green,1.16),1);
      if(!far)blossom(radial(q,a,0,.09),.056);
    }
    blossom([0,0,.91],.061);
  }else if(k==='mat'||k==='bush'){
    const n=far?3:6;
    for(let i=0;i<n;i++){
      const a=i*gold,q=radial(base,a,i?w*.55:0,i?.33+rand()*.22:.68);
      if(!far)line(base,q,.069,.041,3,bark);
      crown(q,w*.48,.32,tint(green,.85+rand()*.42),5);
      if(bud&&i%2===0)blossom(radial(q,a,w*.34,.22),.074,/^(Vaccinium|Coffea|Rubus|Berberis)/.test(spec.latin));
    }
  }else{
    const reed=k==='reed'||k==='tuft',fan=k==='fern'||k==='rosette',spike=k==='spike'||k==='banana';
    for(let i=0;i<(far?4:fan?10:8);i++){
      const a=i*gold,r=w*(.35+rand()*.58),h=(reed?.86:fan?.59:.65)*(.64+rand()*.47);
      const q=radial(base,a,r,h),col=tint(green,.74+.54*rand());
      const m=radial(base,a,r*.42,h*(fan?.93:.5));
      const width=reed?.049:k==='banana'?.137:.089;
      line(base,m,width*.66,width,far?1:3,col,1);
      line(m,q,width,width*.46,far?1:3,tint(col,1.16),1);
      if(k==='fern'&&!far)for(const side of [-1,1])
        line(mix(m,q,.42),radial(mix(m,q,.42),a+side*1.13,.124,.065),.055,.029,2,col,1);
    }
    if(bud)for(let i=0;i<(far||spike?1:3);i++){
      const a=i*gold,q=radial(base,a,w*i*.29,.95-i*.11);
      line(base,q,.047,.035,far?1:4,green,1);
      if(spike&&!far)for(let j=0;j<5;j++)blossom(radial(q,gold*j,.045,-.059*j),.055,true);
      else blossom(q,reed?.043:.083,reed);
    }
  }
  return finish();
}

// One instanced mesh per distance band and crown family. Multiple heights,
// irregular spacing and offsets keep the silhouette readable from above.
export function groveMesh(band,conifer=false,mobile=false){
  const {box,finish}=builder();
  const count=band===0?(mobile?8:12):band===1?9:band===2?7:5;
  const colors=(conifer?['155047','225e50','386e55','2d5748']:
    ['296638','407a3c','598a40','327445','266648','618e39']).map(rgb);
  for(let i=0;i<count;i++){
    const a=i*gold,dist=.74*Math.sqrt(i/count);
    const x=Math.cos(a)*dist,y=Math.sin(a)*dist;
    const z=.83+.22*Math.sin(i*3.84+1)+.085*Math.cos(i*7.2);
    const r=(.366+.071*Math.sin(i*7.81+.2))*Math.sqrt(12/count);
    const leaf=colors[i%colors.length];
    if(band===0){
      box([x,y,z*.18],.041,.04,z*.83,[.255,.17,.125]);
    }
    const bottom=band===0?.32:.12;
    box([x,y,z*(bottom+.8)*.5],r*.94,r*.84,z*(.8-bottom),tint(leaf,.76),1,.89);
    const cap=conifer?.62:.79;
    box([x+.09*r*Math.cos(a),y+.15*r*Math.sin(a),z*.77],
      cap*r,.76*r,.37*z,tint(leaf,1.03),1,.64);
    if(band===0){
      const shift=conifer?.04:.19;
      box([x+shift*r*Math.sin(a),y+shift*r*Math.cos(a),z*.97],
        r*(conifer?.3:.53),r*(conifer?.31:.54),z*(conifer?.31:.18),tint(leaf,1.19),1,.39);
    }
  }
  return finish();
}

export function transmission(density,thickness=1){
  return (1-optics.skin)*Math.exp(-thickness*(optics.thin+density*(optics.dense-optics.thin)));
}
