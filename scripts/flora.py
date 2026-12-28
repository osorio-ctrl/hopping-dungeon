"""Seeded Z-up meshes shared by the field guide and the Cesium instancer."""
from pathlib import Path
from math import sin,cos,tau,sqrt,dist
from random import Random
import gzip,struct,json

out=Path('web/flora')
out.mkdir(exist_ok=True)
book=[None]
for line in Path('scripts/species.txt').read_text().splitlines():
    if not line or line.startswith('#'):continue
    if line.startswith('@'):
        name,fauna=line[1:].split('|')
        book.append(dict(name=name,fauna=fauna,species=[]))
    else:
        name,latin,habit,h,w,leaf,bud,realm=line.split('|')
        book[-1]['species'].append(dict(name=name,latin=latin,habit=habit,height=float(h),
            width=float(w),leaf=leaf,bud=bud,realm=realm))
assert len(book)==15 and len({p['latin'] for b in book[1:] for p in b['species']})==140
(out/'catalog.js').write_text('export const biomes='+json.dumps(book,ensure_ascii=False).replace('}, {','},\n{')+';\n')

def offset(p,a,r,z=0):
    return (p[0]+cos(a)*r,p[1]+sin(a)*r,p[2]+z)
def tint(c,k):
    return tuple(max(0,min(255,round(i*k))) for i in c)
def model(spec,index,far):
    rnd=Random(index)
    rand=rnd.uniform
    faces=[]
    kind=spec['habit']
    tree=index%10<5
    w=spec['width']*.5
    green=bytes.fromhex(spec['leaf'])
    accent=bytes.fromhex(spec['bud']) if spec['bud']!='-' else None
    bark=(208,194,167) if kind=='birch' else rnd.choice([(114,74,52),(113,83,61),(102,75,55),(94,67,53)])
    origin=(0,0,0)
    def tri(a,b,c,color,part):
        faces.append((part,color,a,b,c))
    def stem(p,q,r,s,color=bark,part=0):
        # Build the cross section perpendicular to the branch, even for horizontal limbs.
        x,y,z=[(b-a)/dist(p,q) for a,b in zip(p,q)]
        d=sqrt(x*x+y*y)
        u=(-y/d,x/d,0) if d else (1,0,0)
        v=(-z*u[1],z*u[0],x*u[1]-y*u[0])
        n=3 if far or r<.02 else 6
        for i in range(n+1):
            a=tau*i/n
            delta=[cos(a)*l+sin(a)*m for l,m in zip(u,v)]
            lo=tuple(t+r*f for t,f in zip(p,delta))
            hi=tuple(t+s*f for t,f in zip(q,delta))
            if i:
                c=tint(color,.89+.21*sin(a))
                tri(last,lo,hi,c,part)
                if s:tri(last,hi,top,c,part)
            last,top=lo,hi
    def mass(p,r,h,color=green,part=1,n=6,cone=False):
        # Broken, faceted contours with darker undersides and tapering tips.
        spin=rand(0,tau)
        def ring(level,size):
            return [offset(p,spin+tau*i/n,r*size*rand(.79,1.18),h*(level+rand(-.16,.16))) for i in range(n)]
        low=ring(-.58 if cone else -.24,1)
        high=low if far or cone or n<=4 else ring(.47,.78)
        for i in range(n):
            a,b=low[i-1],low[i]
            c,d=high[i-1],high[i]
            light=rand(.9,1.12)
            tri(offset(p,0,0,-h),b,a,tint(color,.65*light),part)
            if high is not low:
                tri(a,b,d,tint(color,.88*light),part)
                tri(a,d,c,tint(color,light),part)
            tri(c,d,offset(p,0,0,h),tint(color,1.19*light),part)
    def blade(p,a,r,z,b,arch,color=green,part=1):
        q=offset(p,a,r,z)
        m=offset(p,a,r*.46,z*.46+arch)
        l=offset(m,a+tau/4,b)
        u=offset(m,a-tau/4,b)
        ridge=offset(m,0,0,.38*b)
        tri(p,l,ridge,color,part)
        tri(ridge,l,q,tint(color,1.17),part)
        tri(p,ridge,u,tint(color,.73),part)
        tri(ridge,q,u,tint(color,.92),part)
    def bloom(p,r):
        if not accent or far:return
        if spec['latin'].startswith(('Vaccinium','Coffea','Arctostaphylos','Rubus','Berberis')):
            mass(p,r*.62,r*.74,accent,2,5)
        elif kind in ('bloom','herb','spike','mat','rosette','bush','banana','pads'):
            for i in range(5):
                a=i*tau/5
                tri(p,offset(p,a-.46,r,r*.48),offset(p,a+.46,r,r*.56),tint(accent,rand(.84,1.22)),2)
            mass(offset(p,0,0,r*.28),r*.33,r*.38,(255,193,49),2,3)
        else:mass(p,r,r*(1.83 if kind in ('fruit','fir','pine','larch') else 1.15),accent,2,4)
    def crown(p,r,h):
        mass(p,r,h,tint(green,rand(.87,1.13)),1,5 if far else 8)
        if far:return
        for i in range(6):
            a=i*2.4
            t=rand(-.6,.7)
            q=offset(p,a,r*(.88-.39*abs(t)),t*h)
            mass(q,r*.51,h*.56,tint(green,1+t*.25),1,5)
            tip=offset(q,a,r*.38,-h*.15)
            if kind=='willow':
                blade(tip,a,r*.26,-rand(.18,.46),r*.26,.07)
            else:
                for j in (-.58,.58):blade(tip,a+j,r*.46,rand(-.12,.1),r*.17,.015)
            if i%2 or kind=='bloom':bloom(tip,.042 if kind=='bloom' else .023)
    if tree:
        conifer=kind in ('fir','pine','larch','whorl')
        r=.084 if kind=='bottle' else .017 if conifer or kind=='palm' else .032
        joint=(rand(-.04,.04),rand(-.04,.04),.39)
        tip=offset(joint,rand(0,tau),.026,.55 if conifer else .34)
        stem((0,0,-.024),joint,r*1.38,r)
        stem(joint,tip,r,r*.31)
        if not far:
            for i in range(6):
                a=i*tau/6
                mang=kind=='mangrove'
                stem((0,0,.31 if mang else .09),offset(origin,a,rand(.13,.23) if mang else .105,-.018),r*.66,.006)
        if conifer:
            tiers=4 if far else (8 if kind=='fir' else 6)
            base={'fir':.29,'pine':.42,'whorl':.44,'larch':.32}[kind]
            for i in range(tiers):
                f=i/tiers
                p=(joint[0],joint[1],base+(.93-base)*f)
                radius=w*(1-(.42 if kind=='whorl' else .83)*f)
                mass(p,radius,.09 if kind=='whorl' else .24-.12*f,tint(green,.89+f*.24),1,5 if far else 10,True)
                if far:continue
                for j in range(8):
                    a=j*2.4+i
                    q=offset(p,a,radius*rand(.84,1.2),-.083 if kind!='whorl' else .022)
                    stem(p,q,.009,.002)
                    mass(q,radius*.26,.047 if kind=='whorl' else .082,tint(green,rand(.79,1.14)),1,4,True)
                    if j%4==0:bloom(q,.014)
        elif kind in ('palm','yucca'):
            for j in range(1 if kind=='palm' else 3):
                p=tip if not j else offset(joint,j*2.4,w*.54,.24)
                if j:stem(joint,p,r,.022)
                for i in range(5 if far else 15):
                    a=i*2.4
                    palm=kind=='palm'
                    length=w*(1 if palm else .42)*rand(.55,1.16)
                    dz=rand(-.32,.17) if palm else rand(-.1,.23)
                    blade(p,a,length,dz,w*(.19 if palm else .08),.17 if palm else .034)
                    if palm and not far:
                        for k in range(1,7):
                            f=k/7
                            q=offset(p,a,length*f,dz*f+.17*sin(f*3.14))
                            for side in [-1,1]:blade(q,a+side,length*.33,-.092,.024,.014)
                    if i%3==0:bloom(offset(p,a,r*1.6,-.035),.027)
        else:
            flat=kind in ('flat','bottle','giant')
            n=3 if far else 8
            for i in range(n):
                a=i*2.4
                p=offset(joint,a,w*.34,.17+rand(-.06,.09))
                q=offset(tip,a,w*rand(.37,.78),rand(-.06,.075) if flat else rand(-.23,.06))
                if not far:
                    stem(joint,p,r*.74,.013)
                    stem(p,q,.014,.007)
                    stem(p,offset(q,a+1.4,.09,.12),.01,.002)
                crown(q,w*(.65 if far else .43),.127 if flat else .21)
            crown(offset(tip,0,0,.125),w*.65,.14 if flat else .22)
            if kind=='fruit' and not far:
                for i in range(10):bloom(offset(joint,2.4*i,.04,rand(-.25,.16)),.031)
    elif far:
        if kind in ('bush','mat','pads'):
            for i in range(3):
                mass(offset(origin,i*2.4,w*.45,rand(.31,.56)),w*.64,.4,n=4)
        elif kind=='cactus':
            stem(origin,(0,0,1),.07,.06,green,1)
            for i in range(2):
                a=i*3.14
                stem((0,0,.29),offset(origin,a,w,.71),.036,.03,green,1)
        else:
            for i in range(6):
                a=i*2.4
                blade(origin,a,w*rand(.3,1.1),rand(.45,.98),w*.125,.11)
            if accent:
                mass((0,0,.88),.056,.11,accent,2,3)
    elif kind in ('mat','bush'):
        for i in range(7):
            a=2.4*i
            p=offset(origin,a,w*rand(.22,.76),rand(.35,.64))
            stem(origin,p,.026,.009)
            mass(p,w*.49,.34)
            for j in range(6):
                q=offset(p,j*2.4,w*.36,rand(.01,.26))
                blade(q,j*2.4,w*.24,.11,.052,.06)
                if j%2:bloom(q,.085)
    elif kind in ('cactus','pads'):
        for i in range(6):
            a=2.4*i
            if kind=='cactus':
                p=(0,0,.32+rand(-.14,.28))
                q=offset(p,a,w*.79)
                if i:stem(p,q,.047,.042,green,1)
                else:q=origin
                end=(*q[:2],rand(.59,.92) if i else .96)
                stem(q,end,.048 if i else .079,.044 if i else .075,green,1)
                mass(end,.046 if i else .08,.055)
            else:
                end=origin
                for j in range(3):
                    end=offset(end,a,w*.22,.23)
                    mass(end,.097,.185)
            bloom(offset(end,0,0,.054),.06)
    else:
        for i in range(12 if kind in ('banana','fern') else 25):
            a=i*2.4
            length=w*rand(.24,1.16)
            z=rand(.45,.98)*(1.12-.54*length/w)
            broad=kind in ('banana','rosette','herb')
            if kind=='reed':length*=.5;z*=1.32
            if kind=='herb':z*=.62
            if kind=='spike':z*=.73
            b=w*(.21 if broad else .045)
            start=offset(origin,a,.17*length)
            blade(start,a,length,z,b,.19,tint(green,rand(.82,1.26)))
            if kind=='fern':
                for j in range(1,9):
                    f=j*.1
                    p=offset(start,a,length*f,z*f+.19*(1-abs(2*f-1)))
                    for side in (-1,1):blade(p,a+side*1.13,(1-f*.63)*w*.27,.08,.027,.03)
            if i%5==0 and accent:
                p=offset(origin,a,length*.58,rand(.73,1.05))
                if spec['latin']=='Heliconia rostrata':p=offset(origin,a,length*.85,1.12)
                stem(start,p,.013,.008,green,1)
                if kind in ('tuft','reed'):
                    if spec['latin']=='Cyperus papyrus':
                        mass(p,.042,.051,accent,2,5)
                        for j in range(12):blade(p,j*2.4,.23,-.1,.016,.055)
                    else:
                        mass(p,.028 if kind=='reed' else .043,.117,accent,2,5)
                elif spec['latin']=='Heliconia rostrata':
                    for j in range(7):
                        q=offset(p,a,.04,-.055*j)
                        blade(q,a+j*3.14,.11,.036,.039,.017,accent,2)
                        mass(offset(q,a+j*3.14,.1,.03),.018,.017,(255,201,10),2,3)
                else:
                    for j in range(4 if kind in ('spike','banana') else 1):
                        bloom(offset(p,a+j*2.4,.022,-.061*j),.063 if kind!='herb' else .106)
    if tree and not far:
        # All vertices of a detached leaf share a phase, so gusts preserve its shape.
        for i in range(9):
            a=i*2.4
            blade(offset(tip,a,w*.61,-.13),a,.018,.009,.008,.003,tint(green,1.4),3+23*i)
    return sorted(faces,key=lambda f:f[0])

vertex=struct.Struct('<hhhBBBB')
for biome,b in enumerate(book[1:],1):
    assert len(b['species'])==10
    data=bytearray()
    for far in (False,True):
        for i,s in enumerate(b['species']):
            faces=model(s,biome*10+i,far)
            data.extend(struct.pack('<I',len(faces)*3))
            for part,color,*points in faces:
                for p in points:data.extend(vertex.pack(*(round(x*12000) for x in p),*color,part))
    (out/f'{biome}.bin').write_bytes(gzip.compress(data,compresslevel=7,mtime=0))
