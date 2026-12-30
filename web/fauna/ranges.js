// Gameplay envelopes in geographic degrees, not occurrence polygons.
// A box with west > east crosses the date line. Distinguish seafloor
// requirements from the depth occupied by a swimmer over deeper water.
const all=[[-180,180,-78,82]],warm=[[-180,180,-34,34]];
const australia=[[112,154,-45,-31]],indo=[[33,180,-30,28],[-180,-145,-26,20]];
const coral=[[92,169,-28,28]],med=[[-5.7,36,30,45.9]],antarctic=[[-180,180,-78,-61]];
const northPacific=[[139,-158,51,66]],caribbean=[[-98,-60,8,29]];
import {birds} from './birds.js';
const profiles={};
for(const s of birds)set(s.id,s.area,[s.box],0,0,'air',0);
function set(ids,area,boxes,min,max,mode='swim',floorMin=.5,floorMax=Infinity){
 for(const id of ids.split(' '))profiles[id]={area,boxes,min,max,mode,
   floorMin:mode==='bed'?min:floorMin,floorMax:mode==='bed'?max:floorMax};
}
set('blue-whale','Océano abierto',all,0,300,'swim',100);
set('orca','Mares de ambos hemisferios',all,0,250,'swim',8);
set('sperm-whale','Talud y mar abierto',[[-180,180,-68,70]],0,1200,'swim',300);
set('bottlenose-dolphin','Costas y mar abierto',[[-180,180,-48,56]],0,200,'swim',2);
set('narwhal','Ártico atlántico',[[-105,65,60,85]],0,1500,'swim',25);
set('walrus','Plataforma ártica',[[-180,180,57,83]],0,90,'swim',1,100);
set('manatee','Caribe, Florida y Brasil',[...caribbean,[-87,-79,24,32],[-80,-34,-12,11]],0,6,'swim',1,10);
set('whale-shark','Mares cálidos',warm,0,200,'swim',6);
set('great-white-shark','Aguas templadas y subtropicales',[[-180,180,13,57],[-180,180,-55,-12]],0,300,'swim',5);
set('hammerhead-shark','Plataforma tropical',warm,0,275,'swim',4);
set('giant-manta-ray','Mares tropicales y subtropicales',warm,0,120,'swim',4);
set('sea-star','Atlántico nororiental',[[-32,42,36,74]],.3,200,'bed');
set('sea-nettle','Pacífico nororiental',[[-168,-105,19,60]],0,30,'swim',2,400);
set('cuttlefish','Atlántico oriental y Mediterráneo',[[-22,12,14,62],...med],2,150,'bed');
set('longfin-squid','Atlántico occidental',[[-84,-53,23,47],...caribbean],3,300,'swim',5,450);
set('common-octopus','Atlántico oriental y Mediterráneo',[[-30,15,-34,52],...med],.5,150,'bed');
set('yellowfin-tuna','Mar abierto cálido',[[-180,180,-39,39]],0,200,'swim',22);
set('leafy-seadragon','Sur de Australia',australia,3,50,'bed');
set('seahorse','Atlántico occidental',[[-100,-52,8,46],[-60,-34,-24,9]],1,60,'bed');
set('clownfish','Arrecifes del Indopacífico',[[90,143,-18,27]],1,15,'bed');
set('spider-crab','Talud de Japón',[[129,143,29,38]],200,550,'bed');
set('tasmanian-crab','Sur de Australia y Tasmania',australia,120,370,'bed');
set('coconut-crab','Islas del Indopacífico',[[42,60,-22,-3],[72,76,-8,8],[93,107,-13,-5],[117,180,-24,24],[-180,-135,-25,15]],.35,1.95,'bed');
set('red-king','Pacífico norte',[...northPacific,[136,165,40,59],[-168,-124,49,60]],12,195,'bed');
set('mud-crab','Esteros del Indopacífico',indo,.35,12,'bed');
set('blue-king','Bering y Ojotsk',[[157,-160,54,66],[140,159,44,57]],15,90,'bed');
set('med-spider','Mediterráneo',med,2,90,'bed');
set('pink-slug','Arrecifes del Indopacífico',indo,6,38,'bed');
set('gold-slug','Arrecifes del Indopacífico',coral,5,12,'bed');
set('orange-tips','Hidroides del Atlántico norte',[[-80,20,35,68]],2,25,'bed');
set('dark-rim','Indopacífico tropical',indo,3,20,'bed');
set('violet-slug','Pacífico occidental',coral,3,25,'bed');
set('blue-dragon','Superficie de mares cálidos',[[-180,180,-40,40]],0,.05,'surface',1);
set('dancer','Arrecifes del Indopacífico',indo,.5,30,'bed');
set('spot-slug','Este de Australia',[[148,155,-36,-21]],2,25,'bed');
set('lattice-slug','Indopacífico tropical',indo,3,25,'bed');
set('anna-slug','Pacífico occidental',[[99,173,-14,21]],15,30,'bed');
set('striped-slug','Mar Rojo y África oriental',[[32,46,11,30],[38,52,-24,12]],2,30,'bed');
set('lettuce-slug','Caribe y golfo de México',caribbean,.4,15,'bed');
set('flabellina','Mediterráneo y Atlántico oriental',[...med,[-20,1,26,44]],3,40,'bed');
set('green-turtle','Praderas marinas tropicales',warm,0,40,'swim',1,90);
set('sea-snake','Índico y Pacífico tropical',[[32,-77,-31,30]],0,30,'swim',3);
set('adelie','Antártida e islas cercanas',antarctic,0,140,'swim',.6);
set('humboldt','Costa de Perú y Chile',[[-84,-68,-43,-4]],0,60,'swim',.6,600);
set('emperor','Antártida',[[-180,180,-79,-64]],0,400,'swim',1);
set('emperor-chick','Colonias antárticas',[[-180,180,-79,-64]],0,0,'land');
set('rockhopper','Islas subantárticas',[[-70,-54,-57,-50],[35,78,-55,-44],[162,-175,-55,-46]],0,80,'swim',.5,800);
set('albatross','Océano austral',[[-180,180,-63,-32]],0,0,'air',4);
set('fanfin','Aguas profundas',[[-180,180,-58,62]],300,1500,'deep',340);
set('giant-siphonophore','Mar abierto · zona crepuscular',[[-180,180,-48,54]],100,700,'deep',180);
set('vampire-squid','Aguas pobres en oxígeno',[[-180,180,-40,42]],600,900,'deep',680);
set('black-browed','Mares australes',[[-180,180,-66,-26]],0,0,'air',3);
set('giant-petrel','Antártida y mares australes',[[-180,180,-74,-30]],0,0,'air',2);
set('fulmar','Atlántico y Pacífico norte',[[-82,45,38,81],[135,-116,33,71]],0,0,'air',2);
set('wilson','Océano austral y rutas migratorias',[[-180,180,-72,-22],[-78,22,-22,55],[22,103,-22,22]],0,0,'air',3);
export const profile=s=>profiles[s.id];
export function inRange(s,p){
 const range=profile(s);
 return !!range&&range.boxes.some(([w,e,a,b])=>p.lat>=a&&p.lat<=b&&
   (p.lon==null||(w<=e?p.lon>=w&&p.lon<=e:p.lon>=w||p.lon<=e)));
}
export function rangeLabel(s){
 const {area,min,max,mode}=profile(s);
 if(s.extinct)return area+' · plumaje estimado';
 if(s.grounded&&!s.surface)return area+' · terrestre y nocturno';
 if(s.body==='bird')return area+' · '+(s.surface===false?'tierra y vuelo':s.grounded?'tierra y agua':'tierra, agua y vuelo');
 const depth=mode==='land'?'tierra firme':mode==='air'?'vuelo rasante':mode==='surface'?'superficie':
   (mode==='bed'?'fondo · ':'')+min.toLocaleString('es')+'–'+max.toLocaleString('es')+' m';
 return area+' · '+depth;
}
export function canSpawn(s,p,g){
 if(s.extinct||!g||!inRange(s,p))return false;
 if(s.body==='bird'){
   if(!g.water)return g.h>=0&&g.h<(s.surface===false?5100:s.habit==='duck'?1600:22);
   if(s.habit==='duck')return !!g.lake||(!s.grounded&&s.id!=='mandarin'&&(g.metres??g.depth)<8);
   if(s.habit==='scoop')return g.lake||(g.metres??g.depth)<45;
   if(s.habit==='plunge')return !g.lake;
   if(s.habit)return false;
 }
 if(g.lake)return false;
 if(!g.water)return (s.shore||s.id==='walrus')&&g.h>=0&&g.h<(s.id==='coconut-crab'?45:14)&&s.body!=='bird';
 const {mode,floorMin,floorMax}=profile(s);
 const d=g.metres??g.depth;
 return mode!=='land'&&d>=floorMin&&d<=floorMax&&g.depth>Math.max(.06,s.size*.42);
}
// Upper water stays readable; compress the remainder into the playable
// column with the same endpoint as the sea floor. Never compress twice.
export function waterBand(s,g){
 const {min,max}=profile(s),bed=g.depth,metres=g.metres||bed;
 function map(d){
   if(metres<=bed)return Math.min(d,bed);
   const top=Math.min(8,bed*.32);
   return d<=top?d:top+(bed-top)*Math.sqrt(Math.min(1,(d-top)/(metres-top)));
 }
 return [map(min),map(max)];
}
export function spawnHeight(s,g,r,requested){
 if(!g.water||s.grounded||s.habit==='duck'&&r<.72)return 0;
 const {mode}=profile(s);
 if(mode==='air')return s.id==='wilson'?.4+1.6*r:3+8*r;
 if(mode==='bed')return -g.depth;
 if(mode==='surface')return -.012;
 const [lo,hi]=waterBand(s,g);
 const d=requested==null?lo+(hi-lo)*(.06+.77*r*r):-requested;
 return -Math.min(g.depth,Math.max(lo,s.size*.1,Math.min(hi,d)));
}
