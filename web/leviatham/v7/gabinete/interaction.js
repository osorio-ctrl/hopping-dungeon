// One articulated assembly for each range in the original V7 instance buffer.
// All positions are in deck-local metres. Physics never follows a camera cut.
(()=>{
 const {sin,cos,abs,min,max,exp,hypot,PI}=Math,clamp=(n,a,b)=>max(a,min(n,b));
 const labels={door:'Puerta',slide:'Corredera',window:'Ventana',cloth:'Cortinas',tap:'Grifo',stove:'Fogón',oven:'Horno',switch:'Interruptor',fan:'Ventilador'};
 function kind(k,tag,w,h,d){
  if(k==='door')return tag===2?'slide':'door';
  if(/^window\d/.test(k))return 'window';
  if(k==='curtains')return 'cloth';
  if(k==='switch')return 'switch';
  if(/Grifo|Ducha/.test(k))return 'tap';
  if(/Placa de cocción|Cocina compacta/.test(k))return 'stove';
  if(/Horno/.test(k))return 'oven';
  if(/Ventilador de techo/.test(k))return 'fan';
  if(/obj:(Luminaria|Flexo|Lámpara)/.test(k))return 'switch';
  if(!tag&&max(w,h,d)<1.7&&/^(obj:|fish|loaf|shroom|fruit|carrot|mug|bottle|kettle|pie|book)/.test(k))return 'item';
 }
 function pin(list,start,end,k,x,y,z,w,h,d,a,tag){
  const type=kind(k,tag,w,h,d);
  if(!type&&tag)return;
  const name=k.replace(/^obj:/,'');
  list.push({k,x,y,z,w,h,d,a,tag,type,name:labels[type]||name,start,end});
 }
 function rect(o,t){
  let a=o.a,x=o.x,z=o.z;
  if(o.type==='slide'){
   const shift=clamp(t,0,1)*o.w*.5,w=o.w-shift*2;
   return {a,x:x+cos(a)*shift,z:z+sin(a)*shift,c:cos(a),s:sin(a),w,d:o.d,h:o.h,y:o.y,bound:(w+o.d)*.5,retracted:w<.01}
  }
  else{
   a+=t;
   x+=(cos(a)-cos(o.a))*o.w/2;z+=(sin(a)-sin(o.a))*o.w/2;
  }
  return {a,x,z,c:cos(a),s:sin(a),w:o.w,d:o.d,h:o.h,y:o.y,bound:(o.w+o.d)*.5}
 }
 function touches(b,x,z,r){
  if(b.retracted)return false;
  const u=x-b.x,v=z-b.z;
  return hypot(max(0,abs(u*b.c+v*b.s)-b.w/2),max(0,abs(v*b.c-u*b.s)-b.d/2))<r;
 }
 function dynamics(native){
  const {SPH,ignite,burn,flameAlpha}=native;
  const fluid=new SPH(96),fire=[];
  let n=0,clock=0;
  function step(dt,sources){
   clock+=dt;
   while(clock>=1/90){
    clock-=1/90;
    for(const o of sources){
     const s=o.state;
     if(!s.on)continue;
     s.emit=(s.emit||0)+(o.type==='tap'?76:34)/90;
     if(s.emit<1)continue;
     s.emit--;
     if(o.type==='tap'){
      if(n>=fluid.capacity)continue;
      const i=n++,f=fluid;
      f.x[i]=o.x+sin(o.a)*o.d*.325;f.z[i]=o.z-cos(o.a)*o.d*.325;f.y[i]=o.y+o.h*.74;
      f.u[i]=sin(o.a)*.35;f.v[i]=-1.3;f.w[i]=-cos(o.a)*.35;
      f.bowl??=new Float32Array(f.capacity);f.bowl[i]=max(.045,o.y+.045);
     }else if(fire.length<72){
      const h=o.y+o.h*(o.type==='oven'?.4:1);
      const front=o.type==='oven'?o.d*.59:0;
      fire.push(ignite(Math.random,{x:o.x-sin(o.a)*front,y:o.z+cos(o.a)*front,z:h},.18));
     }
    }
    if(n){
     const f=fluid;f.solve(n,.082,3.5);
     for(let i=n-1;i>=0;i--){
      f.u[i]+=f.ax[i]/90;f.v[i]+=(f.ay[i]-9.81)/90;f.w[i]+=f.az[i]/90;
      f.x[i]+=f.u[i]/90;f.y[i]+=f.v[i]/90;f.z[i]+=f.w[i]/90;
      if(f.y[i]<f.bowl[i]){
       if(f.v[i]<-2.4){f.y[i]=f.bowl[i];f.v[i]*=-.24;f.u[i]+=.55*sin(i*4);f.w[i]+=.55*cos(i*4)}
       else{n--;for(const k of ['x','y','z','u','v','w','bowl'])f[k][i]=f[k][n]}
      }
     }
    }
    for(let i=fire.length-1;i>=0;i--){
     const p=fire[i];p.age+=1/90;
     if(p.age>p.life){fire.splice(i,1);continue}
     if(p.kind==='flame')burn(p,1/90,0,.35);
     p.x+=p.u/90;p.y+=p.v/90;p.z+=p.w/90;
    }
   }
  }
  function paint(out,i){
   function voxel(x,y,z,r,h,R,G,B,m){
    out.set([x,y,z,r,h,r,R,G,B,1,0,m,0,0,0,0],i);i+=16;
   }
   for(let j=0;j<n;j++)voxel(fluid.x[j],fluid.y[j],fluid.z[j],.072,.087,.27,.85,1,5);
   for(const p of fire){
    const smoke=p.kind==='smoke',r=p.r*(smoke?.65:1.5)*flameAlpha(p.age/p.life);
    voxel(p.x,p.z,p.y,r,r*1.5,smoke?.45:1,smoke?.43:.27+.51*p.heat,smoke?.4:.08,smoke?9:6);
   }
  }
  return {step,paint,get count(){return n+fire.length},get liquid(){return n},get flames(){return fire.length}}
 }
 function create(base,parts,store={},scene=null,native=globalThis.V7Native){
  const states=store.states??=new Map(),air=[],fixtures=[],moves=[];
  const raw=new Float32Array(base);
  const hasBoard=parts.some(o=>/Tabla de corte|Encimera|Mesa de amasado/.test(o.k));
  const out=new Float32Array(raw.length+(168+(hasBoard?3800:0))*16);
  let used=raw.length;
  out.set(raw);
  const physics=dynamics(native);
  let dirty=true,settled=false,changed=false,grip=null,reach=0,last=null;
  const hands={R:null,L:null},releases=[],weights={R:0,L:0};
  let available;
  function freeHand(p){
   const free=p?.available??available??['R'];
   return free.find(side=>!hands[side]);
  }
  function selectHeld(o){
   if(o&&hands[o.side]===o){grip=o;return true}
   return false;
  }
  function releaseHand(o){
   if(!o)return;
   hands[o.side]=null;
   if(o.body)o.body.held=false;
   delete o.state.pos;o.state.on=false;dirty=true;
   grip=hands.R||hands.L;
  }
  store.lit??=true;
  const matched=new Set();
  for(const o of parts){
   // Keep closed sliding panels legible even in a cutaway.
   if(scene&&!scene.exterior&&(o.type==='door'||o.type==='slide')){
    for(let i=o.start;i<o.end;i+=16)raw[i+12]=out[i+12]=0;
   }
   const id=o.k+'@'+[o.x,o.y,o.z].map(x=>Math.round(x/.043)).join(',');
   const s=o.state=states.get(id)||{id,t:0,velocity:0,on:false};
   states.set(id,s);
   const b=o.tag?null:scene?.things.find(b=>{
    const [x,y,z]=b.home||[b.x,b.y,b.z];
    return !matched.has(b)&&abs(x-o.x)<.035&&abs(y-o.y)<.035&&abs(z-o.z)<.035
   });
   o.body=b;
   if(b){
    // Keep interaction targets on the moved display. Vertex offsets
    // still use the immutable original home of the rendered assembly.
    matched.add(b);moves.push(o);
    if(!b.freed&&(b.x!==b.home?.[0]||b.z!==b.home?.[2])&&b.home){
     o.baseX=o.x;o.baseZ=o.z;
     o.x=b.x;o.z=b.z;
    }
    if(b.displayOnly)o.type=b.forSale?'sale':null;
    else if(b.purchased||!o.type&&b.meta?.pickup&&b.mobile)o.type='item';
    if(o.type==='item'&&!b.mobile)o.type=null;
    if(o.type==='item'||o.type==='sale')o.name=b.name;
   }
   if(!o.type)continue;
   if(o.type==='door'||o.type==='slide'||o.type==='window'){
    if(scene){
     const door=scene.doors?.find(d=>Math.abs(o.y)<.15&&Math.hypot(d.center[0]-o.x,d.center[1]-o.z)<.12);
     if(door?.bar){s.bar=door.bar;Object.assign(s.bar,rect(o,s.t));if(s.bar.dead)s.consumed=true}
     if(!s.bar){s.bar=rect(o,s.t);s.bar.leaf=o.type!=='window'}
     if(o.type==='window')s.bar.walkThrough=true;
     if(!scene.solids.includes(s.bar)&&!door?.bar)scene.solids.push(s.bar);
     if(scene.blocks&&!scene.blocks.includes(s.bar))scene.blocks.push(s.bar)
     o.bar=s.bar;
    }
    air.push(o);
   }else if(!b&&scene?.blocks&&['cloth','switch','fan','tap','stove','oven'].includes(o.type)){
    // Fixtures are targetable without creating new movement blockers.
    o.bar=s.bar??=rect(o,0);
    if(!scene.blocks.includes(o.bar))scene.blocks.push(o.bar);
   }
   if(['tap','oven','stove'].includes(o.type))fixtures.push(o);
  }
  // Pair by original opening, not the centre of a swinging sash.
  const curtains=parts.filter(o=>o.type==='cloth');
  for(const o of air)if(o.type==='window'){
   let best=1.05;
   for(const c of curtains){
    const d=hypot(c.x-o.x,c.z-o.z,c.y-o.y);
    if(d<best&&abs(cos(c.a-o.a))>.995){best=d;o.curtain=c}
   }
  }
  function covered(o){
   const c=o.curtain;
   return !!c&&!c.bar?.dead&&!c.state.consumed&&c.state.t>=.93;
  }
  const choices=parts.filter(o=>o.type&&!o.state.consumed);
  function nearby(p){
   const result=[];
   for(const o of choices){
    if(o.body?.dead||o.body?.stored||o.bar?.dead||o.state.consumed||o.side&&hands[o.side]===o)continue;
    const q=o.body||(o.bar?.leaf?o:o.bar)||o;
    o.distance=hypot(q.x-p.x,q.z-p.z);
    // A sink can be behind a full-width counter. The valve is reachable
    // from the work side, but never through a closed partition.
    if(o.distance>(o.type==='tap'?6.8:['window','cloth'].includes(o.type)?4.5:3.7)+min(o.w*.5,1.65))continue;
    if(scene&&scene.solids.some(b=>b!==o.bar&&(b.isWall||b.leaf)&&!b.dead&&b.y<2.6&&b.y+b.h>1.4&&[.14,.28,.42,.56,.70,.84].some(t=>touches(b,p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t,.36))))continue;
    result.push(o);
   }
   const score=o=>o.distance-(o.bar?.leaf&&o.distance<3.9?5:0);
   return result.sort((a,b)=>score(a)-score(b));
  }
  function use(o,p){
   if(!o||o.body?.dead||o.body?.stored||o.bar?.dead||o.state.consumed||!choices.includes(o))return false;
   if(p&&!nearby(p).includes(o))return false;
   const s=o.state;
   const side=freeHand(p);
   if(o.type==='sale'||o.type==='item'){
    if(!side||o.body?.held||o.side&&hands[o.side]===o)return false;
   }
   if(o.type==='sale'){
    const b=o.body;
    if(!p||!b.forSale||!api.market?.buyItem?.())return false;
    Object.assign(b,{displayOnly:false,forSale:false,purchased:true,mobile:true,parent:null,rel:'libre'});
    if(b.meta.collision&&b.h>.18)scene.solids.push(b);
    o.type='item';
   }
   if(o.type==='item'){
    grip=hands[side]=o;o.side=side;s.on=true;
    if(o.body)o.body.held=true;
   }else if(o.type==='switch'){store.lit=!store.lit;s.on=!store.lit}
   else{
    s.on=!s.on;
    if(o.type==='door'&&s.on&&abs(s.t)<.04)s.sign=p&&((p.z-o.z)*cos(o.a)-(p.x-o.x)*sin(o.a))<0?1:-1;
   }
   if(o.type==='stove'||o.type==='oven')changed=true;
   last=o;if(side)o.side=side;reach=side ? .55 : 0;dirty=true;return true;
  }
  function drop(p,launch=false){
   if(!grip)return false;
   const o=grip,b=o.body;
   if(b){
    const r=min(.52,max(b.w,b.d)*.5);
    const h=(launch?[0]:[0,.55,-.55,1.1,-1.1,1.7,-1.7]).map(a=>p.heading+a)
      .find(a=>[.36,.74,1.1,1.46].every(d=>scene.valid(p.x+sin(a)*d,p.z-cos(a)*d,r,1.95,b)));
    if(h==null)return false;
    const x=p.x+sin(h)*1.46,z=p.z-cos(h)*1.46;
    Object.assign(b,{x,z,y:2.02,held:false});
    releases.push({b,dx:sin(h),dz:-cos(h),power:launch?8:.14});
   }
   releaseHand(o);return true
  }
  function snack(){
   if(!grip)return null;
   const n=grip.name;
   if(/^(Botella de leche|Tarro de yogur|Vaso de agua|Café)$/.test(n))return ['Beber',/Café/.test(n)?2:1];
   if(/^(Tomate|Manzana|Fruta|Queso|Pan|Bollo|Hogaza|Zanahoria|Pera|fruit|loaf|carrot|pie)$/i.test(n))return ['Comer',/Queso|Pan|Bollo|Hogaza|loaf/i.test(n)?9:0];
   return null;
  }
  function consume(player){
   const info=snack();
   if(!info||player&&!player.serveMeal?.({dish:grip.name,effects:[[info[1],.25,12]]}))return false;
   const o=grip;
   releaseHand(o);
   o.state.consumed=true;
   if(o.body)o.body.dead=true;
   return true;
  }
  function tick(dt,p){
   let next=dirty||physics.count>0,anim=false;
   dt=clamp(dt,0,.1);
   available=p?.available;
   reach=max(0,reach-dt);
   for(const side of ['R','L']){
    const o=hands[side];
    if(o?.body?.dead)releaseHand(o);
    else if(o&&p?.available&&!p.available.includes(side)){
     const free=freeHand(p);
     if(free){hands[side]=null;hands[free]=o;o.side=free}
     else{selectHeld(o);if(!drop(p))releaseHand(o)}
    }
    const held=hands[side],key=side==='R'?'houseHand':'houseLeft';
    const w=weights[side]=clamp(weights[side]+(held?1:-1)*dt*3.2,0,1);
    if(!p?.body)continue;
    const touch=last?.side===side&&reach>0;
    if(held||touch||w)p.body[key]={source:store,hold:!!held,weight:held||w?w*w*(3-2*w):sin(PI*reach/.55),
      height:held||w?2.05:clamp(last.y+last.h*.5,1.4,2.72),bearing:held||w?p.heading:Math.atan2(last.x-p.x,p.z-last.z)};
    else if(p.body[key]?.source===store)p.body[key]=null;
   }
   for(const o of choices){
    const s=o.state;
    if(o.bar?.dead||o.body?.dead){
      if(!o.broken){o.broken=true;s.consumed=true;s.on=false;next=changed=true}
      continue;
    }
    if(o.type==='item'){
     if(hands[o.side]===o){
      const d=o.side==='L'?p?.body?.houseLeftPalm:p?.body?.housePalm;
      const dest=p?(d?[p.x+d[0],d[2]-o.h*.5,p.z-d[1]]:[p.x+sin(p.heading)*1.1,2,p.z-cos(p.heading)*1.1]):[o.x,o.y+.84,o.z];
      const weight=1-exp(-dt*19);
      s.pos??=[o.x,o.y,o.z];dest.forEach((n,j)=>s.pos[j]+=(n-s.pos[j])*weight);
      next=true;
     }else if(s.pos){delete s.pos;next=true}
     continue;
    }
    if(o.type==='fan'){
     s.velocity+=(Number(s.on)*4-s.velocity)*(1-exp(-dt*3));
     if(s.velocity>.001){s.t=(s.t+s.velocity*dt)%(2*PI);next=true}
     continue;
    }

    if(o.lastPose!==s.t){next=true;o.lastPose=s.t}
    const goal=s.on?(o.type==='door'?(s.sign||-1)*Math.PI:o.type==='window'?1.28:1):0;
    if(abs(goal-s.t)+abs(s.velocity)<.0005)continue;
    const steps=max(1,Math.ceil(dt*120)),h=dt/steps;
    for(let j=0;j<steps;j++){
     // Torque from a damped hinge closer. Resolve contact before accepting
     // each substep so a closing leaf cannot cross a stationary capsule.
     const rate=o.type==='cloth'?6:o.type==='door'?9:11;
     s.velocity+=((goal-s.t)*rate*rate-1.82*rate*s.velocity)*h;
     const t=s.t+s.velocity*h;
     if(o.bar&&o.type!=='cloth'){
      const b=rect(o,t);
      if(p&&b.y<3.511&&touches(b,p.x,p.z,.96)&&!touches(o.bar,p.x,p.z,.96)){
       s.velocity*=-.08;s.on=!s.on;break;
      }
      Object.assign(o.bar,b);
     }
     s.t=t;
    }
    if(abs(goal-s.t)+abs(s.velocity)<.0005){s.t=goal;s.velocity=0;if(o.bar&&o.type!=='cloth')Object.assign(o.bar,rect(o,s.t));settled=true}
    else anim=true;
    next=true;
   }
   if(physics.count||fixtures.some(o=>o.state.on)){physics.step(dt,fixtures);next=true}
   for(const o of moves){
    const b=o.body;
    if(o.wasStored!==b.stored||o.lastX!==b.x||o.lastY!==b.y||o.lastZ!==b.z||b.dead!==o.wasDead){
     o.wasStored=b.stored;o.lastX=b.x;o.lastY=b.y;o.lastZ=b.z;o.wasDead=b.dead;next=true
    }
   }
   for(const o of air)if(o.curtain&&o.shaded!==covered(o)){
    o.shaded=covered(o);next=changed=true;
   }
   if(api.kitchen?.tick(dt))next=true;
   if(next)paint();
   dirty=false;
   if(settled&&!anim){changed=true;settled=false}
   return next;
  }
  function paint(){
   out.set(raw);out.fill(0,raw.length);
   for(const o of parts){
    const s=o.state,t=s.t,b=o.body;
    const pos=s.pos||b&&[b.x,b.y,b.z];
    const tap=o.type==='tap'&&o.k.includes('Grifo'),cold=(o.type==='oven'||o.type==='stove')&&!s.on;
    if(!o.shaded&&!t&&!pos&&!b?.dead&&!o.bar?.dead&&!s.consumed&&!tap&&!cold)continue;
    for(let i=o.start;i<o.end;i+=16){
     if(b?.stored||b?.dead||o.bar?.dead||s.consumed||o===api.kitchen?.knife&&api.kitchen.state.stroke>0){out[i+3]=out[i+4]=out[i+5]=0;continue}
     if(pos){out[i]+=pos[0]-(o.baseX??o.x);out[i+1]+=pos[1]-o.y;out[i+2]+=pos[2]-(o.baseZ??o.z)}
     if(cold&&raw[i+11]===6){
      out[i+11]=7;out[i+6]*=.27;out[i+7]*=.26;out[i+8]*=.25;
     }
     if(tap){
      out[i]=2*o.x-raw[i];out[i+2]=2*o.z-raw[i+2];
      out[i+9]*=-1;out[i+10]*=-1;continue
     }
     if(o.shaded&&raw[i+11]===5){
      out[i+11]=4;
      for(let k=6;k<=8;k++)out[i+k]*=.4;
     }
     if(!t)continue;
     const u=raw[i+13],v=raw[i+15],ca=cos(o.a),sa=sin(o.a);
     let a=0,l=0,r=0;
     if(o.type==='door'||o.type==='window'){
      a=t;l=(u+o.w*.5)*(cos(a)-1)-v*sin(a);r=(u+o.w*.5)*sin(a)+v*(cos(a)-1);
     }else if(o.type==='slide'){
      // Pocket track. Hide only the portion that has passed the jamb.
      l=clamp(t,0,1)*o.w;
      const over=u+l+raw[i+3]*.5-o.w*.5;
      if(over>=raw[i+3]){out[i+3]=out[i+4]=out[i+5]=0;continue}
      if(over>0){l-=over*.5;out[i+3]-=over}
     }
     else if(o.type==='cloth'&&raw[i+11]===4){
      const q=clamp(t+.025*sin(PI*t)*sin(5*raw[i+14]),0,1);
      const hem=raw[i+14]/o.h,span=.209-.14*sin(PI*hem);
      const pleat=clamp((.468-abs(u)/o.w)/span,0,1);
      l=(Math.sign(u)*o.w*(.47-pleat*.46)-u)*q;
      out[i+3]*=1+1.6*q;r=.057*q*sin(24*u);
     }else if(o.type==='fan'){a=t;l=u*(cos(a)-1)-v*sin(a);r=u*sin(a)+v*(cos(a)-1)}
     else if(o.k==='switch'){out[i+1]-=.075*t}
     out[i]+=l*ca-r*sa;out[i+2]+=l*sa+r*ca;
     out[i+9]=cos(o.a+a);out[i+10]=sin(o.a+a);
    }
   }
   physics.paint(out,raw.length);
   used=raw.length+physics.count*16;
   if(api.kitchen)used=api.kitchen.paint(out,used)||used;
  }
  function lighting(){
   const a=out.slice(0,raw.length);
   const virtual=[];
   for(const o of air){
    if(covered(o)){
     // Solid backing in the light volume spans gaps between pleats.
     // This also seals the opening when the glass swings out of the wall.
     for(let i=o.start;i<o.end;i+=16)if(a[i+11]===5)a[i+11]=4;
     virtual.push(o.x,o.y+o.h/2,o.z,o.w+.14,o.h+.14,.31,0,0,0,cos(o.a),sin(o.a),4,0,0,0,0);
    }else if(abs(o.state.t)>.2&&o.tag===1&&!o.bar?.dead)
     virtual.push(o.x,o.y+o.h/2,o.z,o.w,o.h,.05,1,1,1,cos(o.a),sin(o.a),5,1,0,0,0);
   }
   const data=new Float32Array(a.length+virtual.length);data.set(a);data.set(virtual,a.length);return data;
  }
  const api={get live(){return out.subarray(0,used)},parts,choices,nearby,store,physics,out,raw,tick,use,drop,lighting,get grip(){return grip},
   hands,selectHeld,freeHand,
   releaseGrip(){releaseHand(grip);reach=0},
   clearHands(){releaseHand(hands.R);releaseHand(hands.L);reach=weights.R=weights.L=0},
   snack,consume,takeRelease(){return releases.shift()},
   relight(){const r=changed;changed=false;return r}};
  if(hasBoard)api.kitchen=globalThis.V7Kitchen?.make(api);
  return api;
 }
 globalThis.V7Kit={create,pin,rect,touches};
})();
