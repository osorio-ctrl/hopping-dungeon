"""Biblioteca de volúmenes en rejilla local. Una caja es una tirada de vóxeles contiguos."""
from math import *
import random,unicodedata
V=.8/40*2.15
def slug(s):
 return ''.join(c for c in unicodedata.normalize('NFD',s.lower()) if unicodedata.category(c)!='Mn')
kit={}
ink='302831'; dark='453031'; oak='995a36'; amber='c98343'; brass='e4ac53'; pale='ffe4ac'; cream='ffefd1'; light='ffe590'; white='fff6d8'
leaf='418151'; moss='88b744'; rust='ac4534'; rose='e2584b'; teal='207379'; steel='536372'; iron='2e343c'; slate='3b4757'; aqua='77c1b8'; blue='216383'
class Model:
 def __init__(self,key,w,h,d):
  self.r=[];kit[key]=[w,h,d,self.r];self.key=key
 def b(self,x,y,z,w,h,d,c,m=0):
  self.r.append([round(x,3),round(y,3),round(z,3),round(w,3),round(h,3),round(d,3),c,m])
 def egg(self,x,y,z,a,b,d,c,m=0,n=10):
  # Elliptical cross sections, compressed into contiguous voxel runs.
  for j in range(n):
   u=(j+.5)*2/n-1;t=sqrt(1-u*u)
   for k in range(-2,3):
    g=sqrt(1-(k/2.52)**2)
    self.b(x,y+u*b,z+k*t*d*.4,a*2*t*g,2*b/n,d*t*.4,c,m)
 def cyl(self,x,y,z,r,h,c,m=0,n=7):
  for i in range(n):
   t=2*(i+.5)/n-1
   self.b(x,y,z+t*r,2*r*sqrt(1-t*t),h,2*r/n,c,m)
 def line(self,A,B,w,c,m=0):
  n=max(1,ceil(max(abs(i-j) for i,j in zip(A,B))/w))
  for j in range(n+1):self.b(*(a+(b-a)*j/n for a,b in zip(A,B)),w,w,w,c,m)
 def frame(self,x,y,z,w,h,d,e,c,m=0):
  for s in [-1,1]:
   self.b(x+s*(w-e)/2,y,z,e,h,d,c,m);self.b(x,y+s*(h-e)/2,z,w,e,d,c,m)
def letters(t):
 # Five by seven pixel foundry, each lit run is a solid brass inlay.
 key='text:'+t
 if key in kit:return key
 from PIL import Image,ImageDraw,ImageFont
 f=ImageFont.load_default(size=14)
 t=slug(t).upper()
 l,a,r,h=f.getbbox(t);im=Image.new('L',(r-l,h-a));ImageDraw.Draw(im).text((-l,-a),t,fill=255,font=f)
 w,h=im.size;g=Model(key,w,h,1)
 for j in range(h):
  start=-1
  for i in range(w+1):
   on=i<w and im.getpixel((i,j))>82
   if on and start<0:start=i
   if not on and start>=0:g.b((start+i-w)/2,h-j-.5,0,i-start,1,1,'ffe6a4',6);start=-1
 return key
def planter(key,kind):
 g=Model(key,40,38,23);b=g.b;r=random.Random(kind)
 b(0,6,0,35,11,17,'a34b2d',9);b(0,12,0,40,3,20,'dc8860',9);b(0,14,0,36,2,18,dark)
 for i in range(24):
  x=r.randrange(-19,20);z=r.randrange(-10,11);y=r.randrange(16,28)
  b(x,y, z,6,r.randint(4,13),7,r.choice([moss,'57783b','305d43','263f2c','709d46']),10)
  if i%2:
   c=r.choice([[rose,'ffbed1','f85580'],[white,'f8b532','ff7939'],['9e69ca','e7a1ee',white]][kind])
   b(x,y+7,z,6,2,5,c);b(x,y+8,z,3,2,6,c);b(x,y+9,z,2,2,2,brass)
for i in range(3):planter('flor'+str(i),i)
def fish():
 g=Model('fish',120,66,24);b=g.b
 for i in range(-43,44):
  t=i/44;k=sqrt(1-t*t)*(1-t*.23)
  for j in range(-7,8):
   z=j*1.5*k
   h=max(1,22*k*sqrt(1-(j/7.7)**2))
   x=i-9;y=32+2*sin(i/11)
   for v,c in enumerate([cream,'a7e2ca','4cabb3','3185a1','175977']):
    lo=[-1,-.54,-.15,.19,.7,1]
    b(x,y+h*(lo[v]+lo[v+1])/2,z,1,h*(lo[v+1]-lo[v]),1.6*k,c)
 for i in range(29):
  for s in [-1,1]:b(31+i,32+s*(i*.68+2),0,1,11+i*.18,7-i*.1,amber if i%5<2 else rust)
 for i in range(29):
  b(i-22,50+min(8,i/1.9)-i*.1,0,1,12,5,'d66c32' if i%4 else brass)
 for s in [-1,1]:
  b(-36,38,s*9,10,10,5,cream);b(-37,38,s*11,7,7,4,ink);b(-38,39,s*13,2,2,2,white)
  for i in range(12):b(i-20,32-i*.8,11*s,1,6,4,amber)
  for i in range(12):b(-26+sin(i*.26)*3,28+i,11*s,2,2,2,blue)
  for i in range(6):
   for j in range(3):b(-3+i*5+j%2*2,29+j*4,s*(11-i*.4),3,1,1,aqua)
 b(-51,28,0,6,2,10,ink)
fish()
for i in range(6):
 g=Model('shroom'+str(i),76,80,76);b=g.b
 cap=[rose,'f69325','8656b1','a93737','e1a438','3baf98'][i]
 for k in range(18):
  t=k/18;g.cyl(4*sin(t*3),k*2+2,0,12+3*cos(t*6),2,cream if k!=11 else amber,2,13)
 for k in range(24):
  r=sqrt(1-(k/24)**2)*(34+3*sin(i+k*.18))
  g.cyl(0,36+k*1.75,0,r,1.8,pale if k<2 else cap,0,23)
 for j in range(17):
  a=j*2.4;t=.18+(j%5)*.14;r=sqrt(1-t*t)*(34+3*sin(i+t*4.32))
  g.egg(cos(a)*r,36+t*42,sin(a)*r,4,4,4,white,0,4)
for i in range(4):
 g=Model('loaf'+str(i),100,52,38);b=g.b
 for x in range(-47,48):
  t=x/48;q=sqrt(1-t*t);y=23+13*(t*t if i%2 else .12)
  b(x,y,0,1,32*q,28*q,'cc6928',0);b(x,y+7*q,0,1,23*q,22*q,'f6ae3e')
  if (x+50)%16<5:b(x,y+16*q,4,1,7*q,14*q,pale)
  if x%7==0:b(x,y+9*q,13*q,2,2,2,cream)
g=Model('algas',80,86,30);b=g.b
for i in range(8):
 for j in range(32):
  b(i*8-28+sin(i+j*.24)*7,6+j*(2+sin(i)*.5),sin(j*.2)*6+i-4,6,3,4,[teal,moss,leaf,aqua][i%4])
g=Model('mug',80,75,52);b=g.b
for i in range(16):g.cyl(-7,6+i*2.4,0,13+12*sqrt(i/16),2.4,white if i not in (14,13) else brass)
g.cyl(-7,44,0,22,1,dark);g.frame(24,29,0,24,22,6,5,white)
g.cyl(-7,4,0,31,4,cream)
for i in range(2):
 for j in range(13):b(-18+i*18+sin(j*.6)*4,48+j*2,0,4,2,3,pale)
g=Model('book',64,60,23);b=g.b
for i,c in enumerate([teal,rose,brass]):
 b(0,10+i*17,0,57,13,21,cream);b(0,10+i*17,10,60,15,4,c)
 for j in (-23,23):b(j,10+i*17,13,3,14,2,pale)
 for j in (-8,8):b(0,10+i*17+j,0,60,2,24,c)
g=Model('bottle',42,74,42)
for y,h,r,c in [(20,36,19,teal),(40,7,14,aqua),(50,16,9,teal),(61,5,13,brass),(67,9,9,amber)]:
 g.cyl(0,y,0,r,h,c)
g.b(0,20,18,21,24,3,cream);g.b(0,20,20,6,18,3,rust);g.b(0,20,20,16,6,3,rust)
g=Model('coat',64,69,15)
for y in range(57):
 w=11+abs(y-29)*.36
 g.b(0,y+3,0,2*w,1,12,'@',4)
 if y>33:
  for s in [-1,1]:g.b(s*(27-(y-34)*.3),y,0,10,1,10,'@',4)
for s in [-1,1]:g.line([s*10,59,6],[0,42,6],5,cream)
for y in range(8,40,7):g.b(0,y,7,2,2,2,brass)
g=Model('gear',60,64,16)
for i in range(96):
 a=i*pi/48;r=25 if i%8<4 else 22
 g.b(r*cos(a),32+r*sin(a),0,7,7,15,brass,7)
 if not i%16:g.line((0,32,0),(r*cos(a),32+r*sin(a),0),4,steel,7)
g.b(0,32,0,14,14,16,brass,7)
g=Model('screen',80,62,16);g.b(0,36,0,78,48,11,iron,7);g.b(0,36,6,68,39,2,aqua,5);g.b(0,9,0,7,18,8,steel);g.b(0,3,0,36,6,14,iron)
g=Model('paw',66,64,20)
g.egg(0,22,0,21,17,10,amber)
for i in range(4):g.egg(-24+i*16,43+(i%3>0)*9,0,7,10,7,pale)
g=Model('clock',100,100,14)
for r,z,c in [(50,0,iron),(48,1,brass),(45,2,ink),(42,3,'fff2bd')]:
 for i in range(-r,r+1):g.b(0,50+i,z,max(1,round(2*sqrt(r*r-i*i))),1,4,c)
for j in range(60):
 a=j*pi/30
 for r in range(32 if j%5==0 else 39,42):g.b(round(sin(a)*r),50+round(cos(a)*r),6,2.5 if j%5==0 else 1,2,3,ink)
g.line((0,50,7),(27,67,7),3,ink);g.line((0,50,7),(-19,62,7),4,ink);g.b(0,50,9,6,6,4,amber)
