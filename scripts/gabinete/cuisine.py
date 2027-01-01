"""Generate the voxel pantry and balanced V7 recipe book. Pure Python."""
import json,math,random
from pathlib import Path
from collections import Counter
here=Path(__file__).parent
out=here.parents[1]/'web/leviatham/v7/gabinete/food.js'
raw="""h trigo e2b66f
r arroz f9f0d9
m maíz f9c841
b res a44f48
p cerdo f59187
c pollo f2bb81
l cordero 98493b
f pescado 6cbed1
s marisco e37655
o cebolla b374a9
t tomate de402b
a patata bd8743
y yuca e5bc8b
d leche f1efd1
q queso f4b02d
e huevo f8d5aa
u fruta e37447
n frutos_secos a76538
i chile b91c21
g verduras 65a347
k coco 955f45
x legumbres a96b48
z azúcar e5ebea
v plátano d3bc42
j especias c56427
H miel f89312
M setas c57554
S algas 205445
T taro b397b1
B fruta_de_pan 779d3e
E berenjena 733b70
P pasta e3b44b
L limón ecc735
U yogur ebd9bd
D dátiles 7e3c22
Y sagú d3bdaa"""
pantry={k:[name.replace('_',' '),color] for k,name,color in (line.split() for line in raw.splitlines())}
# Each ingredient is a solid lattice with irregular flecks, a peel and a core.
# Pre-merge adjacent X voxels of the same hue for the cabinet instance buffer.
def pigment(rgb,s):
 return ''.join('%02x'%max(0,min(255,int(int(rgb[i:i+2],16)*s))) for i in [0,2,4])
def voxel(k,color):
 rng=random.Random(k)
 points={}
 for y in range(-5,6):
  for z in range(-5,6):
   for x in range(-6,7):
    r=(x/5)**2+(z/4)**2+(y/4)**2
    if k in 'viyP':r=(x/6)**2+(z/2)**2+((y-.09*x*x+1)/2)**2
    if k in 'dUH':r=(x*x+z*z)/(10 if y<3 else 4) if y>=-4 else 2
    if k in 'bpcl':r=(x/6)**4+(z/4)**4+(y/2.6)**4
    if k=='q':r=max(abs(x)/5,abs(z)/4,abs(y)/3) if x>=z-1 else 2
    if k=='f':r=min((x/5)**2+(y/2.8)**2+(z/2)**2,max(abs(z),abs(y)/3) if x<=-4 else 2)
    if k=='M':r=min((x/5)**2+(z/5)**2+((y-2)/2.7)**2,(x/2)**2+(z/2)**2 if -4<=y<=2 else 2)
    if r>1:continue
    c=color
    if k=='M' and y<1:c='fff0da'
    if k=='f' and x==3 and y==1:c='162e36'
    if k in 'tLuE' and y>2 and abs(x)+abs(z)<3:c='397037'
    if k in 'dUH' and y>=4:c='ba844c'
    if k in 'blcp' and (x+y+z)%8==0:c='f6c7ab'
    points[x,y,z]=pigment(c,rng.choice([.86,1,1,1,1.08]))
 runs=[]
 for (x,y,z),c in sorted(points.items(),key=lambda a:(a[0][1],a[0][2],a[0][0])):
  if runs and runs[-1][1:3]==[y,z] and runs[-1][0]+runs[-1][3]==x and runs[-1][4]==c:runs[-1][3]+=1
  else:runs.append([x,y,z,1,c])
 return runs
for k,v in pantry.items():v.append(voxel(k,v[1]))
powers='regeneración|nado rápido|paso veloz|caída de pluma|levitación|espada gigante|flechas rápidas|alcance|salto alto|protección|teletransporte|fragilidad|parálisis|confusión|ceguera|rayo|fuego'.split('|')
tech={'B':'Hervir','G':'Guisar','F':'Saltear','H':'Hornear','C':'Preparar en frío'}
recipes=[];pairs=Counter();used=set()
for line in (here/'menu.txt').read_text('utf8').splitlines():
 country,*food=line.split('|')
 assert len(food)==3
 for spec in food:
  name,required=spec.split(':')
  method,*ingredients=required.replace(' ','')
  assert method in tech and set(ingredients)<=pantry.keys(),spec
  tier=len(ingredients)+int(method in 'GH')
  # Equalize power family distribution, then favour characteristic ingredients.
  affinity={'f':1,'s':1,'S':1,'i':16,'e':8,'h':9,'c':3,'L':5,'n':7,'g':0,'t':0,'j':15,'M':13,'E':14,'o':14,'d':9,'b':5,'v':2,'r':6}
  rng=random.Random(country+name)
  prefer={affinity.get(k,-1) for k in ingredients}
  options=[(a,b) for a in range(len(powers)) for b in range(10) if b!=a]
  a,b=min(options,key=lambda p:(pairs[p],int(p[0] not in prefer)+rng.random()*2))
  pairs[a,b]+=1
  # A distinct secondary effect and strength profile for every preparation.
  profile=(a,b,pairs[a,b]);assert profile not in used;used.add(profile)
  recipes.append([country,name,method,''.join(ingredients),*profile,tier])
assert len(recipes)==585 and len(set(r[0] for r in recipes))==195
# Shared colour masks for voxel servings. Each recipe supplies the actual
# ingredient tints, so we can avoid storing hundreds of redundant meshes.
def serving(shape):
 rows=[]
 for y in range(8):
  for z in range(-9,10):
   for x in range(-15,16):
    r=(x/14)**2+(z/8)**2
    tone=0 if y==0 and r<=1.16 else -1
    if shape in ('soup','stew'):
     if y<=4 and .57+y*.1<r<.78+y*.1:tone=0
     if y==3 and r<.92:tone=1
     if y==4 and r<.76 and (x//3+3*(z//2))%5<(3 if shape=='stew' else 1):tone=2+(x//3+z//2)%2
    elif shape in ('bun','toast','dumpling'):
     dx=(abs(x)-6)/6
     dz=z/6
     edge=dx**2+dz**2 if shape=='bun' else max(abs(dx),abs(dz)) if shape=='toast' else dx**2+dz**2+.16*z
     if 0<y and edge+((y-2)/5)**2<=1:tone=4 if y<5 or x%5 else 5
    elif shape=='stack':
     if 0<y<7 and r<.81-.035*y:tone=[0,4,2,3,1,4,5][y]
    elif 0<y<5 and r<1-y*.17:
     tone=1 if y<3 else 1+((x//3+z//3+y)%3)
    if tone<0:continue
    if rows and rows[-1][1:3]==[y,z] and rows[-1][0]+rows[-1][3]==x and rows[-1][4]==tone:rows[-1][3]+=1
    else:rows.append([x,y,z,1,tone])
 return rows
plates={k:serving(k) for k in ['soup','stew','bun','toast','dumpling','stack','salad']}
for rec in recipes:
 country,name,method,keys=rec[:4]
 shape={'B':'soup','G':'stew','H':'bun','F':'toast','C':'salad'}[method]
 if method=='F' and 'h' not in keys:shape='salad'
 if method=='B' and 'h' in keys:shape='dumpling'
 if method=='H' and 'h' not in keys and 'y' not in keys:shape='stack'
 if method=='H' and any(t in name.lower() for t in ('empanada','salteña','samosa')):shape='dumpling'
 rec.append(shape)
payload=dict(pantry=pantry,tech=tech,powers=powers,recipes=recipes,plates=plates)
out.write_text('// Generated by scripts/gabinete/cuisine.py\nglobalThis.V7Food='+json.dumps(payload,ensure_ascii=False,separators=(',',':'))+';\n','utf8',newline='\n')
print(len(recipes),len(pantry),len(used),out.stat().st_size)
