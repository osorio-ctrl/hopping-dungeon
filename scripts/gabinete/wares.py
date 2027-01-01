from vox import *
def ring(g,x,y,z,r,th,col,n=72):
 for i in range(n):
  u=2*pi*i/n;g.b(x+cos(u)*r,y+sin(u)*r,z,th,th,th,col,7)
g=Model('bike',126,79,30)
for x in [-36,36]:
 ring(g,x,25,0,23,4,ink);ring(g,x,25,0,20,2,brass)
 for i in range(10):g.line((x,25,0),(x+20*cos(pi*i/5),25+20*sin(pi*i/5),0),1,cream)
for a,c in zip([(-36,25),(-12,54),(23,54),(36,25), (22,66),(-10,56),(-5,21),(-36,25)], [(-12,54),(23,54),(-5,21),(22,66),(12,71),(-5,21),(-36,25),(-5,21)]):
 g.line((*a,0),(*c,0),4,rose)
g.b(-12,58,0,21,5,11,dark,2);g.b(13,71,0,5,5,30,brass)
ring(g,-5,21,4,8,3,brass,26)
g=Model('car',110,75,49);b=g.b
b(0,25,0,99,22,44,rust,7);b(-11,45,0,61,30,42,blue,5)
for x in [-40,-11,19]:b(x,45,0,4,30,45,brass,7)
b(-11,61,0,71,5,49,ink,7);b(43,41,0,5,20,5,brass)
for s in [-1,1]:
 for x in [-31,31]:
  ring(g,x,14,s*21,10,7,ink);ring(g,x,14,s*24,7,3,brass)
  b(x,14,s*24,10,10,4,steel,7)
 b(50,31,s*15,6,8,10,light,6)
g=Model('lens',92,52,43);b=g.b
for i in range(80):
 y=14+i*.29;r=8+3*(i//24)
 b(i-40,y,0,1,2*r,2*r,brass if i%24<5 else '417377',7)
b(39,37,0,4,30,30,brass,7);b(42,37,0,3,25,25,blue,5)
g=Model('hat',96,58,76)
for y,h,r,c in [(5,6,39,slate),(11,6,30,slate),(18,11,28,rust),(37,30,27,slate),(52,4,29,iron)]:g.cyl(0,y,0,r,h,c,4)
g.frame(0,18,28,13,10,4,3,brass,7)
g=Model('kettle',98,67,52)
g.egg(0,28,0,29,23,25,'d7783c',7,18)
g.cyl(0,49,0,21,6,brass,7);g.cyl(0,55,0,8,8,iron)
g.line((-19,22,0),(-41,46,0),10,brass);g.b(-41,47,0,15,5,14,dark)
ring(g,29,32,0,16,6,iron)
g=Model('fruit',70,76,55)
for s in [-1,1]:
 g.egg(11*s,29,0,21,26,26,rose,0,19)
 g.b(s*19,38,23,6,10,2,pale)
g.line((0,45,0),(6,70,0),5,oak,2);g.egg(-9,61,0,16,7,8,leaf,10)
g=Model('pie',85,50,79)
for i in range(12):g.cyl(0,6+i*2,0,28+i,2,amber if i>=9 else rust)
g.cyl(0,30,0,35,4,'ac3540')
for j in range(-3,4):
 w=2*sqrt(1225-100*j*j)
 g.b(0,33,j*10,w,5,5,pale)
 g.b(j*10,35,0,5,5,w,brass)
g=Model('camera',86,63,28)
g.b(0,26,0,81,49,19,iron,7);g.b(-6,54,0,27,10,19,steel,7)
g.b(24,50,0,16,8,15,rose);g.b(-28,39,11,14,11,4,light,6)
ring(g,5,25,11,20,6,brass);ring(g,5,25,13,14,5,steel);g.b(5,25,14,18,18,4,blue,5)
g.b(1,29,17,5,5,1,aqua)
g=Model('carrot',52,80,44)
for j in range(25):g.cyl(0,2+j*2,0,3+14*sin(j/13),2,'cb5526' if j%5==0 else 'ed802f')
for j in [-1,0,1]:g.line((0,52,0),(j*19,76-6*abs(j),0),9,moss if j==0 else leaf)
def specialty(u,icon,serial,title):
 word=slug(title).split()[0]
 if u=='Tienda':return ['clock','lens','lens'][serial]
 if word in ('sombreros','guantes','bufandas'):return 'hat' if word=='sombreros' else 'coat'
 if word in ('te','infusion','chai'):return 'kettle'
 if word in ('camaras','proyectores'):return 'camera'
 if word in ('bicicletas','cuadros','manillares'):return 'bike'
 if word=='automoviles':return 'car'
 if word in ('frutas','fruta','confituras','nueces'):return 'fruit'
 if word in ('hortalizas','verduras','legumbres'):return 'carrot'
 if word in ('especias','harinas','semillas'):return 'crate'
 if u=='Restaurante':return 'pie' if word in ('empanadas','pasteles','tartas') else 'loaf1' if word=='bocadillos' else 'kettle'
 return icon
