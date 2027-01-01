"""node tools/leviathan/survey.mjs | python tools/leviathan/architecture.py
Emit the same 43 mm recipe for the game, worker and catalogue. No database or external libraries.
"""
import json, sys, math, random, re, collections
from pathlib import Path
from fittings import pieces
from fronts import fronts, hotels
out=Path('web/leviatham/v7/gabinete')
def js(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
forms={
'market':'Supermercado|Mercado|Feria urbana|Centro comercial',
'parking':'Aparcamiento|Cochera|Concesionaria',
'shop':'Tienda|Ferretería|Farmacia',
'books':'Biblioteca|Librería|Archivo histórico',
'police':'Policía','hotel':'Hotel',
'health':'Hospital|salud|Clínica|médico|rehabilitación|mayores',
'campus':'Escuela|Universidad|Instituto|Guardería',
'food':'Panadería|Café|Cafetería|Comedor|Restaurante',
'public':'Oficinas|Tribunales|Ayuntamiento|Cooperativa|Banco|Correos|Aduana',
'culture':'Museo|Galería|Observatorio|cultural|deportivo',
'stage':'Cine|Circo|Teatro|Auditorio',
'glass':'Vivero|Granja|Huerto|semillas|Invernaderos|Acuicultura',
'lab':'investigación|Laboratorio|Robótica|Electrónica|datos|telecomunicaciones|Central de IA',
'rescue':'Bomberos|Rescate|rescate|Protección civil',
'depot':'reparto|Almacén|Terminal|Muelle|Embarcadero|Astillero|autobuses|Silo',
'home':'Casa|Residencia|Vivienda|Refugio',
'monument':'Templo|Iglesia|Castillo|Catedral|Noria|Faro|Torre del reloj'}
def family(use):
    return next((k for k,v in forms.items() if re.search(v,use)),'works')
def contains(poly,x,z):
    hit=False
    a,b=poly[-1]
    for c,d in poly:
        if (b>z)!=(d>z) and x<(c-a)*(z-b)/(d-b)+a:hit=not hit
        a,b=c,d
    return hit
def distance(x,z,a,b,u,v):
    dx=u-a;dz=v-b
    t=max(0,min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz or 1)))
    return math.hypot(x-a-dx*t,z-b-dz*t)
def edges(poly):
    return [(*a,*b) for a,b in zip(poly,poly[1:]+poly[:1])]
def fits(poly,x,z,r):
    return contains(poly,x,z) and all(distance(x,z,*e)>r for e in edges(poly))
abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
def code(name,x,z,angle=0):
    u=round(x/.086)+1024;v=round(z/.086)+2048
    assert 0<=u<4096 and 0<=v<4096,(name,x,z)
    return ''.join(abc[i] for i in (list(pieces).index(name),u//64,u%64,v//64,v%64,round(angle*32/math.pi)%64))
def gardens(p,style,rng):
    if p['use'].startswith('Templo de Londres'):return ''
    poly=p['foot'];parcel=p.get('parcel')
    door=next((a for a in p['floors'][0]['doors'] if a[0]=='entrada'),None)
    placed=[];s=''
    sides=edges(poly);rng.shuffle(sides)
    plant=['Bancal','Jardinera de boj','Farol de jardín','Fuente de patio']
    if style in ['police','rescue']:plant.insert(0,'Garaje de patrullas')
    elif style=='campus':plant.insert(0,'Parque infantil' if 'Universidad' not in p['use'] else 'Banco de vestíbulo')
    elif style in ['parking','depot','works']:plant=['Farol de jardín','Bancal','Farol de jardín']
    for a,b,c,d in sides:
        if len(placed)>=6:break
        L=math.hypot(c-a,d-b)
        if L<4:continue
        angle=math.atan2(d-b,c-a);dx=(c-a)/L;dz=(d-b)/L
        if contains(poly,(a+c)/2-dz*.1,(b+d)/2+dx*.1):angle+=math.pi
        for t in [.5,.22,.78]:
            name=plant[0] if not placed else rng.choice(plant[-3:])
            w,h,depth=pieces[name][:3];r=math.hypot(w,depth)*.0215+.1
            x=a+t*(c-a)-math.sin(angle)*(r+.56);z=b+t*(d-b)+math.cos(angle)*(r+.56)
            if contains(poly,x,z) or any(distance(x,z,*e)<r for e in edges(poly)):continue
            if parcel and not fits(parcel,x,z,r):continue
            if not parcel and r>1.42:continue
            if door and (math.hypot(x-door[1],z-door[2])<r+4 or abs((x-door[1])*door[3]+(z-door[2])*door[4])<r+2.3):continue
            if any(math.hypot(u-x,v-z)<q+r+.6 for u,v,q in placed):continue
            s+=code(name,x,z,angle);placed.append((x,z,r))
            if len(placed)>=6:break
        if not placed and plant[0] in ['Garaje de patrullas','Parque infantil']:plant=plant[1:]
    if not placed and parcel:
        for i in range(160):
            x=rng.uniform(min(a for a,b in parcel),max(a for a,b in parcel))
            z=rng.uniform(min(b for a,b in parcel),max(b for a,b in parcel))
            if not fits(parcel,x,z,.79) or contains(poly,x,z) or any(distance(x,z,*e)<.96 for e in edges(poly)):continue
            if door and abs((x-door[1])*door[3]+(z-door[2])*door[4])<3.3:continue
            s+=code('Farol de jardín',x,z);break
    return s
def slots(p,f,k,key,rng):
    use=p['use'];poly=p['foot']
    if key in ('home','monument'):return ''
    openhall=key in ('parking','market','books','shop')
    replace=openhall or key=='police' or key=='hotel' and k>0
    E=next((d[1:] for d in p['floors'][0]['doors'] if d[0]=='entrada'),[0,0,1,0])
    occupied=[(x,z,3.85 if name=='Ascensor' else math.hypot(w,d)/2) for name,x,z,w,d,_ in f['objects'] if name=='Ascensor' or not replace]
    walls=[w[1:] for w in f['walls'] if not w[0] and not openhall and not (key=='hotel' and k)]
    gates=[(x,z) for kind,x,z,*_ in f['doors'] if kind=='entrada' or not openhall and not (key=='hotel' and k)]
    result=''
    def add(name,x,z,a=0,scale=1):
        nonlocal result
        result+=code(name,x,z,a)
        occupied.append((x,z,math.hypot(pieces[name][0],pieces[name][2])*.0215*scale))
    if key=='hotel':
        if not k:
            lift=(19.95,-16.64) if p['id']=='V0113' else (36.85,6.75)
            occupied.append((*lift,1.9))
            return code('Ascensor de huéspedes',*lift)+roomfill(f,occupied,poly,walls,gates,['Parque infantil','Atención al cliente','Banco de vestíbulo'],rng)
        return ''
    if key=='parking':
        span=max(edges(poly),key=lambda e:math.hypot(e[2]-e[0],e[3]-e[1]))
        a=math.atan2(span[3]-span[1],span[2]-span[0])
        cx=sum(x for x,z in poly)/len(poly);cz=sum(z for x,z in poly)/len(poly)
        places=[]
        for j in range(-7,8):
            for i in range(-16,17):
                u=3.44*i;v=j*9
                x=cx+math.cos(a)*u-math.sin(a)*v;z=cz+math.sin(a)*u+math.cos(a)*v
                if not contains(poly,x,z) or any(math.hypot(x-X,z-Z)<r+3.1 for X,Z,r in occupied):continue
                if not all(contains(poly,x+math.cos(a)*l-math.sin(a)*m,z+math.sin(a)*l+math.cos(a)*m) for l in [-1.74,1.74] for m in [-2.98,2.98]):continue
                if math.hypot(x-E[0],z-E[1])>4.5:places.append((math.hypot(x-E[0],z-E[1]),x,z))
        for i,(_,x,z) in enumerate(sorted(places)):
            add('Control de acceso' if i==0 else 'Pilar' if i%7==2 else 'Plaza '+str(rng.randrange(4)),x,z,a)
        return result
    if key=='police':
        return roomfill(f,occupied,poly,walls,gates,(['Atención al cliente','Denuncias','Celda de custodia','Garaje de patrullas','Banco de vestíbulo','Sala de juntas'] if not k else ['Sala de juntas','Despacho de gerencia','Librería','Banco de vestíbulo'])+['Denuncias','Banco de vestíbulo']*5,rng)
    if openhall:
        # Oriented aisles. Sort stocked displays from street to service end.
        a=math.atan2(E[3],E[2]);c=math.cos(a);s=math.sin(a)
        rx=lambda u,v:(E[0]+u*c-v*s,E[1]+u*s+v*c)
        if not contains(poly,*rx(0,1)):a+=math.pi;c=-c;s=-s
        places=[]
        for j in range(30):
            for i in range(-20,21):
                x,z=rx(4.5*i+(2.25 if j%2==0 else 0),3.9+4.4*j)
                if not fits(poly,x,z,2.24) or any(math.hypot(x-u,z-v)<r+2.2 for u,v,r in occupied):continue
                if math.hypot(x-E[0],z-E[1])<4.3:continue
                places.append((j,abs(i),x,z))
        if key=='books':todo=['Atención al cliente','Mesa de lectura','Librería','Butaca de lectura','Librería','Mesa de lectura','Librería']
        elif key=='market':
            todo=['Caja registradora','Frutería','Carnicería','Pan de horno','Fríos','Atención al cliente','Góndola','Caja registradora','Góndola']
            if 'Centro comercial' in use:todo=['Atención al cliente','Perchero de moda','Tecnología','Atrio','Puesto del mercado','Banco de vestíbulo','Pupitre de ventas','Caja registradora']
            elif use!='Supermercado':todo=['Caja registradora','Puesto del mercado','Pupitre de ventas','Fríos','Atención al cliente','Puesto del mercado']
        else:
            item='Perchero de moda' if re.search('moda|sombrero|abrigo|guantes|estolas|enaguas|impermeables|chisteras',use) else 'Tecnología' if re.search('tecnología|radios|teléfonos|cámaras|monitores',use) else 'Farmacia' if use=='Farmacia' else 'Mercería'
            todo=[item,'Caja registradora','Atención al cliente','Pupitre de ventas','Banco de vestíbulo',item,'Góndola']
        for i,(_,_,x,z) in enumerate(sorted(places)):
            name=todo[i] if i<len(todo) else (todo[2+i%5] if key=='books' else todo[i%len(todo)] if use=='Centro comercial' else item if key=='shop' and i%2 else todo[-1])
            if key=='shop' and i==len(places)-1 and i>2:name='Almacén'
            if key=='shop' and i==len(places)-2 and i>3:name='Despacho de gerencia'
            if key=='shop' and i==len(places)-3 and i>3:name='Vestuario de personal'
            if key=='shop' and i==len(places)-4 and i>3 and item=='Perchero de moda':name='Probador'
            add(name,x,z,a+math.pi)
        missing=[n for n in dict.fromkeys(todo) if n not in todo[:len(places)]]
        extra=roomfill(f,occupied,poly,walls,gates,missing,rng)
        if not result and not extra:
            room=max(f['rooms'],key=lambda t:min(distance(t[1],t[2],*e) for e in edges(poly)))
            extra=code('Librería' if key=='books' else 'Pupitre de ventas',*room[1:3])
        return result+extra
    kit={'health':['Atención al cliente','Cama clínica','Cama clínica','Banco de vestíbulo','Laboratorio'],
         'campus':['Aula','Librería','Laboratorio','Aula','Mesa de lectura'],'lab':['Laboratorio','Cuadro de mando'],
         'glass':['Tanque de cultivo' if re.search('marino|algas|Acuicultura',use) else 'Semillero','Bancal','Semillero'],
         'food':['Pan de horno' if 'Panadería' in use else 'Mesa de lectura','Caja registradora'],
         'culture':['Vitrina de museo']*4,'stage':['Butacas de sala']*5,'rescue':['Garaje de patrullas','Cuadro de mando'],
         'public':['Atención al cliente','Banco de vestíbulo','Denuncias'],'depot':['Almacén']*4,'works':['Cuadro de mando','Almacén']}[key]
    return roomfill(f,occupied,poly,walls,gates,kit,rng)
def roomfill(f,occupied,poly,walls,gates,kit,rng):
    if not kit:return ''
    candidates=[]
    for idx,(kind,x,z,q) in enumerate(f['rooms']):
        for i in range(53):
            u,v=(x,z) if not i else (x+rng.uniform(-5,5),z+rng.uniform(-5,5))
            if i and not contains(q,u,v):continue
            if any(math.hypot(u-a,v-b)<3.9 for a,b in gates):continue
            gap=min([distance(u,v,*t) for t in edges(poly)+walls]+[math.hypot(u-a,v-b)-r for a,b,r in occupied])
            if gap>.82:candidates.append([gap,kind,u,v])
    s=''
    for name in kit:
        r=math.hypot(pieces[name][0],pieces[name][2])*.0215
        prefs={'Cama clínica':'Consulta|Espera|Laboratorio','Aula':'Aula','Laboratorio':'Laboratorio','Denuncias':'Oficina|Recepción','Atención al cliente':'Recepción|Espera','Sala de juntas':'Reunión','Celda de custodia':'Baño|Archivo','Librería':'Biblioteca|investigación'}
        can=[a for a in candidates if a[0]>r+.13]
        if not can:continue
        _,_,x,z=max(can,key=lambda t:t[0]+(9 if re.search(prefs.get(name,'^$'),t[1]) else 0))
        s+=code(name,x,z)
        for a in candidates:a[0]=min(a[0],math.hypot(x-a[2],z-a[3])-r)
    return s
fronts()
data={}; counts=collections.Counter()
for line in sys.stdin:
    p=json.loads(line);k=family(p['use']);rng=random.Random(p['id'])
    garden=gardens(p,k,rng)
    floors=[slots(p,f,i,k,rng) for i,f in enumerate(p['floors'])]
    data[p['id']]=[k,garden,*floors]
    counts[k]+=1
    if k in ['police','hotel','market','parking'] and (k!='market' or p['use']=='Supermercado'):
        print(p['id'],k,len(garden)//6,[list(pieces)[abc.index(a)] for a in floors[0][::6]][:9],flush=True)
print(counts)
(out/'patterns.js').write_text('// Generated by tools/leviathan/architecture.py\nglobalThis.V7Patterns='+js(pieces)+';\nglobalThis.V7Hotels='+js(hotels())+';\n')
(out/'plans.js').write_text('// Generated by tools/leviathan/architecture.py\nglobalThis.V7Plans='+js(data)+';\n')
# All silhouettes, trims and doorways at flight distance use their catalogue values.
front={}
for folder in ['datos','crown']:
    index=json.JSONDecoder().raw_decode((out/folder/'catalogo.js').read_text().split('const INDEX=')[1])[0]
    for row in index:
        x,z,a,*_=row[10]
        front[row[0]]=[''.join(row[5]),round(x,2),round(z,2),round(a,3),row[13]]
assert set(front)==set(data)
(out/'flight.js').write_text('// Generated by tools/leviathan/architecture.py\nexport const facades='+js(front)+';\n')
