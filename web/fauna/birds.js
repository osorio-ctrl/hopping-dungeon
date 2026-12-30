import {aviary} from './aviary.js';
// Gameplay profiles. Span in metres, cruising speed in m/s, beat in Hz.
// Domestic strains share a taxon but have their own silhouettes and gaits.
const tropics=[-89,-34,-26,22],world=[-180,180,-54,68],au=[112,179,-47,-3];
const farm='Anas platyrhynchos domesticus';
const rows=[
 ['australian-pelican','Pelícano australiano','Pelecanus conspicillatus',2.55,11,2.1,'scoop',au,3,32],
 ['kelp-gull','Gaviota cocinera','Larus dominicanus',1.34,11.5,3.6,'plunge',[-180,180,-69,8],7,26],
 ['arctic-tern','Charrán ártico','Sterna paradisaea',.79,10,4.6,'plunge',[-180,180,-74,83],4,22],
 ['pekin','Pato Pekín',farm,.91,7,4,'duck',world,4,28],
 ['muscovy','Pato criollo','Cairina moschata',1.35,13,3.6,'duck',[-105,-34,-36,26],2,35],
 ['runner','Corredor indio',farm,.79,7,5,'duck',world,5,28],
 ['cayuga','Pato Cayuga',farm,.88,8,4.2,'duck',world,3,28],
 ['rouen','Pato de Rouen',farm,.96,7,4,'duck',world,3,28],
 ['crested-duck','Pato crestado',farm,.84,8,4.4,'duck',world,3,28],
 ['aylesbury','Pato de Aylesbury',farm,.93,7,4,'duck',world,3,28],
 ['mallard','Ánade real','Anas platyrhynchos',.91,16,5.6,'duck',[-180,180,18,73],5,27],
 ['mandarin','Pato mandarín','Aix galericulata',.71,13,6,'duck',[98,148,19,55],2,30],
 ['sparrow','Gorrión común','Passer domesticus',.235,8,10,'hop',world,6,13],
 ['forktail','Tijereta sabanera','Tyrannus savana',.359,9,6,'sally',[-100,-34,-46,26],2,15],
 ['kiskadee','Benteveo común','Pitangus sulphuratus',.38,9.5,5.7,'sally',[-101,-34,-39,29],2,16],
 ['red-cardinal','Cardenal de copete rojo','Paroaria coronata',.30,8,7,'seed',[-68,-43,-39,-13],3,13],
 ['blue-gold','Guacamayo azul y amarillo','Ara ararauna',1.08,13,3.5,'macaw',tropics,2,26],
 ['scarlet','Guacamayo escarlata','Ara macao',1.04,14,3.7,'macaw',[-98,-43,-19,20],2,26],
 ['green-wing','Guacamayo aliverde','Ara chloropterus',1.2,13,3.2,'macaw',tropics,2,28],
 ['hyacinth','Guacamayo jacinto','Anodorhynchus hyacinthinus',1.32,12,3,'macaw',[-66,-42,-24,-1],2,28],
 ['military','Guacamayo militar','Ara militaris',.97,13,3.9,'macaw',[-110,-61,-25,29],2,26],
 ['blue-throated','Guacamayo de barba azul','Ara glaucogularis',.94,12,4,'macaw',[-68,-62,-17,-10],2,26],
 ['red-fronted','Guacamayo de frente roja','Ara rubrogenys',.85,12,4.3,'macaw',[-67,-63,-21,-16],2,26],
 ['cockatoo','Cacatúa galerita','Cacatua galerita',.96,11,4.2,'crest',au,5,27],
 ['woodpecker','Carpintero de cresta roja','Campephilus melanoleucos',.68,9,5.2,'tap',tropics,2,15]
];
export const birds=rows.map(([id,name,latin,size,pace,beat,habit,box,group,gestation])=>{
 const duck=habit==='duck',coastal=habit==='scoop'||habit==='plunge';
 const area=duck?'Lagos y orillas':habit==='scoop'?'Australia y aguas próximas':coastal?'Costas migratorias':
   habit==='macaw'?'América tropical':habit==='crest'?'Australasia':id==='sparrow'?'Campos y poblados':'América';
 // water is the existing wildlife/atlas flag (also used by the coconut crab).
 return {id,name,latin,size,pace,beat,habit,box,group,gestation,area,body:'bird',
   water:true,shore:true,small:false,procedural:true,measure:'de envergadura',
   surface:duck||coastal,grounded:latin===farm,diet:coastal?'hunt':'mixed',
   realm:'*',rut:0,habitats:duck?['lake','coast']:coastal?['coast','reef','ocean','polar']:
     habit==='macaw'||habit==='tap'?['woods','jungle','savanna','scrub','meadow']:['woods','jungle','savanna','scrub','meadow','taiga']};
});
birds.push(...aviary);
export const canFloat=s=>s.body==='bird'&&(s.surface??true);
// Ground speeds and head strokes are independent of wingbeat rate.
const steps={kakapo:.47,lapwing:.78,victoria:.48,pekin:.34,muscovy:.49,runner:1.14,cayuga:.45,rouen:.32,'crested-duck':.4,
 aylesbury:.31,mallard:.57,mandarin:.52,sparrow:.31,woodpecker:.13,'arctic-tern':.19};
export const gait=s=>steps[s.id]??(s.habit==='hover'?.025:s.owl?.14:s.soar?.51:s.habit==='macaw'?.28:.44);
export const feedingStyle={
 fruit:'frutos',dove:'picoteo',parrot:'semillas',grazer:'ramoneo',nectar:'néctar',
 hover:'libando',wade:'sondeo',corvid:'búsqueda',carrion:'carroñeo',bones:'huesos',
 owl:'acecho',eagle:'captura','snake-eagle':'captura de reptiles','fish-eagle':'pesca','fish-owl':'pesca',
 scoop:'pesca con bolsa',plunge:'picado',duck:'filtrado',hop:'picoteo',seed:'semillas',
 sally:'captura al vuelo',macaw:'frutos y semillas',crest:'forrajeo',tap:'tamborileo'
};
