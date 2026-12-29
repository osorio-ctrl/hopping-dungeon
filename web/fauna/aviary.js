// Reference spans in metres. Geographic rectangles and rates are gameplay
// envelopes. Labels on the illustrated sheets are not identification keys.
const zones={
 ne:['América tropical',-100,-34,-25,25],sa:['Sudamérica',-82,-34,-54,13],nw:['América del Norte',-168,-51,12,74],
 am:['América',-168,-34,-55,64],global:['Ciudades y campos',-180,180,-55,70],
 eu:['Europa y Asia occidental',-12,83,27,70],asia:['Asia meridional',66,118,5,36],
 af:['África subsahariana',-18,52,-35,18],ea:['África oriental',24,50,-34,17],
 aus:['Australia',112,154,-44,-10],isles:['Islas del Indopacífico',91,165,-14,21],
 nic:['Nicobar',92,95,6,10],and:['Andes',-82,-62,-53,11],arc:['Ártico',-180,180,56,81],
 paleo:['Reconstrucción fósil',-180,180,-90,90]
};
// id | display | species | span | region | feeding guild | visual markings
const data=`
troupial|Turpial venezolano|Icterus icterus|.36|Venezuela y Colombia,-76,-59,4,14|fruit|epaulet
rock-pigeon|Paloma bravía|Columba livia|.65|global|dove|bars
wood-pigeon|Paloma torcaz|Columba palumbus|.78|eu|dove|collar
nicobar|Paloma de Nicobar|Caloenas nicobarica|.65|isles|dove|hackles
victoria|Paloma coronada de Victoria|Goura victoria|1.12|Nueva Guinea,135,151,-8,0|dove|lace
white-crowned|Paloma coronita|Patagioenas leucocephala|.59|Caribe,-89,-61,9,28|fruit|cap
band-tail|Paloma de cola bandeada|Patagioenas fasciata|.64|América occidental,-135,-56,-31,54|dove|band
nicobar-imperial|Paloma imperial de Nicobar|Ducula nicobarica|.77|nic|fruit|imperial
enggano|Paloma imperial de Enggano|Ducula oenothorax|.73|Enggano,102,103,-6,-5|fruit|imperial
speckled|Paloma moteada del Himalaya|Columba hodgsonii|.65|Himalaya,68,108,21,38|dove|spots
mourning|Tórtola huilota|Zenaida macroura|.45|nw|dove|spots
picazuro|Paloma picazuró|Patagioenas picazuro|.68|sa|dove|scales
lapwing|Tero común|Vanellus chilensis|.78|sa|wade|spur
martin|Golondrina pechigrís|Progne chalybea|.38|ne|sally|fork
cowbird|Tordo renegrido|Molothrus bonariensis|.31|sa|seed|gloss
toco|Tucán toco|Ramphastos toco|.88|sa|fruit|bill
grey-parrot|Yaco de cola roja|Psittacus erithacus|.49|África ecuatorial,-9,34,-7,10|parrot|scales
eclectus|Loro ecléctico|Eclectus roratus|.61|Molucas,125,132,-9,1|parrot|flanks
amazon|Loro de frente azul|Amazona aestiva|.59|sa|parrot|brow
pink-cockatoo|Cacatúa abanderada|Cacatua leadbeateri|.8|aus|parrot|crest
kakapo|Kākāpō|Strigops habroptilus|.9|Islas de Nueva Zelanda,166,178,-48,-35|grazer|moss
alexandrine|Cotorra de Alejandría|Psittacula eupatria|.6|asia|parrot|ring
sun-conure|Cotorra del sol|Aratinga solstitialis|.46|Guayanas y Brasil,-64,-50,-4,8|parrot|sun
ringneck|Cotorra de Kramer|Psittacula krameri|.46|África y sur de Asia,-18,101,0,35|parrot|ring
rosella|Rosela oriental|Platycercus eximius|.47|Sudeste de Australia,138,154,-44,-24|parrot|scales
lorikeet|Lori arcoíris|Trichoglossus moluccanus|.46|Australia oriental,137,154,-40,-10|nectar|rainbow
maximilian|Loro de Maximiliano|Pionus maximiliani|.46|sa|parrot|bib
senegal|Loro de Senegal|Poicephalus senegalus|.39|África occidental,-18,24,5,18|parrot|vest
cockatiel|Cacatúa ninfa|Nymphicus hollandicus|.34|aus|parrot|crest
budgie|Periquito australiano|Melopsittacus undulatus|.29|aus|parrot|bars
lovebird|Agapornis rosicollis|Agapornis roseicollis|.245|África austral,11,26,-31,-11|parrot|face
forpus|Periquito de Forpus|Forpus coelestis|.2|Perú y Ecuador,-82,-76,-9,1|parrot|brow
fig-parrot|Loro higuero|Cyclopsitta diophthalma|.25|Nueva Guinea y Australia,130,154,-18,0|parrot|cheek
hanging|Loro colgante|Loriculus vernalis|.24|asia|parrot|bib
white-backed|Buitre dorsiblanco|Gyps africanus|2.17|af|carrion|ruff
lammergeier|Quebrantahuesos|Gypaetus barbatus|2.71|Montañas de Eurasia y África,-10,109,-35,49|bones|beard
griffon|Buitre leonado|Gyps fulvus|2.65|eu|carrion|ruff
turkey-vulture|Zopilote de cabeza roja|Cathartes aura|1.73|am|carrion|bare
king-vulture|Cóndor real|Sarcoramphus papa|1.84|ne|carrion|caruncle
condor|Cóndor andino|Vultur gryphus|3.18|and|carrion|comb
teratornis|Teratornis|Teratornis merriami|3.5|paleo|fossil|hook
argentavis|Argentavis|Argentavis magnificens|7|paleo|fossil|mane
aiolornis|Aiolornis|Aiolornis incredibilis|4.8|paleo|fossil|hook
bee-hummer|Colibrí abeja|Mellisuga helenae|.065|Cuba,-85,-74,19,24|hover|ruby
giant-hummer|Colibrí gigante|Patagona gigas|.224|and|hover|giant
ruby-throat|Colibrí garganta de rubí|Archilochus colubris|.105|Norte y Centroamérica,-110,-52,7,56|hover|ruby
anna|Colibrí de Ana|Calypte anna|.12|Pacífico norteamericano,-131,-107,22,57|hover|ruby
swordbill|Colibrí de pico espada|Ensifera ensifera|.15|Andes del norte,-81,-64,-19,10|hover|sword
racket-tail|Colibrí de cola de raqueta|Ocreatus underwoodii|.108|Andes septentrionales,-81,-65,-6,12|hover|racket
violet-crown|Coronita aterciopelada|Boissonneaua jardini|.133|Colombia y Ecuador,-81,-74,-2,8|hover|violet
rivoli|Colibrí magnífico|Eugenes fulgens|.183|México y Centroamérica,-113,-83,11,34|hover|gorget
raven|Cuervo común|Corvus corax|1.29|Hemisferio norte,-180,180,16,77|corvid|wedge
thick-bill|Cuervo de pico grueso|Corvus crassirostris|1.23|Cuerno de África,34,44,4,17|corvid|massive
white-neck|Cuervo de cuello blanco|Corvus albicollis|1.07|ea|corvid|nape
pied-crow|Cuervo pío|Corvus albus|.92|af|corvid|pied
chihuahuan|Cuervo de Chihuahua|Corvus cryptoleucus|1.06|México y sur de EE. UU.,-113,-96,19,40|corvid|nape
australian-raven|Cuervo australiano|Corvus coronoides|1.01|aus|corvid|hackles
eagle-owl|Búho real|Bubo bubo|1.7|Eurasia,-10,145,24,69|owl|tufts
snowy|Búho nival|Bubo scandiacus|1.47|arc|owl|round
great-horned|Búho cornudo americano|Bubo virginianus|1.24|am|owl|tufts
blakiston|Búho pescador de Blakiston|Ketupa blakistoni|1.91|Noreste de Asia,129,146,40,56|fish-owl|tufts
barn-owl|Lechuza común|Tyto alba|.96|Europa y África,-18,57,-35,59|owl|heart
tawny|Cárabo común|Strix aluco|.97|eu|owl|round
harpy|Águila harpía|Harpia harpyja|2.02|ne|eagle|double
golden|Águila real|Aquila chrysaetos|2.13|Hemisferio norte,-170,178,18,71|eagle|gold
bald|Águila calva|Haliaeetus leucocephalus|2.15|nw|fish-eagle|cap
philippine|Águila filipina|Pithecophaga jefferyi|2.05|Filipinas,119,127,5,19|eagle|mane
crowned|Águila coronada africana|Stephanoaetus coronatus|1.75|af|eagle|tuft
iberian|Águila imperial ibérica|Aquila adalberti|2.06|Península ibérica,-10,4,36,42|eagle|epaulet
martial|Águila marcial|Polemaetus bellicosus|2.21|af|eagle|spots
osprey|Águila pescadora|Pandion haliaetus|1.64|global|fish-eagle|mask
spotted-eagle|Águila moteada mayor|Clanga clanga|1.74|eu|eagle|spots
short-toed|Águila culebrera europea|Circaetus gallicus|1.8|eu|snake-eagle|bars
`;
const families=['Aves de campo','Palomas','Aves de campo','Loros','Buitres y teratornos','Colibríes','Cuervos','Búhos','Águilas'];
const groupEnd=[1,12,16,34,43,51,57,63,73];
export const aviary=data.trim().split('\n').map((line,i)=>{
 const [id,name,latin,value,zone,habit,mark]=line.split('|'),size=Number(value);
 const [area,...bounds]=zones[zone]||zone.split(',');
 const family=families[groupEnd.findIndex(end=>i<end)];
 const parrot=family==='Loros',owl=family==='Búhos',eagle=family==='Águilas',soar=family==='Buitres y teratornos';
 const extinct=habit==='fossil',hummer=habit==='hover',grounded=id==='kakapo';
 const pace=hummer?6:owl?8:soar||eagle?12:grounded?1.1:habit==='dove'?13:10;
 const beat=hummer?Math.min(68,4.6/size):Math.min(11,Math.max(.8,3.8/Math.pow(size,.73)));
 const forest='woods jungle savanna scrub meadow',open=forest+' taiga alpine plateau tundra desert';
 const habitat=extinct?'':id==='snowy'?'tundra ice meadow taiga':habit==='wade'?'meadow scrub savanna woods':
   soar||eagle||owl||habit==='corvid'?open:hummer?forest+' alpine':forest;
 const group=owl||eagle||soar||grounded||hummer?1:habit==='dove'||id==='budgie'||habit==='seed'?5:2;
 return {id,name,latin,size,area,box:bounds.map(Number),habit,mark,family,parrot,owl,eagle,soar,
   extinct,grounded,pace,beat,group,body:'bird',water:true,shore:true,small:false,procedural:true,
   measure:'de envergadura',surface:false,realm:'*',habitats:habitat.split(' '),
   diet:owl||eagle||soar?'hunt':parrot||hummer?'graze':'mixed',rut:0,
   gestation:owl?31:soar?55:eagle?40:parrot?23:16,
   nocturnal:grounded||owl&&!['snowy'].includes(id),scavenger:soar||habit==='corvid'};
});
