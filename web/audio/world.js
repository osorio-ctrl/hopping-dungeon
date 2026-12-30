import {sampler,clamp,motors} from './bank.js';
import {animal,profile,attackSound,inWater as animalInWater} from './fauna.js';
import {species} from '../fauna/species.js';
import {resident} from '../fauna/contact.js';
import {limbContacts} from './contacts.js';
import {pathFor,project,doppler} from './distance.js';
import {offset,point} from '../magic/coordinates.js';
import {front,index,N,X,Z} from '../leviatham/homes.js';

const {hypot,min,max,abs}=Math;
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
export function nearestDoor(homes,q,closest){
 if(!homes)return Infinity;
 const here=index(q.x,q.z);
 let best=Infinity;
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
   const cell=here+i+j*N;
   if(!homes.doors[cell])continue;
   const room=homes.room(X(cell),Z(cell),q.y);
   if(!room||room.j!==0)continue;
   const p=front(room.p,2.5);
   const d=hypot(p.x-q.x,p.z-q.z,p.y-q.y);
   if(d<best){best=d;if(closest)Object.assign(closest,p)}
 }
 return best;
}

// Both rock contacts use the former log roll. The physics sets the
// strength and spacing of the initial hit, bounces and rolling contacts.
export function stoneSound({clip,tone},radius,gain,pan=0,wait=0){
 const rate=clamp(.76/Math.sqrt(.8+radius),.46,1.06);
 clip('wood',gain,rate*random(),pan,wait);
 tone(193*rate,69*rate,.22,gain*.23,pan,wait);
}

// Each log contact uses the former falling-rock impact, including the
// secondary clatter on fast rolls.
export function rollingTimberSound({clip,tone},radius,speed,gain,pan=0,wait=0){
 const rate=clamp(.84/Math.sqrt(radius+.21),.43,1.4)*random();
 clip('rubble',gain*.77,rate,pan,wait,1.67+Math.random()*.55,.39,.028,.21);
 clip('pebble',gain*1.25,rate*(.72+Math.random()*.27),pan,wait+.011,0,.34,.003,.21);
 const power=gain*clamp(speed/7,.23,1);
 tone(148*rate,49*rate,.19,.19*power,pan,wait,'sine',.005);
 tone(395*rate,87*rate,.28,.44*power,pan,wait,'noise',.009,.83);
 if(speed>4)clip('pebble',.63*gain,rate*1.15,pan*.8,wait+.084+Math.random()*.064,0,.23);
}

// Both takes have a creak, a release and a later metallic clack.
// Slice in source time so that changing the pitch never includes the clack.
export function bowSlice(drawing,power){
 const rate=drawing?.33+.16*power:.88+.18*power;
 const offset=drawing?1.119:1.248;
 return {rate,offset,length:(drawing?.073:.31)/rate};
}

// A submerged pull displaces water without breaking the surface. Keep
// the wash broadband and use only the soft swish of the water recordings.
export function swimSound({clip,tone},kind,power,wait=0){
 const submerged=kind==='pull',entry=kind==='entry';
 const center=submerged?230:entry?540:680;
 const gain=power*(submerged?.115:entry?.094:.052);
 tone(center,center,submerged?.38:.29,gain,0,wait,'noise',.073,.65);
 if(!submerged)clip('water',power*(entry?.33:.19),entry?.86:.98,0,wait,1.1,entry?.26:.19,.037,.12);
}

export function foley(ctx,bus,noise,embedded){
 const bank=sampler(ctx,bus,noise,embedded),{ready}=bank,bed=(...args)=>bank.bed(...args);
 const played=new WeakSet(),recent=new WeakMap(),rockSteps=new WeakMap();
 // Nearby individuals and even different species can share a recording.
 // Keep that voice quiet for a while, independently of the actor cooldown.
 const nextVoice=new Map();
 const beats=new WeakMap();
 let scene,lastWake,doorAt;
 const at=(source={local:[0,0,1.4]},range,ref)=>project(bank,scene&&pathFor(scene,source,range,ref));
 let last=-1,nearDoor=false,parry=false,low=false,joy=false;
 let prev,voiceTime=0,nextAnimal=0,drift=0;
 function voice(key,{clip,tone}=at()){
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
 function drawString({clip,tone},pull,pan,wait=0){
   const {rate,offset,length}=bowSlice(true,pull);
   // Bring the quiet creak forward independently of the release transient.
   clip('bow',5.8+pull*3.4,rate,pan,wait,offset,length,.024,.11);
   tone(275+205*pull,350+200*pull,.174,.37,pan,wait,'noise',.045,2.4);
   tone(1330+870*pull,1840+540*pull,.165,.17,pan,wait,'noise',.054,1.3);
   tone(182+83*pull,211+91*pull,.149,.15,pan,wait,'noise',.029,14);
 }
 function cue(key,strength=1,pan=0,source){
   const out=key==='mothWind'?at(source,255,82):at(source,key==='flute'?200:85,key==='flute'?21:9);
   const {clip,tone}=out;
   if(!Number.isFinite(strength+pan)||strength<=0)return;
   if(['pain','anger','joy','sad'].includes(key)){voice(key,out);return}
   if(!ready('fx-'+key,key==='mothWind'?.36:key==='swing'?.29:key==='bow'?.1:key==='flute'?1.25:.085))return;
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
     animal(out,{id:'giyerno',size:.45},.89);
   }else if(key==='mothWind'){
     const gain=strength*(scene?.sub ? .23 : 1);
     clip('gust',1.5*gain,.77,pan,0,.19,.92,.14,.22);
     tone(420,85,.89,.36*gain,pan,0,'noise',.15,.73);
     tone(1750,390,.59,.104*gain,pan,.08,'noise',.11,.62);
   }else if(key==='flap'){
     tone(860,226,.21,.33*strength,pan,0,'noise',.061,.9);
     clip('gust',.67*strength,1.52,pan,0,.37,.21,.037,.16);
   }else if(key==='wings'){
     for(let i=0;i<3;i++)tone(530,1950,.127,.24,pan,i*.125,'noise',.04);
   }else if(key==='fallWood'){
     tone(119,34,.57,.29*strength,pan);clip('chop',strength,.63,pan);
     clip('leaf',.73*strength,.72,pan,.14);
   }else if(key==='shield'){
     clip('block',.59*strength,.87,pan);clip('shield',1.21*strength,random(),pan,.025);
   }else if(key==='draw'){
     drawString(out,strength,pan);
   }else if(key==='drawDemo'){
     for(let i=1;i<=4;i++)drawString(out,i/4,pan,(i-1)*.123);
   }else if(key==='bow'){
     const {rate,offset,length}=bowSlice(false,strength);
     clip('bow',1.65+.85*strength,rate,pan,0,offset,length,.007,.18);
     tone(1250,3880,.19,.27*strength,pan,.027,'noise');
   }else if(key==='arrowRock'){
     clip('arrowRock',strength*.54,.74*random(),pan);
     tone(590,156,.14,.26*strength,pan,0,'noise',.006);
   }else if(key==='rollDemo'){
     stoneSound(bank,.72,1,-.55);
     for(let i=1;i<=9;i++)stoneSound(bank,.72,.8-i*.062,-.55+i*.11,i*.109+i*i*.01);
   }else if(key==='dropDemo'){
     stoneSound(bank,.94,1,pan);
     stoneSound(bank,.94,.56,pan,.39);
     stoneSound(bank,.94,.25,pan,.54);
   }else if(key==='timber'){
     for(let i=0;i<5;i++)rollingTimberSound(bank,.52,5-i*.65,.78,pan,i*.18);
   }else clip(key,strength,random(),pan);
 }
 function footMaterial(local){
   const {state,flora,shore,waterState,scree,ground}=scene;
   if(state.deck)return 'hard';
   const q=point(state,local[0],local[1]),h=ground?.(q.lon,q.lat)??state.walkZ;
   const rock=scree?.top?.(q.lon,q.lat,h)??h;
   const wood=flora.top?.(q.lon,q.lat,rock)??rock;
   return surface({walkZ:wood},flora.info.site,shore?.shoreDistance(q)??Infinity,waterState?.at(q),
     rock>h+.018,wood>rock+.018);
 }
 const contacts=limbContacts((kind,local,power)=>{
   const out=at({local},kind==='land'||kind==='splash'?82:48,8);
   if(kind==='pull'||kind==='entry'||kind==='exit')return swimSound(out,kind,power);
   const {clip,tone}=out;
   if(kind==='grip'){
     clip(footMaterial(local),power,1.11,0,0,0,.18,.004,.13);
   }else if(kind==='splash'){
     clip('splash',power*.52,.96,0,0,0,.74,.025,.16);
   }else{
     const material=footMaterial(local);
     clip(material,power,random()*(kind==='land'?.84:1),0,0,0,.46,.004,.13);
     if(kind==='land')tone(133,46,.19,power*.14,0,0,'sine',.009);
     if(kind==='roll')tone(470,113,.34,power*.28,0,0,'noise',.048,.83);
   }
 });
 function frame(world,dt,sub){
   scene=world;world.sub=sub;
   contacts(world,dt);
   if(world.paused||world.boss.frozen||world.state.map)return;
   const {state,arrows}=world;
   const wake=world.wake;
   if(wake&&wake!==lastWake){
     lastWake=wake;
     if(ready('wake',wake.crossing?.15:.38)){
       const out=at(wake,120,21),v=clamp(.11*wake.volume+.012*wake.speed,.04,.81);
       out.tone(165,48,.6,v,0,0,'noise',.064,.64);
       if(wake.crossing)out.clip('splash',v,.61);
     }
   }
   if(!world.pose||!arrows?.length||!ready('flight',.05))return;
   let best;
   for(const a of arrows){
     if(a.stuck||a.age<.04)continue;
     const [x,y,z]=a.p;
     const path=pathFor(world,{local:[x,y,z+state.body.lift]},34,5);
     if(!path.gain||best&&best.path.d<=path.d)continue;
     best={a,path};
   }
   if(best){
     const {a,path}=best,[u,v,w]=a.v,[x,y,z]=path.direction;
     const speed=hypot(u-(state.air?.u||0),v-(state.air?.v||0),w-(state.air?.w||0));
     const pitch=doppler(-(x*u+y*v+z*w)/max(.1,path.d),path.speed);
     if(speed>13)project(bank,path).tone(1360*pitch,1080*pitch,.13,1.1*clamp((speed-13)/30),0,0,'noise',.043,3);
   }
 }
 function faunaTick(now,world,day,sub){
   const {fauna,field,boss,state}=world;
   const deck=state.deck,ambient=!deck&&now>=nextAnimal;
   if(ambient)nextAnimal=now+.21;
   let choice,weight=0,first,second,wing;
   function check(list,ghost){
     for(const a of list||[]){
       if(a.dead||a.hp===0)continue;
       const p=a.attack,s=species[a.kind];
       if(!s||s.body==='fungus')continue;
       const coast=s.body==='bird'&&a.coast;
       let flap=false;
       if(coast){
         const beat=Math.floor((coast.beat+Math.PI)/(2*Math.PI));
         flap=beats.has(a)&&beats.get(a)<beat&&coast.stroke>.17&&coast.fold<.7;
         beats.set(a,beat);
       }
       if(!p&&!ambient&&!flap||deck&&(!a.resident||!a.street))continue;
       const wet=ghost?!a.resident&&a.z<0:animalInWater(a,s);
       // The simulation list also contains animals outside the view and
       // below the draw limit. Keep offscreen attack warnings audible.
       if(!p&&wet&&state.body.swimming&&!resident(a.actor??a))continue;
       const source=deck?{street:a.street}:{actor:a,ghost};
       const size=a.size||s.size||1;
       const voice=profile(s);
       const r=p?clamp(30+size*3,30,150):max(ghost?50:0,voice.range);
       const path=pathFor(world,source,r,r*.21);
       if(!path.gain)continue;
       if(wet!==sub)path.gain*=p?.55:.32;
       const gain=path.gain;
       if(flap&&path.d<22){
         const strength=clamp(size*.34,.1,1)*coast.stroke;
         if(!wing||strength*gain>wing.score)wing={path,strength,score:strength*gain};
       }
       if(p){
         if(played.has(p)||p.time<p.wind-.04||p.time>p.wind+.31)continue;
         const actor=a.actor??a;
         played.add(p);recent.set(actor,max(recent.get(actor)||0,now+2.5));
         const hit={s,wet,gain,path};
         if(!first||gain>first.gain){second=first;first=hit}
         else if(!second||gain>second.gain)second=hit;
         continue;
       }
       if(!ambient||(recent.get(a.actor??a)||0)>now||(nextVoice.get(voice.kind)||0)>now)continue;
       if(ghost&&a.mode!=='chase'&&!(boss.visible&&a.mode==='orbit'))continue;
       if(s.body==='bird'&&(s.nocturnal?day>0:day<-.05)&&Math.random()<.95)continue;
       const score=gain*(.48+Math.random())*(a.mode==='flee'||a.mode==='chase'?1.35:1);
       if(score>weight){choice={s,a,ghost,path};weight=score}
     }
   }
   if(!deck)check(fauna.visible??fauna.actors,false);
   if(!boss.dead)check(field.spirits,true);
   if(wing&&ready('wing',.095)){
     // Air through feathers, independent of the unmodified field recording.
     project(bank,wing.path).clip('gust',.56*wing.strength,1.8,0,0,.37,.16,.039,.15);
   }
   if(first){
     attackSound(project(bank,first.path),first.s,first.wet);
     if(second)attackSound(project(bank,second.path),second.s,second.wet,.72);
     nextAnimal=max(nextAnimal,now+1.5);
   }else if(choice&&weight>.018){
     const {s,a,ghost,path}=choice;
     recent.set(a.actor??a,now+13+10*Math.random());
     nextVoice.set(profile(s).kind,now+8+6*Math.random());
     animal(project(bank,path),s,ghost?.68:.94,0,ghost);
     nextAnimal=now+3.5+3*Math.random();
   }
 }
 let engines=new Set();
 const collisions=new WeakSet();
 function fadeMotors(next=new Set()){
   for(const car of engines)if(!next.has(car))bed(motors[car.type],0,1,0,car);
   engines=next;
 }
 function street(q,boss){
   const closest={},door=nearestDoor(boss.streets?.homes,q,closest);
   if(!nearDoor&&door<6.8){doorAt={street:closest};cue('open',1,0,doorAt);nearDoor=true}
   if(nearDoor&&door>7.1){cue('close',1,0,doorAt);nearDoor=false}
   const ear=scene.deckEye||q,nearby=[],next=new Set();
   for(const car of boss.cars||[]){
     const hit=car.collision;
     if(hit&&!collisions.has(hit)){
       collisions.add(hit);
       const out=at({street:hit},156,18);
       out.clip('crash',clamp(.23+Math.sqrt(hit.impulse)*.21,.28,1.55),1);
     }
     if(car.destroyed||car.state!=='road'||!motors[car.type])continue;
     const d=hypot(car.x-ear.x,car.z-ear.z,car.y-ear.y);
     if(d<78)nearby.push({car,d,rank:d*(engines.has(car)?.88:1)});
   }
   // Hysteresis prevents two nearly equidistant engines swapping each frame.
   nearby.sort((a,b)=>a.rank-b.rank);
   for(const {car,d} of nearby.slice(0,4)){
     const path=pathFor(scene,{street:car},78,10);
     if(!path.gain)continue;
     const approach=-car.speed*((car.x-ear.x)*car.fx+(car.z-ear.z)*car.fz)/max(1,d);
     const speed=abs(car.speed),truck=car.type===4||car.type>=7;
     const gear=Math.min(4,Math.floor(speed/(truck?5:7)));
     const load=clamp(speed/((truck?6:8)+gear*(truck?4:5)));
     const rpm=1+load*(truck?.48:car.type===3?.92:.67);
     const rate=rpm*doppler(approach,path.speed);
     const gain=(truck?.64:.53)*(.65+.35*load)*(car.braking?.84:1);
     bed(motors[car.type],gain*path.gain,rate,path.pan,car);
     next.add(car);
     const out=project(bank,path);
     if(car.stall>2.7&&ready('horn',10))out.clip('horn',.78,random());
     if(car.braking&&speed>10&&ready('skid',2.2))out.clip('tyres',.78,.94,0,0,0,.62);
   }
   fadeMotors(next);
 }
 function rolling(scree,flora){
   for(const log of flora.logs){
     if(!log.grounded||log.still>.4)continue;
     const v=hypot(log.va[0]+log.vb[0],log.va[1]+log.vb[1])*.5+abs(log.spin)*log.r;
     if(v<.24)continue;
     const mid=i=>(log.a[i]+log.b[i])*.5;
     const path=pathFor(scene,{...point(log,mid(0),mid(1)),z:mid(2)},44,8);
     if(!path.gain||!ready('timber',max(.13,.49/(1+v))))continue;
     const gain=clamp((.13+v*.16)*(.55+log.r),.05,1.25);
     rollingTimberSound(project(bank,path),log.r,v,gain);
   }
   // Rank using perceived pressure but apply the path only at playback.
   let hit,roll;
   for(const b of scree.bodies){
     if(!b.moved||b.sleep>.4||!b.r)continue;
     const path=pathFor(scene,b,49,7);
     if(!path.gain)continue;
     const mass=clamp(.47+.65*b.r,.46,1.25);
     const v=hypot(b.u,b.v);
     if(b.hitAge<.18&&b.hitSpeed>1.6){
       const gain=mass*clamp(.21+b.hitSpeed*.108),score=gain*path.gain;
       if(!hit||score>hit.score)hit={r:b.r,gain,path,score};
       b.hitSpeed=0;
     }
     if(!b.grounded||v<.18)continue;
     const distance=b.travelled||0;
     if(distance<(rockSteps.get(b)??.04))continue;
     rockSteps.set(b,distance+clamp(b.r*(.49+.52*Math.random()),.12,.91));
     const gain=mass*clamp(.06+v*.13,0,.87),score=gain*path.gain;
     if(!roll||score>roll.score)roll={r:b.r,gain,path,score};
   }
   const event=hit||roll;
   if(event)stoneSound(project(bank,event.path),event.r,event.gain);
 }
 function tick(world,wind,day,sub){
   const now=ctx.currentTime;
   scene=world;world.sub=sub;
   const {state,observer:q,face,boss,scree,flora}=world;
   const body=state.body,deck=state.deck,local=q===state&&state.range<=120;
   const dt=last<0?0:min(.2,now-last);last=now;
   bank.follow((s,r,ref)=>pathFor(world,s,r,ref));
   const outdoor=!state.map&&!sub&&!deck;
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
   bed('window',jet>.025?jet*.93:0,.93+jet*.19);
   if(!active||!local||!deck)fadeMotors();
   if(!active)return;
   if(local&&deck)street(deck,boss);else nearDoor=false;
   if(!state.map)faunaTick(now,world,day,sub);
   if(!state.map&&!deck&&ready('rolling',.09))rolling(scree,flora);
   if(!local||state.dead)return;
   if(state.parry&&!parry)cue('shield',state.parryForce??1);
   parry=!!state.parry;
   if(face){
     if(face.joy>.65&&!joy)voice('joy');
     if(face.joy>.65||face.joy<.3)joy=face.joy>.65;
   }
   if(state.hp<.44&&!low&&now>voiceTime){voice('sad');low=true}
   if(state.hp>.63)low=false;
 }
 return {frame,tick,cue,bank,at};
}
