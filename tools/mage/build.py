"""Build the skin and all glTF tracks, using NumPy and SciPy. Run from repo root."""
import struct,json
from pathlib import Path
from math import pi
import numpy as np
from scipy.spatial.transform import Rotation
from rig import parts,pieces,bones
from motion import effects,clips,pose

names=list(bones)
nodes=[dict(name=n) for n in names]
def material(name,emission):
    return dict(name=name,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.86),emissiveFactor=emission,doubleSided=False)
g=dict(asset=dict(version='2.0',generator='Hopping Dungeon / Maga'),scenes=[dict(nodes=[0])],scene=0,
       accessors=[],bufferViews=[],meshes=[],nodes=nodes,animations=[],
       materials=[material('Vóxeles',[0,0,0]),material('Rubí',[.25,0,.015]),material('Magia',[.22,.16,.05])])
buf=bytearray()
def acc(data,kind='VEC3',dtype='f',norm=False,bounds=False):
    ar=np.asarray(data,dtype='<'+dtype)
    index=len(g['accessors'])
    g['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=ar.nbytes))
    buf.extend(ar.tobytes())
    buf.extend(bytes(-len(buf)%4))
    info=dict(bufferView=index,componentType={'f':5126,'B':5121,'H':5123,'I':5125}[dtype],type=kind,count=len(ar))
    if norm:info.update(normalized=True)
    if bounds:info.update(min=ar.min(0).reshape(-1).tolist(),max=ar.max(0).reshape(-1).tolist())
    g['accessors'].append(info)
    return index

inv=[]
for i,(n,(parent,p)) in enumerate(bones.items()):
    if n in effects:nodes[i]['scale']=[.0001]*3
    if parent:nodes[names.index(parent)].setdefault('children',[]).append(i)
    nodes[i]['translation']=((p-bones[parent][1] if parent else p)/40).tolist()
    m=np.eye(4)
    m[3,:3]=-p/40
    inv.append(m)
g['skins']=[dict(name='Maga',skeleton=0,joints=list(range(len(names))),inverseBindMatrices=acc(inv,'MAT4'))]

def add(a,b):return tuple(i+j for i,j in zip(a,b))
def geometry(title,items,material):
    verts=[];normals=[];colors=[];joints=[];indices=[]
    for name in items:
        vox=parts[name]
        joint=names.index(pieces[name])
        for d in range(3):
            for s in (1,-1):
                axes=np.eye(3,dtype=int)
                normal=tuple(axes[d]*s)
                corners=[]
                for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                    U=tuple(axes[(d+s)%3]*a);V=tuple(axes[(d-s)%3]*b)
                    corners.append((U,V,add(U,V),add(normal,add(U,V))))
                for pt,col in vox.items():
                    o=add(pt,normal)
                    if o in vox:continue
                    j=len(verts)
                    for U,V,D,T in corners:
                        u,v=add(o,U) in vox,add(o,V) in vox
                        ao=3 if u and v else u+v+(add(o,D) in vox)
                        verts.append([pt[i]+.5*T[i]+(.5 if i==1 else 0) for i in range(3)])
                        normals.append(normal)
                        colors.append([int(col[k:k+2],16)*[1,.91,.79,.68][ao] for k in (0,2,4)])
                        joints.append([joint,0,0,0])
                    indices.extend([j,j+1,j+2,j,j+2,j+3])
    c=np.array(colors)/255
    c=np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
    c=np.rint(np.column_stack((c,np.ones(len(c))))*255)
    attrs=dict(POSITION=acc(np.array(verts)/40,bounds=True),NORMAL=acc(normals),
               COLOR_0=acc(c,'VEC4','B',True),JOINTS_0=acc(joints,'VEC4','B'),
               WEIGHTS_0=acc([[255,0,0,0]]*len(verts),'VEC4','B',True))
    ix=acc(indices,'SCALAR','H' if len(verts)<65536 else 'I')
    g['scenes'][0]['nodes'].append(len(nodes))
    nodes.append(dict(name=title,skin=0,mesh=len(g['meshes'])))
    g['meshes'].append(dict(name=title,primitives=[dict(attributes=attrs,indices=ix,material=material)]))
    print(title,len(indices)//3,'triangles')

geometry('Maga',[k for k,v in pieces.items() if v not in effects+['Staff','Ruby']],0)
geometry('Vara',['Báculo'],0)
geometry('Gema',['Rubí'],1)
geometry('Asiento',['Stone'],0)
geometry('Efectos',effects[1:-1],2)
geometry('Párpados',['Lids'],0)

for name,duration in clips.items():
    frames=int(round(duration*24))+1
    samples=[pose(name,t) for t in np.linspace(0,1,frames)]
    animation=dict(name=name,samplers=[],channels=[])
    g['animations'].append(animation)
    times=acc(np.linspace(0,duration,frames),'SCALAR',bounds=True)
    ends=acc([0,duration],'SCALAR',bounds=True)
    def emit(i,path,values):
        assert np.isfinite(values).all()
        constant=np.allclose(values,values[0],atol=1e-7)
        if constant:values=values[[0,-1]]
        samplers=animation['samplers']
        animation['channels'].append(dict(sampler=len(samplers),target=dict(node=i,path=path)))
        samplers.append(dict(input=ends if constant else times,output=acc(values,'VEC4' if path=='rotation' else 'VEC3'),interpolation='LINEAR'))
    for i,n in enumerate(names):
        if n=='Root' or n=='Staff' or n=='Hips' or n in effects or n.startswith(('Elbow','Wrist')):
            emit(i,'translation',np.array([p[n] for p,_,_ in samples])/40)
        if n in effects or n=='Staff':
            emit(i,'scale',np.array([s[n] for _,_,s in samples]))
        q=Rotation.from_matrix(np.array([r[n] for _,r,_ in samples])).as_quat()
        for k in range(1,len(q)):
            if q[k-1]@q[k]<0:q[k]*=-1
        emit(i,'rotation',q)
    print(name,frames)

g['buffers']=[dict(byteLength=len(buf))]
raw=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode()
raw+=b' '*(-len(raw)%4)
header=struct.pack('<4sIII4s',b'glTF',2,len(raw)+len(buf)+28,len(raw),b'JSON')
Path('web/mage/maga.glb').write_bytes(header+raw+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
