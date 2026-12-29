// Size in metres along the longest axis. Months are local northern seasons.
// id | name | body | diet | size | realms | habitat | group | rut | days to birth/hatch | migration
const table=`
chamois|Rebeco|hoof|graze|1.25|P|alpine|6|11|170|slope
mouflon|Muflón|hoof|graze|1.35|P|alpine scrub|5|10|150|slope
red-deer-hind|Ciervo rojo|hoof|graze|2|P|woods alpine meadow|5|9|235|slope
roe-deer|Corzo|hoof|graze|1.4|P|woods meadow|3|7|290
fallow-deer|Gamo|hoof|graze|1.65|P|woods scrub|4|10|230
gray-wolf|Lobo gris|paw|hunt|1.72|PN|woods alpine meadow taiga|3|2|63
red-fox|Zorro rojo|paw|mixed|1.03|PN|woods meadow taiga alpine scrub|2|2|52
wild-boar|Jabalí|paw|mixed|1.38|PI|woods meadow scrub jungle|4|11|115
walking-brown-bear|Oso pardo|paw|mixed|2.1|P|woods taiga alpine|2|6|220
european-badger|Tejón europeo|paw|mixed|.82|P|woods meadow|2|3|310
european-brown-hare|Liebre europea|hop|graze|.55|P|woods meadow scrub|3|4|42
mountain-hare|Liebre de montaña|hop|graze|.53|P|alpine tundra taiga|3|5|50
marmot|Marmota|hop|graze|.62|PN|alpine meadow|4|5|34
mountain-goat|Cabra de las Rocosas|hoof|graze|1.5|N|alpine|6|11|180|slope
white-tailed-deer-buck|Ciervo de cola blanca|hoof|graze|1.8|NS|woods meadow scrub|5|11|200
american-bison|Bisonte|hoof|graze|2.8|N|meadow taiga|7|8|285|range
raccoon|Mapache|paw|mixed|.83|N|woods meadow|3|2|65
black-bear|Oso negro|paw|mixed|1.7|N|woods|2|6|210
grizzly-bear|Grizzly|paw|mixed|2.2|N|taiga alpine|2|6|230
wild-coyote|Coyote|paw|hunt|1.35|N|meadow scrub desert|2|2|63
mountain-lion|Puma|paw|hunt|2.15|NS|alpine scrub woods meadow|2|0|92
moose|Alce|hoof|graze|2.9|NP|taiga woods|3|9|235|range
reindeer|Reno|hoof|graze|2.1|P|tundra taiga|8|10|225|range
caribou|Caribú|hoof|graze|2.1|N|tundra taiga|8|10|228|range
arctic-hare|Liebre ártica|hop|graze|.53|N|tundra|4|4|52
arctic-wolf|Lobo ártico|paw|hunt|1.65|N|tundra|3|3|63
arctic-fox|Zorro ártico|hop|mixed|.76|NP|tundra ice|2|4|52
musk-ox|Buey almizclero|hoof|graze|2.3|N|tundra|6|8|245
polar-bear|Oso polar|paw|hunt|2.5|NP|ice|2|5|240
wild-yak|Yak|hoof|graze|3.1|P|plateau|6|9|260|slope
snow-leopard|Leopardo de las nieves|paw|hunt|2.08|P|plateau|2|2|100|slope
fennec-fox|Fénec|hop|mixed|.5|PF|desert|3|2|51
dromedary-camel|Dromedario|hoof|graze|3.1|FPIA|desert|6|2|390|rain
african-lion|León|paw|hunt|2.7|F|savanna scrub|3|0|110
gazelle|Gacela|hoof|graze|1.25|F|savanna scrub desert|7|5|175|rain
grevys-zebra|Cebra de Grévy|hoof|graze|2.65|F|savanna scrub|6|6|390|rain
african-elephant|Elefante africano|hoof|graze|5.9|F|savanna|4|0|660|rain
giraffe|Jirafa|hoof|graze|5.3|F|savanna|4|0|455
brown-hyena|Hiena parda|paw|carrion|1.48|F|savanna desert scrub|3|0|95
blue-wildebeest|Ñu azul|hoof|graze|2.35|F|savanna|8|5|250|rain
bongo-antelope|Bongo|hoof|graze|2.2|F|jungle woods|4|0|285
leopard|Leopardo|paw|hunt|2.1|FI|jungle woods savanna|2|0|98
bengal-tiger|Tigre de Bengala|paw|hunt|2.85|I|jungle woods meadow|2|0|105
pangolin|Pangolín|paw|insects|.85|IF|jungle savanna|2|0|135
antelope|Antílope|hoof|graze|1.42|I|meadow scrub savanna|5|4|180
jaguar|Jaguar|paw|hunt|2.15|S|jungle savanna|2|0|100
tapir|Tapir|paw|graze|2.1|S|jungle woods|3|0|395
giant-anteater|Oso hormiguero|paw|insects|1.94|S|jungle savanna|2|0|190
maned-wolf|Aguará guazú|paw|mixed|1.66|S|meadow savanna|2|10|65
vicuna|Vicuña|hoof|graze|1.65|S|alpine plateau|6|9|340|slope
guanaco|Guanaco|hoof|graze|2.12|S|meadow scrub desert|6|6|345|range
red-kangaroo|Canguro rojo|hop|graze|2.1|A|meadow desert savanna scrub|6|0|33
wallaby|Ualabí|hop|graze|1.26|A|woods jungle meadow|4|0|32
brown-rat|Rata parda|hop|mixed|.35|*|woods jungle meadow scrub savanna alpine|4|0|22
griffon-vulture|Buitre leonado|soar|carrion|1.04|PFI|alpine scrub meadow savanna desert|3|1|54|range
common-raven|Cuervo|soar|carrion|.63|PN|woods meadow tundra taiga alpine plateau scrub desert|3|3|21
flying-bald-eagle|Águila calva|wing|hunt|2.1|N|woods taiga lake coast|2|3|35
flying-red-tailed-hawk|Busardo de cola roja|wing|hunt|1.22|N|meadow desert alpine scrub|2|4|31|range
canada-goose|Ganso canadiense|soar|graze|.96|N|meadow lake tundra taiga|7|4|28|range
hovering-hummingbird|Colibrí|wing|nectar|.13|SN|jungle woods meadow|3|4|17|range
seagull|Gaviota|soar|carrion|.58|*|lake coast ocean reef polar|5|5|26|range
wandering-albatross|Albatros viajero|wing|hunt|3.22|*|ocean polar|2|6|79|range
common-housefly|Mosca doméstica|fly|decay|.009|*|land|6|0|1
brown-cockroach|Cucaracha|bug|decay|.037|*|land|4|0|32
dung-beetle|Escarabajo pelotero|bug|decay|.045|*|land|3|0|14
honey-bee|Abeja|fly|nectar|.019|*|meadow woods savanna jungle scrub alpine|5|5|21
monarch-butterfly|Mariposa monarca|fly|nectar|.098|NSAO|meadow woods jungle|5|5|5|range
oyster-mushroom|Seta de ostra|fungus|rot|.26|*|woods jungle taiga|4|0|5
brown-mushroom|Champiñón silvestre|fungus|rot|.125|*|land|5|0|4
great-white-shark|Tiburón blanco|fish|hunt|4.7|*|ocean coast|1|4|365|current
blacktip-reef-shark|Tiburón de arrecife|fish|hunt|1.6|*|reef|3|5|310
hammerhead-shark|Tiburón martillo|fish|hunt|3.2|*|reef ocean|4|6|330|current
sea-star|Estrella de mar|star|mixed|.29|*|coast polar|2|5|25
sea-nettle|Ortiga de mar|jelly|plankton|1.1|*|coast ocean|4|0|8
cuttlefish|Sepia común|octopus|hunt|.45|*|coast|1|4|60
longfin-squid|Calamar de aleta larga|octopus|hunt|.53|*|coast ocean|7|0|20
yellowfin-tuna|Atún de aleta amarilla|fish|hunt|1.54|*|ocean reef|9|0|2|current
leafy-seadragon|Dragón de mar foliado|fish|plankton|.34|*|coast|1|10|35
seahorse|Caballito de mar|fish|plankton|.16|*|coast reef|2|0|20
sardine-fish|Sardina|fish|plankton|.23|*|ocean coast reef polar|15|4|3|current
bluefin-tuna|Atún rojo|fish|hunt|2.34|*|ocean coast|5|6|3|current
atlantic-cod|Bacalao|fish|hunt|.93|*|polar ocean|5|3|18|current
atlantic-salmon|Salmón atlántico|fish|mixed|.9|*|polar ocean|5|10|100|current
blue-whale|Ballena azul|whale|plankton|25|*|ocean polar|1|1|350|current
sperm-whale|Cachalote|whale|hunt|15|*|ocean|2|4|450|current
narwhal|Narval|whale|hunt|4.6|*|polar|3|5|450|current
walrus|Morsa|whale|hunt|3.2|*|polar|3|3|465
manatee|Manatí|whale|graze|3.1|*|coast reef|2|3|390
orca|Orca|whale|hunt|6.3|*|ocean polar|4|0|510|current
bottlenose-dolphin|Delfín mular|whale|hunt|2.8|*|ocean reef coast|5|0|360|current
humpback-whale|Ballena jorobada|whale|plankton|14|*|ocean polar|3|2|345|current
beluga-whale|Beluga|whale|hunt|4.4|*|polar|5|4|460|current
blue-tang-fish|Cirujano azul|fish|graze|.29|*|reef|8|4|2
clownfish|Pez payaso|fish|mixed|.13|*|reef|5|0|8
spotted-eagle-ray|Raya águila|fin|mixed|2.45|*|reef coast|3|5|365
green-sea-turtle|Tortuga verde|fin|graze|1.16|*|reef coast|3|6|59|current
american-lobster|Bogavante americano|lobster|mixed|.54|*|coast|2|7|300
spiny-lobster|Langosta espinosa|lobster|mixed|.52|*|reef coast|2|4|135
common-octopus|Pulpo común|octopus|hunt|1.1|*|coast reef|1|4|60
blue-ringed-octopus|Pulpo de anillos azules|octopus|hunt|.21|*|reef|1|6|50
giant-pacific-octopus|Pulpo gigante del Pacífico|octopus|hunt|2.5|*|coast|1|5|160
giant-squid|Calamar gigante|octopus|hunt|6|*|ocean|1|4|150
giant-manta-ray|Mantarraya gigante|fin|plankton|5.4|*|reef ocean coast|2|4|365|current
whale-shark|Tiburón ballena|fish|plankton|8.1|*|ocean reef|1|6|450|current
tiger-shark|Tiburón tigre|fish|hunt|4.4|*|ocean reef|1|6|450
nurse-shark|Tiburón nodriza|fish|hunt|2.7|*|reef coast|2|6|180
lemon-shark|Tiburón limón|fish|hunt|2.8|*|reef coast|2|4|330
bull-shark|Tiburón toro|fish|hunt|2.9|*|coast ocean|1|5|320
blue-shark|Tiburón azul|fish|hunt|2.5|*|ocean|2|5|320|current
mahi-mahi-fish|Dorado|fish|hunt|1.15|*|ocean reef|3|6|3|current
flying-fish|Pez volador|fish|plankton|.34|*|ocean reef|4|7|5
pufferfish|Pez globo|fish|mixed|.36|*|reef coast|2|4|7
swordfish|Pez espada|fish|hunt|3.3|*|ocean|1|5|3|current
red-crab|Cangrejo rojo|shore|decay|.29|*|coast reef|3|5|16
fiddler-crab|Cangrejo violinista|shore|decay|.16|*|coast reef|3|5|16
dungeness-crab|Cangrejo de Dungeness|shore|mixed|.33|*|coast|2|5|100
hermit-crab|Cangrejo ermitaño|shore|decay|.18|*|coast reef|3|6|25
blue-crab|Cangrejo azul|shore|decay|.22|*|coast reef|3|6|16
common-carp|Carpa común|fish|mixed|.58|*|lake|7|5|5
rainbow-trout|Trucha arcoíris|fish|hunt|.43|*|lake|5|4|33
`;
export const catalog=table.trim().split('\n').map(line=>{
  const [id,name,body,diet,size,realm,habitats,group,rut,gestation,migration]=line.split('|');
  const water=['star','jelly','fish','whale','fin','shore','octopus','lobster'].includes(body)||id==='blue-crab';
  const air=['soar','wing','fly'].includes(body);
  return {id,name,body,diet,size:+size,realm,habitats:habitats.split(' '),group:+group,rut:+rut,gestation:+gestation,migration,
    water,air,small:body==='fly'||body==='bug'||body==='fungus'};
});
export const species=Object.fromEntries(catalog.map(s=>[s.id,s]));

// The 1.697 m mage mesh is drawn at 2.15 world units per metre. Match
// adult standing heights (including head) instead of treating a model's
// longest axis, which can include the tail, as its standing height.
const adults={
  chamois:1.09,mouflon:1.06,'red-deer-hind':1.63,'roe-deer':1.07,'fallow-deer':1.45,
  'gray-wolf':1.02,'red-fox':.58,'wild-boar':1.02,'walking-brown-bear':1.53,
  'european-badger':.39,'european-brown-hare':.51,'mountain-hare':.46,marmot:.39,
  'mountain-goat':1.33,'white-tailed-deer-buck':1.81,'american-bison':1.92,
  raccoon:.44,'black-bear':1.21,'grizzly-bear':1.62,'wild-coyote':.86,'mountain-lion':.91,
  moose:2.74,reindeer:1.94,caribou:1.92,'arctic-hare':.47,'arctic-wolf':.96,'arctic-fox':.49,
  'musk-ox':1.45,'polar-bear':1.74,'wild-yak':2.08,'snow-leopard':.83,'fennec-fox':.39,
  'dromedary-camel':2.45,'african-lion':1.35,gazelle:1.12,'grevys-zebra':2.05,
  'african-elephant':3.45,giraffe:5.28,'brown-hyena':1.04,'blue-wildebeest':1.59,
  'bongo-antelope':1.86,leopard:.92,'bengal-tiger':1.26,pangolin:.36,antelope:1.32,
  jaguar:1.04,tapir:1.29,'giant-anteater':.92,'maned-wolf':1.25,vicuna:1.41,guanaco:1.73,
  'red-kangaroo':1.67,wallaby:1.01,'brown-rat':.16
};
export const worldScale=2.15;
export const displaySize=(s,height)=>worldScale*(adults[s.id]?adults[s.id]/height:s.size);
