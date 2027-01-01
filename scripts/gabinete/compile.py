from house import *
import landmarks
from wares import specialty
from emblems import emblem
from furnish import *
import gzip,base64,collections,hashlib,pathlib,os,sys
from pathlib import Path
from itertools import product
def series(a,b):
 return [x+' '+y for y in b.split('|') for x in a.split('|')]
boutiques={
'Mercado de pescado':('fish',['Trucha de coral']),
'Mercado de hongos':('shroom',series('Setas de ostra|Shiitake|Colmenillas|Boletus|Champiñones|Níscalos|Enoki|Trufas|Rebozuelos','del bosque|de caverna|de cultivo')),
'Panadería':('loaf',series('Hogaza|Brioche|Baguette|Trenza|Bollo|Rosca|Galleta|Panecillo|Focaccia','de avena|de miel|de centeno|de cacao|de semillas|de malta')),
'Mercado de algas':('algas',series('Wakame|Nori|Kombu|Dulse|Arame|Lechuga de mar|Espagueti de mar|Musgo de mar|Ulva|Laminaria|Alga roja','fresca|en salmuera|seca')),
'Cafetería':('mug',series('Café|Capuchino|Té negro|Chocolate|Moca|Latte|Infusión|Chai','con canela|con vainilla|con cardamomo|con menta')),
'Café del arrecife':('mug',series('Té verde|Café frío|Té blanco|Granizado|Sorbete|Limonada','de lima|de rosa|de jazmín|de cereza|de miel azul')),
'Tienda de moda':('coat',series('Abrigos|Chales|Chalecos|Guantes|Blusas|Faldas|Capas|Sombreros|Bufandas','de lino|de lana|de seda')),
'Librería':('book',series('Atlas|Novelas|Manuales|Ensayos|Grabados|Cuentos|Revistas|Guías|Mapas|Crónicas','de viajes|de historia')),
'Tienda de tecnología':('screen',series('Tabletas|Radios|Teléfonos|Teclados|Cámaras|Proyectores|Consolas|Sensores','de expedición|de escritorio|sumergibles')),
'Ferretería':('gear',series('Tornillería|Cadenas|Bisagras|Engranajes|Llaves|Correas|Brocas|Remaches','de barco|de taller|de mina')),
'Farmacia':('bottle',series('Jabones|Bálsamos|Sales|Cremas|Esencias|Lociones|Aceites|Perfumes','de romero|de lavanda|de verbena')),
'Restaurante':('loaf',series('Empanadas|Guisos|Tartas|Bocadillos|Pasteles|Canelones|Pastas','de setas|de espinacas|de queso')),
'Supermercado':('crate',series('Fruta|Especias|Hortalizas|Verduras|Harinas|Semillas|Legumbres|Nueces|Confituras','de la ribera|de la huerta|de la costa|de las islas')),
'Taller de bicicletas':('gear',series('Bicicletas|Frenos|Ruedas|Cuadros|Manillares|Pedales','de ciudad|de montaña|de carreras')),
'Tienda de animales':('paw',['Accesorios para mascotas']),
'Tienda de muebles':('stool',['Taburetes de nogal']),
'Tienda':('gear',['Relojes de bolsillo','Prismáticos de latón','Telescopios de viaje']),
'Concesionaria de carros':('gear',['Automóviles de vapor']),
'Centro comercial':('coat',['Diseño de autor']),
'Feria urbana de alimentos':('crate',['Frutas del puerto']),
'Electrónica':('screen',['Válvulas de radio','Moduladores','Amplificadores']),
'Vivero':('flor0',series('Rosales|Tulipanes|Hortensias|Lirios','de jardín|de interior')),
}
schemes=['215855 459482 a95337 3f4a52','873c38 b75847 c2814e 374953','1c4c64 33859a b7553b 2f5556','623954 9f5c74 d1995b 374657','a74937 d7744e 8a4432 3e555c','33584a 668052 cf955c 374653','995842 c8875e 8c4939 3e3743','314165 4c6990 b88057 52474e','793339 c65f48 cb8a5d 35484e','287268 38a69c bd6d4b 574242','605078 9076a1 96463a 314454']
def q(x):return round(x/V)
def rle(d):return base64.b64encode(gzip.compress(json.dumps(d,ensure_ascii=False,separators=(',',':')).encode(),5,mtime=0)).decode()
def area(p):return sum(x*b-z*a for (x,z),(a,b) in zip(p,p[1:]+p[:1]))*.5
def edges(p):
 for (x,z),(a,b) in zip(p,p[1:]+p[:1]):
  if area(p)>0:x,z,a,b=a,b,x,z
  yield (x+a)/2,(z+b)/2,hypot(a-x,b-z),atan2(b-z,a-x)
def inside(x,z,p):
 return sum((b>z)!=(d>z) and x<(c-a)*(z-b)/(d-b)+a for (a,b),(c,d) in zip(p,p[1:]+p[:1]))%2
def style(u):
 s=slug(u)
 if re.search('iglesia|catedral|reloj|universidad|tribunales|ayuntamiento|escuela|museo|auditorio|biblioteca|teatro',s):return 'Neogótico'
 if u in boutiques:return 'Comercio'
 if re.search('casa|vivienda|residen|hotel|refugio',s):return 'Residencial'
 if re.search('fabrica|taller|central|estacion|tratamiento|granja|astillero|planta |molino|maquinaria|industria|deposito|ferrov|energia|almacen|silo|muelle|reciclaje',s):return 'Industrial'
 return 'Cívico'
def compile_model(p,serial):
 id=p['id'];u=p['use'];P=p['foot'];H=p['height'];C=p['clear'];A=p['pitch'];N=len(p['levels']);S=style(u)
 Gothic=S=='Neogótico';shop=u in boutiques;home=S=='Residencial';industrial=S=='Industrial';clock=u=='Torre del reloj'
 rng=random.Random(id);pick=rng.choice;R=rng.randrange
 pal=schemes[R(len(schemes))].split()
 if u=='Mercado de pescado':pal=schemes[2].split()
 if u=='Mercado de hongos':pal=schemes[(1+serial*3)%len(schemes)].split()
 if Gothic:pal=['404b53','7e9091',pick(['d2a066','c78f59','d4b983']),'344754']
 if home and R(5)==0:pal[2]='e3cba2'
 pal[2]='%06x'%max(0,int(pal[2],16)+R(-4,5)*0x010101)
 icon=label=''
 if shop:
  icon,goods=boutiques[u];label=goods[serial]
  if icon in ('loaf','shroom'):icon+=str(serial%(6 if icon=='shroom' else 4))
  icon=specialty(u,icon,serial,label)
  if u=='Mercado de algas':pal[0]=pick(['253d61','24605a','342f5b'])
 fig=[];floor=[];street=[];layers=[];roomlist=[];goods=0
 def group(target,x=0,z=0,a=0,tag=0,base=0):
  items=[];target.append([q(x),q(z),round(a,5),tag,q(base),items])
  def put(k,x,y,z,w,h,d,col=None):
   if min(w,h,d)<=0:return
   entry=[k,q(x),q(y),q(z),max(1,q(w)),max(1,q(h)),max(1,q(d))]
   if col:entry.append(col)
   items.append(entry)
  return put
 def direct(k,x,y,z,w,h,d,col=None):place(k,x,y,z,w,h,d,col)
 E=list(edges(P));F=max(E,key=lambda a:a[2]);origin=None
 window=pick([2,5]) if Gothic else (3 if industrial else R(6))
 grain=R(4);pstyle=0 if shop else R(1,4)
 for fi,L in enumerate(p['levels']):
  walls=[];fixtures=[];layers.append([walls,fixtures]);g=group(fixtures,base=L['base'])
  roomlist.append([[t,q(x),q(z)] for t,x,z,_ in L['rooms']])
  for room,x,z,poly in L['rooms']:
   w=min(max(t[0] for t in poly)-min(t[0] for t in poly),max(t[1] for t in poly)-min(t[1] for t in poly))
   size=min(w*.41,3.95)
   if size>1.1 and room not in ['Baño','Cocina','Ascensor'] and all(inside(x+i*size*.5,z+j*size*.4,poly) for i in [-1,1] for j in [-1,1]):
    g('rug',x,.012,z,size,.055,size*.78)
   if w>9 and room in ['Sala','Biblioteca','Estudio','Comedor','Recepción','Salón','Aula']:
    g('obj:Ventilador de techo',x,C-1.34,z,3.6,1,3.6)
  stored=group(fixtures,base=L['base'])
  # Stored items form a separate layer for the inventory view.
  for name,x,y,z,w,h,d,mat,col,hid in L['objs']:
   goods+=1
   if hid:
    stored(furniture[name],x,y,z,w,h,d,(col or '').replace('#','') or '985934')
    continue
   key=furniture[name]
   if shop and name in ('Pescado','Setas','Pan','Hogaza','Bollo','Alga fresca','Alga seca'):key=icon
   g(key,x,y,z,w,h,d,(col or '').replace('#','') or '985934')
   if shop and name in ('Expositor','Vitrina','Mostrador de recepción','Caja de venta') and y+h+.76<C and not any(abs(yy-y-h)<.17 and abs(xx-x)<w*.5 and abs(zz-z)<d*.5 for _,xx,yy,zz,*_ in L['objs']):
    num=max(1,min(5,int(w/.9)))
    for k in range(num):g(icon,x+w*((k+.5)/num-.5),y+h,z,min(.71,w/num*.85),.68,min(.58,d))
  for n,(x,z,X,Z,skin,h,th,opening) in enumerate(L['walls']):
   l=hypot(X-x,Z-z)
   if l<.04:continue
   a=atan2(Z-z,X-x);mx=(X+x)/2;mz=(Z+z)/2
   flip=skin and inside(mx-.035*sin(a),mz+.035*cos(a),P)
   if flip:a+=pi
   tag=1 if skin else 2
   put=group(walls,mx,mz,a,tag,L['base'])
   brick='wall' if skin else 'stucco'
   def span(a,b):
    if b-a<.01:return
    m=(a+b)/2;w=b-a
    put(brick,m,0,0,w+.03,h,th)
    if not skin:
     put('wood',m,0,0,w,.28,th+.12);put('wood',m,1.85,0,w,.12,th+.05)
    elif w>2.6:
     if shop and fi==0:
      put('beam',m,.35,.145,w-.18,min(C-.56,5.66),.13)
      if w>3.35:
       n=max(1,int(w//3.77));pw=(w-.65)/n
       for j in range(n):
        sx=m+(j-(n-1)*.5)*pw
        put('window'+str((grain+1)%6),sx,1.02,.36,pw*.85,3.15,.46)
        put('gold',sx,.73,.43,pw*.94,.083,.23)
        put('beam',sx,.94,.58,pw*.95,.24,.74)
        put('awning'+str(grain),sx,3.74,.98,pw*.99,1.11,1.41)
        for ix in range(3):put(icon,sx+(ix-1)*pw*.23,1.18,.61,pw*.195,.81,.47)
     if Gothic or home or industrial:
      if Gothic and w>3.7:
       for s in [-1,1]:
        put('pillar2',m+s*(w*.5-.44),.05,.28,.39,h-.1,.52)
        put('gold',m+s*(w*.5-.44),h*.58,.52,.08,h*.68,.12)
      if home and grain==2 and w>3.8:
       for s in [-1,1]:
        for j in range(14):put('wood',m+s*(w*.47-j*.075),h-1.64+.11*j,.217,.19,.21,.16)
      c=R(3)
      if w>5.3 and c:
       put('window'+str(window),m,1.89,.16,min(3.1,w*.6),2.6,.36)
      elif w>3 and c==0:put('lantern',m,3,.54,.79,1.8,.99)
   if not opening:span(-l/2,l/2)
   else:
    kind,at,w,hh,y=opening[0];mid=(at-l/2)*(-1 if flip else 1)
    span(-l/2,mid-w/2);span(mid+w/2,l/2)
    put(brick,mid,0,0,w,y,th);put(brick,mid,y+hh,0,w,h-y-hh,th)
    if kind=='ventana':
     put('window'+str(window),mid,y,0,w,hh,.42)
     if not industrial:put('curtains',mid,y-.31,-.34,w,hh+.45,.41)
     if fi==0 and shop:
      put('awning'+str(grain),mid,y+hh-1.02,1.13,min(w+.83,l),1.58,2.22)
      put('beam',mid,.22,.24,w,1.81,.32)
      if w>1.7:
       for j in range(3):put(icon,mid+(j-1)*w*.28,2.16,.36,.68,.61,.43)
     if (home or shop or S=='Cívico') and R(4)!=0 and w>1.1:
      put('flor'+str(R(3)),mid,y-1,.54,min(2.4,w),1.15,.78)
    else:
     if kind=='entrada':
      put('door',mid,0,0,w,hh,.65);origin=[mx+mid*cos(a),mz+mid*sin(a),a,w,l];F=(mx,mz,l,a)
      for side in [-1,1]:
       put('pillar'+str(pstyle),mid+side*(w*.5+.17),0,.32,.61,hh+.49,.66)
       put('lantern',mid+side*(w*.5+.48),2.87,.94,.81,1.85,.84)
     else:
      for s in [-1,1]:put('wood',mid+s*w/2,0,0,.17,hh,.32)
      put('wood',mid,hh,0,w+.2,.19,.32)
   if skin:
    put('stone',0,0,0,l+.06,.23,th+.25)
    put('stone',0,h-.2,0,l+.08,.2,th+.38)
    put('beam' if not Gothic else 'stone',0,h,0,l+.13,A-h,th+.43)
    if l>2:
     put('pillar'+str(pstyle),-l/2+.12,0,.12,min(.59,l/7),h,.52)
     if fi==0 and not shop:put('iron',l/2-.1,0,.26,.12,h,.14)
     if Gothic or fi==N-1:
      for k in range(min(18,round(l/1.1))):put('stone',-l/2+.43+k*1.1,h-.48,.21,.38,.29,.38)
    if fi>0 and not industrial and l>5 and (fi+grain)%3==1:
     put('stone',0,1.67,.67,l*.69,.25,1.5);put('fence',0,1.9,1.35,l*.67,1.24,.22)
 # The main gable and commercial sculpture use the entrance's outward local frame.
 if not origin:origin=[F[0],F[1],F[3],3.3,F[2]]
 x,z,a,w,l=origin;put=group(street,x,z,a,1)
 width=max(3.8,min(10.3,l*.98))
 put('stone',0,-.31,.94,w+1.9,.37,2.23)
 put('stone',0,-.44,1.81,w+2.24,.22,1.62)
 if shop:
  put('beam',0,4.95,.56,width,1.87,.66)
  for j in [5.02,6.67]:put('gold',0,j,.89,width,.095,.16)
  text=label
  put(letters(text),0,5.42,.93,width*.89,min(.94,width*1.12/len(text)),.12)
  sign=emblem(u,icon,label,serial)
  ratio=kit[sign][0]/kit[sign][1]
  ih=min(5.1,2.5+width*.29,width*1.17/ratio)
  iw=ih*ratio
  put('iron',0,6.56,.21,.23,ih*.83,.36)
  put(sign,0,6.99,1.06,iw,ih,min(2.38,iw*.58))
  for s in [-1,1]:
   off=s*(w/2+1.62)
   put('market',off,-.47,1.28,2.63,1.4,1.35)
   for j in [-1,0,1]:
    put(icon,off+j*.79,.82,1.29,.79,.64,.66)
   put('barrel' if s>0 else 'crate',off+s*1.64,-.46,1.28,.97,1.2,.97)
   if s<0:put('tileSign',off,-.46,2.61,.97,1.54,.6)
 else:
  put('beam',0,4.83,.39,w+1.26,.58,.71)
  put(letters(id),0,4.88,.84,1.42,.45,.09)
  for s in [-1,1]:put('topiary'+str(R(3)),(w/2+1.32)*s,-.46,1.21,1.33,2.72,1.34)
  if Gothic:put('rose',0,5.4,.38,3.63,3.63,.53)
 # Stone cornice, shaped roof, chimneys and pinnacles.
 y=A*N;cap=max(.35,H-y);place=group(fig)
 roofType=R(4)
 for j,(x,z,l,a) in enumerate(E):
  if l<.4:continue
  g=group(fig,x,z,a)
  g('stone',0,y-.04,0,l+.29,.29,.93)
  g('roof',0,y+.2,0,l+.21,.29,.73)
  if l>4.5 and not clock:
   if (j+grain)%3==0:g('chimney',0,y+.29,-1.05,1.94,3.18,1.21)
   if (Gothic or roofType==3) and l>5:
    for i in range(int(l//1.45)):g('stone',-l/2+.73+i*1.45,y+.4,0,.71,.83,.68)
   if home or industrial:
    for v in range(int(l//8)):
     dx=-(int(l//8)-1)*3.6+v*7.2
     g('beam',dx,y+.3,-.77,2,1.43,1.61);g('window0',dx,y+.43,.06,1.47,1.03,.22);g('roof',dx,y+1.74,-.7,2.3,.38,1.98)
  if Gothic and l>3:g('spire',-l*.49,y+.21,0,1.47,3.4+R(5),1.47)
  if clock and l>3:
   g('stone',0,y+.13,0,l+.1,8.23,.65);g('clock',0,y+.41,.42,min(7.69,l*.92),7.69,.57)
   g('pillar2',-l/2,y,0,.82,10.14,.85);g('spire',-l/2,y+9.3,0,1.54,6,1.54)
   g('gold',0,y+8.3,0,l+.37,.43,.95)
 cx=sum(a[0] for a in P)/len(P);cz=sum(a[1] for a in P)/len(P)
 if not inside(cx,cz,P):cx,cz=p['levels'][0]['rooms'][0][1:3]
 radius=min(max(t[0] for t in P)-min(t[0] for t in P),max(t[1] for t in P)-min(t[1] for t in P))
 if clock or cap>5:
  spire=group(fig,cx,cz,origin[2]);d=max(1,min(radius*.68,16))
  spire('spire',0,y+(8.62 if clock else .32),0,d,cap-(8.62 if clock else .32),d)
 elif not shop:
  for j in range(2+R(3)):
   x,z=pick(P);xx=x*.62+cx*.38;zz=z*.62+cz*.38
   if inside(xx,zz,P):place('chimney' if not industrial else 'obj:Unidad de aire',xx,y+min(1,cap*.45),zz,2,1.7+R(3)*.55,1.51)
 # Coordinates use the V7 plan exactly. Ornament is additional to its structural height.
 return [id,u,p['dist'],S,label,pal,round(H,3),round(p['area'],2),N,goods,origin,A,C,roofType,icon], [P,street,fig,layers,roomlist,[q(cx),q(cz)]]
if __name__=='__main__':
 counts=collections.Counter();index=[];recipes=[];hashes=set()
 for i,line in enumerate(open('models.jsonl',encoding='utf-8-sig')):
  p=json.loads(line);u=p['use'];a,model=compile_model(p,counts[u]);counts[u]+=1
  k=hashlib.sha256(json.dumps([model[0],model[1],model[2],a[5]]).encode()).hexdigest()
  if k in hashes:raise RuntimeError('duplicate '+p['id'])
  hashes.add(k);index.append(a);recipes.append(rle(model))
  if i%300==0:print(i,len(kit),flush=True)
  if len(sys.argv)>1 and i>=int(sys.argv[1]):break
 products=[t[4] for t in index if t[4]];assert len(set(products))==len(products)
 kit={k:v for k,v in kit.items() if v[3]}
 Path('catalog.js').write_text('const INDEX='+json.dumps(index,ensure_ascii=False,separators=(',',':'))+';const LIB="'+rle([kit,info['inventory'],furniture])+'";const PACK='+json.dumps(recipes)+';',encoding='utf8')
 print(len(index),len(hashes),len(products),len(kit),sum(r[8] for r in index),sum(r[9] for r in index))
