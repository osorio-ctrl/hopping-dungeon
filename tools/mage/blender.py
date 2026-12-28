"""Run from the repository root with blender -b -P tools/mage/blender.py."""
import bpy
import os
from mathutils import Vector
os.makedirs('outputs',exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='web/mage/maga.glb',bone_heuristic='BLENDER')
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
assert len(arm.data.bones)==34 and len(bpy.data.actions)==12
arm.show_in_front=True
arm.data.display_type='STICK'
sc=bpy.context.scene
sc.frame_start=0
sc.frame_end=59
sc.render.fps=24
sc.frame_set(0)
sc.world=bpy.data.worlds.new('Noche')
sc.world.color=(.04,.03,.085)
def spot(name,loc,power,col):
 bpy.ops.object.light_add(type='AREA',location=loc)
 light=bpy.context.object;light.name=name;light.data.energy=power;light.data.color=col;light.data.shape='DISK';light.data.size=3
 light.rotation_euler=(Vector((0,0,.9))-light.location).to_track_quat('-Z','Y').to_euler()
spot('Luz principal',(-2,-3.3,4),340,(1,.83,.72))
spot('Relleno',(3,-2,2.5),220,(.74,.77,1))
spot('Contraluz',(-1,2,3),390,(.92,.78,1))
bpy.ops.object.camera_add(location=(-2.4,-4.8,1.64))
cam=bpy.context.object;cam.name='Retrato';sc.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=2.16
cam.rotation_euler=(Vector((.025,0,.86))-cam.location).to_track_quat('-Z','Y').to_euler()
sc.render.resolution_x=sc.render.resolution_y=1200;sc.render.resolution_percentage=100
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  sp=area.spaces.active
  sp.shading.type='SOLID';sp.shading.color_type='VERTEX';sp.overlay.show_overlays=False
  sp.region_3d.view_rotation=cam.rotation_euler.to_quaternion();sp.region_3d.view_location=(0,0,.86);sp.region_3d.view_distance=3.45;sp.region_3d.view_perspective='ORTHO'
bpy.context.view_layer.objects.active=arm
arm.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('outputs/Maga-Animada.blend'),compress=True)
