import {birds} from './birds.js';
import {profile} from './ranges.js';
import {littoral} from './littoral.js';
// Size in metres along the longest axis. Months are local northern seasons.
// id | name | body | diet | size | realms | habitat | group | rut | days to birth/hatch | migration
const table=`
blue-whale|Ballena azul|whale|plankton|25|*|ocean polar|1|1|350|current
orca|Orca|whale|hunt|6.3|*|ocean polar|4|0|510|current
sperm-whale|Cachalote|whale|hunt|15|*|ocean|2|4|450|current
bottlenose-dolphin|Delfín mular|whale|hunt|2.8|*|ocean reef coast|5|0|360|current
narwhal|Narval|whale|hunt|4.6|*|polar|3|5|450|current
walrus|Morsa|whale|hunt|3.2|*|polar|3|3|465
manatee|Manatí|whale|graze|3.1|*|coast reef|2|3|390
whale-shark|Tiburón ballena|fish|plankton|8.1|*|ocean reef|1|6|450|current
great-white-shark|Tiburón blanco|fish|hunt|4.7|*|ocean coast|1|4|365|current
hammerhead-shark|Tiburón martillo|fish|hunt|3.2|*|reef ocean|4|6|330|current
giant-manta-ray|Mantarraya gigante|fin|plankton|5.4|*|reef ocean coast|2|4|365|current
sea-star|Estrella de mar|star|mixed|.29|*|coast polar|2|5|25
sea-nettle|Ortiga de mar|jelly|plankton|1.1|*|coast ocean|4|0|8
cuttlefish|Sepia común|octopus|hunt|.45|*|coast|1|4|60
longfin-squid|Calamar de aleta larga|octopus|hunt|.53|*|coast ocean|7|0|20
common-octopus|Pulpo común|octopus|hunt|1.1|*|coast reef|1|4|60
yellowfin-tuna|Atún de aleta amarilla|fish|hunt|1.54|*|ocean reef|9|0|2|current
leafy-seadragon|Dragón de mar foliado|fish|plankton|.34|*|coast|1|10|35
seahorse|Caballito de mar|fish|plankton|.16|*|coast reef|2|0|20
clownfish|Pez payaso|fish|mixed|.08|*|reef|5|0|8
oyster-mushroom|Seta de ostra|fungus|rot|.26|*|woods jungle taiga|4|0|5
brown-mushroom|Champiñón silvestre|fungus|rot|.125|*|land|5|0|4
`;
const entries=table.trim().split('\n').map(line=>{
  const [id,name,body,diet,size,realm,habitats,group,rut,gestation,migration]=line.split('|');
  return {id,name,body,diet,size:+size,realm,habitats:habitats.split(' '),group:+group,rut:+rut,gestation:+gestation,migration,
    water:body!=='fungus',small:body==='fungus'};
});
entries.push(...littoral,...birds);
for(const s of entries)if(s.water)s.bottom=profile(s).mode==='bed'&&['crab','star','slug'].includes(s.body);
export const species=Object.fromEntries(entries.map(s=>[s.id,s]));

// Fungi remain in the scenery, outside the animal roster.
export const catalog=entries.filter(s=>s.water);
// Keep the original escort in its original order. Adding a wildlife profile
// must not also create a ghost, an anatomy mesh or a new London resident.
const spirits=new Set(`
blue-whale orca sperm-whale bottlenose-dolphin narwhal walrus manatee whale-shark great-white-shark
hammerhead-shark giant-manta-ray sea-star sea-nettle cuttlefish longfin-squid common-octopus yellowfin-tuna leafy-seadragon
seahorse clownfish spider-crab tasmanian-crab coconut-crab red-king mud-crab blue-king med-spider
pink-slug gold-slug orange-tips dark-rim violet-slug blue-dragon dancer spot-slug lattice-slug
anna-slug striped-slug lettuce-slug flabellina green-turtle sea-snake adelie humboldt emperor
emperor-chick rockhopper albatross fanfin giant-siphonophore vampire-squid black-browed giant-petrel fulmar
wilson australian-pelican kelp-gull arctic-tern pekin muscovy runner cayuga rouen crested-duck
aylesbury mallard mandarin sparrow forktail kiskadee red-cardinal blue-gold scarlet
green-wing hyacinth military blue-throated red-fronted cockatoo woodpecker troupial rock-pigeon
wood-pigeon nicobar victoria white-crowned band-tail nicobar-imperial enggano speckled mourning
picazuro lapwing martin cowbird toco grey-parrot eclectus amazon pink-cockatoo
kakapo alexandrine sun-conure ringneck rosella lorikeet maximilian senegal cockatiel
budgie lovebird forpus fig-parrot hanging white-backed lammergeier griffon turkey-vulture
king-vulture condor teratornis argentavis aiolornis bee-hummer giant-hummer ruby-throat anna
swordbill racket-tail violet-crown rivoli raven thick-bill white-neck pied-crow chihuahuan
australian-raven eagle-owl snowy great-horned blakiston barn-owl tawny harpy golden
bald philippine crowned iberian martial osprey spotted-eagle short-toed
`.trim().split(/\s+/));
export const hasGhost=s=>spirits.has(s.id);
export const ghostCatalog=Array.from(spirits,id=>species[id]).filter(Boolean);
export const fungi=entries.filter(s=>!s.water);
export const worldScale=2.15;
export const displaySize=s=>worldScale*s.size;
