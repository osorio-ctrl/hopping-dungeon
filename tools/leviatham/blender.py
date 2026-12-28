"""Run from the root after node tools/leviatham/model.mjs."""
import bpy, json, os, math, numpy as np
from pathlib import Path
from mathutils import Vector
root=Path('outputs')
records=np.fromfile(root/'leviatham.f32',dtype='<f4').reshape((-1,18))
outlets=[]
groups=json.loads((root/'leviatham.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['Londres']='AccuCities TQ3280 · malla adaptada y simplificada · CC BY-SA 4.0'
scene['Fuente']='https://accucities.com/product/tq3280-free-3d-london-samples/'
scene['Licencia urbana']='https://creativecommons.org/licenses/by-sa/4.0/'
scene.render.fps=24
scene.frame_end=480
scene.world=bpy.data.worlds.new('Noche polar')
scene.world.color=(.055,.086,.144)
def collection(name):
    c=bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c
animal,land,city,stage=map(collection,['01 / Leviatham','02 / Estratos y canales','03 / Londres','04 / Escena'])
arm=bpy.data.armatures.new('Columna')
rig=bpy.data.objects.new('Leviatham • 14,4 km',arm)
animal.objects.link(rig)
rig.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
bones=[]
for i in range(72):
    b=arm.edit_bones.new('Spine.%02d'%i)
    b.head=(i*200,0,0);b.tail=((i+1)*200,0,0)
    if bones:
        b.parent=bones[-1];b.use_connect=True
    bones.append(b)
for sign in [-1,1]:
    b=arm.edit_bones.new('Pectoral.'+('R' if sign==1 else 'L'))
    b.head=(3550,sign*1160,-240);b.tail=(6380,sign*4710,-1280)
    b.parent=bones[17];bones.append(b)
bpy.ops.object.mode_set(mode='OBJECT')
arm.display_type='STICK'
rig['onda']=1.
rig['viraje']=0.
rig['balanceo']=0.
for i,b in enumerate(rig.pose.bones):
    b.rotation_mode='XYZ'
    t=i/71
    def drive(axis,prop,expr):
        d=b.driver_add('rotation_euler',axis).driver
        v=d.variables.new();v.name='power';v.type='SINGLE_PROP'
        v.targets[0].id=rig;v.targets[0].data_path='["'+prop+'"]'
        d.expression=expr
    if i<72:
        drive(0,'onda',f'power*{.0015+.052*t**3:.6f}*sin(frame*.05236-{t*6.8:.4f})')
        drive(2,'viraje',f'power*.014+0.0013*sin(frame*.02618-{5*t:.4f})')
        if i==0:drive(1,'balanceo','power')
    else:drive(0,'onda',f'power*.18*sin(frame*.03927+{i-72})')
# Separate editable meshes. Every voxel stays rigid in the bone it belongs to.
mats={}
def material(key):
    if key in mats:return mats[key]
    color=[(n/255)**2.2 for n in key[:3]]+[1.]
    m=bpy.data.materials.new('Leviatham %03d'%len(mats))
    m.diffuse_color=color;m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=color
    bs.inputs['Roughness'].default_value=.81
    if key[3]:
        bs.inputs['Emission Color'].default_value=color
        bs.inputs['Emission Strength'].default_value=key[3]/20
    if key[4]:
        bs.inputs['Alpha'].default_value=key[4]
        m.diffuse_color=(*color[:3],key[4])
        m.surface_render_method='BLENDED'
        m.use_backface_culling=True
        m.use_transparency_overlap=False
    mats[key]=m
    return m
corners=np.array([[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],dtype='f')*.5
faces=np.array([[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],dtype='i')
for item in groups:
    name=item['name']
    a=records[item['start']:item['end']]
    n=len(a)
    if n==0:continue
    center=a[:,:3]
    vs=(corners@a[:,3:12].reshape((-1,3,3))+center[:,None,:]).reshape(-1,3)
    vs=vs[:,[0,2,1]].copy()
    vs[:,1]*=-1
    origin=(vs.max(axis=0)+vs.min(axis=0))*.5
    fs=(faces[None,:,:]+8*np.arange(n,dtype='i')[:,None,None]).reshape(-1,4)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata((vs-origin).tolist(),[],fs.tolist());mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    owner=animal if name.startswith(('01','02','03','04','05','Ánimas')) else land if name.startswith(('Estrato','Viaducto','Jardín')) else city
    owner.objects.link(obj)
    obj.parent=rig;obj.location=origin
    keys=np.rint(a[:,12:16]*[255,255,255,20]).astype(int)
    palette,idx=np.unique(keys,axis=0,return_inverse=True)
    alpha=.44 if name.startswith(('01 · Manto','01 · Epibiontes','01 · Aletas')) else 0
    for k in palette:mesh.materials.append(material((*k,alpha)))
    if name.startswith(('04 ·','05 ·')):
        for axis in range(3):
            curve=obj.driver_add('scale',axis)
            if name.startswith('04 ·'):
                curve.driver.expression='1.038-.118*exp(-(((frame*.02875)%1-.18)*14)**2)-.054*exp(-(((frame*.02875)%1-.36)*19)**2)'
            else:
                curve.driver.expression=f'1+{[.014,.044,.093][axis]}*sin(frame*1.13/24)'
    mesh.polygons.foreach_set('material_index',np.repeat(idx.astype('i'),6))
    weights=np.clip(np.where(a[:,16]<0,a[:,0],a[:,16])//200,0,71).astype(int)
    weights[a[:,17]==1]=72;weights[a[:,17]==-1]=73
    for i in np.unique(weights):
        ids=np.nonzero(np.repeat(weights==i,8))[0]
        obj.vertex_groups.new(name=arm.bones[int(i)].name).add(ids.tolist(),1.,'REPLACE')
    obj.modifiers.new('Columna','ARMATURE').object=rig
# Rest-space triangles from the game. Use the same attachment for each
# botanical instance as its patch, not one joint per branch or leaf.
water=collection('05 / Agua y bruma')
landscape=json.loads((root/'leviatham.land.json').read_text())
water_vertices,water_indices,water_pins=[],[],[]
def attach(obj,pins):
    indices=np.clip(pins//200,0,71).astype(int)
    for ix in np.unique(indices):
        obj.vertex_groups.new(name=arm.bones[int(ix)].name).add(np.flatnonzero(indices==ix).tolist(),1.,'REPLACE')
def to_blender(points):
    return points[:,[0,2,1]]*[1,-1,1]
def plant_geometry(data,roots,grass):
    # Bake camera-facing sprays as radial leaf fans for the offline scene.
    template=data[:,:3].copy()
    if not grass:
        angle=np.arctan2(template[:,1],template[:,0])
        u,v,roll=data[:,7:10].T
        w=u*np.cos(roll)-v*np.sin(roll)
        template[:,0]-=w*np.sin(angle)
        template[:,1]+=w*np.cos(angle)
        template[:,2]+=u*np.sin(roll)+v*np.cos(roll)
        template=template[:,[0,2,1]]
    x,y,z=template.T
    c,s=np.cos(roots[:,4:5]),np.sin(roots[:,4:5])
    verts=np.stack([x*c-z*s,np.broadcast_to(y,c.shape[:1]+y.shape),x*s+z*c],axis=-1)
    return (verts*roots[:,None,3:4]+roots[:,None,:3]).reshape(-1,3)
garden_mat=bpy.data.materials.new('Colores del paisaje')
garden_mat.use_nodes=True
tree=garden_mat.node_tree
paint=tree.nodes.new('ShaderNodeVertexColor')
paint.layer_name='Pigmento'
tree.links.new(paint.outputs['Color'],tree.nodes.get('Principled BSDF').inputs['Base Color'])
for name,x,model,instances in landscape['patches']:
    data,tris=landscape['meshes'][model]
    data=np.asarray(data,dtype='f').reshape(-1,11)
    roots=np.asarray(instances,dtype='f').reshape(-1,6)
    if name=='falls':
        outlets.append((int(x),-float(data[0,2]),float(data[0,1])))
        continue
    if name=='pool':
        fountain_base=(x,-float(data[:,2].mean()),float(data[:,1].mean())-30)
    if tris is not None:
        points=data[:,:3]
        tris=np.asarray(tris,dtype='i').reshape(-1,3)
        pins=np.where(roots[0,5]<0,points[:,0],roots[0,5])
    else:
        points=plant_geometry(data,roots,name=='grass')
        tris=np.arange(len(points),dtype='i').reshape(-1,3)
        pins=np.repeat(roots[:,5],len(data))
    verts=to_blender(points)
    if data[0,6]==4:
        water_indices.append(tris+sum(map(len,water_vertices)))
        water_vertices.append(verts)
        water_pins.append(pins)
        continue
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts.tolist(),[],tris.tolist())
    mesh.update()
    mesh.materials.append(garden_mat)
    rgb=np.tile(np.clip(data[:,3:6],0,1)**2.2,(len(roots),1))
    rgba=np.column_stack((rgb,np.ones(len(rgb),dtype='f')))
    attr=mesh.color_attributes.new(name='Pigmento',type='FLOAT_COLOR',domain='POINT')
    attr.data.foreach_set('color',rgba.ravel())
    if name in ('garden','shore','mountain'):
        mesh.polygons.foreach_set('use_smooth',np.ones(len(tris),dtype='?'))
    obj=bpy.data.objects.new(name+' '+str(x),mesh)
    (city if data[0,6] in (8,9) else land).objects.link(obj)
    obj.parent=rig
    attach(obj,pins)
    obj.modifiers.new('Columna','ARMATURE').object=rig
wm=bpy.data.meshes.new('Agua del Támesis')
wm.from_pydata(np.concatenate(water_vertices).tolist(),[],np.concatenate(water_indices).tolist())
wm.update()
waves=bpy.data.objects.new('Támesis, lago y estanque',wm);water.objects.link(waves)
waves.parent=rig
m=material((44,153,169,2,0))
bs=m.node_tree.nodes.get('Principled BSDF')
bs.inputs['Roughness'].default_value=.17
bs.inputs['IOR'].default_value=1.333
bs.inputs['Metallic'].default_value=.14
bs.inputs['Transmission Weight'].default_value=.21
wm.materials.append(m)
attach(waves,np.concatenate(water_pins))
ocean=waves.modifiers.new('Oleaje','OCEAN')
ocean.geometry_mode='DISPLACE'
ocean.resolution=8;ocean.viewport_resolution=8
ocean.spatial_size=48;ocean.wind_velocity=7;ocean.choppiness=.18
ocean.wave_scale=1.4
ocean.driver_add('time').driver.expression='1.6+frame/24'
waves.modifiers.new('Columna','ARMATURE').object=rig
def drop(name,color,alpha,size):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=size,location=(0,0,-180000))
    obj=bpy.context.object
    obj.name=name
    for c in list(obj.users_collection):c.objects.unlink(obj)
    water.objects.link(obj)
    obj.data.materials.append(material((*color,4,alpha)))
    return obj
liquid=drop('Gota',(123,203,224),0,1)
mist=drop('Niebla',(200,229,242),.085,1)
def emitter(name,location,width,depth,prototype,count,life,size,velocity,gravity=1,spread=.6):
    # Seconds and launch velocity are expressed in the same frame as the
    # outlet. Avoid imparting the acceleration of a 14 km rig to the spray.
    rng=np.random.default_rng(172+len(water.objects))
    n=round(count*life/scene.frame_end)
    mesh=bpy.data.meshes.new(name)
    starts=(rng.random((n,3))-.5)*[width,depth,.32]
    mesh.from_pydata(starts.tolist(),[],[])
    def attr(key,values):
        a=mesh.attributes.new(key,'FLOAT','POINT')
        a.data.foreach_set('value',np.float32(values))
    attr('phase',rng.random(n));attr('radius',size*(.52+.6*rng.random(n)))
    speeds=velocity+(rng.random((n,3))-.5)*spread
    for j in range(3):attr('speed'+str(j),speeds[:,j])
    obj=bpy.data.objects.new(name,mesh);water.objects.link(obj)
    i=int(location[0]//200)
    obj.parent=rig;obj.parent_type='BONE';obj.parent_bone=arm.bones[i].name
    tail=arm.bones[i].matrix_local.copy()
    tail.translation=arm.bones[i].tail_local
    obj.matrix_parent_inverse=tail.inverted()
    obj.location=location
    ng=bpy.data.node_groups.new(name,'GeometryNodeTree')
    ng.interface.new_socket(name='Geometry',in_out='INPUT',socket_type='NodeSocketGeometry')
    ng.interface.new_socket(name='Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    def node(typ,x,y,label=''):
        b=ng.nodes.new(typ);b.location=(x,y);b.label=label
        return b
    link=ng.links.new
    def read(k,x,y):
        a=node('GeometryNodeInputNamedAttribute',x,y,k)
        a.data_type='FLOAT';a.inputs['Name'].default_value=k
        return a.outputs['Attribute']
    def op(fn,a,b,x,y):
        q=node('ShaderNodeMath',x,y);q.operation=fn
        for k,v in enumerate((a,b)):
            if isinstance(v,(float,int)):q.inputs[k].default_value=v
            else:link(v,q.inputs[k])
        return q.outputs[0]
    clock=node('GeometryNodeInputSceneTime',-1600,350).outputs['Seconds']
    rate=op('MULTIPLY',clock,24/life,-1410,350)
    seed=read('phase',-1410,130)
    phase=op('FRACT',op('ADD',rate,seed,-1220,350),0,-1040,350)
    t=op('MULTIPLY',phase,life/24,-850,350)
    speed=[read('speed'+str(j),-850,100-240*j) for j in range(3)]
    displ=[op('MULTIPLY',speed[j],t,-630,100-240*j) for j in range(3)]
    g=op('MULTIPLY',op('MULTIPLY',t,t,-630,-620),-4.905*gravity,-440,-620)
    displ[2]=op('ADD',displ[2],g,-230,-380)
    off=node('ShaderNodeCombineXYZ',0,80,'Trayectoria')
    for j in range(3):link(displ[j],off.inputs[j])
    pos=node('GeometryNodeSetPosition',235,320)
    link(node('NodeGroupInput',0,340).outputs[0],pos.inputs[0]);link(off.outputs[0],pos.inputs['Offset'])
    source=node('GeometryNodeObjectInfo',230,40)
    source.inputs['Object'].default_value=prototype
    source.transform_space='ORIGINAL'
    fade=op('MINIMUM',op('MULTIPLY',op('SUBTRACT',1,phase,-210,-800),4,0,-800),1,220,-800)
    if prototype==mist:
        fade=op('MULTIPLY',fade,op('SQRT',phase,0,5,-1040),410,-840)
    scale=op('MULTIPLY',fade,read('radius',195,-400),615,-400)
    out=node('GeometryNodeInstanceOnPoints',820,310,'Partículas')
    link(pos.outputs[0],out.inputs['Points']);link(source.outputs['Geometry'],out.inputs['Instance'])
    link(scale,out.inputs['Scale'])
    link(out.outputs[0],node('NodeGroupOutput',1060,310).inputs[0])
    obj.modifiers.new('Partículas balísticas','NODES').node_group=ng
for x,y,z in outlets:
    emitter('Caída '+str(x),(x,y,z),31,.76,liquid,13800,34,.49,(0,-6,0))
    # The spray starts at the ballistic endpoint of the liquid stream.
    emitter('Vapor '+str(x),(x-1,y-7.5,z-7.7),32,3,mist,5200,26,1.93,(-3,-3,-5),.08,3.1)
for i in range(12):
    angle=math.pi*i/6
    c,s=math.cos(angle),math.sin(angle)
    # Match the rim and basin in Whitechapel with a ballistic jet.
    x,y,z=fountain_base
    T=math.sqrt(240/9.81)
    emitter('Surtidor %02d'%i,(x+11*c,y-9.46*s,z+67),.7,.7,liquid,1350,119,.68,(24*c/T,-20.64*s/T,83/T),1,.23)

for name,rot,energy,color in [('Luna',(.42,-.53,.3),2.8,(.75,.87,1)),('Espectro',(-1.1,.4,-.55),1.8,(.32,.93,1))]:
    light=bpy.data.lights.new(name,'SUN');light.energy=energy;light.color=color
    ob=bpy.data.objects.new(name,light);stage.objects.link(ob);ob.rotation_euler=rot
cam=bpy.data.cameras.new('Órbita')
cam.clip_start=1;cam.clip_end=150000;cam.lens=47
ob=bpy.data.objects.new('Cámara',cam);stage.objects.link(ob);scene.camera=ob
ob.location=(-4700,-19400,5250)
ob.rotation_euler=(Vector((6550,0,0))-ob.location).to_track_quat('-Z','Y').to_euler()
for scr in bpy.data.screens:
    for area in scr.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active;sp.clip_end=200000;sp.clip_start=.5
            sp.region_3d.view_distance=20200;sp.region_3d.view_location=(6900,0,0)
            sp.region_3d.view_rotation=ob.rotation_euler.to_quaternion()
            sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
scene.frame_set(1)
# In Solid mode Blender ignores material opacity. Use a transparent display
# for the hull so that the chambers stay visible while editing.
for o in animal.objects:
    if o.name.startswith(('01 · Manto','01 · Epibiontes','01 · Aletas')):o.show_transparent=True
print('Rig:',len(arm.bones),'Mesh objects:',len(city.objects),len(land.objects),len(animal.objects))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(root/'Leviatham.blend'),compress=True)
