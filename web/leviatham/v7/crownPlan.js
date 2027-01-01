// Dry stations measured on the dorsal chart, in local metres from the rostrum.
const stations=[
 [1312,-960,1622],[1536,1056,1320],[2356,-512,1267],[2516,480,1217],
 [3208,-1248,1363],[3208,1056,1154],[4124,-960,1467],[3804,1312,1144],
 [5200,-736,1345],[5104,896,1237],[5796,-960,1276],[5860,1120,1177],
 [7160,-1280,1161],[6904,1120,1024],[7532,-1120,1187],[7788,960,1049],
 [8672,-544,1475],[8512,608,995],[9684,-608,931],[9684,544,956],
 [10888,-416,690],[10184,512,887],[11164,-384,645],[11548,320,604]
];
const names='Cornisa de la Aurora|Villas del Faro|San Clemente|Calle de la Brisa|Bastión de Ópalo|Jardines del Templo|Observatorio Real|Los Olmos|Pórticos de Ámbar|Ronda del Reloj|Altos de Camden|Canterbury|Cumbre de Cristal|Paseo de la Noria|Alameda de la Seda|Puerto de Verano|Castillo de Niebla|San Albano|Bahía de las Aves|Queen Street|Agujas de Marfil|Victoria Park|Finisterre|Mirador de la Cola'.split('|');
const products=[
 ['binoculars','Binoculares de ópera'],['lens','Lentes de astronomía'],['clock','Cronómetros de regata'],['book','Atlas de corrientes'],
 ['mug','Tazas de esmalte'],['hat','Chisteras de seda'],['gear','Engranajes de autómata'],['bike','Triciclos de reparto'],
 ['coat','Abrigos de alpaca'],['camera','Cámaras de fuelle'],['gloves','Guantes de equitación'],['bottle','Perfumes de magnolia'],
 ['kettle','Teteras de cobre'],['flor1','Camelias blancas'],['bolt','Pernos de bronce'],['loaf2','Pan de cardamomo'],
 ['scarf','Estolas de cachemira'],['rosca','Coronas de frambuesa'],['radio','Radios de galena'],['phone','Teléfonos de baquelita'],
 ['skirt','Enaguas bordadas'],['pie','Pastel de ruibarbo'],['fruit','Manzanas de Kent'],['galleta','Galletas de brezo'],
 ['flor2','Dalias de terciopelo'],['fish','Arenques al enebro'],['trenza','Trenzas de azahar'],['carrot','Zanahorias glaseadas'],
 ['bottle','Sidra de membrillo'],['book','Partituras de cámara'],['stool','Asientos de mimbre'],['screen','Monitores náuticos'],
 ['clock','Relojes de sobremesa'],['loaf0','Hogazas de espelta negra'],['car','Coches de colección'],['flor0','Begonias del cabo'],
 ['kettle','Porcelana de Bristol'],['gear','Cajas de música'],['hat','Sombreros de copa baja'],['mug','Chocolate de la sierra'],
 ['coat','Impermeables de pesca'],['pie','Tartaletas de grosella'],['book','Herbarios ilustrados'],['camera','Daguerrotipos de viaje'],
 ['bike','Velocípedos de pista'],['lens','Catalejos de cubierta']
];
export function crownPlan(){
 const towns=[],plots=[];
 let serial=0;
 stations.forEach(([x,z,y],i)=>{
  const temple=i===5,wheel=i===13,church=[2,11,17,20].includes(i),castle=[4,12,16].includes(i);
  const icon=temple?'temple':wheel?'wheel':church?'church':castle?'castle':'square';
  const t={i,x,z,y,name:names[i],icon,plots:[],w:temple?88:76,d:temple?68:56};
  towns.push(t);
  function plot(dx,dz,w,d,use,group,floors,pitch,crown,kind,product){
   const id='S'+String(plots.length+1).padStart(4,'0'),j=plots.length+1;
   const cx=x+dx,cz=z+dz,a=w/2,b=d/2,u=1+(j*7%13)*.21,v=.9+(j*9%17)*.17;
   let shape=[[-a+u,-b],[a-v,-b],[a,-b+v],[a,b-u],[a-u,b],[-a+v,b],[-a,b-v],[-a,-b+u]];
   if(kind==='temple')shape=[[-a+2,-b],[a-2,-b],[a,-b+2],[a,b-2],[a-2,b],[-a+2,b],[-a,b-2],[-a,-b+2]];
   else if(j%3===1)shape.splice(4,2,[a-u,b],[2,b],[1,b+1.4],[-3,b+1.4],[-4,b],[-a+v,b]);
   else if(j%3===2)shape.splice(0,1,[-a+u,-b],[-3,-b],[0,-b-1.2],[3,-b]);
   const foot=shape.map(([r,s])=>[cx+r,cz+s]);
   const p={id,foot,center:[cx,cz],floor:y+.12,use,group,kind,product,station:i,w,d,dist:t.name,
     spec:{floors,wall:floors*pitch,height:floors*pitch+crown}};
   plots.push(p);t.plots.push(p);
  }
  if(temple){plot(0,25,51,28,'Templo de Londres · SUD',2,2,9,40,'temple');return}
  if(wheel)plot(0,0,21,11,'Pabellón de la Noria',1,1,8,2,'wheel');
  if(church)plot(0,-24,42+i*.51,32+i*.32,'Catedral de '+names[i],2,2,11,39+i,'church');
  if(castle)plot(0,-24,55+i*.37,36,'Castillo victoriano · '+names[i],2,3,8,13+i*.5,'castle');
  const special=church||castle||wheel;
  for(let row of special?[1]:[-1,1])for(let col=0;col<4;col++){
    const j=plots.length,shop=special?(col===0||col===3):col===(row===1?1:2);
    const product=shop?products[serial++]:null;
    const use=shop?'Tienda de '+product[1].toLowerCase():['Casa','Casa adosada','Taller','Oficinas','Casa de huéspedes','Biblioteca','Escuela','Residencia'][j%8];
    plot((col-1.5)*32+((i*7+j)%5-2),row*(23+(j*3)%7),18+(j*17%59)*.105,17+(j*13%41)*.19,
      use,shop?1:0,shop?1+(i+col)%2:2+(j+i)%3,7.5+(j%4)*.36,2.45+(j%4)*.5,shop?'shop':'house',product);
  }
 });
 return {plots,towns};
}
