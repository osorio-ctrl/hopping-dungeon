"""Voxel fittings. Integer cuboids, x/z centred and bottom at y=0, in 43 mm cells."""
pieces = {}
def start(name,w,h,d):
    global runs
    runs=[]
    pieces[name]=[w,h,d,runs]
def b(x,y,z,w,h,d,c,m=2):
    runs.append([x,y+h/2,z,w,h,d,c,m])
wood,oak,edge,ink,glass,white,steel,sea,red,green='784232','bb7847','e4b859','233444','8fd6d7','ffedcc','697c85','247b7d','c74739','508849'
fruit=['ba3731','ff9b32','7dba47','eec83d','76375a']
books=[sea,red,'273962','8b5137','688753','df993a','71649f']
def counter(name,c=wood):
    start(name,88,55,34)
    b(0,0,0,80,31,29,c);b(0,3,14,77,2,2,edge,7);b(0,30,0,88,4,34,oak)
    for x in [-28,-10,10,28]:
        b(x,7,15,16,20,2,oak);b(x,9,16,13,16,2,c)
def monitor(x,y,z):
    b(x,y,z,13,2,8,ink);b(x,y, z,3,12,4,steel);b(x,y+7,z,24,16,3,ink)
    b(x,y+8,z+2,21,13,1,'397589',3)
    for i in range(3):b(x-2,y+10+i*3,z+3,14-2*i,1,1,glass,3)
    b(x,y,-9,21,2,7,steel)
    for i in range(8):b(x-9+i*2.5,y+2,-9,2,1,4,ink)
counter('Caja registradora',sea);monitor(-19,34,4)
b(19,34,1,32,1,23,ink);b(26,35,-8,8,8,4,red);b(32,33,10,2,18,2,steel);b(32,49,10,13,6,3,ink)
counter('Atención al cliente');monitor(16,34,4)
b(-22,34,4,15,2,12,white);b(-9,34,4,6,6,6,edge,7)
for c in ('Frutería','Carnicería','Fríos','Pan de horno','Mercería','Tecnología','Farmacia','Librería','Almacén','Góndola','Semillero'):
    tall=c in ('Librería','Góndola','Almacén','Fríos','Farmacia','Mercería')
    levels=5 if tall else 2
    start(c,80,17*levels+3,30)
    frame=wood if c in ('Librería','Pan de horno','Frutería') else steel
    for x in [-38,38]:b(x,0,0,4,17*levels+3,29,frame)
    b(0,0,-13,76,levels*17,3,frame)
    for j in range(levels):
        y=j*17
        b(0,y,0,78,3,30,oak if frame==wood else white)
        b(0,y,15,78,2,1,edge)
        if c=='Librería':
            for i in range(16):
                h=10+(i*7+j)%5;x=-33.5+i*4.45
                b(x,y+3,4,4,h,15,books[(i*3+j)%7]);b(x,y+5,12,3,1,1,edge)
        elif c=='Tecnología':
            for x in [-24,0,24]:
                b(x,y+3,5,18,12,4,ink);b(x,y+4,8,15,9,1,glass,3);b(x,y+3,10,18,2,6,steel)
        else:
            for i in range(6):
                x=-30+i*12
                if c=='Frutería' or c=='Semillero':
                    for k in range(2):
                        z=k*12-5
                        b(x,y+3,z,10,6,10,fruit[(j*2+i//2)%5] if c=='Frutería' else wood)
                        b(x,y+9,z,3,4,3,green);b(x+3,y+11,z,5,2,5,'91b544')
                elif c=='Pan de horno':
                    b(x,y+3,1,10,8,23,'d6822e');b(x,y+11,1,7,2,19,'f0ab45')
                    for z in [-5,0,5]:b(x,y+12,z,6,2,2,'ffdb85')
                elif c=='Carnicería':
                    b(x,y+3,2,11,2,22,white);b(x,y+5,2,9,6,18,'ad3c37');b(x,y+11,1,2,1,14,'f4997b')
                else:
                    color=white if c in ('Fríos','Farmacia') else oak if c=='Almacén' else books[(i//2+2*j)%7]
                    b(x,y+3,4,10,12,18,color)
                    b(x,y+7,13,8,3,2,books[(j+i//3)%7] if color==white else white)
                    if c=='Fríos':b(x,y+15,4,6,2,8,sea)
            if c in ('Fríos','Carnicería'):b(0,y+3,15,76,14,1,glass,4)
    b(0,levels*17,0,80,3,30,frame)
start('Perchero de moda',82,66,32)
for x in [-38,38]:b(x,0,0,5,65,5,steel);b(x,0,0,6,4,32,ink)
b(0,62,0,80,4,4,edge)
for i in range(8):
    x=-31+i*9;c=books[(i//2+1)%7]
    b(x,55,0,2,9,2,steel);b(x,52,0,4,3,23,oak)
    b(x,13,0,6,39,21,c);b(x,34,0,6,17,30,c);b(x,18,11,6,2,2,white)
def seats(x,y,z,c=sea):
    b(x,y+13,z,20,4,18,c);b(x,y+14,z-8,20,21,4,c)
    for a in [-8,8]:
        for d in [-7,7]:b(x+a,y,z+d,3,14,3,ink)
for title,n in [('Mesa de lectura',2),('Denuncias',1),('Sala de juntas',3),('Aula',2),('Laboratorio',2)]:
    start(title,n*36,53,68)
    for x in [-n*18+4,n*18-4]:
        for z in [-13,13]:b(x,0,z,4,30,4,ink)
    b(0,28,0,n*36,4,32,oak if title!='Laboratorio' else white)
    for i in range(n):
        x=(i-(n-1)/2)*34;seats(x,0,-24)
        if title in ('Mesa de lectura','Sala de juntas','Denuncias'):
            b(x,13,24,20,4,18,wood);b(x,0,31,20,34,4,wood);b(x,0,21,12,14,8,ink)
        if title=='Denuncias':monitor(x,32,2)
        elif title=='Laboratorio':
            for j in range(3):
                b(x+j*7-7,32,1,6,12,6,[sea,glass,red][j],4);b(x+j*7-7,44,1,3,4,3,white)
        else:
            for a in [-6,6]:b(x+a,32,1,11,2,17,white);b(x+a,34,0,7,1,11,'d3c295')
            if title=='Mesa de lectura':b(x,32,-8,2,17,2,edge);b(x,46,-8,17,6,9,green)
start('Celda de custodia',86,101,67)
for x in (-41,41):b(x,0,0,4,101,66,steel)
b(0,0,-32,86,101,3,steel);b(-15,0,-14,47,12,26,ink);b(-15,12,-14,47,7,26,white)
for i in range(12):b(-37+5*i,0,32,2,99,2,ink)
for y in [4,49,97]:b(-11,y,32,59,4,3,steel)
b(11,43,34,12,10,2,edge)
start('Cama clínica',50,64,89)
for x in (-18,18):
    for z in (-32,32):b(x,0,z,7,9,7,ink);b(x,7,z,3,13,3,steel)
b(0,15,0,43,6,83,steel);b(0,21,0,41,9,80,white);b(0,28,9,42,6,52,'71c2bf');b(0,30,-28,33,7,15,white)
for z in [-42,42]:b(0,16,z,45,23,4,white);b(0,31,z,31,5,5,sea)
b(22,0,-33,3,64,3,steel);b(16,61,-33,15,2,3,steel);b(11,48,-33,8,13,5,glass,4)
start('Parque infantil',97,74,63)
for x in [-22,9]:
    for z in [-14,14]:b(x,0,z,4,63,4,sea)
b(-7,32,0,35,4,33,oak)
for i in range(5):
    b(-7,61+i*3,0,46-i*8,3,41,red)
    b(-25,6*i+3,0,4,3,26,edge)
    b(14+i*7,29-i*6,0,9,6,26,'f5bb37')
b(-4,0,0,89,2,63,'58a191')
start('Pilar',25,162,25)
b(0,0,0,19,162,19,steel)
for y in (0,11,22,33,151):b(0,y,0,22,6,22,edge if y<40 else ink)
start('Control de acceso',75,77,60)
b(0,0,0,72,34,56,ink);b(0,34,0,68,34,52,glass,4)
for x in [-33,33]:
    for z in [-26,26]:b(x,31,z,4,41,4,steel)
b(0,69,0,75,8,60,edge)
for j,c in enumerate([red,sea,ink,white]):
    start('Plaza '+str(j),76,46,129)
    for x in [-37,37]:b(x,0,0,2,1,129,white)
    b(0,0,-63,76,1,3,white);b(0,1,-53,46,5,7,edge)
    if j==3:continue
    b(0,7,0,57,21,105,c,7);b(0,28,-6,49,15,58,'375367',4);b(0,43,-6,47,3,54,c)
    for x in [-28,28]:
        for z in [-33,33]:
            b(x,0,z,6,20,19,ink);b(x,4,z,7,11,11,steel)
        b(x*.7,19,52,12,6,3,white,3);b(x*.7,19,-52,13,7,3,red)
        b(x*.86,28,-8,4,16,4,c)
    b(0,8,52,53,4,4,steel);b(0,15,53,21,8,2,ink)
start('Garaje de patrullas',110,100,145)
for x in [-51,51]:b(x,0,0,7,96,144,ink)
b(0,93,0,110,7,145,steel);b(0,78,69,100,16,5,sea)
for y in range(79,94,4):b(0,y,72,100,1,1,white)
runs.extend(pieces['Plaza 2'][3]);b(0,46,0,31,6,7,white)
for x,c in [(-10,red),(10,'387ae1')]:b(x,49,0,12,6,7,c,3)
start('Ascensor de huéspedes',62,128,53)
b(0,0,0,61,128,51,ink)
for x in (-13,13):b(x,0,26,25,107,2,steel,7);b(x,3,27,2,98,1,edge)
b(0,112,26,21,9,2,sea,3);b(29,41,27,4,11,2,edge,7)
start('Bancal',55,31,29)
for y in [0,5,10]:b(0,y,0,54,4,28,wood if y==5 else oak)
for i in range(7):
    x=i*7-21;z=i%2*10-5
    b(x,13,z,9,9,11,green);b(x,20,z,3,6,3,'719539')
    b(x,25,z,7,4,7,fruit[i%5]);b(x,29,z,3,2,3,white)
start('Fuente de patio',56,54,56)
for y,w in [(0,56),(4,50),(8,42),(34,28),(39,20)]:b(0,y,0,w,5,w,white if y!=8 else sea)
b(0,9,0,11,43,11,'a18b72');b(0,48,0,8,6,8,edge)
for a in [-16,16]:
    for d in [-16,16]:b(a,9,d,2,26,2,glass,4)
start('Farol de jardín',22,85,22)
b(0,0,0,22,7,22,steel);b(0,7,0,7,62,7,ink);b(0,62,0,18,18,18,'ffdd85',3)
for x in [-8,8]:
    for z in [-8,8]:b(x,62,z,2,19,2,ink)
b(0,80,0,22,4,22,sea);b(0,83,0,6,3,6,edge)
start('Jardinera de boj',42,63,42)
for y,w,h,c in [(0,29,17,wood),(13,35,5,oak),(18,6,20,wood),(30,30,29,green),(34,39,20,'478956'),(54,19,9,'73a643')]:b(0,y,0,w,h,w,c)
start('Butaca de lectura',31,35,30)
seats(0,0,0,wood)
for x in [-12,12]:b(x,3,0,5,19,24,oak)
start('Cuadro de mando',61,74,24)
b(0,0,0,60,74,22,ink)
for x in [-19,0,19]:
    for i in range(6):
        b(x,6+i*11,11,17,8,2,steel)
        b(x-4,8+i*11,12,3,3,1,green if i%3 else red,3)
        b(x+3,9+i*11,12,7,2,1,glass,3)
start('Tanque de cultivo',66,55,38)
for y in [0,45]:b(0,y,0,66,9,38,steel)
b(0,8,0,63,37,35,'54999d',4)
for i in range(8):
    x=i*7-24
    b(x,8,12,3,11+i*3,3,green);b(x+2,15+i*2,12,6,4,3,'74b63c')
start('Vitrina de museo',45,69,42)
b(0,0,0,44,22,41,ink);b(0,21,0,45,3,42,edge)
for i in range(6):b(0,24+i*6,0,25-3*i,6,22-i*2,'b8723a')
for x in [-21,21]:
    for z in [-19,19]:b(x,24,z,2,45,2,edge)
b(0,67,0,44,2,41,glass,4)
start('Butacas de sala',74,39,29)
for x in [-25,0,25]:seats(x,0,0,red)
start('Cama de hotel',67,44,86)
b(0,0,0,65,15,84,wood);b(0,0,-40,67,44,6,oak)
b(0,15,0,65,10,78,white);b(0,24,13,66,5,52,'6e93a0');b(0,28,29,66,2,9,edge)
for x in [-16,16]:b(x,24,-25,26,7,15,'fff5e3')
start('Banco de vestíbulo',75,36,29)
for x in [-25,0,25]:seats(x,0,0,sea)
start('Pupitre de ventas',59,50,27)
b(0,0,0,54,32,25,wood);b(0,32,0,59,3,27,oak)
for x in [-16,0,16]:
    b(x,35,0,12,9,18,sea);b(x,44,0,10,3,13,edge)
start('Surtido',14,16,13)
b(0,0,0,13,13,12,white);b(0,4,0,14,6,13,sea);b(0,13,0,10,3,9,red)
for number in range(10):
    start('Dígito '+str(number),6,10,1)
    for bit,segment in enumerate([(0,8,6,2),(2,5,2,4),(2,1,2,4),(0,0,6,2),(-2,1,2,4),(-2,5,2,4),(0,4,6,2)]):
        if [63,6,91,79,102,109,125,7,127,111][number] & (1<<bit):
            x,y,w,h=segment;b(x,y,0,w,h,1,edge,7)
start('Mesilla de viaje',34,48,28)
b(0,0,0,30,24,26,wood);b(0,24,0,34,3,28,oak)
for y in [3,13]:
    b(0,y,13,28,9,1,oak);b(0,y+4,14,6,2,2,edge)
b(0,27,0,12,3,11,edge);b(0,29,0,2,11,2,edge);b(0,38,0,17,10,15,'ffdb9a',3)
start('Vestuario de personal',76,85,31)
b(0,0,0,76,85,29,steel)
for x in [-24,0,24]:
    b(x,3,15,22,80,2,'506271');b(x+7,37,16,2,10,2,white)
    for y in [64,69,74]:b(x,y,17,13,2,1,ink)
start('Balconera',64,22,16)
b(0,0,0,64,10,16,oak);b(0,7,0,64,2,16,edge)
for i in range(10):
    x=i*6-27
    b(x,10,0,8,6,11,green);b(x,15,1,3,5,3,green);b(x,18,1,5,4,5,fruit[i%4])
start('Puesto del mercado',86,95,43)
b(0,0,0,82,26,38,wood)
for i in range(8):
    x=-35+i*10
    b(x,1,20,8,22,2,oak)
    b(x,80,0,10,8,42,red if i%2 else white)
    b(x,74,19,10,8,4,red if i%2 else white)
    b(x,29,4,9,7,19,fruit[i//2])
for x in (-38,38):b(x,0,-15,4,92,4,sea)
b(0,25,0,86,4,42,oak)
start('Despacho de gerencia',81,93,55)
b(0,0,-26,81,93,3,steel);b(-39,0,0,3,93,54,ink)
b(0,32,0,74,4,35,oak)
for x in [-32,32]:b(x,0,0,5,33,30,ink)
monitor(-13,36,6)
for i in range(3):
    b(16,38+i*3,9,22,2,10,white)
    b(0,66+i*6,-23,38+i*4,3,2,glass)
start('Probador',70,113,67)
b(0,0,-31,69,111,3,wood);b(0,3,-28,41,94,2,glass,7)
for x in [-33,33]:b(x,0,0,3,112,66,oak)
b(0,107,30,70,4,4,edge)
for i in range(9):b(-29+i*4,8,29+i%2*2,5,100,3,'843355' if i%2 else 'ad5671',1)
start('Atrio',86,80,86)
for i,w in enumerate([84,76,66,54]):b(0,i*3,0,w,3,w,white if i%2 else edge,7)
b(0,10,0,52,3,52,sea)
b(0,12,0,9,67,9,wood)
for i in range(4):b(0,38+i*10,0,62-9*i,13,62-9*i,['285344','367054','49896a','79ac5c'][i])
