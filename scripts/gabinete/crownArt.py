"""Special pieces for the same 43 mm cabinet. Coordinates here are in metres."""
from vox import Model,kit,V,cos,sin,pi
from house import letters
from random import Random
def q(x):return round(x/V)
ivory='f6efdc'; limestone='e0d7c6'; bronze='b18c50';patina='367570';gold='edb942';glass='325161'
def ornament(p,a,r):
 kind=p['kind']
 if kind not in ('temple','castle','church','wheel'):return
 w=max(x for x,z in p['foot']);d=max(z for x,z in p['foot'])-min(z for x,z in p['foot'])
 wall=a[8]*a[11]
 parts=[]
 r[2].append([q(w/2),0,0,0,0,parts])
 def add(key,x,y,z,W,H,D):parts.append([key,q(x),q(y),q(z),q(W),q(H),q(D)])
 if kind=='wheel':
  add('wheel',0,-.05,-28,114.896,120.83,35.389)
  return
 if kind in ('church','castle'):
  rng=Random(a[0])
  # Towers are supported by the four corner bays. Keep street entrances clear.
  for s in [-1,1]:
   for t in [-1,1]:
    x=s*(w/2-4);z=t*(d/2-4)
    H=rng.uniform(6,10)+(8 if kind=='church' and t==1 else 1)
    add('stone',x,wall,z,7,H,7)
    for j in [-1,1]:
     for k in [-1,1]:
      add('pillar2',x+3.45*j,wall,z+3.45*k,.85,H+1,.85)
      add('spire',x+3.45*j,wall+H,z+3.45*k,1.24,3.9,1.24)
     add('window5',x+1.35*j,wall+.83,z+t*3.55,1.91,H*.72,.51)
    for h in [0,H-.73,H]:add('gold' if h==H-.73 else 'stone',x,wall+h,z,7.67,.32,7.67)
    add('spire',x,wall+H,z,7.88,rng.uniform(9,16),7.88)
    if kind=='castle':
     add('flag',x,wall+H+8,z,4,7,.35)
     for j in range(5):add('stone',x-3+j*1.5,wall+H,z+t*3.48,.86,1.2,.75)
  if kind=='castle':
   for i in range(-5,6):
    add('window3',2*i,wall+1.6,5,1.91,4.7,.28)
    add('iron',2*i+1,wall+1.55,5,.15,4.7,.36)
   for i in range(13):add('window3',0,wall+6.15+.3*i,0,22.6, .48,10.6-.77*i)
  return
 # London temple. Keep actual opening polygons, replace the generic roof.
 a[5]=['bfaa79','e6d2ad',ivory,'c3c5b7'];a[13]=3
 r[2][:]=[r[2][-1]]
 for walls,_ in r[3]:
  for group in walls:
   if group[3]==1:
    group[-1][:]=[o for o in group[-1] if o[0] not in ('chimney','wood','fence','beam','lantern') and not o[0].startswith(('flor','pillar'))]
 r[1]=[]
 front=a[10][0]-w/2
 add(letters('TEMPLO DE LONDRES'),front,5.92,-14.48,12,1,.24)
 model=Model('surrey',52,59,31);b=model.b
 for s in (-1,1):
  for y,h,col in [(.45,.78,limestone),(8.86,.46,ivory),(17.9,1.12,limestone),(18.63,.25,ivory)]:
   b(0,y,s*14.13,47,h,.62,col,9);b(s*25.53,y,0,.62,h,24,col,9)
  for i in range(-5,6):
   x=i*4.1
   if s<0 and abs(x-front)<3.6:continue
   b(x,12.75,14.31*s,1.12,8,.19,glass,5)
   for j in (-1,1):b(x+j*.7,12.78,14.52*s,.18,8.56,.3,ivory,9)
   for j in range(7):b(x,9.23+j*1.18,14.48*s,1.21,.075,.16,bronze,7)
  for i in range(-2,3):
   b(s*25.68,11.53,i*4.14,.14,10,1.44,glass,5)
   b(s*25.78,11.53,i*4.14,.1,10,.13,bronze,7)
  for k in [-1,1]:
   b(front+s*4.9,2.86,-16+k*1.44,.62,5.76,.62,ivory,9)
   b(front+s*4.9,.43,-16+k*1.44,.92,.85,.92,limestone,9)
 b(front,5.39,-16,13,.61,5.6,ivory,9)
 b(front,5.68,-18.86,13,.11,.16,bronze,7)
 b(0,18.65,0,50,.38,27,limestone,9)
 # Stepped limestone lantern, copper spire and a tiny gilded figure with trumpet.
 X=15.25
 for y,w,h,col in [(19,11.2,.8,ivory),(22.4,9.4,6.33,limestone),(25.6,9.9,.53,ivory),(26.08,9.42,.42,bronze),(27.8,7.72,3.4,patina)]:
  b(X,y,0,w,h,w,col,9)
 for s in (-1,1):
  for i in range(-3,4):
   b(X+i*1.16,22.6,s*4.78,.46,4.7,.2,glass,5);b(X+s*4.78,22.6,i*1.16,.2,4.7,.46,glass,5)
   b(X+i*1.05,27.7,s*3.98,.13,3.3,.2,bronze,7)
   b(X+s*3.98,27.7,i*1.05,.2,3.3,.13,bronze,7)
 for i in range(116):
  width=7.9*(1-i/118)**1.3
  b(X,29.5+i*.219,0,width,.242,width,'417f78' if i%8 else '30645e',7)
  for s in [-1,1]:b(X+s*width*.5,29.5+i*.219,0,.104,.246,width+.05,patina,7)
 model.cyl(X,55,0,.4,.51,gold,7)
 model.cyl(X,56,0,.27,1.7,gold,7)
 model.egg(X,57,0,.24,.28,.24,gold,7,6)
 model.line((X,56.51,0),(X+.6,56.93,0),.16,gold,7)
 model.line((X,57.04,0),(X+1.4,57.66,0),.1,gold,7)
 b(X+1.4,57.66,0,.21,.44,.44,gold,7)
 add('surrey',0,0,0,52,59,31)
 garden=Model('surreyGarden',172,12,132);b=garden.b
 rng=Random(35)
 # Four botanical avenues around the forecourt. Turf comes from the game.
 for side in (-1,1):
  for row in (-1,1):
   for k in range(8):
    x=side*(37+5.8*k);z=row*50
    add('topiary'+str(k%3),x,0,z-25,4,5+k%3,4)
    b(x,.3,z,5.85,.62,2.4,'386843',10)
  for i in range(13):
   x=side*78;z=-48+i*8
   add('topiary'+str(i%3),x,0,z-25,6.2,8+i%4,6.2)
  for j in range(4):
   x=side*(39+(j%2)*22);z=-25+49*(j//2)
   b(x,.059,z,19,.18,38,limestone,9)
   b(x,.21,z,18,.33,37,'345138',10)
   for ring in range(3):
    for k in range(46):
     angle=k*pi/23;u=x+cos(angle)*(8-ring*2.15);v=z+sin(angle)*(16.5-ring*4)
     garden.egg(u,.61,v,.92,.55,1.35,['578340','739240','8fa646'][ring],10,4)
     for l in range(3):
      b(u+rng.uniform(-.64,.64),1.15+rng.random()*.29,v+rng.uniform(-.7,.7),.39,.36,.39,['ce4871','f9bb62','f9f4d8','8a66be'][(ring+j)%4],4)
   add('topiary2',x,0,z-25,4.2,5.7,4.2)
  for j in range(8):
   z=-56+j*8
   add('lantern',front+side*7.8,2.62,z-25,.92,1.97,.92)
   b(front+side*7.8,1.31,z,.23,2.62,.23,bronze,7)
   add('flor'+str(j%3),front+side*9,0,z-25,1.85,1.87,1.85)
 # Mosaic paths with brass inlays, alternating lozenges and a compass rose.
 for x,z,W,D in [(front,-26,13,75),(0,-10,144,7),(0,5,65,8),(0,46,143,5),(-26,-18,5,66),(26,-18,5,66)]:
  b(x,-.035,z,W,.112,D,'eee4cd',3)
 for j in range(36):
  z=-61+j*2
  for s in (-1,1):
   b(front+5.8*s,.05,z,.18,.066,2,bronze,7)
   for k in [-1,0,1]:b(front+s*5,.051,z+k*.34,1.25-abs(k)*.63,.07,.34,patina,3)
 for k in range(16):
  for j in range(11 if k%2==0 else 7):
   r0=.4+j*.42
   b(front+cos(k*pi/8)*r0,.071,-10+sin(k*pi/8)*r0,.53,.07,.53,gold if k%2 else patina,7)
 add('surreyGarden',0,0,-25,172,12,132)
