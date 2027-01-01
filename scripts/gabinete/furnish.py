from vox import *
import re,json
info=json.load(open("types.json",encoding="utf8"))
def item(name,mat,index):
 key='obj:'+name;t=slug(name)
 g=Model(key,40,40,40);b=g.b
 def has(r):return re.search(r,t)
 def feet(y=33,w=4):
  for x in [-16,16]:
   for z in [-16,16]:
    b(x,y/2,z,w,y,w,dark,2);b(x,2,z,w+1,3,w+1,brass,7)
 def body(c,m):
  b(0,20,0,38,37,37,c,m);b(0,1,0,40,2,40,dark,7);b(0,39,0,40,2,40,c,m)
 def label(y=21):
  b(0,y,19,25,15,2,white)
  for i in range(3):b(0,y+4-i*4,20,15+i%2*5,2,1,ink)
 def rack():
  b(0,20,-18,38,38,3,dark,2)
  for x in [-18,18]:b(x,20,0,4,40,39,oak,2)
  for y in [2,14,26,38]:b(0,y,0,40,3,40,oak,2);b(0,y,20,40,1,1,brass,7)
  for j in range(3):
   for i in range(7):
    x=-14+i*4.6;h=6+(j*4+i*9+index)%4
    b(x,3+j*12+h/2,2,4.3,h,27,[rust,teal,amber,cream,steel,leaf,dark][(i+j+index)%7],2)
    b(x,6+j*12,16,3,1,1,pale)
 def bowl(c=cream):
  for j in range(6):g.cyl(0,j*6+3,0,10+j*1.8,6,c,3)
  g.cyl(0,36,0,20,4,brass,7);g.cyl(0,38,0,17,2,dark)
 def disc(r,y,c):
  for j in range(-r,r+1):b(0,y+j,19,2*sqrt(max(1,r*r-j*j)),1,3,c,7)
 if t=='sombrero':return 'hat'
 if t=='pescado':return 'fish'
 if t=='setas':return 'shroom0'
 if t.startswith('alga'):return 'algas'
 if t in ['pan','hogaza','bollo','masa']:return 'loaf0'
 if t in ['televisor','monitor','pizarra movil','tableta','terminal']:return 'screen'
 if t in ['camisa','abrigo','albornoz','jersey']:return 'coat'
 if t in ['mecanismo de reloj','pinon']:return 'gear'
 if t in ['despertador']:return 'clock'
 if has('horno de pan|cocina compacta|placa de coccion'):
  body(iron,7)
  if not has('placa'):
   for i in range(3):
    y=6+i*11
    b(0,y,19,35,10,3,ink)
    b(0,y,21,29,6,1,'d58133',6)
    for j in range(4):b(-11+j*7,y-1,22,5,2,2,amber)
    b(0,y+4,22,32,1,3,brass,7)
   for i in range(5):b(-14+i*7,37,21,3,3,2,brass if i else rose,7)
  if not has('pan'):
   for i in [-10,10]:
    for j in [-10,10]:g.cyl(i,40,j,8,1,steel,7);g.cyl(i,41,j,5,1,ink,7)
 elif has('amasadora|cafetera'):
  b(0,2,0,38,4,39,iron,7);b(0,20,-14,31,34,9,teal,7)
  b(0,32,0,40,13,36,rust,7);b(0,39,0,38,2,34,brass,7)
  for j in range(4):b(-13+j*9,33,18,4,4,4,light if j==0 else brass,7)
  if has('amasadora'):
   for i in range(6):g.cyl(0,5+i*2,4,8+i*1.4,2,steel,7)
   g.cyl(0,16,4,13,1,cream);b(0,21,3,3,12,3,brass)
  else:
   for x in [-9,9]:
    g.cyl(x,9,6,7,10,cream);g.cyl(x,14,6,5,1,dark)
    g.cyl(x,23,6,4,5,iron,7);b(x,19,6,2,4,2,brass)
 elif has('microscopio'):
  b(0,2,0,34,4,39,iron,7);b(0,17,-14,9,30,7,steel,7)
  b(0,11,0,30,2,29,iron,7);b(0,13,3,16,1,11,aqua,5)
  b(0,31,-4,9,4,25,steel,7)
  g.cyl(0,30,5,6,13,cream);g.cyl(0,37,5,5,5,iron)
  for x in (-4,4):g.cyl(x,20,5,3,7,brass,7)
  for x in (-7,7):b(x,25,-13,5,6,6,brass)
 elif has('tabla de corte|portaobjetos'):
  b(0,18,0,40,29,39,oak if has('tabla') else aqua,2 if has('tabla') else 5)
  b(-14,33,0,3,5,9,dark);b(5,34,0,14,4,18,amber if has('tabla') else blue)
 elif has('mando a distancia|teclado|telefono'):
  b(0,13,0,39,25,40,iron,7)
  for i in range(9 if has('teclado') else 3):
   for j in range(5):b((i-4)*4 if has('teclado') else (i-1)*12,29,-15+j*7,3 if has('teclado') else 8,9,5,rose if not i+j else cream if j==4 else steel,7)
 elif has('martillo|cuchillo|rodillo|boligrafo|lapiz|llave|destornillador'):
  b(-10,19,0,18,28,12,oak,2);b(-2,20,0,4,33,16,brass,7);b(8,20,0,20,13,8,steel,7)
  if has('cuchillo'):
   for j in range(17):b(j,19,(16-j)*.27,1,18,24-20*(j/17)**3,'b4c7c8',7)
   for j in [-16,-10,-5]:b(j,34,0,2,2,4,brass)
  if has('martillo'):b(14,20,0,11,33,40,steel,7)
  if has('rodillo'):b(0,20,0,26,38,39,amber,2)
  if has('llave'):
   for j in [11,16]:b(j,20,7,3,12,9,brass)
   b(-14,20,0,11,33,32,brass,7)
 elif has('frigorifico'):
  body('c9ded6',7)
  for h,y in [(24,13),(12,33)]:
   b(0,y,19,38,h,3,cream,7);b(-14,y,21,2,h*.51,2,steel,7)
  b(8,32,21,8,5,2,teal)
 elif has('mesa|pupitre|escritorio|banco de trabajo|banco de laboratorio|atril|taburete|altar|escenario|encimera|isla') and not has('cuchillo'):
  feet();b(0,36,0,40,7,40,cream if has('encimera|altar') else oak,2)
  b(0,31,0,38,4,37,dark,2);b(0,34,19,40,2,2,brass,7)
  if has('escritorio|mesilla|banco de|altar|pupitre'):
   for j in range(3):
    b(11,7+j*9,0,14,8,34,amber,2);b(11,7+j*9,18,4,2,2,brass,7)
  elif has('atril'):b(0,18,0,10,34,10,oak,2)
  else:
   for z in [-15,15]:b(0,10,z,35,3,3,oak,2)
 elif has('silla|sofa|sillon|butaca|^banco'):
  feet(16);b(0,16,0,40,6,39,dark,2);b(0,20,0,38,5,37,'*',4)
  for s in [-16,16]:b(s,28,-17,4,24,5,oak,2);b(s,39,-17,5,2,6,brass,7)
  b(0,38,-17,36,4,6,oak,2)
  for j in range(5):b(-12+j*6,30,-17,3,17,3,oak,2)
  if has('sofa|sillon|butaca'):
   for x in [-17,17]:b(x,25,1,6,11,37,'*',4)
   for x in [-8,8]:b(x,30,-13,15,17,8,'*',4);b(x,30,-8,2,2,1,brass)
 elif has('librero|estanteria|estante|repisa|expositor|vitrina|archivo|alacena|casillero'):rack()
 elif has('armario|aparador|mesilla|mostrador|ropero|archivador|ascensor|frigorifico|caja de venta|biombo|mueble'):
  body(iron if has('ascensor') else oak,7 if has('ascensor') else 2)
  for x in [-9,9]:
   b(x,20,19,17,34,2,steel if has('ascensor') else amber,2);g.frame(x,20,20,15,31,1,1,brass)
   for j in range(3):b(x,10+j*10,21,5,1,2,brass,7)
  if has('ascensor'):b(0,37,20,9,4,1,light,6)
 elif has('cama|camilla'):
  feet(12);b(0,12,0,40,9,40,dark,2);b(0,24,-19,40,32,3,oak,2);b(0,20,0,39,11,38,white,4)
  for x in [-9,9]:b(x,29,-11,16,7,10,white,4)
  b(0,27,7,40,5,26,'*',11)
 elif has('luminaria|lampara|flexo|microfono|far[o]|timbre'):
  g.cyl(0,2,0,16,4,iron,7);g.cyl(0,15,0,3,27,brass,7)
  for j in range(6):g.cyl(0,25+j*2.4,0,(17-j*1.6)*(0.45 if has('micro') else 1),3,iron if has('micro') else light,7 if has('micro') else 6)
  b(0,39,0,8,3,8,brass,7)
 elif has('palmera|helecho|ficus|maceta'):
  g.cyl(0,7,0,11,14,rust,9);g.cyl(0,14,0,13,3,amber,9);b(0,22,0,3,18,3,dark,2)
  for i in range(12):
   a=i*2.4
   for j in range(5):b(j*3.9*sin(a),20+i%4*4+5*sin(j*.8),j*3.9*cos(a),6,4,6,[leaf,moss,'286344'][i%3],10)
 elif has('ventilador|difusor|rejilla|unidad de aire'):
  if has('ventilador'):
   b(0,25,0,3,30,3,brass,7);g.cyl(0,9,0,6,12,iron)
   for j in range(4):b([0,10,0,-10][j],10,[10,0,-10,0][j],18 if j%2 else 6,3,6 if j%2 else 18,oak,2)
  else:
   body(steel,7)
   for y in range(4,38,4):b(0,y,19,34,2,3,iron,7)
 elif has('teclado|lector|cuadro electrico|bastidor|panel|consola|telefono|terminal|balanza'):
  body(iron,7)
  for i in range(6):
   b(0,5+6*i,19,36,5,2,steel,7)
   for j in range(8):b(-14+j*4,5+6*i,20,3,2,2,([aqua,light][j%2] if j<2 else dark),6 if j<2 else 7)
 elif has('pizarra|foto|catalogo|partitura|informe|bloc|atlas|libro|novela|album|carpeta|manual|cuaderno|carta|registro|expediente|revista|carne|muestrario'):
  if has('pizarra|foto'):
   b(0,20,0,39,38,32,'234438' if has('pizarra') else teal)
   g.frame(0,20,17,40,40,6,3,oak,2)
   for i in range(4):b(0,29-i*5,17,14+i%2*9,1,1,cream)
  else:
   b(0,20,0,37,32,36,cream)
   for y in [2,38]:b(0,y,0,40,4,40,'*',2)
   b(-18,20,0,4,40,40,'*');b(0,40,0,25,1,18,pale)
   for z in [-5,0,5]:b(0,41,z,17,1,1,dark)
 elif has('platos|^plato|olla|sarten|vaso|taza|frutero|cuenco|salsera|lavamanos|fregadero|papelera|cesta|cubo|cesto|comedero|tarro'):
  bowl(steel if has('sarten|olla|fregadero|cubo') else cream)
  if has('taza|sarten|olla'):g.frame(16,23,0,14,16,5,3,cream)
 elif has('botella|jarra|jarron|aceitera|salero|conserva|yogur|deposito|dispensador|bomba|portalapices'):
  for h,r,y in [(24,18,13),(5,15,26),(8,9,32),(4,10,38)]:g.cyl(0,y,0,r,h,'*' if y<38 else brass,5 if has('botella|jarra') else 3)
  if has('botella|tarro|conserva'):label()
 elif has('inodoro|ducha|grifo'):
  if has('inodoro'):b(0,25,-14,34,31,9,white,3);g.cyl(0,10,3,13,20,cream);g.cyl(0,21,4,17,6,white);g.cyl(0,24,4,12,2,aqua)
  else:
   b(0,20,-13,7,38,8,steel,7);b(0,36,0,7,6,32,steel,7);g.cyl(0,32,13,7,5,iron,7)
 elif has('lavadora|secadora|horno|cafetera|amasadora|cocina compacta|placa de coccion|microscopio|tornillo de banco'):
  body(steel,7);b(0,33,18,34,8,4,ink)
  for j in range(3):b(j*7-9,33,20,4,4,3,brass,7)
  disc(12,16,iron);disc(9,16,blue);b(3,19,21,7,2,2,aqua)
 elif has('cuchillo|tenedor|cuchara|lapiz|boligrafo|espatula|cucharon|llave|martillo|calibre|alicates|destornillador|broca|rodillo|batidor|herramientas'):
  b(-11,20,0,18,30,12,oak,2);b(-3,20,0,4,32,15,brass,7);b(8,20,0,19,14,6,steel,7)
  if has('tenedor|alicate'): 
   for z in [-12,0,12]:b(13,20,z,14,12,3,steel,7)
  elif has('cuchara|cucharon'):g.cyl(11,20,0,9,13,steel,7)
  else:b(12,20,0,15,23,28,steel,7)
 elif has('cojin|almohada|edredon|toalla|pano|sabana|bufanda|prenda|tapiceria|muestra de cuero|guantes|red|esponja'):
  for i in range(4):b(0,5+i*10,0,36+3*(i%2),10,39,'*' if i!=1 else cream,11)
 elif has('tomate|fruta|queso|sombrero|raton|jabon|zapatos|bolso|volante|pedal|auriculares|cadena|correa'):
  g.egg(0,19,0,19,18,19,rose if has('tomate') else '*',0,9)
  b(0,36,0,11,5,14,leaf if has('tomate|fruta') else brass)
  if has('bolso|auriculares'):g.frame(0,30,0,23,18,4,4,iron)
 elif has('perchero|carro|terrario|transportin|gradilla'):
  feet(37,3)
  for j in range(3):b(0,3+j*17,0,40,4,40,oak,2)
  for x in range(-14,15,7):b(x,20,16,1,34,1,iron)
 else:
  body('*',2 if mat=='madera' else 0);label()
  for j in (-15,15):b(j,20,0,3,41,41,dark,2)
  b(0,40,0,38,2,3,brass)
 return key
furniture={k:item(k,a[4],i) for i,(k,a) in enumerate(info['inventory'].items())}
