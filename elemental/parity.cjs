// Optional visual regression. Run after build.py --verify, with @napi-rs/canvas installed.
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(__dirname+'/dist/'+file,'utf8');
const raw=file=>read('original/'+file);
function context(){
  const c=vm.createContext({document:{createElement:()=>createCanvas(1,1)},devicePixelRatio:1,
    atob,Response,Blob,DecompressionStream,cv:createCanvas(480,416)});
  c.window=c;
  vm.runInContext('let randSeed=918; Math.random=()=>((randSeed=(Math.imul(randSeed,1664525)+1013904223)>>>0)/4294967296)',c);
  return c;
}
async function run(){
  const source=context(),port=context();
  const files='magias nucleo mentes fusoes pesos evolui simbolos palco efeitos ui traco montagem formas vista encanto';
  for(const name of files.split(' ')) vm.runInContext(raw(name+'.js'),source,{filename:name});
  await source.Arte.carrega(JSON.parse(raw('arte.json')));
  vm.runInContext(read('combat.js'),port,{filename:'combat.js'});
  let count=0;
  for(const [a,b] of [[6,8],[0,1],[1,2],[0,10],[3,7]]){
    const room=await port.DungeonCombat.fromTiles();
    const m=room.addActor({x:74,y:94,hp:5000});
    room.addActor({x:74,y:52,team:1,hp:5000,elements:[1,2,3,0]});
    room.attach(port.cv);
    room.setForm(m,a,b,3); room.glyph(a);room.glyph(b);
    const {Nucleo:N,Mapa,Palco,Vista,UI,Traco}=source;
    const tilemap=new Mapa('reference'+count,{l:Array.from(room.map.l),t:0});
    const L=tilemap.luta(tilemap.coisas({},[0,1,2,3],N.sorteio(19)));
    L.gesto=1;L.rnd=N.sorteio(19);L.semente=19;
    const hero=L.entra({x:74,y:94,time:0,els:[0,1,2,3],modelo:0,eu_:true,mag:1,mira:48,hp:5000,mf:{[N.chaveFusao(a,b)]:3}});
    L.entra({x:74,y:52,time:1,els:[1,2,3,0],modelo:1,mag:1,mira:16,hp:5000,mf:{}});
    const P=new Palco(source.cv,240,208),V=new Vista(P,new UI(P)),trace=new Traco(V.U);
    V.sala(tilemap);
    for(let t=0;t<64;t++){
      const fire=t===4 && b!==10,hold=b===10 && t>=4;
      const es=L.passo([{...N.nada(),mira:48,des:t===0?a+1:t===1?b+1:0,lan:+fire,seg:+hold},{...N.nada(),mira:16}]);
      V.t+=1/30;trace.passo();V.conta(L,es,hero);V.camera(0,hero);
      V.desenha(L,{eu:hero,gente:[],pecas:[],selos:[],aros:true,risco:trace});trace.desenha();P.mostra();
      room.tick([{aimY:-1,fire,hold}]);room.draw();
      assert.equal(room.sim.soma(),L.soma());
      assert.equal(room.stage.part.length,P.part.length);
      assert(source.cv.data().equals(port.cv.data()),'Different RGBA pixels at '+[a,b,t]);
      count++;
    }
    console.log(a,b,'64/64 frames identical');
  }
  console.log('Identical rendered frames:',count);
}
run().catch(err=>{console.error(err.stack.slice(-1200));process.exitCode=1});
