import {sampler,clamp} from './bank.js';
import {animal,profile,attackSound,inWater as animalInWater} from './fauna.js';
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

// Mix short, different sections of loose masonry with individual stone
// contacts. Larger bodies resonate lower. Only the impact has a bass thud.
export function stoneSound({clip,tone},radius,speed,gain,pan,impact,wait=0){
 const rate=clamp(.84/Math.sqrt(radius+.21),.43,1.4)*random();
 const crunch=impact?1.67+Math.random()*.55:3.12+Math.random()*1.44;
 const length=impact?.39:.245+Math.random()*.11;
 clip('rubble',gain*(impact?.77:.83),rate,pan,wait,crunch,length,.028,.21);
 clip('pebble',gain*(impact?1.25:.49),rate*(.72+Math.random()*.27),pan,wait+.011,0,.34,.003,.21);
 if(!impact){
   tone(175*rate,84*rate,.25,.22*gain,pan,wait,'noise',.065,.92);
   tone(102*rate,63*rate,.093,.066*gain,pan,wait,'sine',.018);
 }
 if(impact){
   const power=gain*clamp(speed/7,.23,1);
   tone(148*rate,49*rate,.19,.19*power,pan,wait,'sine',.005);
   tone(395*rate,87*rate,.28,.44*power,pan,wait,'noise',.009,.83);
   if(speed>4)clip('pebble',.63*gain,rate*1.15,pan*.8,wait+.084+Math.random()*.064,0,.23);
 }
}

// Both takes have a creak, a release and a later metallic clack.
// Slice in source time so that changing the pitch never includes the clack.
export function bowSlice(drawing,power){
 const rate=drawing?.33+.16*power:.88+.18*power;
 const offset=drawing?1.113:1.248;
 return {rate,offset,length:(drawing?.069:.31)/rate};
}

export function foley(ctx,bus,noise,embedded){
 const bank=sampler(ctx,bus,noise,embedded),{ready,clip,tone,bed}=bank;
 const played=new WeakSet(),recent=new WeakMap(),rockSteps=new WeakMap();
 let last=-1,travel=0,inWater=false,airborne=false,nearDoor=false,parry=false,low=false,joy=false;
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
 function drawString(pull,pan,wait=0){
   const {rate,offset,length}=bowSlice(true,pull);
   clip('bow',1.55+pull*1.05,rate,pan,wait,offset,length,.038,.11);
   tone(275+205*pull,350+200*pull,.174,.19,pan,wait,'noise',.045,2.4);
   tone(1330+870*pull,1840+540*pull,.165,.079,pan,wait,'noise',.054,1.3);
   tone(182+83*pull,211+91*pull,.149,.078,pan,wait,'noise',.029,14);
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
   }else if(key==='draw'){
     drawString(strength,pan);
   }else if(key==='drawDemo'){
     for(let i=1;i<=4;i++)drawString(i/4,pan,(i-1)*.123);
   }else if(key==='bow'){
     const {rate,offset,length}=bowSlice(false,strength);
     clip('bow',.69+.32*strength,rate,pan,0,offset,length,.007,.18);
     tone(1250,3880,.19,.11*strength,pan,.027,'noise');
   }else if(key==='arrowRock'){
     clip('arrowRock',strength*.54,.74*random(),pan);
     tone(590,156,.14,.26*strength,pan,0,'noise',.006);
   }else if(key==='rollDemo'){
     stoneSound(bank,.72,5,1,-.55,true);
     for(let i=1;i<=9;i++)stoneSound(bank,.72,5-i*.44,.8-i*.062,-.55+i*.11,false,i*.109+i*i*.01);
   }else if(key==='dropDemo'){
     stoneSound(bank,.94,9,1,pan,true);
     stoneSound(bank,.94,3,.56,pan,true,.39);
     stoneSound(bank,.94,1.8,.25,pan,true,.54);
   }else clip(key,strength,random(),pan);
 }
 function faunaTick(now,ctxWorld,day,sub){
   const {fauna,field,boss,observer:q,state}=ctxWorld;
   if(q.range>280)return;
   const deck=state.deck,ambient=!deck&&now>=nextAnimal,h=q.follow?.heading??q.heading??0;
   if(ambient)nextAnimal=now+.21;
   let choice,weight=0,first,second;
   // Sample the same terrain, pose and depth used to draw each nearby animal.
   // Never gate the strike on the less frequent ambient call scheduler.
   function check(list,ghost){
     for(const a of list||[]){
       const p=a.attack;
       if(a.dead||a.hp===0||(!ambient&&!p))continue;
       if(p&&(played.has(p)||p.time<p.wind-.04||p.time>p.wind+.31))continue;
       if(!p&&((recent.get(a)||0)>now||ghost&&a.mode!=='chase'&&!(boss.visible&&a.mode==='orbit')))continue;
       const s=species[a.kind];
       if(!s||s.body==='fungus')continue;
       let x,y,d;
       if(deck){
         if(!a.resident||!a.street||!p)continue;
         x=a.street.x-deck.x;y=deck.z-a.street.z;
         d=hypot(x,y,a.street.y-deck.y);
       }else{
         if(!Number.isFinite(a.lon+a.lat)||abs(a.lat-q.lat)>.005)continue;
         [x,y]=offset(q,a);
         const z=ghost?a.z:(a.g?.h??0)+(a.alt||0);
         d=hypot(x,y,z-(q.altitude??q.walkZ??0));
       }
       const r=p?clamp(30+(a.size||s.size)*3,30,150):max(ghost?50:0,profile(s).range);
       if(!(d<r))continue;
       const wet=ghost?!a.resident&&a.z<0:animalInWater(a,s);
       const gain=(1-d/r)**1.4*(wet!==sub?(p?.55:.32):1);
       const pan=(x*cos(h)-y*sin(h))/max(2,d);
       if(p){
         played.add(p);
         recent.set(a,now+1.4);
         const hit={s,wet,gain,pan};
         if(!first||gain>first.gain){second=first;first=hit}
         else if(!second||gain>second.gain)second=hit;
         continue;
       }
       if(s.body==='bird'&&(s.nocturnal?day>0:day<-.05)&&Math.random()<.95)continue;
       const score=gain*(.48+Math.random());
       if(score>weight){choice={s,a,ghost,gain,pan};weight=score}
     }
   }
   if(!deck)check(fauna.visible??fauna.actors,false);
   if(!boss.dead)check(field.spirits,true);
   if(first){
     attackSound(bank,first.s,first.wet,first.gain,first.pan);
     if(second)attackSound(bank,second.s,second.wet,.72*second.gain,second.pan);
     nextAnimal=max(nextAnimal,now+.55);
   }else if(choice&&weight>.018){
     const {s,a,ghost,gain,pan}=choice;
     recent.set(a,now+5+8*Math.random());
     animal(bank,s,gain*(ghost?.68:.94),pan,ghost);
     nextAnimal=now+1.1+1.7*Math.random();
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
   // Keep the loudest collision and the nearest audible roll in a crowd.
   let hit,roll;
   const h=q.follow?.heading??q.heading??0;
   for(const b of scree.bodies){
     if(!b.moved||b.sleep>.4||!b.r)continue;
     const [x,y]=offset(q,b),d=hypot(x,y,(b.z??0)-(q.walkZ??0));
     if(d>35)continue;
     const pan=clamp((x*cos(h)-y*sin(h))/max(1,d),-.87,.87);
     const attenuation=(1-d/35)**2*clamp(.47+.65*b.r,.46,1.25);
     const v=hypot(b.u,b.v);
     if(b.hitAge<.18&&b.hitSpeed>1.6){
       const gain=attenuation*clamp(.21+b.hitSpeed*.108);
       if(!hit||gain>hit.gain)hit={r:b.r,v:b.hitSpeed,gain,pan};
       b.hitSpeed=0;
     }
     if(!b.grounded||v<.18)continue;
     const path=b.travelled||0;
     if(path<(rockSteps.get(b)??.04))continue;
     rockSteps.set(b,path+clamp(b.r*(.49+.52*Math.random()),.12,.91));
     const gain=attenuation*clamp(.06+v*.13,0,.87);
     if(!roll||gain>roll.gain)roll={r:b.r,v,gain,pan};
   }
   if(hit)stoneSound(bank,hit.r,hit.v,hit.gain,hit.pan,true);
   if(roll&&!hit)stoneSound(bank,roll.r,roll.v,roll.gain,roll.pan,false);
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
   if(!state.map)faunaTick(now,world,day,sub);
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
     if(face.joy>.65&&!joy)voice('joy');
     if(face.joy>.65||face.joy<.3)joy=face.joy>.65;
   }
   if(state.hp<.44&&!low&&now>voiceTime){voice('sad');low=true}
   if(state.hp>.63)low=false;
 }
 return {tick,cue,bank};
}
