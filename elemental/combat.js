// Public interface. Coordinates and actor speeds are in simulation cells.
const names = ['Llama','Chorro','Soplo','Piedra','Rueda de fuego','Remolino','Vendaval','Temblor',
  'Meteoro','Cura','Rayo','Coraza','Escudo de fuego','Escudo de agua','Escudo de viento','Puño de piedra'];
const recipes = Object.values(Nucleo.FUSOES).map(f => Object.freeze({
  a:f.a,b:f.b,name:f.n,instant:f.si,channel:!!f.seg,charges:f.c||1,
  descriptions:[f.x,...Nucleo.EVO[Nucleo.chaveFusao(f.a,f.b)].x]
}));
const arena = [
  '###############',
  '#.............#',
  '#..P.......P..#',
  '#.............#',
  '#.c.........J.#',
  '#.............#',
  '#~~~.......~~~#',
  '#~~~.......~~~#',
  '#.............#',
  '#..b.......e..#',
  '#.............#',
  '#..P.......P..#',
  '#.............#',
  '###############'
];
let ready;
function loadArt(){ return ready ??= Arte.carrega(atlas); }
function recognize(points){
  const hit=Simbolos.reconhece(points,i=>i<16);
  return hit && hit.nota>=Simbolos.PASSA ? hit.s : -1;
}
let roomId=0;
class Room {
  constructor(options={}) {
    const {width=144,height=120,solid,water,seed=19,map}=options;
    if(!Number.isInteger(width)||!Number.isInteger(height)||width<12||height<12||
       (solid && solid.length!==width*height)||(water && water.length!==width*height))
      throw new RangeError('Dimensiones de sala inválidas');
    this.map=map;
    this.sim=map ? map.luta(map.coisas({},[0,1,2,3],Nucleo.sorteio(seed))) :
      new Nucleo.Luta({W:width,H:height,parede:solid,agua:water,coisas:options.objects,semente:seed});
    this.sim.gesto=1;
    this.sim.rnd=Nucleo.sorteio(seed);
    this.sim.semente=seed;
    this.ground=new Ground(this.sim.f);
    this.actors=this.sim.m;
    this.onEvents=options.onEvents;
    this.clock=0;
    this.inbox=[];
    this.training=!!options.training;
  }
  addActor({x,y,team=0,level=1,forms={},elements=[0,1,2,3],hp=180,bot=false,model=team?1:0}){
    const s=this.sim;
    if(!(x>=3 && y>=3 && x<s.W-3 && y<s.H-3) || s.f.sol[(y|0)*s.W+(x|0)])
      throw new RangeError('Posición bloqueada o fuera de la sala');
    const actor=s.entra({x,y,time:team,els:elements,modelo:model,mag:level,mf:{...forms},hp,
      eu_:team===0,mira:team?16:48,ia:bot?Nucleo.cabeca(s.semente+s.m.length,2,'equilibrado'):null});
    this.inbox.push([]);
    return actor;
  }
  setForm(actor,a,b,level) {
    if(!Number.isInteger(level)||level<1||level>3||!Nucleo.FUSOES[Nucleo.chaveFusao(a,b)])
      throw new RangeError('Forma inválida');
    actor.mf[Nucleo.chaveFusao(a,b)]=level;
  }
  glyph(id,index=0) {
    if(!Number.isInteger(id)||id<0||id>15) throw new RangeError('Símbolo inválido');
    const queue=this.inbox[index];
    if(!queue||queue.length>=4) return false;
    queue.push(id);
    return true;
  }
  cancel(index=0) {
    const a=this.actors[index];
    this.inbox[index].length=0;
    a.mao=a.eco=null;
    a.quis=a.junta=a.canal=0;
  }
  tick(inputs=[]) {
    const s=this.sim;
    const commands=this.actors.map((a,i)=>{
      if(a.ia && !inputs[i]) return undefined;
      const q=inputs[i]||{}, dx=q.dx||0,dy=q.dy||0;
      const pending=this.inbox[i];
      if(this.training && !a.time) a.fol=a.mfol;
      if(q.drawing && a.junta>0) a.junta=Math.max(3,a.junta);
      return {...Nucleo.nada(),mov:dx||dy?((Nucleo.angulo(dx,dy)+2)>>2)%16+1:0,
        mira:q.aimX||q.aimY?Nucleo.angulo(q.aimX||0,q.aimY||0):a.mira,
        des:pending.length && !(a.gelo>0||a.tonto>0)?pending.shift()+1:0,
        seg:+!!q.hold,lan:+!!q.fire,esq:+!!q.dodge};
    });
    const events=s.passo(commands).slice();
    if(this.view){
      this.view.t+=1/30;
      this.trace.passo();
      this.view.conta(s,events,this.actors[0]);
    }
    this.onEvents?.(events,this);
    return events;
  }
  advance(seconds,poll) {
    this.clock+=Math.max(0,Math.min(seconds,.2))*30;
    while(this.clock>=1){ this.tick(poll?.(this) || []); this.clock--; }
  }
  attach(canvas,width=240,height=208) {
    if(!this.map) throw Error('Para dibujar, crea la sala con fromTiles');
    this.stage=new Palco(canvas,width,height);
    this.view=new Vista(this.stage,new UI(this.stage));
    this.trace=new Traco(this.view.U);
    this.view.sala(this.map);
    return this;
  }
  draw(focus=this.actors[0]){
    if(!this.view || !focus) return;
    this.view.camera(0,focus);
    this.view.desenha(this.sim,{eu:focus,gente:[],pecas:[],selos:[],aros:true,risco:this.trace});
    this.trace.desenha();
    if(this.stroke?.length>1) this.trace.linha(this.stroke,-1);
    this.stage.mostra();
  }
  target(x,y){
    const p=this.stage;
    return [(x*p.W+p.cam[0])/Sala.E,(y*p.H+p.cam[1]+Sala.AL)/Sala.E];
  }
}
async function fromTiles(rows=arena,options={}){
  if(rows.length<5 || rows[0].length<5 || rows.some(r=>r.length!==rows[0].length))
    throw new RangeError('El mapa debe ser rectangular');
  await loadArt();
  const id='hd_'+(++roomId);
  const map=new Mapa(id,{l:rows,t:0});
  return new Room({...options,map});
}
function paintGlyph(canvas,id) {
  const w=24;
  canvas.width=canvas.height=w;
  const ctx=canvas.getContext('2d'),bitmap=ctx.createImageData(w,w);
  const P={W:w,H:w,px:bitmap.data};
  new Traco({P}).marca(id,3,3,w-6,Tema.COR8[id&3],{sulco:[80,64,88]});
  for(let i=0;i<P.px.length;i+=4) if(P.px[i]||P.px[i+1]||P.px[i+2]) P.px[i+3]=255;
  ctx.putImageData(bitmap,0,0);
}
return Object.freeze({paintGlyph,Room,fromTiles,recognize,recipes,names,
  symbols:Simbolos.S.slice(0,16).map(s=>s.f[0]),key:Nucleo.chaveFusao,channels});
