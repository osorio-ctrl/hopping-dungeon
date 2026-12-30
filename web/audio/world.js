import {sampler,clamp} from './bank.js';
import {animal,profile} from './fauna.js';
import {species} from '../fauna/species.js';
import {offset} from '../magic/coordinates.js';
import {front,index,N,X,Z} from '../leviatham/homes.js';

const {hypot,min,max,cos,sin,abs}=Math;
const random=()=>.94+.12*Math.random();
export function surface(state,site,shore,pond,rock,log){
 if(state.deck)return 'hard';
 if(pond?.ice>.04||site?.cover===15)return 'snow';
 if(pond?.depth>.02||state.walkZ<.24&&shore<3)return 'water';
 if(log)return 'wood';
 if(rock||site?.cover===13)return 'hard';
 if(shore<23&&state.walkZ<9||site?.biome===13&&site.cover===16)return 'sand';
 if(site?.cover===16||state.walkZ>3200)return 'hard';
 return 'grass';
}
export function nearestDoor(homes,q){
 if(!homes)return Infinity;
 const here=index(q.x,q.z);
 let best=Infinity;
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
   const cell=here+i+j*N;
   if(!homes.doors[cell])continue;
   const room=homes.room(X(cell),Z(cell),q.y);
   if(!room||room.j!==0)continue;
   const p=front(room.p,2.5);
   best=min(best,hypot(p.x-q.x,p.z-q.z,p.y-q.y));
 }
 return best;
}

export function foley(ctx,bus,noise,embedded){
 const bank=sampler(ctx,bus,noise,embedded),{ready,clip,tone,bed}=bank;
 const recent=new WeakMap();
 let last=-1,travel=0,inWater=false,airborne=false,nearDoor=false,parry=false,low=false,joy=false,angry=false;
 let prev,oldCar,rev=0,voiceTime=0,nextAnimal=0,drift=0;
 function voice(key){
   if(ctx.currentTime<voiceTime&&key!=='pain'||!ready(key,key==='pain'?.46:4))return;
   voiceTime=ctx.currentTime+(key==='pain'?.82:1.35);
   if(key==='pain')clip(key,.87,random(),0,0,.21);
   if(key==='anger')clip(key,.59,.94,0,0,.44,.72);
   if(key==='sad'){tone(1390,395,.8,.11,0,0,'noise',.21);clip(key,.74,.89,0,.18,.35)}
   if(key==='joy'){
     // Two short, rising exhalations cut from a male effort.
     clip(key,.38,1.12,0,0,.535,.15);clip(key,.31,1.01,0,.165,.535,.205);
     tone(1220,515,.42,.071,0,.19,'noise',.06);
   }
 }
 function cue(key,strength=1,pan=0){
   if(!Number.isFinite(strength+pan)||strength<=0)return;
   if(['pain','anger','joy','sad'].includes(key)){voice(key);return}
   if(!ready('fx-'+key,key==='swing'?.29:key==='bow'?.1:key==='flute'?1.25:.085))return;
   if(key==='swing'){
     tone(440,3100,.093,.38*strength,pan-.15,0,'noise',.045);
     tone(3140,234,.23,.48*strength,pan+.15,.074,'noise',.027);
     tone(940,515,.21,.032*strength,pan,.05);
   }else if(key==='flute'){
     for(const [f,t,d] of [[587,.01,.22],[880,.22,.29],[784,.48,.58]]){
       tone(f*.984,f*1.005,d,.18,0,t,'sine',.042);
       tone(f*2,f*2.007,d,.034,0,t,'sine',.053);
       tone(f*2.9,f*2.1,d,.098,0,t,'noise',.025,4);
     }
   }else if(key==='pet'){
     animal(bank,{id:'giyerno',size:.45},.89);
   }else if(key==='wings'){
     for(let i=0;i<3;i++)tone(530,1950,.127,.24,pan,i*.125,'noise',.04);
   }else if(key==='fallWood'){
     tone(119,34,.57,.29*strength,pan);clip('chop',strength,.63,pan);
     clip('leaf',.73*strength,.72,pan,.14);
   }else if(key==='shield'){
     clip('block',.59,.87,pan);clip('shield',1.21,random(),pan,.025);
   }else if(key==='bow'){
     clip(key,.54+.34*strength,.88+.18*strength,pan);
     tone(1220,4580,.19,.15*strength,pan,.045,'noise');
   }else clip(key,strength,random(),pan);
 }
 function faunaTick(now,ctxWorld,day,sub){
   const {fauna,field,boss,observer:q,state}=ctxWorld;
   if(now<nextAnimal||state.deck||q.range>280)return;
   nextAnimal=now+.21;
   let choice,weight=0;
   const check=(list,ghost)=>{
     for(const a of list||[]){
       if(a.dead||a.hp===0||!Number.isFinite(a.lon+a.lat)||abs(a.lat-q.lat)>.005)continue;
       const s=species[a.kind];
       if(!s||s.body==='fungus')continue;
       const p=profile(s),alert=!!a.attack,memo=recent.get(a);
       if(memo&&memo.until>now&&(!alert||memo.attack===a.attack))continue;
       if(!alert&&p.movement&&!(a.speed>.0001||a.alt&&s.body==='jelly'))continue;
       if(!alert&&s.body==='bird'&&(s.nocturnal?day>0:day<-.05)&&Math.random()<.95)continue;
       const [x,y]=offset(q,a),z=ghost?a.z:(a.g?.h??0)+(a.alt||0);
       const d=hypot(x,y,z-(q.altitude??q.walkZ??0)),r=ghost?max(50,p.range):p.range;
       if(!(d<r))continue;
       const wet=!!a.g?.water&&a.alt<-.4;
       const gain=(1-d/r)**1.4*(wet!==sub&&!ghost?.21:1);
       const score=gain*(alert?4:.48+Math.random());
       if(score>weight){
         const h=q.follow?.heading??q.heading??0;
         choice={s,a,ghost,alert,gain,pan:(x*cos(h)-y*sin(h))/max(2,d)};
         weight=score;
       }
     }
   };
   check(fauna.actors,false);
   if(!boss.dead)check(field.spirits?.filter(a=>a.mode==='chase'||boss.visible&&a.mode==='orbit'),true);
   if(choice&&weight>.018){
     const {s,a,ghost,alert,gain,pan}=choice;
     recent.set(a,{until:now+(alert?2:5+8*Math.random()),attack:a.attack});
     animal(bank,s,gain*(ghost?.68:.84),pan,ghost,alert);
     nextAnimal=now+(alert?.41:1.1+1.7*Math.random());
   }
 }
 function street(q,boss,h){
   const door=nearestDoor(boss.streets?.homes,q);
   if(!nearDoor&&door<6.8){cue('open');nearDoor=true}
   if(nearDoor&&door>7.1){cue('close');nearDoor=false}
   let car,d=72;
   for(const a of boss.cars||[]){
     if(a.destroyed||a.state!=='road')continue;
     const dist=hypot(a.x-q.x,a.z-q.z,a.y-q.y);
     if(dist<d){d=dist;car=a}
   }
   if(!car){oldCar=null;bed('engine',0);return}
   const v=.78*(1-d/72)**2,x=car.x-q.x,z=car.z-q.z;
   const pan=(x*cos(h)+z*sin(h))/max(1,d);
   const approach=-car.speed*(x*car.fx+z*car.fz)/max(1,d);
   const hz=(car.type>=7?41:car.type===3?94:62)+abs(car.speed)*2.35;
   const f=hz*clamp(340/(340-approach),.81,1.23);
   if(!Number.isFinite(f+pan)||!ready('engine',.14))return;
   bed('engine',v,clamp(f/93,.64,2.18),pan);
   if(car.stun>.25&&ready('collision',1.05))clip('crash',v,random(),pan);
   if(car.stall>2.7&&ready('horn',10))clip('horn',v,random(),pan);
   if(car.braking&&car.speed>10&&ready('skid',2.2))clip('tyres',v,.94,pan,0,0,.62);
   if(car!==oldCar)rev=f;
   for(const n of [1,2,4])tone(n*rev,n*f,.32,v*.15/n,pan,0,'triangle',.11);
   tone(880,410,.31,v*(.06+.012*abs(car.speed)),pan,0,'noise',.11);
   if(car.braking&&car.speed>8&&ready('brakes',1.6))tone(2200,1150,.37,.07*v,pan,0,'noise',.052,12);
   oldCar=car;rev=f;
 }
 function rolling(q,scree,flora){
   for(const log of flora.logs){
     if(!log.grounded||log.still>.4)continue;
     const [x,y]=offset(q,log);
     const d=hypot(x+(log.a[0]+log.b[0])*.5,y+(log.a[1]+log.b[1])*.5);
     const v=hypot(log.va[0]+log.vb[0],log.va[1]+log.vb[1])*.5+abs(log.spin)*log.r;
     if(v<.24||d>32||!ready('timber',max(.13,.49/(1+v))))continue;
     const gain=(1-d/32)*min(1,.23+v*.16);
     clip('wood',gain,.57*random());tone(148,48,.22,gain*.23);
   }
   for(const b of scree.bodies){
     if(!b.moved||b.sleep>.4||abs(b.w)>.84)continue;
     const d=hypot(...offset(q,b)),v=hypot(b.u,b.v);
     if(d>25||v<.15||!ready('rocks',max(.098,.38/(1+v))))continue;
     const gain=(1-d/25)*min(.88,.14+v*.13);
     clip('grit',gain,random()*.78);tone(270,58,.23,gain*.3,0,0,'noise');
   }
 }
 function tick(world,wind,day,sub){
   const now=ctx.currentTime;
   const {state,observer:q,face,boss,scree,flora,shore,waterState}=world;
   const body=state.body,deck=state.deck,local=q===state&&state.range<=120;
   const dt=last<0?0:min(.2,now-last);last=now;
   const outdoor=!state.map&&!sub&&!deck&&q.range<180;
   const site=flora.info.site;
   const forest=outdoor&&(site?.cover>0&&site.cover<=5||flora.trunks.length>0);
   const active=!boss.frozen&&!world.paused;
   bed('leaves',active&&forest?.22+wind*.76:0,.83+.31*wind);
   bed('crickets',active&&outdoor&&day<-.05&&!body.swimming&&site?.cover>0&&site.cover<15?clamp(-day*3)*.63:0);
   let speed=state.scout?.speed||0;
   if(q===state.free&&prev?.ref===q&&dt>0)speed=hypot(...offset(prev,q),prev.altitude-q.altitude)/dt;
   prev={ref:q,lon:q.lon,lat:q.lat,altitude:q.altitude};
   drift+=(clamp((speed-12)/73)-drift)*.35;
   const jet=active&&!sub?drift:0;
   bed('gust',jet>.028?jet:0,.87+.59*jet);
   bed('window',jet>.06?jet*.81:0,.87+jet*.39);
   if(!active||!local||!deck)bed('engine',0);
   if(!active)return;
   if(jet>.03){
     tone(85,205,.21,jet*(.67+.23*sin(32*now)),0,0,'noise',.065,.64);
     tone(1980,730,.2,jet*.27,sin(now*4)*.48,0,'noise',.05,.81);
   }
   if(local&&deck)street(deck,boss,state.follow?.heading??state.heading??0);else nearDoor=false;
   if(!deck&&!state.map)faunaTick(now,world,day,sub);
   if(local&&!deck&&ready('rolling',.09))rolling(q,scree,flora);
   if(!local||state.dead){travel=0;airborne=inWater=false;return}
   if(!!body.swimming!==inWater){
     cue('splash',inWater?.68:1);travel=0;inWater=!!body.swimming;
   }
   const lifted=body.lift>.035;
   const landed=airborne&&!lifted&&!inWater;airborne=lifted;
   if(lifted||body.speed<.05)travel=0;
   else travel+=dt*body.speed;
   const stride=inWater?max(1.45,body.speed*.51):clamp(.91+body.speed*.117,1,2.28);
   if(landed||travel>=stride){
     travel=0;
     if(inWater){
       clip('water',.88,.74*random(),sin(now)*.3,0,0,.7);
       tone(1070,240,.47,.24,0,0,'noise',.13);
     }else{
       const material=surface(state,site,deck?Infinity:shore.shoreDistance(state),deck?null:waterState.at(state),!deck&&scree.bodies.some(b=>hypot(...offset(state,b))<b.r),
         !deck&&flora.logs.length&&flora.top(state.lon,state.lat,state.walkZ-1)>state.walkZ-.1);
       clip(material,landed?1.19:.68,random(),0,0,0,.46);
     }
   }
   if(state.parry&&!parry)cue('shield');
   parry=!!state.parry;
   if(face){
     if(face.anger>.72&&!angry)voice('anger');
     if(face.joy>.65&&!joy)voice('joy');
     if(face.anger>.72||face.anger<.31)angry=face.anger>.72;
     if(face.joy>.65||face.joy<.3)joy=face.joy>.65;
   }
   if(state.hp<.44&&!low&&now>voiceTime){voice('sad');low=true}
   if(state.hp>.63)low=false;
 }
 return {tick,cue,bank};
}
