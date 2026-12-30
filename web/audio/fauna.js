import {clamp} from './bank.js';

// Each profile is keyed by the real roster ID. The named recordings are
// acoustic references, never a claim of taxonomic identity.
const clips={duck:'pato',owl:'búho cornudo',cardinal:'cardenal',crow:'córvido',robin:'petirrojo',
 jay:'arrendajo',seal:'foca leopardo',beluga:'beluga'};
const voices={
 'great-horned':'owl','red-cardinal':'cardinal',walrus:'seal',narwhal:'beluga',
 'blue-whale':'blue',orca:'orca','sperm-whale':'clicks','bottlenose-dolphin':'dolphin',manatee:'manatee',
 'emperor-chick':'chick','barn-owl':'screech',woodpecker:'drum',sparrow:'chirp',
 troupial:'robin',cowbird:'jay',kiskadee:'three',martin:'chirp',lapwing:'alarm',toco:'croak',
 'australian-pelican':'clack','arctic-tern':'tern',cockatoo:'screech',kakapo:'boom',
 'giant-rabbit':'rabbit','giant-moth':'moth',giyerno:'companion',leviatham:'leviathan'
};
const habits={duck:'duck',dove:'coo',corvid:'crow',tap:'drum',hover:'hum',macaw:'squawk',
 parrot:'chatter',crest:'screech',seed:'chirp',nectar:'chirp',fruit:'coo',sally:'chirp',wade:'alarm',
 owl:'owl','fish-owl':'owl',carrion:'hiss',bones:'hiss',fossil:'ancient',eagle:'raptor','fish-eagle':'raptor','snake-eagle':'raptor'};
const bodies={penguin:'bray',bird:'seabird'};
const cache=new Map();
export function profile(s){
 if(cache.has(s.id))return cache.get(s.id);
 let seed=13;
 for(const ch of s.id)seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0;
 const kind=voices[s.id]||habits[s.habit]||bodies[s.body]||'bubbles';
 const pitch=clamp((.91+(seed%201)/1000)*Math.pow(1/(s.size||1),.09),.64,1.4);
 const movement=kind==='bubbles';
 const label=clips[kind]?'Muestra de '+clips[kind]+(s.id==='great-horned'?'':' · referencia'):
   movement?'Burbujas de movimiento':'Sonido recreado';
 const p={kind,label,pitch,gap:.12+(seed%113)/1000,movement,range:movement?clamp(18+s.size*6,18,65):
   s.body==='whale'?300:clamp(22+(s.size||1)*22,24,140)};
 cache.set(s.id,p);return p;
}
// The octopus jet is also the fallback for creatures without a call.
function bubbles(bank,rate,gap,v,pan){
 bank.tone(1400*rate,105*rate,.78,.28*v,pan,0,'noise',.195);
 bank.tone(135*rate,590*rate,.38,.18*v,pan,.27,'noise',.095);
 for(let i=0;i<4;i++)bank.tone((260+i*57)*rate,870*rate,.083,.055*v,pan,i*gap);
}
export function inWater(a,s){
 if(a.dry||a.resident||s.landOnly)return false;
 if(a.afloat)return true;
 if(s.body==='crab')return !!(a.g?.water??(a.alt<0));
 return s.body!=='bird'&&(a.g?.water??true)&&(a.alt??0)<=0;
}
export function attackSound(bank,s,wet,power=1,pan=0){
 if(!bank)return;
 const {pitch,gap}=profile(s),rate=pitch*(.94+.12*Math.random());
 if(wet)return bubbles(bank,rate,gap*.64,power*1.25,pan);
 // Broadband air displaced by a wooden shaft, with a short low trailing gust.
 bank.tone(340*rate,2120*rate,.092,.53*power,pan-.07,0,'noise',.041,1.1);
 bank.tone(2080*rate,305*rate,.176,.63*power,pan+.07,.058,'noise',.028,1.05);
 bank.tone(490*rate,135*rate,.23,.65*power,pan,.018,'noise',.065,.85);
}
export function animal(bank,s,power=1,pan=0,ghost=false){
 const {kind,pitch,gap,movement}=profile(s),rate=pitch*(ghost?.68:1)*(.976+Math.random()*.048);
 const v=power;
 const tone=(a,b,d,w,t=0,type='sine',attack=.016,q)=>bank.tone(a*rate,b*rate,d,w*v,pan,t,type,attack,q);
 const air=(a,b,d,w,t=0)=>tone(a,b,d,w,t,'noise',d*.25);
 const note=(a,b,d,w,t=0)=>{tone(a,b,d,w,t);tone(a*2,b*2,d,.22*w,t);air(a*2.6,b*2.6,d,.23*w,t)};
 if(movement)return bubbles(bank,rate,gap,v,pan);
 if(ghost){tone(510,116,1.27,.044,0,'sine',.34);tone(760,220,1.11,.026,.22,'sine',.22)}
 if(clips[kind]){
   bank.clip(kind,v,rate,pan,0,kind==='robin'||kind==='jay'?Math.random()*9:0,3.1);return;
 }
 switch(kind){
 case 'chirp':case 'three':case 'chick':case 'alarm':case 'tern':case 'raptor':case 'seabird':
   {
     const f={chirp:3140,three:1970,chick:1230,alarm:1470,tern:2120,raptor:2580,seabird:920}[kind];
     const d=kind==='raptor'?.57:kind==='chirp'?.085:.21;
     for(let i=0;i<(kind==='three'?3:2);i++){
       const t=i*(gap*.6+d);
       note(f*(1+i*.18),f*(i?.68:1.23),d,.105,t);
       if(d>.1)air(f*2,f*1.4,d,.083,t);
     }
   }break;
 case 'squawk':case 'screech':case 'chatter':case 'bray':case 'croak':case 'ancient':
   {
     const f={squawk:775,screech:1450,chatter:1060,bray:410,croak:311,ancient:118}[kind];
     const d=kind==='chatter'?.11:kind==='ancient'?1.12:.32;
     for(let i=0;i<(kind==='chatter'?4:2);i++){
       const t=i*(d+gap*.63);
       air(f*3,f*1.3,d,.31,t);
       for(const h of [1,1.031,2.07])tone(f*h,f*h*(i?.65:1.22),d,.078/h,t,'triangle',.045);
     }
   }break;
 case 'coo':case 'boom':
   for(let i=0;i<3;i++)note(kind==='boom'?104:445,i?303:512,i?.25:.36,.107,i*.38);
   break;
 case 'drum':case 'clack':case 'clicks':
   for(let i=0;i<({drum:10,clack:4,clicks:9})[kind];i++){
     const t=i*gap*(kind==='drum'?.33:.65);
     tone(kind==='drum'?940:2450,350,.038,.13,t,'triangle',.001);
     air(5100,1200,.033,.25,t);
   }break;
 case 'hiss':air(1780,4160,.66,.21);break;
 case 'hum':tone(68,96,.55,.103,0,'triangle',.15);air(340,870,.61,.18);break;
 case 'blue':case 'leviathan':
   for(const h of [1,2,3,5])tone(105*h,66*h,2.9,.23/h,0,'sine',.61);
   air(310,95,2,.25);break;
 case 'dolphin':case 'orca':case 'manatee':
   {
     const f=kind==='orca'?880:kind==='manatee'?1820:2900;
     note(f,f*1.8,.29,.103);note(f*1.8,f*.86,.42,.097+gap*.08,.27);
     if(kind==='dolphin')for(let i=0;i<7;i++)air(5400,2300,.019,.2,.63+.042*i);
   }break;
 case 'rabbit':air(480,138,.78,.43);tone(89,37,.69,.32);air(750,440,.32,.37,.21);break;
 case 'moth':for(const t of [0,.38]){air(120,780,.31,.46,t);tone(114,48,.41,.17,t,'triangle',.095)}break;
 case 'companion':note(1190,1580,.12,.116);note(1760,950,.23,.095,.145);air(3400,1340,.3,.17,.04);break;
 }
}
