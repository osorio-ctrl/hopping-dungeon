// Order matches feature/elemental-combat. Each row lists the lower-index
// partners of one glyph. Effect opcodes are for the spherical 3D world.
export const glyphs=['Llama','Chorro','Soplo','Piedra','Rueda de fuego','Remolino','Vendaval','Temblor','Meteoro','Cura','Rayo','Coraza','Escudo de fuego','Escudo de agua','Escudo de viento','Puño de piedra'];
const base='fire water wind rock spin vortex gale quake meteor life bolt armor flame bubble veil fist'.split(' ');
const rows=[
'',
'Vapor:steam',
'Horno:blast|Hielo:ice',
'Lava:lava|Barro:mud|Arena:sand',
'Fénix:phoenix|Caldera:geyser|Tornado de fuego:inferno|Forja:forge',
'Fuente termal:spring|Desagüe del mundo:drain|Ventisca:snow|Arena movediza:sink|Caldero:steam',
'Enjambre de brasas:embers|Nube de lluvia:storm|Ojo del huracán:gale|Tormenta de arena:dust|Infierno:inferno|Era del hielo:icefield',
'Volcán:volcano|Lodazal:mud|Salto del trueno:leap|Cordillera:ridge|Erupción:eruption|Pantano:marsh|Avalancha:slide',
'Estrella fugaz:star|Lluvia hirviente:boil|Cometa:comet|Asteroide:asteroid|Lluvia de fuego:shower|Géiser gigante:geyser|Tormenta de cenizas:ash|Fin del mundo:doom',
'Llama de la vida:renew|Lluvia suave:rain|Brisa:breeze|Raíces:roots|Hoguera:camp|Pozo de los deseos:well|Vientos de la vida:breeze|Jardín de piedra:garden|Renacer:rebirth',
'Rayo de sol:solar|Corriente viva:current|Relámpago:bolt|Pararrayos:rod|Rueda de rayos:wheel|Tormenta:storm|Supercélula:cyclone|Campo magnético:magnet|Ira del cielo:thunder|Hilo de vida:healray',
'Armadura de brasas:flame|Armadura de hielo:frost|Cuchillas en órbita:blades|Coloso:armor|Pequeño sol:sun|Burbuja:bubble|Manto de viento:veil|Fortaleza:fort|Titán:titan|Santuario:sanctuary|Corazón de piedra:heart',
'Diente por diente:flame|Sauna:steam|Fuelle:fan|Roca caliente:magma|Corona solar:sun|Aguas termales:spring|Faro:beacon|Muralla de llamas:firewall|Cielo en guardia:star|Vela encendida:camp|Cerca eléctrica:fence|Cáscara de volcán:shell',
'Aliento caliente:steam|Espejo de agua:mirror|Escudo de hielo:frost|Arcilla:clay|Eclipse:eclipse|Marea viva:tide|Monzón:rain|Foso:moat|Vapor de estrella:boil|Capullo:cocoon|Medusa:current|Tortuga:turtle|Luna y sol:eclipse',
'Escupitajo de fuego:fire|Neblina:fog|Retorno del viento:veil|Lluvia de fragmentos:shards|Molinillo:spin|Tromba marina:waterspout|Planear:glide|Piedras suspendidas:float|Cola de cometa:comet|Segundo aliento:breeze|Jaula de rayos:cage|Piel de pluma:glide|Fénix dormido:rebirth|Aurora:aurora',
'Puño ardiente:hotfist|Puño de lodo:mudfist|Gancho:hook|Palmada:clap|Trituradora:grind|Mano del fondo:drain|Bofetada del gigante:clap|Terremoto:quake|Mano del cielo:meteor|Mano extendida:healray|Martillo del trueno:hammer|Brazos de piedra:fist|Contraataque:counter|Concha:shell|Danza de puños:flurry'
];
export const families={
 fire:['#ff5221','Incendia vegetación y calienta el aire','fire spin blast phoenix forge embers camp sun fan beacon firewall hotfist'],
 water:['#32bbff','Moja el terreno y apaga incendios','water geyser rain storm tide well current'],
 wind:['#69fbd8','Acelera el viento hacia el blanco','wind gale breeze sand dust hook clap'],
 stone:['#ffba55','Eleva roca transitable','rock ridge fort garden roots rod float shards fist'],
 void:['#ff7938','Abre un cráter y levanta escombros','meteor asteroid doom star comet shower quake leap slide grind flurry'],
 lava:['#ff3912','Eleva un cono de lava con una caldera','lava volcano eruption magma'],
 ice:['#8deaff','Enfría el aire y congela el suelo','ice snow icefield'],
 mud:['#c68a59','Hunde la tierra y frena la marcha','mud sink marsh clay mudfist drain moat'],
 storm:['#b58aff','Descarga electricidad y agita el aire','bolt wheel magnet thunder fence cage hammer'],
 twister:['#4ce6fa','Crea una columna de viento giratorio','vortex cyclone waterspout inferno ash'],
 life:['#75ff9a','Regenera vegetación y restaura el relieve','life renew rebirth healray sanctuary cocoon'],
 mist:['#cdefff','Genera vapor y aumenta la humedad','steam spring boil fog'],
 ward:['#ffce63','Crea una barrera protectora temporal','armor flame bubble veil frost blades titan heart shell mirror eclipse turtle glide aurora counter'],
 light:['#51acff','Proyecta un haz de calor','solar']
};
export const book=[];
function add(a,b,name,op){
 const family=Object.keys(families).find(k=>families[k][2].split(' ').includes(op));
 if(!family)throw Error(op);
 const [color,hint]=families[family];
 book.push({a,b,name,op,family,color:op==='inferno'||op==='flame'||op==='ash'?'#ff531b':op==='frost'||op==='bubble'?'#4ccaff':color,hint,id:a*16+b});
}
glyphs.forEach((name,i)=>add(i,i,name,base[i]));
rows.forEach((row,b)=>{if(row)row.split('|').forEach((s,a)=>add(a,b,...s.split(':')))});
export const recipe=(a,b=a)=>book.find(p=>p.id===Math.min(a,b)*16+Math.max(a,b));

// Keep the 136 existing recipes, including continuous jets, independently selectable.
export const balls=[
  [0,'Fire Ball','La chispa prende, estalla y lanza una bola de fuego'],
  [1,'Water Ball','Atrae agua cercana o condensa la humedad del aire'],
  [3,'Earth Ball','Arranca una roca del suelo y la deposita donde golpea'],
  [2,'Wind Ball','Lanza un vórtice que arrastra polvo, gotas y brasas']
].map(([index,name,hint],i)=>({...recipe(index),id:-1-i,name,hint,ball:true}));

export const ballRelease=op=>op==='rock'?1.05:op==='water'?1.1:.88;
export const ballDuration=op=>ballRelease(op)*1.84;
