// Input rules from Ultimate Wizard's Jornada, in its 120-pixel coordinate space.
import {reconhece,reta,PASSA,VIVO,PERFEITO} from './wizard/symbols.js';
import {Traco} from './wizard/trace.js';

export function readRune(points,final){
  const match=reconhece(points,i=>i<16);
  return match?.nota>=(final?PASSA:VIVO)?match:null;
}

// Ground forward projects to sin(pitch) screen units per metre, while
// ground right projects at full scale. Invert that ratio for diagonal swipes.
export function bearing({heading,pitch},dx,dy){
  return heading+Math.atan2(dx*Math.max(.18,Math.abs(Math.sin(pitch))),-dy);
}

export function writing({ready,face,view,create,launch,hand,notify,now=()=>performance.now()}){
  const canvas=document.createElement('canvas');
  canvas.id='spellInk';canvas.hidden=true;
  document.body.append(canvas);
  const ctx=canvas.getContext('2d'),P={},trace=new Traco({P});
  let image,stroke,scale,elapsed=0;
  function resize(){
    scale=Math.min(innerWidth,innerHeight*.60)/120;
    canvas.width=P.W=Math.ceil(innerWidth/scale);
    canvas.height=P.H=Math.ceil(innerHeight/scale);
    image=ctx.createImageData(P.W,P.H);P.px=image.data;
    stroke=null;trace.vai.length=trace.fa.length=0;
  }
  resize();window.addEventListener('resize',resize);
  const pos=e=>[e.clientX/scale,e.clientY/scale];
  function direction(s){
    return s.vector?bearing(view(),...s.vector):s.base;
  }
  function arrow(s){
    if(s.vector)return Math.atan2(s.vector[0],-s.vector[1]);
    const {heading,pitch}=view(),a=s.base-heading;
    return Math.atan2(Math.sin(a),Math.cos(a)*Math.max(.18,Math.abs(Math.sin(pitch))));
  }
  function aim(s,p){
    const [x,y]=s.pts[0],dx=p[0]-x,dy=p[1]-y;
    const length=Math.hypot(dx,dy);
    s.aim=true;
    // Keeping the last direction inside the dead zone lets the player
    // shorten a throw without snapping back to the walking direction.
    if(length>4)s.vector=[dx,dy];
    // Logical pixels keep the same throw on a phone and a desktop.
    if(length>4||s.distance!=null)s.distance=Math.min(40,Math.max(2,length*.72));
    s.pts=[s.pts[0],p];
  }
  function adjustArea(steps){
    if(!stroke||!ready())return false;
    if(!stroke.aim)aim(stroke,stroke.pts.at(-1));
    stroke.area=Math.min(2,Math.max(.5,stroke.area+steps*.1));
    return true;
  }
  function down(e){
    const p=pos(e),time=now();
    stroke={id:e.pointerId,base:face(),pts:[p],area:1,start:time,last:time,len:0,max:0};
  }
  function read(s,final){
    const match=readRune(s.pts,final);
    if(match){s.match=match;s.at=s.len}
    else if(s.len-s.at>=s.len*.16)s.match=null;
  }
  function append(e){
    const s=stroke,p=pos(e),a=s.pts.at(-1),o=s.pts[0];
    const d=Math.hypot(p[0]-a[0],p[1]-a[1]);
    if(d<.35)return;
    s.last=now();
    s.max=Math.max(s.max,Math.hypot(p[0]-o[0],p[1]-o[1]));
    if(s.aim){
      aim(s,p);return;
    }
    s.len+=d;s.pts.push(p);
    if(s.pts.length>750){stroke=null;return}
    if(s.len>12&&s.pts.length%3===0)read(s,false);
  }
  function move(e){
    if(!stroke||stroke.id!==e.pointerId)return false;
    if(stroke.max<5&&ready())hold(now());
    const events=e.getCoalescedEvents?.();
    for(const p of events?.length?events:[e])if(stroke)append(p);
    return true;
  }
  function hold(now){
    const s=stroke;
    if(!s||s.aim)return;
    // Finish a recognised sign without lifting the finger. Releasing
    // here only stores it. Pull away from this new origin to throw.
    if(now-s.last>260&&s.len>12&&s.checked!==s.len){
      s.checked=s.len;read(s,false);
      if(s.match){
        accept(s);
        const end=s.pts.at(-1);
        s.pts=[end,end];s.aim=true;s.fresh=true;
        return;
      }
    }
    if(!ready())return;
    const quiet=now-s.last,straight=s.len>6?reta(s.pts):0;
    if((s.max<5&&now-s.start>130)||(straight>.9&&quiet>130)||
        (straight>.78&&quiet>210&&!s.match)){
      aim(s,s.pts.at(-1));
    }
  }
  function accept(s){
    const {s:id,nota}=s.match;
    create(id);
    trace.pega(s.pts,id%4,()=>hand().map(n=>n/scale),{perfeito:nota>=PERFEITO});
  }
  function up(e){
    if(!stroke||stroke.id!==e.pointerId)return;
    hold(now());append(e);
    const s=stroke;stroke=null;
    if(!s)return;
    if(s.aim){
      const [[x,y],[a,b]]=s.pts;
      if(ready()&&(!s.fresh||Math.hypot(a-x,b-y)>4))launch(direction(s),true,s.distance,s.area);
      return;
    }
    if(s.len<7)return;
    const straight=reta(s.pts);
    const swipe=()=>{
      const [x,y]=s.pts[0],[u,v]=s.pts.at(-1);
      launch(bearing(view(),u-x,v-y),false);
    };
    if(ready()&&straight>.9)return swipe();
    read(s,true);
    if(s.match)accept(s);
    else if(ready()&&straight>.74)swipe();
    else{
      trace.falha(s.pts);
      notify('Traza un símbolo del grimorio');
    }
  }
  function tick(dt){
    hold(now());
    if(!stroke&&!trace.fa.length&&!trace.vai.length){canvas.hidden=true;return}
    elapsed+=dt;
    if(elapsed<1/30&&!canvas.hidden)return;
    while(elapsed>=1/30){elapsed-=1/30;trace.passo()}
    canvas.hidden=false;P.px.fill(0);
    if(stroke&&!stroke.aim){
      const pts=stroke.pts,el=stroke.match?stroke.match.s%4:-1;
      trace.linha(pts,el);trace.ponta(...pts.at(-1),el);
    }
    trace.desenha();ctx.putImageData(image,0,0);
    if(stroke?.aim){
      const [[x,y],[a,b]]=stroke.pts;
      // A screen-space guide remains readable when the target is behind the camera.
      if(stroke.distance!=null){
        ctx.save();ctx.strokeStyle='#132039';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
        ctx.beginPath();ctx.arc(a,b,5*stroke.area,0,2*Math.PI);ctx.stroke();
        ctx.strokeStyle='#a4fff0';ctx.lineWidth=1;ctx.stroke();ctx.restore();
      }
      ctx.save();ctx.translate(x,y);ctx.rotate(arrow(stroke));
      ctx.strokeStyle='#132039';ctx.fillStyle='#a4fff0';ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(0,0,10,0,2*Math.PI);ctx.fillStyle='#132039a6';ctx.fill();
      ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(5,3);ctx.lineTo(0,0);ctx.lineTo(-5,3);
      ctx.closePath();ctx.fillStyle='#a4fff0';ctx.fill();ctx.stroke();ctx.restore();
    }
  }
  return {down,move,up,tick,adjustArea,get area(){return stroke?.area??1},get distance(){return stroke?.distance},
    cancel(id){if(id==null||id===stroke?.id)stroke=null},
    get active(){return !!stroke},get direction(){return stroke?.aim?direction(stroke):undefined},
    get drawing(){return stroke&&!stroke.aim&&stroke.len>4}};
}
