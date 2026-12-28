// Rebuild the crown from botanical dimensions and the Python reference mesh.
// Vertices carry a 3D anchor, RGB, part and (signed corner, roll, atlas tile).
// The camera only rotates the leaf sprays. Roots, branches and anchors stay put.
const tau=Math.PI*2;
const color=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const tint=(rgb,k)=>rgb.map(x=>x*k);
const at=(p,a,r,h)=>[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r,p[2]+h];
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
export function foliage(source,spec,index,far){
  const vertices=[],base=color(spec.leaf),accent=spec.bud==='-'?null:color(spec.bud);
  const tree=index%10<5,w=spec.width*.5,kind=spec.habit;
  const conifer=['fir','whorl','pine','larch'].includes(kind);
  const palm=kind==='palm'||kind==='yucca';
  let state=index*86561+773;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const wood=kind==='birch'?[.77,.72,.59]:[.33+rand()*.1,.25+rand()*.07,.205];
  const origin=[0,0,0];
  function card(p,r,h,roll,tile,rgb,part=1){
    for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])
      vertices.push(...p,...rgb,part,i*r,j*h,roll,tile);
  }
  function twig(p,q,r,end,col=wood){
    const a=Math.atan2(q[1]-p[1],q[0]-p[0]),b=Math.atan2(Math.hypot(q[0]-p[0],q[1]-p[1]),q[2]-p[2]);
    const n=far?4:r>.018?10:5;
    let prev,top;
    for(let i=0;i<=n;i++){
      const angle=tau*i/n,c=Math.cos(angle),s=Math.sin(angle);
      const v=[Math.cos(a)*c*Math.cos(b)-s*Math.sin(a),Math.sin(a)*c*Math.cos(b)+s*Math.cos(a),-c*Math.sin(b)];
      const u=p.map((x,k)=>x+v[k]*r),t=q.map((x,k)=>x+v[k]*end);
      if(i)for(const z of [prev,u,t,prev,t,top])vertices.push(...z,...col,0,0,0,0,-1);
      prev=u;top=t;
    }
  }
  function limb(p,q,r,end,a){
    const elbow=at(mix(p,q,.53),a,.037,-.021);
    twig(p,elbow,r,r*.62);twig(elbow,q,r*.66,end);
  }
  function flower(p,r,fruit=false){
    if(accent)card(p,r,r,rand()*tau,fruit?13:12,tint(accent,1.25),2);
  }
  if(tree){
    const flat=['bottle','flat'].includes(kind),weeping=kind==='willow';
    const radius=kind==='bottle'?.069:palm?.012:conifer?.017:.022;
    const lean=rand()*tau,tip=at(origin,lean,rand()*.097,conifer?.96:palm?.81:.73);
    const trunk=t=>at(mix(origin,tip,t),lean+2,Math.sin(t*6.28)*.012,0);
    for(let i=0,n=far?1:6;i<n;i++){
      const thickness=t=>radius*(1.03-t*(palm?.31:.78)+.54*Math.exp(-t*14));
      twig(trunk(i/n),trunk((i+1)/n),thickness(i/n)*1.06,thickness((i+1)/n));
    }
    if(!far)for(let j=0;j<7;j++){
      const a=j*2.4,prop=kind==='mangrove';
      limb(trunk(prop?.36:.105),at(origin,a,radius*3+.038+rand()*.045,-.032),radius*.76,.004,a);
      if(!palm&&j%2===0)card(at(trunk(.21+j*.06),a,radius,.02),.055,.07,a,6,tint(base,.64));
    }
    if(conifer){
      const tiers=far?5:9;
      for(let i=0;i<tiers;i++){
        const f=i/tiers,p=trunk(.25+.72*f),span=w*(1-(kind==='whorl'?.53:.85)*f);
        if(far){card(p,span*1.43,.15,(rand()-.5)*.27,2,tint(base,.72+.55*f));continue;}
        for(let j=0;j<7;j++){
          const a=j*2.4+i*5,q=at(p,a,span*(.72+.32*rand()),kind==='whorl'?.013:-.052);
          twig(p,q,.005,.0014);
          card(mix(p,q,.65),span*.82,.076,a,4,tint(base,.78+f*.44));
          card(q,.077,.066,a+.5,4,tint(base,1.05+f*.31));
          if(j===2)flower(q,.012,true);
        }
      }
      card(tip,.065,.098,0,4,tint(base,1.35));
    }else if(palm){
      for(let i=0;i<(far?9:26);i++){
        const a=i*2.4,q=at(tip,a,w*.45,rand()*.19-.089);
        if(!far)twig(tip,q,.005,.0015);
        card(q,w*.26,w*.72,a,kind==='palm'?5:9,tint(base,.82+.52*rand()));
        if(!far&&i<6)flower(at(tip,a,.041,-.04),.028,true);
      }
    }else{
      const nodes=[];
      for(let j=0;j<12;j++){
        const a=j*2.4+rand()*.62,k=j/11;
        const p=trunk(.47+.49*k);
        const q=at(tip,a,w*(.44+.39*rand())*(1-.54*k*k),flat?.03+rand()*.084:-.16+.31*k+rand()*.07);
        nodes.push({p,q,a,k});
      }
      for(const {p,q,a,k} of nodes){
        if(far){
          card(q,w*.72,flat?.146:.22,a,15,tint(base,.84+.49*k));continue;
        }
        const fork=at(mix(p,q,.54),a+1,.046,-.039);
        limb(p,fork,radius*.65,.006,a-.6);
        for(let b=-1;b<=1;b++){
          const t=at(q,a+b*1.8,b===0?.02:w*.21,rand()*.086-.04);
          limb(fork,t,.006,.0019,a+b);
          const scale=w*(.27+.17*rand()),h=(flat?.084:weeping?.24:.123)*(.72+rand()*.6);
          const brightness=.72+k*.43+rand()*.29;
          card(t,scale,h,(rand()-.5)*.82,Math.floor(rand()*3),tint(base,brightness));
          for(let z=0;z<3;z++){
            const ext=at(t,a+z*2.4,scale*.65,h*(rand()-.49));
            card(ext,scale*.62,h*.68,rand()*tau,3,tint(base,brightness*(.81+.42*rand())));
            if(weeping)card(at(ext,0,0,-.12),.045,.21,3.14,6,base);
            if(z===1||kind==='bloom')flower(ext,kind==='bloom'?.042:.015,kind!=='bloom');
          }
        }
      }
      if(kind==='fruit'&&!far)for(let i=0;i<10;i++)flower(at(trunk(.3+.05*i),2.4*i,.025,0),.032,true);
    }
    if(!far)for(let i=0;i<15;i++){
      card(at(tip,2.4*i,w*(.31+rand()*.54),rand()*.26-.23),.006,.01,i,7,tint(base,1.46),3+13*i);
    }
  }else if(kind==='cactus'||kind==='pads'){
    // Fleshy stems have volume and no leaf canopy.
    for(let i=0;i<source.length;i+=7)vertices.push(...source.subarray(i,i+7),0,0,0,-1);
  }else{
    const bush=['bush','mat'].includes(kind),grass=kind==='tuft'||kind==='reed';
    const n=far?3:bush?16:grass?7:14;
    for(let i=0;i<n;i++){
      const a=i*2.4,p=at(origin,a,w*(.2+.52*rand()),.29+rand()*.36);
      const col=tint(base,.81+.55*rand());
      if(bush){
        if(!far)twig(origin,p,.012,.004);
        card(p,w*(far?.86:.51),far?.55:.35,a,far?1:3,col);
        if(!far)card(at(p,a,.12,.16),.16,.19,a,6,tint(col,1.08));
      }else{
        const tile=grass?11:kind==='fern'?8:kind==='banana'?7:kind==='spike'?9:6;
        const q=at(origin,a,w*rand()*.62,.25+rand()*.16);
        card(q,w*(grass?.78:kind==='banana'?.58:.39),q[2]*1.19,(rand()-.5)*1.45,tile,col);
      }
      if(!far&&accent&&i%2===0){
        const fruit=/^(Vaccinium|Coffea|Arctostaphylos|Rubus|Berberis)/.test(spec.latin);
        const top=at(p,a,w*.18,bush?.21:.38);
        if(!bush)twig(origin,top,.011,.005,tint(base,.68));
        if(kind==='spike'||kind==='banana'){
          for(let j=0;j<6;j++)flower(at(top,j*2.4,.024,-j*.049),.039);
        }else if(grass)card(top,.035,.107,0,7,accent,2);
        else flower(top,fruit?.045:.069,fruit);
      }
    }
  }
  return new Float32Array(vertices);
}

// A far instance stands for a grove. Overlapping sprays keep parallax at
// grazing angles, while the ground material carries the smaller gaps.
export function groveMesh(band){
  const data=[];
  const n=[5,8,11,10,9,8][band];
  for(let i=0;i<n;i++){
    const a=i*2.4,dist=.62*Math.sqrt(i/n);
    const z=.74+.27*Math.sin(i*4.7);
    const p=[dist*Math.cos(a),dist*Math.sin(a),z];
    const r=.55+.14*Math.sin(7*i);
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])
      data.push(...p,.16*z,.43*z,.213*z,1,r*x,r*y,a,15);
  }
  return new Float32Array(data);
}
