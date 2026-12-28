import math,struct,json,base64,random
from math import *
import numpy as np
rng=random.Random(77)
parts={}
def use(n):
 global vox
 vox=parts.setdefault(n,{})
def dot(x,y,z,c):
 vox[round(x),round(y),round(z)]=c
def oval(x,y,z,a,b,c,p=2):
 for i in range(ceil(x-a),floor(x+a)+1):
  for k in range(ceil(z-b),floor(z+b)+1):
   if abs((i-x)/a)**p+abs((k-z)/b)**p<=1.00001:
    dot(i,y,k,c(i,y,k) if callable(c) else c)
def line(A,B,r,c,depth=1,p=2):
 for t in np.linspace(0,1,1+int(math.dist(A,B)*2.5)):
  x,y,z=[a+(b-a)*t for a,b in zip(A,B)]
  rad=r[0]+(r[1]-r[0])*t if isinstance(r,tuple) else r
  for j in range(ceil(y-rad),floor(y+rad)+1):
   h=rad*(max(.000001,1-abs((y-j)/rad)**p))**(1/p)
   oval(x,j,z,max(.01,h),max(.01,h*depth),c,p)
def curl(path,c,d=1,p=2):
 for a,b in zip(path,path[1:]):line(a[:3],b[:3],(a[3],b[3]),c,d,p)
def box(x,X,y,Y,z,Z,c):
 for j in range(y,Y+1):
  for i in range(x,X+1):
   for k in range(z,Z+1):dot(i,j,k,c)
def shade(s,n):
 return ''.join('%02x'%min(255,max(0,int(int(s[i:i+2],16)*n))) for i in [0,2,4])
gold=['8d4516','bd6618','eb9522','ffbf37','ffe47e']
ivory=['87789f','b3a7ce','d4cce4','f0e7ee','fff8ec']
hair=['8276ae','a699ce','c2b9de','ddd8f0','f8f5ff','fffcee']
skin=['b95d42','dc805a','f4996d','ffb482','ffcc98','ffdbad']
wood=['43152b','752035','9c2d42','cb4951','f97a65']
boot=['2b1826','462437','623037','814234','a45538','c87949']
dark=['261a32','38233f','482f51','563861','62446e']
red=['750f31','af1030','e71e39','ff4051','ff9884']
def metal(x,y,z):
 return gold[4 if (x+z*2)%13 in (0,1) else 3 if (x+z*2)%13<8 else 2]
for s,label in [(-1,'I'),(1,'D')]:
 use('Pierna.'+label)
 for y in range(0,23):
  x=s*(9-max(0,y-8)*.35);z=s*.75+sin(max(0,y-8)/14*pi)
  if y<10:
   oval(x,y,z,3.1 if y<2 else 3,3,boot[0 if y==0 else 2 if y<6 else 3],3)
   if y<5:oval(x+s*.65,y,z+2,3.25 if y<=2 else 3,5.35-max(0,y-2),boot[[0,2,3,4,3][y]],3)
   if y==5:oval(x,y,z,3.28,3.18,boot[3],3)
   if y>=7:oval(x,y,z,3.94,3.67,boot[[2,4,4][y-7]],3)
   if y==8:dot(x+3*s,y,z+2,gold[3])
  else:oval(x,y,z,2.8+.05*(y-10),2.9+.045*(y-10),dark[2 if y>=18 or y==10 else 3],2.4)
use('Vestido')
for y in range(18,28):
 t=(27-y)/9
 a,b=6.1+7.5*t**1.35,4.7+5.2*t**1.3
 for x in range(-16,17):
  for z in range(-12,13):
   angle=atan2(x/a,z/b)
   fold=cos(10*angle+.25)
   rr=hypot(x/a,z/b)
   if rr<=1+.069*fold*t:
    j=y-(1 if fold>0.56 and y<25 else 0)
    c=gold[2 if fold<-.4 else 3] if y==18 else ivory[2 if fold<-.43 else 4 if fold>.45 else 3]
    if y==18 and rr<.84:c=ivory[0]
    dot(x,j,z,c)
for y in range(27,40):
 r=[6,6,6,5.6,5.6,5.9,6.2,6.5,6.6,6.65,6.4,6,5][y-27]
 oval(0,y,0,r,4.9 if y<30 else r*.75,boot[2 if y==27 else 3] if y<30 else dark[1 if y==30 else 2] if y<35 else ivory[3 if y<38 else 4],2.6)
box(-2,2,27,29,5,5,gold[3]);box(-1,1,28,28,5,5,boot[2])
for y in range(39,44):oval(0,y,0,3.15,3.1,skin[2])
for y in [38,39,40]:oval(0,y,0,5.2,4.9,gold[2 if y==38 else 3],2.6)
line((0,38,5),(0,38,5),2.36,metal,.7)
line((0,38,6),(0,38,6),1.53,red[2],.73)
dot(0,39,7,red[4])
for s,label in [(-1,'I'),(1,'D')]:
 use('Brazo.'+label)
 elbow=(s*10,28 if s<0 else 30,2)
 hand=(s*10,27 if s<0 else 34,11)
 line((s*7,36,0),elbow,2.65,ivory[2])
 line((s*7,36,0),(s*8,35,0),3.91,ivory[4],1.02,2.4)
 oval(s*8,33,.5,4,3.7,ivory[3])
 for j in (31,32):oval(s*9,j,1.25,3.13,3.16,metal)
 line(elbow,hand,(3.15,2.05),ivory[3])
 wrist=(hand[0],hand[1]-(1 if s>0 else 0),8)
 line((*wrist[:2],7),wrist,2.55,boot[3],.62,2.6)
 line(hand,hand,2.58,skin[4],1.01,3.2)
 for i in (-2,0,2):
  line((hand[0]+i,hand[1]+i*.36,13),(hand[0]+i,hand[1]+i*.36+1,12),1.08,skin[4 if i!=0 else 5],1,3)
 line((hand[0]-s*2,hand[1]+1,11),(hand[0]-s,hand[1]+2,12),1.22,skin[3])
use('Rostro')
for y,a,b in [(42,4.2,5.7),(43,6.5,7.1),(44,7.8,7.7),(45,8.6,8.1),(46,9,8.25)]+[(j,9.3,8.25) for j in range(47,57)]+[(57,9,8),(58,8,7),(59,7,6),(60,4,4)]:
 oval(0,y,1,a,b,skin[3 if y<44 else 4],3.8)
for s in (-1,1):
 line((s*9,47,1),(s*9,49,1),1.85,skin[3])
 line((s*10,47,2),(s*10,48,2),.93,skin[2])
 for j in range(46,50):
  for i in range(3,7):
   col=['15534a','218163','44b67b','79e19c'][49-j] if i<6 else 'fff9f2'
   if j==49 and i==4:col='ffffff'
   dot(i*s,j,9,col)
 for i in range(3,8):
  dot(i*s,50,9,'281c31')
  if i>3:dot(i*s,51,9,'382238')
 dot(7*s,49,9,'42243b');dot(8*s,51,8,'3b2437')
 for i in range(3,6):dot(i*s,53,9,'b47559')
 for i in (6,7):dot(i*s,45,8,'f69072')
dot(0,44,9,'d16b55');dot(1,44,9,'e68b69')
use('Cabello')
for j in range(43,65):
 a,b=[(5,5),(7,7),(8,8),(9,9),(9.7,9.2),(10.3,9.5),(10.6,9.8),(10.8,10),(11,10),(11,10),(11,10),(11,10),(11,10),(11,10),(10.8,9.9),(10.6,9.6),(10,9),(9.3,8.5),(8.5,7.8),(7.5,6.7),(6,5),(4,3.5)][j-43]
 def hc(x,y,z):
  return hair[min(5,max(1,2+(y-45)//5+int(cos(atan2(x,z)*10+y*.24)*1.23)))]
 oval(0,j,-1,a,b,hc,2.55)
for x,y,z in list(vox):
 if (z>0 and y<47) or (z>2 and y<51) or (z>4 and y<55) or (z>6 and y<57):del vox[x,y,z]
for s in [-1,1]:
 curl([(s*7,57,4,3.4),(s*9,53,5,2.3),(s*9,48,5,1.7),(s*8,45,6,.85),(s*7,44,6,.6)],hair[3],.87)
 curl([(s*7,58,6,2.2),(s*9,54,6,1.6),(s*9,48,7,.8),(s*8,46,7,.63)],hair[4],.9)
 curl([(s*3,61,5,3),(s*7,58,7,2.85),(s*8,54,7,2.1),(s*8,51,8,.7)],hair[4],.8)
 curl([(1,61,5,3.6),(s*3,59,8,3.15),(s*5,56,9,2.35),(s*7,53,9,.86)],hair[5],.77)
curl([(1,61,6,2.9),(0,58,9,2.38),(-2,55,10,1.63),(-5,52,10,.67)],hair[4],.82)
curl([(2,63,0,1.48),(2,66,0,1.18),(0,68,1,1.14),(-3,68,2,.92),(-5,67,2,.68)],hair[5],1,2.8)
for s,l in [(-1,'I'),(1,'D')]:
 use('Coleta.'+l)
 pts=[(10,57,-3,2.65),(14,58,-4,3.25),(17,56,-5,3.52),(19,51,-6,3.3),(21,47,-7,3.12),(26,44,-7,2.95),(28,41,-6,2.7),(27,38,-5,2.5),(23,35,-4,2.3),(21,32,-3,2.21),(22,29,-2,2),(26,26,-2,1.77),(30,26,-3,1.32),(32,28,-4,1.03),(31,30,-4,.74),(30,30,-4,.55)]
 path=[(x*s,(y if s<0 else 58+(y-58)*1.07),z if s<0 else z-1,r) for x,y,z,r in pts]
 curl(path,hair[2],1.23)
 for off,col,rad in [(1,hair[3],.86),(1.72,hair[4],.64),(2.42,hair[5],.355)]:
  curl([(x+s*off*.39*r/3,y+off*.61*r/3,z+off*.94*r/3,max(.51,r*rad)) for x,y,z,r in path],col,1.04)
 line((s*10,57,-3),(s*11,57,-3),3.75,metal,1,2.6)
 line((s*11,57,0),(s*11,57,0),1.44,red[2],.82)
use('Báculo')
for i in range(-32,23):
 j=30.5+i*.35
 for y in range(ceil(j-1.27),floor(j+1.27)+1):
  for z in [10,11,12]:
   dot(i,y,z,wood[1 if y<j-.25 else 3 if y>j+.7 else 2])
line((-33,19,11),(-31,19.6,11),1.9,metal,1,2.65)
line((20,37.5,11),(22,38,11),1.96,metal,1)
curl([(20,45,11,.82),(19,42,11,1.28),(20,39,11,1.52),(23,36,11,1.6),(26,35,11,1.66),(30,35,11,1.67),(34,37,11,1.56),(36,40,11,1.53),(36,44,11,1.38),(34,48,11,1.21),(31,50,11,1.03),(29,50,11,.68)],metal,1.16,2.5)
use('Rubí')
for x in range(-4,5):
 for y in range(-4,5):
  for z in range(-4,5):
   if abs(x)+abs(y)+abs(z)<=6 and max(abs(x),abs(y),abs(z))<=3:
    dot(28+x,43+y,11+z,red[min(4,max(0,2+floor((y-x*.5+z*.5)/1.9)))])
dot(27,45,14,'ffffed');dot(26,44,14,'ffb6a1');dot(26,45,13,'fff1c9');dot(27,44,14,'ff9191')
