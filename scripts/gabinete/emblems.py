"""Una escultura independiente por especialidad, sin incluir letras."""
from vox import *
def pastry():
 g=Model('rosca',94,83,24)
 for j in range(108):
  a=j*pi/54;x=33*sin(a);y=42+28*cos(a)
  g.b(x,y,0,21,21,17,amber)
  g.b(x,y,10,18,18,6,'ffafa4')
  if j%3==0:g.b(x,y,14,4,2,2,[pale,cream,teal,rose,brass][j%5])
 g=Model('trenza',101,48,39)
 for j in range(10):
  g.egg(j*8-36,23+7*cos(j*2.3),5*sin(j*2.3),13,12,12,amber if j%2 else brass,0,6)
 g=Model('galleta',72,73,11)
 for y in range(-34,35):
  w=sqrt(35**2-y*y)
  g.b(0,y+36,0,2*w,1,10,'e09444')
 for j in range(23):
  a=j*2.4;t=30*sqrt(j/24);g.b(t*cos(a),36+t*sin(a),5,6,6,3,dark)
pastry()
g=Model('scarf',72,70,18)
for j in range(15):
 for s in [-1,1]:
  g.b(s*(15+sin(j*.4)*4),6+3*j,3*s,21,3,7,'@' if j%6>1 else cream,4)
  if j<6:g.b(s*(5+j*4),4,3*s,2,8,6,brass,4)
g.b(0,56,0,69,23,18,'+',4);g.b(0,56,9,62,5,3,cream,4)
g=Model('gloves',83,64,14)
for s in [-1,1]:
 g.b(s*22,26,0,29,33,12,'@',4)
 for j in range(4):g.b(s*(12+j*7),43,0,6,28+9*sin(j),12,'+',4)
 g.b(s*7,27,0,9,22,11,'@',4);g.b(s*22,9,0,32,11,14,cream,4)
g=Model('skirt',64,63,19)
for i in range(53):
 w=31-i*.33
 g.b(0,6+i,0,w*2,1,15,'@' if i>3 else pale,4)
 for j in range(-2,3):g.b(w*j/3,6+i,8,3,1,3,'+',4)
g.b(0,58,0,31,6,19,brass,7)
g=Model('phone',40,70,10)
g.b(0,35,0,38,67,8,iron,7);g.b(0,36,4,32,53,2,blue,5);g.b(0,6,5,5,4,1,white)
for j in range(3):
 for k in range(4):g.b(j*10-10,k*11+19,6,7,7,2,[rust,aqua,brass,cream][(j+k)%4])
g=Model('radio',80,73,31)
g.line((-31,45,0),(1,71,0),2,brass);g.b(0,26,0,76,46,29,oak,2)
g.frame(0,26,15,74,43,3,3,brass,7)
for i in range(9):g.b(-29+4*i,26,16,2,32,2,ink)
for i in [15,27]:g.b(i,18,16,9,9,5,brass,7)
g.b(21,35,16,24,8,2,cream);g.b(20,35,18,2,9,3,rose)
g=Model('bolt',81,70,21)
for y in range(51):
 g.b(y-28,y+8,0,19,1,14,steel,7)
 if y%7<3:g.b(y-28,y+8,0,23,1,16,brass,7)
for j in range(16):g.b(9+j*1.6,68-j*1.4,0,14,14,19,iron,7)
g=Model('binoculars',87,58,33)
for x in [-22,22]:
 g.cyl(x,27,0,14,44,iron,7)
 for y in [9,36,47]:g.cyl(x,y,0,16,5,brass,7)
 g.cyl(x,52,0,10,5,steel,7)
g.b(0,28,0,33,15,12,dark)
def emblem(u,icon,title,serial):
 w=slug(title).split()[0]
 icon={'rosca':'rosca','trenza':'trenza','galleta':'galleta','guantes':'gloves','bufandas':'scarf','chales':'scarf','faldas':'skirt','telefonos':'phone','radios':'radio','prismaticos':'binoculars','tornilleria':'bolt','remaches':'bolt','brocas':'bolt','teclados':'obj:Teclado'}.get(w,icon)
 x,y,z,parts=kit[icon]
 key='sign:'+title
 rng=random.Random(title)
 # El perfil y el espesor cambian con la receta, incluso si el rótulo está oculto.
 q=rng.uniform(.87,1.13);r=rng.uniform(.85,1.15)
 if w=='baguette':q=1.5;r=.71
 if w in ('bollo','brioche','panecillo'):q=.74;r=1.13
 if w=='enoki':q=.64;r=1.17
 original=icon in ('fish','car') or title=='Setas de ostra del bosque'
 if original:q=r=1
 g=Model(key,x*q,y*r,z)
 dye=rng.choice(['d37650','3b8e82','be4941','5595b9','c68549','659452','a75882'])
 thickness=rng.uniform(.82,1.14)
 for i,j,k,a,b,d,c,m in parts:
  if not original:
   if icon=='mug' and c==white:c=dye
   if icon=='bottle' and c==teal:c=dye
   if icon=='algas' and c==aqua:c=dye
   if icon=='book' and c==rose:c=dye
   if icon=='gear' and c==brass and serial%3:c=steel if serial%2 else amber
   if icon.startswith('shroom') and c==white:c=pale if serial%3 else cream
   if icon.startswith('loaf') and c=='f6ae3e':c=['f3b553','cf772c','dc893f','b45a2f','d48045','c46d32'][min(5,serial//9)]
   if icon=='kettle' and c=='d7783c':c=dye
   if icon=='mug' and j>47:i+=4*sin(j*.42+serial)
   if icon=='algas':i+=5*sin(j*.065+serial)
   if icon=='book' and j>=34:i+=serial%9-4
   d*=thickness;k*=thickness
  g.b(i*q,j*r,k,a*q,b*r,d,c,m)
 return key
