"""Persistent households and civic roles. A week starts on Sunday."""
from math import floor

trades = [
    ['Casa|Residencia|Vivienda', 'Familia','Residente','casa'],
    ['Castillo','Guardia','Visitante','uniforme'],
    ['Pabellón','Operador','Visitante','escena'],
    ['Iglesia|Catedral|Templo','Sacerdote','Creyente','clero'],
    ['Policía|Comisaría','Policía','Preso','uniforme'],
    ['Panadería','Panadero','Cliente','pan'],
    ['Cafetería|Café|Restaurante|Comedor','Cocinero','Comensal','cocina'],
    ['Escuela|Guardería','Docente','Escolar','docente'],
    ['Universidad|Instituto','Profesor','Estudiante','docente'],
    ['Farmacia','Farmacéutico','Cliente','bata'],
    ['Clínica veterinaria','Veterinario','Visitante','bata'],
    ['Hospital|Centro de salud|Puesto médico|Centro de rehabilitación','Médico','Paciente','bata'],
    ['Centro de mayores','Cuidador','Jubilado','bata'],
    ['Laboratorio|Centro de investigación|Observatorio','Investigador','Visitante','bata'],
    ['Tienda|Supermercado|Mercado|Feria|Ferretería|Librería|Concesionaria|Centro comercial','Tendero','Cliente','tienda'],
    ['Bomberos','Bombero','Brigadista','rescate'],
    ['Rescate|Protección civil|Puesto de rescate|Refugio','Socorrista','Visitante','rescate'],
    ['Biblioteca|Archivo','Bibliotecario','Lector','docente'],
    ['Huerto|Vivero|Granja|Invernaderos|Centro de semillas','Agricultor','Recolector','campo'],
    ['Cine|Teatro|Auditorio|Circo','Artista','Espectador','escena'],
    ['Museo|Galería|Centro cultural','Guía','Visitante','escena'],
    ['Banco|Cooperativa','Cajero','Cliente','traje'],
    ['Correos|Centro de reparto','Cartero','Remitente','correo'],
    ['Muelle|Embarcadero|Astillero|Faro|Acuicultura','Marinero','Tripulante','mar'],
    ['Taller|Cochera|Aparcamiento','Mecánico','Conductor','taller'],
    ['Estación de autobuses|Terminal','Conductor','Pasajero','correo'],
    ['Tribunales','Juez','Abogado','traje'],
    ['Hotel','Recepcionista','Huésped','traje'],
    ['Centro deportivo','Entrenador','Deportista','escena'],
    ['Carpintería','Carpintero','Aprendiz','taller'],
    ['Imprenta','Impresor','Aprendiz','taller'],
    ['Cerámica','Alfarero','Aprendiz','taller'],
    ['Molino|Silo','Molinero','Proveedor','campo'],
    ['Oficinas|Ayuntamiento|Aduana','Funcionario','Visitante','traje'],
    ['Robótica|Electrónica|Centro de datos|Central de IA','Ingeniero','Programador','bata'],
    ['Planta|Central|Estación|Subestación|Depósito|Tratamiento|Control de|Refrigeración|Reciclaje|Almacenamiento|Centro de compostaje|Recogida|Torre del reloj','Técnico','Inspector','taller'],
    ['Industria|Fábrica|Almacén','Operario','Proveedor','taller']
]
def trade(use):
    for row in trades:
        for prefix in row[0].split('|'):
            if use.startswith(prefix):
                return row
    return ['', 'Encargado','Visitante','traje']

names='Alba Lía Taro Nuno Noa Mara Inés Teo Ivo Zoe Ariel Milo Ren Ada Dani Sol Leo Kai Cleo Paz Max Isa Ian Nala Akira Kira Lina Omar Emi Eli Hugo Aki Ravi Luz Sam Yara Gael Iris Alex Yuri Nora Luna Tom Nil Eva Mei Nina Vera Joel Ana Damián Aina Alma Nilsa'.split(' ')
roots='Robles Chen Olmo Cruz Vega Torres Leal Lagos Mora Lin Arias Franco Sato Mar Costa Rocha Prado Ruiz Campos Farías Silva Díaz Pereira Solís Carvalho Otero Kim Duarte León Salas Park Solano Khan Rivera Dalca Amaro Ferrer Aoki Neri Vidal Santos'.split(' ')
lineages=['Humano','Ciervo','Humano','Felino','Ave','Humano','Polilla','Liebre','Dragón','Humano','Zorro']
def roll(i,k,n):
    a=(i*16807+k*48271+9137)%2147483647
    a=(a*48271+137*k*i)%2147483647
    return floor(((a*16807+7919*k)%2147483647)*n/2147483647)

def person(i,h,home,job,role,suit,age):
    f=h+1
    if home[0]=='S':
        f+=900
        i+=2800
    name=names[(i+roll(f,1,len(names)))%len(names)]+' '+roots[f%len(roots)]+' '+roots[floor(f/len(roots))%len(roots)]
    family=lineages[roll(f,31,len(lineages))]
    kind=family if roll(i,16,4)>0 else lineages[roll(i,7,len(lineages))]
    growth=0.59+age*0.021 if age<18 else 0.91+roll(i,9,21)/100
    strength=1+roll(i,27,10)
    width=0.85+roll(i,5,41)/100
    return {'id':i,'name':name,'family':h,'home':home,'job':job,'role':role,'suit':suit,'age':age,'kind':kind,
            'height':growth,'width':width,'strength':strength,'glasses':roll(i,3,5)==0 or (age>57 and roll(i,4,3)!=0),
            'skin':(roll(f,23,8)+roll(i,17,2))%8,'hair':roll(i,8,12),'cut':roll(i,15,6),'eyes':roll(f,12,7),
            'wake':320+roll(i,22,100),'pace':(1.11+strength*0.1+roll(i,21,41)*0.01)*(0.73 if age>65 else 1),
            'parish':'','visit':'','guest':'','phase':roll(i,11,6000)/1000}

def census(plots):
    homes=[]
    jobs=[]
    schools=[]
    churches=[]
    visitors=[]
    prison=[]
    for p in plots:
        row=trade(p['use'])
        place=p['id']
        if row[3]=='casa':
            homes.append(place)
            continue
        jobs.append([place,row[1],row[3]])
        if row[1]=='Sacerdote':
            churches.append(place)
        elif row[1]=='Policía':
            prison.append(place)
            jobs.append([place,'Policía','uniforme'])
        elif row[2]=='Escolar':
            schools.append(place)
        elif row[2]=='Estudiante':
            jobs.append([place,'Estudiante','estudio'])
        elif row[2] in ['Aprendiz','Brigadista','Programador','Tripulante','Abogado','Inspector','Recolector']:
            jobs.append([place,row[2],row[3]])
        else:
            visitors.append([place,row[2]])
    if len(homes)==0:
        return []
    people=[]
    adults=[]
    sellers=[]
    capacity=0
    for pair in visitors:
        capacity+=2 if pair[1]=='Cliente' else 1
    for job in jobs:
        if job[1]=='Tendero':
            capacity+=1
    for j in range(max(len(jobs),2*len(homes),capacity)):
        h=j%len(homes)
        entry=jobs[j] if j<len(jobs) else [homes[h],'Residente','calle']
        age=21+roll(j+1,41,42)
        c=person(j+1,h,homes[h],entry[0],entry[1],entry[2],age)
        if entry[1]=='Tendero':
            sellers.append(c)
        else:
            adults.append(c)
        people.append(c)
    for j in range(max(len(schools)*3,floor(len(homes)*0.54))):
        h=(j*7+2)%len(homes)
        school=schools[j%len(schools)] if len(schools)>0 else homes[h]
        people.append(person(len(people)+1,h,homes[h],school,'Escolar','estudio',6+roll(j+1,32,12)))
    seniors=[]
    for j in range(max(1,floor(len(homes)*0.36))):
        h=(j*11+1)%len(homes)
        c=person(len(people)+1,h,homes[h],homes[h],'Jubilado','calle',65+roll(j+1,37,32))
        seniors.append(c)
        people.append(c)
    for j in range(len(churches)*4):
        pool=sellers if j<len(sellers) else adults
        if len(pool)>0:
            pool[j%len(pool)]['parish']=churches[j%len(churches)]
    for c in people:
        if len(churches)>0 and not c['parish'] and c['role']!='Sacerdote' and roll(c['family']+1,71,6)==0:
            c['parish']=churches[c['family']%len(churches)]
    k=0
    for pair in visitors:
        pool=seniors if pair[1]=='Jubilado' else adults
        if len(pool)==0:
            continue
        for rep in range(2 if pair[1]=='Cliente' else 1):
            for trial in range(len(pool)):
                c=pool[k%len(pool)]
                k+=1
                if not c['visit'] and c['job']!=pair[0]:
                    c['visit']=pair[0]
                    c['guest']=pair[1]
                    break
    for j in range(len(prison)):
        h=j%len(homes)
        people.append(person(len(people)+1,h,homes[h],prison[j],'Preso','preso',22+roll(j+1,51,44)))
    used={}
    for c in people:
        if used.get(c['name']):
            c['name']=names[c['id']%len(names)]+' '+c['name']
        used[c['name']]=True
    return people

def now_at(rows,minute):
    current=rows[0]
    for row in rows:
        if row[0]>minute:
            break
        current=row
    return current

def room_for(role,activity):
    if role=='Preso':
        return 'Custodia'
    if activity in ['Dormir','Despertar']:
        return 'Dormitorio'
    if activity=='Bañarse':
        return 'Baño'
    if activity in ['Desayunar','Almorzar','Cenar']:
        return 'Comedor|Cocina|Café'
    if activity in ['Familia','Descansar']:
        return 'Sala|Estar'
    if activity in ['Escolar','Profesor','Docente','Estudiante']:
        return 'Aula|Seminario'
    if activity=='Panadero':
        return 'Obrador|Cocina'
    if activity=='Cocinero':
        return 'Cocina'
    if activity=='Cliente':
        return 'Venta|Tienda|Escaparate'
    if activity in ['Tendero','Cajero']:
        return 'Atención|Venta|Tienda'
    if activity=='Policía':
        return 'Denuncias|Jefatura'
    if activity in ['Médico','Paciente']:
        return 'Consulta|Enfermería'
    return 'Nave|Recepción|Sala|Vestíbulo'


def agenda(c,day):
    home=c['home']
    work=c['job']
    w=c['wake']
    role=c['role']
    if role=='Preso':
        home=work
    meal=720+roll(c['id'],52,46)
    end=1010+roll(c['id'],55,37)
    if c['visit']:
        end=873+roll(c['id'],55,62)
    r=[[0,'Dormir',home],[w,'Despertar',home],[w+9,'Bañarse',home],[w+29,'Desayunar',home],[w+58,'Caminar',home]]
    if day==0 and c['parish']:
        r.append([535,'Caminar',c['parish']])
        r.append([565,'Creyente',c['parish']])
        r.append([671,'Conversar',c['parish']])
        r.append([701,role,work])
    else:
        if (day==0 or day==6) and role in ['Escolar','Estudiante','Profesor','Docente']:
            work=home
            role='Familia'
        if role in ['Residente','Jubilado']:
            role='Descansar'
        r.append([w+87,role,work])
        r.append([641+roll(c['id'],61,21),'Conversar',work])
        r.append([678,role,work])
    r.append([meal,'Almorzar',work])
    r.append([meal+32,'Descansar',work])
    r.append([meal+51,role,work])
    if c['visit']:
        r.append([end,'Caminar',c['visit']])
        r.append([end+12,c['guest'],c['visit']])
        r.append([end+44,'Conversar',c['visit']])
        r.append([end+55,role,work])
    else:
        r.append([end,'Conversar',work])
    leave=1050+roll(c['id'],70,29)
    r.append([leave,'Caminar',home])
    r.append([leave+22,'Descansar',home])
    r.append([1110+roll(c['family']+1,63,35),'Cenar',home])
    r.append([1185,'Familia' if c['role']!='Preso' else 'Conversar',home])
    r.append([1215+roll(c['id'],65,31),'Descansar',home])
    r.append([(1250 if c['age']<18 else 1320)+roll(c['id'],68,55),'Dormir',home])
    if c['role']=='Preso':
        for row in r:
            if row[1]=='Caminar':
                row[1]='Paseo en custodia'
    return r
