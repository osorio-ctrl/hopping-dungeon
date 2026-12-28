"""Extract the v3 Blender rest meshes in the game's (x, z, -y) coordinates."""
from pathlib import Path
import bpy
import numpy as np
import json

root = Path('outputs/chart')
root.mkdir(parents=True, exist_ok=True)
parts = []
for c in bpy.data.collections:
    if c.name[:2] not in ('02','03','05','07'):
        continue
    for obj in c.objects:
        name, mesh = obj.name, obj.data
        if name.startswith(('Espuma','Cascada','Pedreras','Arboleda','Alamedas')):
            continue
        xyz = np.empty((len(mesh.vertices),3),np.float32)
        mesh.vertices.foreach_get('co',xyz.ravel())
        xyz = xyz[:,[0,2,1]].copy()
        xyz[:,2] *= -1
        if name.startswith('Bosques'):
            # Mesh cleanup can reorder vertices. Recover each tree by
            # connectivity before measuring its trunk and crown rings.
            edges = np.empty((len(mesh.edges),2),np.int32)
            mesh.edges.foreach_get('vertices',edges.ravel())
            ids = np.arange(len(xyz),dtype=np.int32)
            while True:
                a,b = ids[edges.T]
                parent = ids.copy()
                np.minimum.at(parent,a,b)
                np.minimum.at(parent,b,a)
                parent = parent[parent]
                if np.array_equal(parent,ids):
                    break
                ids = parent
            labels,counts = np.unique(ids,return_counts=True)
            complete = np.repeat(counts==25,counts)
            assert complete.sum()>100000
            trees = xyz[np.argsort(ids,kind='stable')[complete]].reshape(-1,25,3)
            trees = np.take_along_axis(trees, trees[:,:,1].argsort()[:,:,None], axis=1)
            roots = trees[:,:5].mean(axis=1)
            h = (trees[:,-5:,1].mean(axis=1)-roots[:,1])/1.24
            roots[:,1] += .24*h
            np.column_stack([roots,h]).astype('<f4').tofile(root/'trees')
            continue
        mesh.calc_loop_triangles()
        tris = np.empty((len(mesh.loop_triangles),3),np.int32)
        mesh.loop_triangles.foreach_get('vertices',tris.ravel())
        faces = np.empty(len(tris),np.int32)
        mesh.loop_triangles.foreach_get('material_index',faces)
        colors = np.array([m.diffuse_color[:3] for m in mesh.materials])
        colors = np.round(255*np.maximum(0,1.055*colors**(1/2.4)-.055)).astype(np.uint8)
        # Preserve facade tints at parapets. The shader shades horizontal roofs.
        if 'BUILDINGS' in name or name.startswith(('UNDER_', '28_')):
            kind = 8
            faces %= 8
        elif name == 'WATER' or name.startswith(('Manantial','Lago de')):
            kind = 4
        elif c.name.startswith('05'):
            kind = 9
        else:
            kind = 3
        rgb = np.zeros((len(xyz),3),np.uint8)
        rgb[tris.ravel()] = colors[np.repeat(faces,3)]
        if kind == 8:
            walls = np.empty(len(tris),np.int32)
            mesh.loop_triangles.foreach_get('material_index',walls)
            rgb[tris[walls<8].ravel()] = colors[np.repeat(walls[walls<8],3)]
        idx = str(len(parts))
        xyz.tofile(root/(idx+'.xyz'))
        rgb.tofile(root/(idx+'.rgb'))
        tris.tofile(root/(idx+'.tri'))
        parts.append(dict(name=name, kind=kind, city=c.name.startswith('05')))
(root/'parts.json').write_text(json.dumps(parts))
