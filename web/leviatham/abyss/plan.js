const zones=[
["Londres","Lomo · Inicio",[4310,1150,-150],"Las campanas de Westminster suenan bajo los adoquines. Sigue la vía de servicio por el lomo hasta el único lago que refleja una ciudad invertida."],
["Lago dorsal","Inmersión · Entrada",[7310,948,-339],"Bajo el remolino se abre un pozo. Sigue las burbujas hasta el arco sumergido y sal a respirar al otro lado."],
["Reloj hundido","Refugio · Cruce",[6940,110,-450],"Dos huecos en la esfera. Lleva aquí el minutero del mercado y la aguja horaria del tren. El reloj dará trece campanadas y abrirá el paso al corazón."],
["Garganta","Paso · Aire",[2970,-115,0],"Las paredes se contraen por intervalos. Espera a que se abran y avanza al mercado o al archivo."],
["Mercado de las barbas","Lengua · Minutero",[1340,-330,260],"La viuda busca a quien lleve luz. Apaga el farol bajo las barbas y recoge el minutero en la cabina roja. Las fauces abiertas sirven de entrada alternativa."],
["Archivo de voces","Encéfalo · Desvío",[2830,417,-170],"Los recuerdos de la ballena se guardan en cilindros de cera. Una grabación revela el ritmo seguro de la garganta y el ascensor de regreso a Londres."],
["Andén costal","Costillas · Refugio",[5020,-150,950],"Una pasarela de hueso asciende entre los arcos. Desde aquí se alcanza la garganta o se cruza el puente del coro cuando el reloj desbloquea la reja."],
["Los fuelles","Pulmones · Aire",[5210,325,-600],"Las compuertas de una fábrica respiran. Al espirar, la corriente te lleva a la galería del cráneo. Durante la pausa puedes bajar al andén."],
["Muelles de ceniza","Estómago · Peligro",[6580,-180,415],"Los restos de los barcos flotan en ácido. Sigue los muelles entre las grúas y evita caer al ácido. Los tubos desembocan en los canales."],
["Canales del Támesis","Intestino · Inmersión",[8230,-260,200],"Las tuberías se entrelazan en un sifón. Toma aire bajo las bóvedas iluminadas. El último respiradero sube hasta las vías del metro."],
["Último tren","Columna · Aguja horaria",[10140,275,0],"Recoge la aguja horaria en la cabina del conductor. Al recogerla se abre el atajo de vuelta al reloj por la columna."],
["Faro caudal","Cola · Salida",[13000,135,0],"El faro entre las aletas señala una grieta en la piel. Activa el faro para abrir la salida al bestiario."],
["Catedral del corazón","Corazón · Objetivo",[4320,-390,64],"Con las dos agujas en el reloj, cruza desde el andén costal. El coro se calla antes de cada latido. Avanza de arco en arco hasta la válvula central."]
];
const links=[[1,2,0],[2,3,1],[3,8,0],[8,7,0],[7,4,0],[4,5,0],[4,6,2],[6,1,2],[6,8,2],[3,9,0],[9,10,1],[10,11,0],[11,12,0],[11,3,2],[7,13,3]];
const ink=['#ffd492','#51e6fb','#94e4bf','#ff6576'],names=['A pie','A nado','Atajo','Tras el reloj'];
const {sin,cos,sqrt,PI,abs,min,max,hypot,round}=Math,T=2*PI,clamp=(v,l,h)=>min(h,max(l,v)),mix=(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t),add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,t)=>a.map(v=>v*t),norm=a=>mul(a,1/(hypot(...a)||1)),cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a],dot=(a,b)=>a.reduce((v,q,i)=>v+q*b[i],0);
let seed=534;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const forms=[],linework=[],edges=[];let group='Piel';
const faces=(p,c,opacity=1)=>{const n=norm(cross(sub(p[1],p[0]),sub(p[2],p[0]))),f=.54+.43*abs(dot(n,[-.36,.84,.405]))+.055*rand();
let color='#'+c.slice(1).match(/../g).map(a=>min(255,round(parseInt(a,16)*f)).toString(16).padStart(2,'0')).join('');
forms.push({p,c:color,opacity,group})};
function tube(path,r,c,steps=5,alpha=1){
 let last,v;
 for(let i=0;i<path.length;i++){
 const p=path[i],d=norm(sub(path[min(path.length-1,i+1)],path[max(i-1,0)]));
 const u=norm(cross(d,v||(abs(d[1])<.92?[0,1,0]:[0,0,1])));v=norm(cross(u,d));
 const ring=Array.from({length:steps},(_,j)=>add(p,add(mul(u,r*cos(T*j/steps)),mul(v,r*sin(T*j/steps)))));
 if(last)for(let j=0;j<steps;j++){let k=(j+1)%steps;faces([last[j],last[k],ring[k],ring[j]],c,alpha)}
 last=ring;
 }}
function ball([x,y,z],[w,h,b],c,n=12,m=7,alpha=1){
 let last;for(let i=0;i<=m;i++){
 let a=PI*(i/m-.5);
 let ring=Array.from({length:n},(_,j)=>[x+w*cos(a)*cos(j*T/n),y+h*sin(a),z+b*cos(a)*sin(j*T/n)]);
 if(last)for(let j=0;j<n;j++){let k=(j+1)%n;faces([last[j],last[k],ring[k],ring[j]],c,alpha)}
 last=ring;
 }}
function box([x,y,z],w,h,d,c,t=1){
 let ring=(v,a)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w*a*.5,y+v*h*.5,z+j*d*a*.5]);
 let l=ring(-1,1),u=ring(1,t);
 faces(u,c);faces(l,c);for(let j=0;j<4;j++){let k=(j+1)%4;faces([l[j],l[k],u[k],u[j]],c)}
}
const curve=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n));
const stations=[[0,130,100,-115],[120,552,350,-85],[350,855,565,-50],[700,1070,760,-32],[1250,1250,900,-15],[1850,1375,1015,-8],[2700,1470,1090,0],[3900,1510,1150,0],[4900,1480,1140,0],[6400,1310,1020,12],[8000,1030,850,27],[9400,775,640,57],[10800,520,428,84],[11850,348,320,116],[12550,250,228,130],[13250,230,148,130],[13600,30,40,130]];
function section(x){let j=1;while(j<stations.length-1&&stations[j][0]<x)j++;let a=stations[j-1],b=stations[j];return mix(a,b,(x-a[0])/(b[0]-a[0])).slice(1)}
function skin(x,t){let [w,h,y]=section(x);return [x,y+h*cos(t),w*sin(t)]}
for(let j=0;j<24;j++){
 const strip=stations.map(([x])=>skin(x,j*T/24));
 linework.push([strip,'#6fcae1',j%6===0?.54:.115,j%6===0?1.25:.6]);
 for(let i=1;i<strip.length;i++)faces([strip[i-1],strip[i],skin(strip[i][0],(j+1)*T/24),skin(strip[i-1][0],(j+1)*T/24)],'#4dacc6',.105);
}
for(let [x] of stations)linework.push([curve(32,t=>skin(x,t*T)),'#7ad9e3',.17,.8]);
for(const s of [-1,1]){
 for(let fin of [true,false]){
 const f=(t,u)=>fin?[3720+2660*t**1.55+u*(134+1070*(1-t)**.66+120*sin(t*PI)),-220-1170*sin(2.12*t)+110*u+110*sin(t*6),s*(1190+t*3520)]:
 [12860+1445*t**1.45+(126+(1-t)**.67*(1100+650*sin(t*PI)))*u,135+260*t*t-85*sin(t*PI)+66*cos(u*PI),s*(24+t*2100)];
 for(let j=0;j<5;j++){
 let u=j/4-.5;
 linework.push([curve(26,t=>f(t,u)),'#74d8e4',j%4===0?.62:.15,1]);
 if(j<4)for(let i=0;i<18;i++)faces([f(i/18,u),f((i+1)/18,u),f((i+1)/18,u+.25),f(i/18,u+.25)],j===0?'#89e4e6':'#388daf',.55);
 }
 }
 ball([2530,86,s*1440],[160,110,60],'#1f425d',10,5);
 ball([2530,86,s*1490],[51,51,39],'#b4fffa',7,4);
}
group='Esqueleto';
for(let i=0;i<49;i++){
 let x=3240+i*204,[w,h,y]=section(x),r=max(50,h*.118);
 box([x,y+h*.58,0],164,r*1.46,r*2,'#d8d5ba',.81);
 if(i%2===0)box([x,y+h*.72,0],70,r*1.6,r*.62,'#b1c8bf',.25);
}
for(let s of [-1,1]){
 for(let i=0;i<14;i++)tube(curve(12,t=>{
 let x=3410+i*252+t*(85+30*i),[w,h,c]=section(x),a=t*(2.95-.061*i);
 return [x,c+h*(.705*cos(a)-.081),s*w*(.13*cos(a)+.785*sin(a))]}),40-i*.68,'#cce0d7',4,.72);
 tube([[10,-145,0],[570,-530,s*700],[1500,-610,s*940],[2600,-330,s*1080],[3000,12,s*950]],64,'#bcc6ba');
 for(let i=0;i<26;i++){let x=380+i*83,[w,h]=section(x);box([x,-99,s*w*.68],35,282+sin(i*.16)*236,55,'#edc68a',1.2)}
}
group='Anatomía';
ball([1490,-466,0],[1190,218,710],'#e3999c',16);
for(let s of [-1,1]){
 ball([2790,370,s*152],[357,225,209],'#ceb1eb',9,6);
 ball([4910,183,s*552],[1200,389,413],'#9f83af',12,6,.8);
 tube([[3200,98,0],[3680,230,0],[4150,198,s*405],[5330,188,s*477]],68,'#e3a2b5');
}
ball([6370,-151,316],[512,322,421],'#ffa566');
ball([6780,-194,391],[305,264,303],'#dc8157');
ball([6100,-531,-274],[644,290,490],'#a15660');
tube(curve(71,t=>[7080+1780*t,-210+t*99+205*sin(10*T*t),446*cos(5*T*t)]),104,'#edb97a',5);
group='Catedral';
ball([4290,-401,72],[378,303,336],'#ff3b58');
ball([4470,-565,100],[228,228,251],'#ff6348');
tube([[4310,-253,65],[4160,10,45],[4230,229,0],[4510,324,0],[4960,345,0],[6160,404,0],[7880,348,0]],54,'#ef4656');
for(let i=0;i<8;i++){
 let x=4320+470*cos(i*PI/4),z=64+470*sin(i*PI/4);
 box([x,-538,z],87,495,87,'#909baa'); box([x,-190,z],98,230,98,'#f46353',.04);
}
group='Londres';
function tower(x,y,z,r,s=1){
 box([x,y+s*r*1.64,z],r,r*3.28,r,'#bb9d73');
 box([x,y+s*r*3.53,z],r*1.2,r*.92,r*1.2,'#f9cf86');
 box([x,y+s*r*4.74,z],r*1.07,r*1.5,r*1.07,'#7cc4bc',s===1?.07:1);
 if(s===-1)box([x,y-5.78*r,z],r*.15,r*.9,r*.15,'#a4e5d7');
 for(let a of [-1,1])ball([x,y+s*r*3.5,z+a*r*.63],[r*.39,r*.39,r*.06],'#fff4cd',9,4);
}
for(let i=0;i<68;i++){
 let x=3080+2570*rand(),z=rand()*1180-590,h=96+223*rand(),y=skin(x,Math.asin(z/section(x)[0]))[1];
 box([x,y+h/2-30,z],125,h+80,127,i%3?'#8a9fab':'#cead7b');
 box([x,y+h+60,z],135,115,137,'#598b91',.18);
}
tower(3740,1110,375,155);tower(5070,1110,-20,118);
ball([7310,948,-339],[602,39,407],'#4ce1fc',18,4);
tower(6940,730,-450,130,-1);
group='Recorrido';
for(let [a,b,k] of links){
 const u=zones[a-1][2],v=zones[b-1][2],via=({'1-2':[[5620,1170,-180],[6480,1050,-320]],'2-3':[[7310,448,-339]],'3-8':[[6100,228,-632]],'8-7':[[4740,280,0]],'7-4':[[3650,-125,905]],'4-5':[[2110,-228,252]],'6-1':[[3333,823,-220]],'6-8':[[3880,420,-580]],'9-10':[[7170,-366,566]],'10-11':[[9110,-82,250]],'11-3':[[9040,344,0],[8140,430,0],[7240,485,-163]],'7-13':[[4660,-263,634]]})[a+'-'+b]||[];
 let p=[u,...via,v];edges.push({a,b,k,p});
 tube(p,k===3?33:19,ink[k],5);
}
zones.forEach(([n,b,p],i)=>ball(p,[66,66,66],i===12?'#ff465a':'#fff0c5',6,4));

export {zones,links,ink,names,forms,linework,edges};
