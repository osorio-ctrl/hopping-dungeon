import {rgb} from './feathers.js';
// Sparse replacements by feather tract. The single eye voxel (8) never changes.
// Sex, age and moult take precedence over stable individual colour morphs.
export const plumages={};
function add(ids,base,...rows){
 for(const id of ids.split(' ')){
   plumages[id]=[{name:base},...rows.map(([name,key,slots])=>({
     name,key,slots:Object.entries(slots).map(([i,c])=>[Number(i),rgb(c)])
   }))];
 }
}
const hen=slots=>['Hembra','hen',slots],young=slots=>['Juvenil','young',slots];
add('australian-pelican','Adulto',['Nupcial','breed',{5:'f88',6:'79b',10:'fa5'}],
 young({0:'543',1:'765',2:'db9',3:'edb',4:'fed',5:'da9'}));
add('arctic-tern','Nupcial',['Invierno','winter',{5:'222',6:'fff',4:'fff'}],
 young({1:'987',2:'bba',5:'443',6:'eed'}));
add('muscovy','Oscuro',['Pío','mix',{2:'fff',4:'ffe',3:'eed'}],['Blanco','mix',{0:'ddd',1:'eee',2:'fff',3:'fff',4:'fff',5:'f99'}],
 ['Chocolate','mix',{0:'431',1:'642',2:'975',3:'754',4:'653'}]);
add('runner','Leonado',['Blanco','mix',{0:'ddd',1:'eee',2:'fff',3:'fff',4:'fff',5:'f92'}],
 ['Negro','mix',{0:'111',1:'122',2:'233',3:'143',4:'222',5:'343'}]);
add('crested-duck','Crema',['Negro','mix',{0:'112',1:'122',2:'233',3:'133',4:'223',5:'654'}]);
add('mallard rouen','Macho',hen({0:'543',1:'765',2:'b96',3:'975',4:'a75',5:'c73',9:'dba'}),
 ['Eclipse','eclipse',{0:'432',1:'654',2:'987',3:'554',4:'865',5:'ba4',9:'b97'}]);
add('mandarin','Macho',hen({0:'344',1:'665',2:'987',3:'776',4:'b97',5:'655',6:'998',9:'eed'}),
 ['Eclipse','eclipse',{0:'334',1:'565',2:'a98',3:'665',4:'a87',5:'c54',6:'886'}]);
add('sparrow','Macho',hen({0:'765',1:'875',2:'b97',3:'a87',4:'dcb',5:'a87',6:'dc9'}));
add('red-cardinal','Adulto',young({3:'b75',6:'a74',5:'876'}));
add('woodpecker','Macho',hen({3:'122'}));
add('troupial','Adulto',young({2:'eb4',3:'333',4:'fc5',7:'333',11:'ec4'}));
add('rock-pigeon','Barrada',['Oscura','mix',{0:'222',1:'333',2:'445',3:'334',4:'445',7:'164'}],
 ['Rojiza','mix',{0:'a99',1:'976',2:'b98',3:'977',4:'caa',6:'743',7:'946'}],
 ['Blanca','mix',{0:'ddd',1:'eee',2:'fff',3:'fff',4:'fff',5:'d99',6:'eee',7:'fff'}]);
add('wood-pigeon','Adulta',young({3:'777',4:'a99',6:'777',7:'777'}));
add('nicobar','Adulta',young({1:'253',2:'374',6:'486',7:'345',11:'123'}));
add('white-crowned','Adulta',young({3:'766',7:'655',4:'776'}));
add('band-tail','Adulta',young({6:'888',7:'777',5:'764',4:'998'}));
add('mourning','Macho',hen({3:'987',4:'ca8',7:'b98',1:'865'}));
add('lapwing','Corona gris',['Corona parda','mix',{3:'987',9:'a98',2:'776'}]);
add('cowbird','Macho',hen({0:'433',1:'654',2:'765',3:'765',4:'987',7:'987'}));
add('toco','Adulto',young({5:'db6',6:'c94',9:'eed',7:'eed'}));
add('eclectus','Macho',hen({0:'429',1:'912',2:'c12',3:'e12',4:'528',5:'222',6:'43a',7:'d13'}));
add('alexandrine ringneck','Macho',hen({7:'8c5',11:'7b5'}));
add('sun-conure','Adulto',young({1:'283',2:'6a3',3:'ac3',4:'cb3',7:'ea3'}));
add('rosella','Adulto',young({3:'793',4:'ac5',7:'b63',2:'682'}));
add('lorikeet','Adulto',young({5:'443',3:'345',7:'c64'}));
add('senegal','Amarillo',['Naranja','mix',{4:'f82'}],['Rojo','mix',{4:'e42'}]);
add('cockatiel','Macho',hen({3:'777',6:'c75',7:'887',9:'998'}));
add('budgie','Macho',hen({11:'b86'}));
add('lovebird','Adulto',young({3:'aa5',7:'eb7',5:'554'}));
add('forpus','Macho',hen({0:'274',6:'283',9:'7b6'}));
add('fig-parrot','Macho',hen({6:'57a',9:'5a9'}));
add('hanging','Macho',hen({7:'7c4'}));
add('white-backed','Adulto',young({1:'432',2:'654',4:'654',11:'543',6:'875'}));
add('lammergeier','Ocre',['Claro','mix',{3:'ffe',4:'ffe',7:'fff'}],young({3:'332',4:'654',7:'332',2:'444'}));
add('griffon','Adulto',young({2:'975',6:'975',5:'766'}));
add('turkey-vulture','Adulto',young({3:'444',5:'665',7:'444',9:'444'}));
add('king-vulture','Adulto',young({1:'222',2:'333',3:'333',4:'333',5:'333',6:'333',7:'333',11:'333'}));
add('condor','Macho',hen({3:'765',7:'544',9:'876'}),young({0:'322',1:'433',2:'654',3:'443',4:'543',6:'765',7:'544',11:'544'}));
add('bee-hummer','Macho',hen({3:'187',7:'eee',9:'197'}));
add('ruby-throat','Macho',hen({7:'fff',9:'475',6:'eee'}));
add('anna','Macho',hen({3:'575',7:'baa',9:'686'}));
add('racket-tail','Macho',hen({3:'374',7:'eed',4:'bba',9:'374'}));
add('osprey','Macho',hen({11:'765'}));
add('rivoli','Macho',hen({3:'475',4:'aaa',7:'bbb',9:'454'}));
add('snowy','Macho claro',hen({0:'bba',1:'eed',11:'654'}),young({0:'876',1:'bba',2:'ddc',3:'eed',11:'433'}));
add('great-horned','Pardo',['Boreal claro','mix',{0:'776',1:'a99',2:'ccb',3:'baa',4:'ffe',9:'edc',11:'888'}]);
add('barn-owl','Clara',['Leonada','mix',{1:'974',2:'b85',4:'da7',7:'ec9',9:'fed'}]);
add('tawny','Pardo',['Gris','mix',{0:'444',1:'666',2:'888',3:'777',4:'ccc',7:'ddd',9:'aaa',11:'555'}],
 ['Rojizo','mix',{0:'532',1:'843',2:'a64',3:'a53',4:'da7',9:'c85',11:'742'}]);
add('harpy','Adulta',young({2:'777',3:'eee',4:'fff',6:'ddd',7:'ccc'}));
add('golden','Adulta',young({11:'fff',3:'654',7:'543'}));
add('bald','Adulta',young({1:'543',2:'654',3:'432',5:'443',7:'543',11:'432'}));
add('crowned','Adulta',young({3:'eed',4:'ffe',6:'baa',7:'eed',11:'bba'}));
add('iberian','Adulta',young({1:'963',2:'b85',3:'d96',4:'c85',7:'da6',11:'b85'}));
add('martial','Adulta',young({3:'eed',4:'fff',7:'fff',11:'eed'}));
add('spotted-eagle','Oscura',['Fulvescens','mix',{1:'865',2:'db7',3:'ec8',4:'eda',7:'da7',11:'eda'}]);
// Hide sex-specific ornaments in the shared atlas, retaining a single rig.
export function absentFeathers(id,i){
 if(!i)return -1;
 if(id==='mandarin')return 7;
 return id==='racket-tail'||id==='condor'?11:-1;
}
export function plumageIndex(rows,a,juvenile,month){
 const has=key=>rows.findIndex(r=>r.key===key);
 if(juvenile&&has('young')>0)return has('young');
 if(a.sex===0&&has('hen')>0)return has('hen');
 if(month>=7&&month<=9&&has('eclipse')>0)return has('eclipse');
 if((month>=10||month<4)&&has('winter')>0)return has('winter');
 if(month>=4&&month<=7&&has('breed')>0)return has('breed');
 if(has('mix')<0)return 0;
 return Math.floor(((a.variation||0)*13.371)%1*rows.length);
}
