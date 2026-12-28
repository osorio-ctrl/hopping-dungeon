"""Run from the root after node tools/leviatham/model.mjs."""
import bpy, json, os, math, numpy as np
from pathlib import Path
from mathutils import Vector
root=Path('outputs')
records=np.fromfile(root/'leviatham.f32',dtype='<f4').reshape((-1,18))
groups=json.loads((root/'leviatham.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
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
    b.head=(3550,sign*1160,-240);b.tail=(6020,sign*3700,-1280)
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
    owner=animal if name.startswith(('01','Ánimas')) else land if name.startswith(('Estrato','Viaducto','Jardín')) else city
    owner.objects.link(obj)
    obj.parent=rig;obj.location=origin
    keys=np.rint(a[:,12:16]*[255,255,255,20]).astype(int)
    palette,idx=np.unique(keys,axis=0,return_inverse=True)
    for k in palette:mesh.materials.append(material(tuple(k)))
    mesh.polygons.foreach_set('material_index',np.repeat(idx.astype('i'),6))
    weights=np.clip(np.where(a[:,16]<0,a[:,0],a[:,16])//200,0,71).astype(int)
    weights[a[:,17]==1]=72;weights[a[:,17]==-1]=73
    for i in np.unique(weights):
        ids=np.nonzero(np.repeat(weights==i,8))[0]
        obj.vertex_groups.new(name=arm.bones[int(i)].name).add(ids.tolist(),1.,'REPLACE')
    obj.modifiers.new('Columna','ARMATURE').object=rig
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
print('Rig:',len(arm.bones),'Mesh objects:',len(city.objects),len(land.objects),len(animal.objects))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(root/'Leviatham.blend'),compress=True)
