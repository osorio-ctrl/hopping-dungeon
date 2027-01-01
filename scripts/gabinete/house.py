from vox import *
# Standard parts are measured in local cells. Origins are at the centre of the sill.
for key,col,mat in [('wall','#',1),('stucco','eed4ab',9),('beam','@',2),('wood',oak,2),('stone','d9ba8e',9),('iron',iron,7),('gold',brass,7),('roof','%',8),('lamp',light,6),('tile','dfd6bc',3),('rug','@',11)]:
 Model(key,1,1,1).b(0,.5,0,1,1,1,col,mat)
for i in range(6):
 g=Model('window'+str(i),100,80,14);b=g.b
 # Front and inner sashes, shallow reveals and sill
 b(0,40,0,96,78,2,'38616a' if i!=3 else '51777d',5)
 for s in [-1,1]:
  g.frame(0,40,s*2,100,80,4,5,dark,2)
  g.frame(0,40,s*4,96,76,4,3,cream,2)
  N=[3,4,2,5,3,4][i]
  for k in range(1,N):b(-46+92*k/N,40,s*4,2,71,3,cream,2)
  for j in ([24,55] if i%2 else [42,61]):b(0,j,s*4,92,2,3,cream,2)
  b(0,1,s*3,110,6,12,'f8d8a5',9)
  b(0,80,s*3,108,5,11,'dab78c',9)
  if i in [1,3,5]:
   for k in [-1,1]:
    b(53*k,39,s*5,6,78,8,'@',2)
    b(53*k,70,s*5,9,4,10,brass,7)
 if i in [2,3]:
  for j in range(39):
   y=79+int(sqrt(max(0,1-(j/39)**2))*24)
   for s in [-1,1]:b(1.15*j*s,y,5,2,7,6,'f5d4a1',9)
  b(0,103,6,10,13,9,cream,9)
 if i==5:
  for k in [-1,1]:
   for j in range(20):b(k*(44-j*2),80+j*1.6,6,5,6,7,pale,9)
g=Model('door',80,112,18);b=g.b
# Solid rails and stiles around a true opening between the glazed panels.
b(0,32.75,0,79,65.5,7,'@',2)
b(0,105.25,0,79,9.5,7,'@',2)
for x in (-34.5,34.5):b(x,83,0,10,35,7,'@',2)
for s in [-1,1]:
 g.frame(0,55,5*s,80,112,6,4,dark,2)
 for x in [-17,17]:
  for y in [16,46]:g.frame(x,y,5*s,28,25,4,2,'+',2)
 b(0,83,4*s,59,35,3,blue,5);g.frame(0,83,6*s,62,38,3,3,brass,7)
 for x in [-15,0,15]:b(x,83,7*s,2,36,2,'+',2)
 b(0,83,7*s,60,2,3,'+',2);b(0,38,8*s,26,6,3,brass,7);b(0,38,10*s,21,2,2,iron)
 b(29,55,8*s,5,13,5,brass,7);b(29,55,11*s,5,5,4,light,7)
 b(0,108,5*s,87,7,7,cream,9)
for i in range(4):
 g=Model('awning'+str(i),240,54,64);b=g.b
 for j in range(15):
  c='@' if j%2==0 or i==3 else cream
  for k in range(16):b((j-7)*16,50-int((k/16)**(1+i*.25)*31),k*4-30,16,3,5,c,4)
  b((j-7)*16,15,31,16,15,3,c,4)
  for v in [-1,0,1]:b((j-7)*16+v*5,7+2*abs(v),31,6,7,3,c,4)
 for s in [-1,1]:
  g.line((s*117,2,-30),(s*117,19,28),3,iron,7)
  b(0,21,31,241,3,4,brass,7)
g=Model('curtains',108,85,12);b=g.b
b(0,81,0,115,3,3,brass,7)
for s in [-1,1]:
 b(57*s,81,0,5,6,6,brass,7)
 for j in range(9):
  for i in range(12):
   t=i/11;x=(51-j*(2.75-1.9*sin(t*pi)))*s
   b(x,4+i*6.7,3*sin(j*2.2+i*.09),4,7,4,brass if i==5 else ('@' if j%3 else '+'),4)
for i in range(4):
 g=Model('pillar'+str(i),24,144,20);b=g.b
 b(0,72,0,16,135,15,'@' if i==0 else 'dcb98f',2 if i==0 else 9)
 for x in [-5,0,5]:b(x,74,8,2,114,2,'+' if i==0 else 'f0d3a5',9)
 for y,w,h in [(3,24,6),(9,22,5),(15,19,4),(128,19,4),(134,22,5),(141,24,6)]:
  b(0,y,0,w,h,w,brass if (i==0 and y in [15,128]) else cream,9)
 if i>=2:
  for j in range(3,24):b(0,j*5,0,17,3,17,'b2815d',9)
g=Model('lantern',18,48,25);b=g.b
b(0,45,0,4,5,28,iron,7);b(0,40,10,4,9,4,brass,7)
b(0,21,10,13,24,13,'ffbe58',6)
for i in [-1,1]:
 for j in [-1,1]:b(7*i,21,10+7*j,2,26,2,iron,7)
for y,w,c in [(6,16,iron),(8,18,brass),(33,19,iron),(36,15,iron),(39,10,brass),(3,7,iron)]:b(0,y,10,w,3,w,c,7)
g=Model('chimney',48,84,32);b=g.b
b(0,29,0,44,58,28,'#',1);b(0,60,0,50,7,34,cream,9)
for x in [-12,12]:
 g.cyl(x,70,0,9,20,rust,9);g.cyl(x,80,0,11,6,'c86a41',9);g.cyl(x,83,0,8,1,iron)
g=Model('spire',60,184,60);b=g.b
for i in range(34):
 w=57*(1-i/35)**1.5
 b(0,3+i*5,0,w+1,5,w+1,'%',8)
 for k in [-1,1]:
  for j in [-1,1]:b(k*w*.48,3+i*5,j*w*.48,2,5,2,brass,7)
b(0,164,0,3,41,3,brass,7);g.egg(0,171,0,6,6,6,brass,7,4)
g=Model('rose',86,86,14);b=g.b
for i in range(48):
 x,z=cos(i*pi/24),sin(i*pi/24)
 b(39*x,43+39*z,0,7,7,7,cream,9)
 for j in range(4):b((7+j*9)*x,43+(7+j*9)*z,0,9,9,4,[rose,blue,teal,brass][(j+i//4)%4],5)
 if i%4==0:g.line((0,43,5),(37*x,43+37*z,5),3,dark,7)
b(0,43,6,12,12,6,pale,6)
g=Model('fence',120,40,7);b=g.b
for i in range(12):
 x=i*10-55;b(x,19,0,2,37,2,iron,7);b(x,36,0,4,4,4,brass,7)
for y in (6,29,32):b(0,y,0,120,2,3,iron,7)
g=Model('flag',48,40,8)
for j in range(24):g.b(j*2-23,21+sin(j*.25)*2,sin(j*.26)*3,2,32-j*.5,3,'@' if j%6 else brass,4)
g=Model('barrel',36,44,36)
for j in range(11):g.cyl(0,2+j*4,0,15+3*sin(pi*j/10),4,iron if j in (1,8) else oak,7 if j in (1,8) else 2,9)
g=Model('market',110,48,43);b=g.b
for s in [-1,1]:
 for j in [-1,1]:b(49*s,20,17*j,7,40,7,dark,2)
 b(0,38,s*19,110,16,4,amber,2)
for k in range(8):b(0,29,k*5-17,109,5,5,oak,2)
for x in (-54,-18,18,54):b(x,39,0,3,17,41,amber,2)
g=Model('stool',26,34,24);b=g.b
for x in [-10,10]:
 for z in [-9,9]:b(x,15,z,4,30,4,dark,2)
b(0,31,0,26,6,24,'@',4)
g=Model('crate',38,34,32);b=g.b
for j in range(4):b(0,5+j*8,0,38,7,32,oak if j%2 else amber,2)
for s in [-1,1]:
 for k in [-1,1]:b(16*s,17,15*k,4,34,4,dark,2)
g=Model('tileSign',40,56,16);b=g.b
b(0,28,0,35,55,12,oak,2);b(0,29,6,30,45,2,'214941')
for j in range(6):b(0,14+6*j,8,16+(j%3)*3,1,1,cream)
for i in range(3):
 g=Model('topiary'+str(i),48,92,48);b=g.b
 g.cyl(0,10,0,16,20,'aa5037',9);g.cyl(0,19,0,18,4,'f19962',9)
 b(0,39,0,6,40,6,dark,2)
 for j in range(6):g.cyl(0,40+8*j,0,(20-2*j if i==0 else 22*sin(.45+j*.47)),9,[leaf,'376b45','619349'][j%3],10)
 for j in range(24):
  t=j*2.4;b(15*sin(t),44+(j*19%31),15*cos(t),6,6,6,[rose,moss,white,leaf][(j+i)%4],10)
