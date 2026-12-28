"""Export the high-detail plant library as editable, metric GLB files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from struct import pack,unpack_from
import gzip,json,sys

source=Path('web/flora')
book=json.loads((source/'catalog.js').read_text().split('=',1)[1].strip(' ;\n'))
def glb(spec,raw,start,count):
    positions=bytearray()
    colors=bytearray()
    groups=[]
    for i in range(count):
        x,y,z,r,g,b,part=unpack_from('<hhhBBBB',raw,start+i*10)
        if part>2:break # moving, detached leaves belong to the game shader
        if not groups or groups[-1][0]!=part:groups.append([part,i,0])
        groups[-1][-1]+=1
        xyz=[v*spec['height']/12000 for v in (x,z,-y)]
        positions.extend(pack('<3f',*xyz))
        colors.extend(pack('<4B',*(round(255*(v/255)**2.2) for v in (r,g,b)),255))
    binary=positions+colors
    views=[dict(buffer=0,byteOffset=0,byteLength=len(positions),target=34962),
           dict(buffer=0,byteOffset=len(positions),byteLength=len(colors),target=34962)]
    nodes=[];accessors=[];meshes=[]
    for part,i,n in groups:
        group=('Madera','Follaje','Flores y frutos')[part]
        nodes.append(dict(name=group,mesh=len(meshes)))
        k=len(accessors)
        bounds=[unpack_from('<3f',positions,j*12) for j in range(i,i+n)]
        accessors.extend([dict(bufferView=0,byteOffset=i*12,componentType=5126,count=n,type='VEC3',
                                min=list(map(min,zip(*bounds))),max=list(map(max,zip(*bounds)))),
                          dict(bufferView=1,byteOffset=i*4,componentType=5121,count=n,type='VEC4',normalized=True)])
        meshes.append(dict(name=group,primitives=[dict(attributes={'POSITION':k,'COLOR_0':k+1},material=0)]))
    doc=dict(asset=dict(version='2.0',generator='Hopping Dungeon · Python'),scene=0,
             scenes=[dict(name=spec['latin'],nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,
             materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.85))],
             buffers=[dict(byteLength=len(binary))],bufferViews=views,accessors=accessors)
    text=json.dumps(doc,separators=(',',':')).encode()
    text+=b' '*(-len(text)%4)
    return pack('<4sIII4s',b'glTF',2,28+len(text)+len(binary),len(text),b'JSON')+text+pack('<I4s',len(binary),b'BIN\0')+binary

with ZipFile(sys.argv[1],'w',ZIP_DEFLATED) as output:
    listing=['Bioma,Tipo,Nombre,Referencia,Altura nominal (m)']
    for k,group in enumerate(book[1:],1):
        data=gzip.decompress((source/f'{k}.bin').read_bytes())
        pos=0
        for i,spec in enumerate(group['species']):
            count=unpack_from('<I',data,pos)[0]
            pos+=4
            mesh=glb(spec,data,pos,count)
            pos+=count*10
            kind='Árbol' if i<5 else 'Planta'
            listing.append(','.join([group['name'],kind,spec['name'],spec['latin'],str(spec['height'])]))
            output.writestr(f"{k:02} {group['name']}/{i+1:02} {spec['name']} - {spec['latin']}.glb",mesh)
    output.writestr('Inventario.csv',('\n'.join(listing)+'\n').encode('utf-8-sig'))
    output.writestr('Leer.txt','Hopping Dungeon · 14 biomas y 140 modelos estilizados en metros.\n'
        'En Blender usa Archivo → Importar → glTF 2.0 y selecciona un GLB. Los colores están en los vértices.\n'
        'Cada GLB representa un ejemplar estático. El visor del juego anima las hojas mediante sus celdas de viento.\n')
