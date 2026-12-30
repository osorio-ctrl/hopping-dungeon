// Standard specimen measurements in metres. Species sharing a body plan
// keep separate proportions, markings, food and locomotion parameters.
const rows=[
 ['spider-crab','Cangrejo araña japonés','Macrocheira kaempferi','crab',2.7,.075],
 ['tasmanian-crab','Cangrejo gigante de Tasmania','Pseudocarcinus gigas','crab',.96,.065],
 ['coconut-crab','Cangrejo cocotero','Birgus latro','crab',.78,.24],
 ['red-king','Cangrejo real rojo','Paralithodes camtschaticus','crab',1.28,.14],
 ['mud-crab','Cangrejo de barro gigante','Scylla serrata','crab',.54,.17],
 ['blue-king','Cangrejo real azul','Paralithodes platypus','crab',1.08,.12],
 ['med-spider','Centollo mediterráneo','Maja squinado','crab',.51,.07],
 ['pink-slug','Filidia rosada','Phyllidiella pustulosa','slug',.045,.002],
 ['gold-slug','Cadlinela dorada','Cadlinella ornatissima','slug',.02,.001],
 ['orange-tips','Cuthona de puntas naranjas','Cuthona gymnota','slug',.026,.002],
 ['dark-rim','Doris de borde negro','Doriprismatica atromarginata','slug',.065,.003],
 ['violet-slug','Doris violeta','Hypselodoris bullockii','slug',.04,.002],
 ['blue-dragon','Dragón azul','Glaucus atlanticus','slug',.032,.035],
 ['dancer','Bailarina española','Hexabranchus sanguineus','slug',.32,.008],
 ['spot-slug','Doris espléndida','Goniobranchus splendidus','slug',.05,.002],
 ['lattice-slug','Reticulidia naranja','Reticulidia halgerda','slug',.055,.002],
 ['anna-slug','Cromodoris de Anna','Chromodoris annae','slug',.02,.001],
 ['striped-slug','Cromodoris de cuatro colores','Chromodoris quadricolor','slug',.04,.002],
 ['lettuce-slug','Babosa lechuga','Elysia crispata','slug',.085,.003],
 ['flabellina','Flabelina violeta','Flabellina affinis','slug',.038,.002],
 ['green-turtle','Tortuga verde','Chelonia mydas','turtle',1.24,.67],
 ['sea-snake','Serpiente marina amarilla','Hydrophis platurus','snake',.78,.38],
 ['adelie','Pingüino de Adelia','Pygoscelis adeliae','penguin',.70,1.9],
 ['humboldt','Pingüino de Humboldt','Spheniscus humboldti','penguin',.67,1.65],
 ['emperor','Pingüino emperador','Aptenodytes forsteri','penguin',1.16,2.2],
 ['emperor-chick','Polluelo de emperador','Aptenodytes forsteri','penguin',.46,.18],
 ['rockhopper','Pingüino de penacho amarillo','Eudyptes chrysocome','penguin',.55,1.55],
 ['albatross','Albatros viajero','Diomedea exulans','bird',3.16,12],
 ['fanfin','Rape de aletas en abanico','Caulophryne jordani','angler',.18,.046],
 ['giant-siphonophore','Sifonóforo gigante','Praya dubia','siphon',40,.21],
 ['vampire-squid','Calamar vampiro','Vampyroteuthis infernalis','vampire',.3,.11],
 ['black-browed','Albatros de ceja negra','Thalassarche melanophris','bird',2.3,13],
 ['giant-petrel','Petrel gigante austral','Macronectes giganteus','bird',1.98,11],
 ['fulmar','Fulmar boreal','Fulmarus glacialis','bird',1.06,10],
 ['wilson','Paíño de Wilson','Oceanites oceanicus','bird',.4,6.8]
];
export const littoral=rows.map(([id,name,latin,body,size,pace])=>{
 const bird=body==='penguin',chick=id==='emperor-chick',landOnly=chick;
 const shore=bird||body==='turtle'||body==='crab'||body==='bird';
 const diet=body==='siphon'||body==='vampire'||id==='wilson'?'plankton':body==='turtle'||id==='lettuce-slug'?'graze':body==='crab'?'mixed':'hunt';
 return {id,name,latin,body,diet,size,pace,shore,landOnly,chick,procedural:true,
   measure:bird?'de alto':body==='bird'?'de envergadura':body==='crab'?'de extremo a extremo':'de largo',
   realm:'*',habitats:['coast','reef','ocean','polar'],group:bird?5:1,rut:0,
   gestation:bird?42:body==='bird'?78:body==='turtle'?58:body==='snake'?180:body==='slug'?12:60,
   water:true,small:false};
});
