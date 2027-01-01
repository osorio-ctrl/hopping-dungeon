"""Hitos expositivos de la colección, sin modificar el trazado jugable."""
from vox import *
stone='c08f60'; buff='eed2a2'; shade='946141'; jet='263843'; sky='5099b0'
def bridge():
 g=Model('bridge',4200,1370,560); b=g.b
 # Dovelas de las pilas, vía y arcenes
 for x in [-975,975]:
  for h,w,c in [(0,525,slate),(54,514,shade),(119,478,stone),(175,498,buff)]:
   b(x,h+30,0,w,60,470,c,9)
   for s in [-1,1]:g.cyl(x,h+30,s*218,w*.48,60,c,9,15)
  for s in [-1,1]:
   z=171*s
   for t in [-1,1]:
    X=x+t*146
    b(X,573,z,128,710,111,stone,9);b(X,545,z+54*s,91,524,12,shade,9)
    for i in (-44,44):b(X+i,565,z+s*65,12,684,22,buff,9)
    for y in [267,445,663,807]:
     b(X,y,z+63*s,43,75,6,jet,5);b(X,y,z+68*s,5,76,6,brass,7)
     b(X,y+4,z+69*s,47,6,6,brass,7)
     b(X,y-40,z+s*64,64,8,24,buff)
    for h in [350,578,740,893,956,998]:b(X,h,z,144,21,125,buff,9)
    b(X,952,z,120,124,106,stone,9)
    for j in range(28):b(X,1010+j*8,z,132-j*4.55,8,131-j*4.5,slate,8)
    b(X,1237,z,6,50,6,brass);g.cyl(X,1266,z,9,14,brass)
   # Arco central y tracería
   b(x,799,z,172,383,89,stone,9)
   for i in range(-20,21):
    h=102-98*sqrt(1-(i/20.5)**2)
    b(x+i*4.2,610-h/2,z,4.3,h+1,92,stone,9);b(x+i*4.2,610-h,z,4.3,19,102,buff)
   for j in range(-2,3):
    b(x+29*j,796,z+s*47,17,193,8,jet,5);b(x+29*j,791,z+s*53,4,194,6,sky,5)
   for y in [659,908,984]:b(x,y,z,194,18,116,buff,9)
  b(x,979,0,334,114,286,stone,9)
  for j in range(42):b(x,1034+j*7,0,338-j*7,7,346-j*7,'356377',8)
  b(x,1324,0,7,89,7,brass)
  b(x+49,1350,0,98,36,5,rust,4);b(x+49,1350,4,98,7,3,white)
  for t in [-1,1]:
   for j in range(8):b(x+t*171,984,-118+j*34,8,62,21,jet,5)
 b(0,227,0,4200,45,239,jet,7)
 b(0,254,0,4200,12,206,'81786b',9)
 for x in range(-2080,2100,64):b(x,261,0,32,2,4,cream)
 for s in [-1,1]:
  z=s*115
  for y in [201,247,296]:b(0,y,z,4200,9,12,sky,7)
  for i in range(-104,105):b(i*20,274,z,4,40,6,cream,7)
  for i in range(-21,22):
   x=i*97;b(x,312,z,6,103,6,iron,7);b(x,365,z,14,24,14,light,6);b(x,381,z,20,7,20,ink)
  # Galerías elevadas
  b(0,798,z,1670,31,84,jet,7)
  for y in (810,901):b(0,y,z,1670,11,96,sky,7)
  for j in range(20):
   for t in [-1,1]:g.line((-830+j*83,813,z+t*39),(-747+j*83,895,z+t*39),7,buff)
   g.line((-830+j*83,895,z+s*39),(-747+j*83,813,z+s*39),7,sky)
  for t in [-1,1]:
   for j in range(129):
    u=j/128; x=t*(1133+7.5*j);y=317+535*(1-u)**1.77
    b(x,y,z,8,41,27,sky,7);b(x,y+18,z,8,6,30,cream)
    if j%8==0:b(x,(y+260)/2,z,9,y-260,11,'457884',7)
bridge()
def wheel():
 g=Model('wheel',2672,2810,823); b=g.b
 b(0,37,0,1520,74,814,stone,9);b(0,80,0,1555,18,824,buff,9)
 R=1195;Y=1490
 for s in [-1,1]:
  g.line((s*380,108,-340),(0,Y,-143),61,cream,7)
  for z in [-335,335]:b(s*380,116,z,136,60,120,iron,7)
  for i in range(768):
   a=2*pi*i/768
   for r,w,c in [(R,13,cream),(R-87,12,buff)]:
    b(r*cos(a),Y+r*sin(a),s*42,w,w,w,c,7)
   if i%6==0:
    k=R-87*(i%12==0);l=R-87*(i%12!=0);u=a+pi/64
    g.line((k*cos(a),Y+k*sin(a),s*42),(l*cos(u),Y+l*sin(u),s*42),6,cream,7)
  for j in range(16):
   a=(j+s*.22)*pi/8
   g.line((0,Y,s*105),((R-87)*cos(a),Y+(R-87)*sin(a),s*42),4,'a38769',7)
 for i in range(32):
  a=i*pi/16;x,z=(R+66)*cos(a),Y+(R+66)*sin(a)
  b(x,z,0,135,62,100,blue if i!=5 else rust,5)
  for t in [-1,1]:
   b(x,z+32*t,0,131,13,106,cream,7);b(x,z+43*t,0,98,9,95,buff)
   b(x+71*t,z,0,12,43,84,jet,5)
   for j in [-57,-22,22,57]:b(x+j,z,t*52,6,64,7,cream,7)
   b(x,z-11,t*52,133,6,7,sky,7)
  b(R*cos(a),Y+R*sin(a),0,23,24,122,steel,7)
 b(0,Y,0,115,112,336,steel,7);b(0,Y,154,133,132,33,cream,7);b(0,Y,179,79,78,25,brass,7)
 for i in range(41):b((i-20)*37,103,399,7,30,9,iron,7)
 b(0,119,399,1490,6,9,brass,7)
wheel()
