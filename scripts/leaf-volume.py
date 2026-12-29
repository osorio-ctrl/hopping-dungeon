"""Run in Blender. Export the editable material and its optical parameters."""
import bpy
import json
from pathlib import Path

def build(root):
    mat = bpy.data.materials.new('Hopping Dungeon | Copa voxel')
    mat.use_nodes = True
    mat.use_fake_user = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    link = mat.node_tree.links.new

    def node(kind, label, x, y):
        n = nodes.new('ShaderNode' + kind)
        n.label = label
        n.location = x, y
        return n

    coord = node('TexCoord', 'Coordenadas del bloque', -1000, 50)
    noise = node('TexNoise', 'Huecos entre hojas', -770, 50)
    noise.inputs['Scale'].default_value = 4
    noise.inputs['Detail'].default_value = 2
    link(coord.outputs['Generated'], noise.inputs['Vector'])
    density = node('MapRange', 'Densidad óptica por celda', -520, 60)
    for socket, value in zip(['From Min','From Max','To Min','To Max'], [.31,.69,.38,2.65]):
        density.inputs[socket].default_value = value
    link(noise.outputs['Fac'], density.inputs['Value'])
    volume = node('VolumePrincipled', 'Dispersión del follaje', -225, -90)
    volume.inputs['Color'].default_value = (.24,.58,.075,1)
    volume.inputs['Anisotropy'].default_value = .34
    link(density.outputs['Result'], volume.inputs['Density'])
    surface = node('BsdfPrincipled', 'Cutícula', -220, 510)
    surface.inputs['Base Color'].default_value = (.18,.45,.039,1)
    surface.inputs['Roughness'].default_value = .84
    surface.inputs['Alpha'].default_value = .23
    output = node('OutputMaterial', 'Hojas', 190, 210)
    link(volume.outputs[0], output.inputs['Volume'])
    link(surface.outputs[0], output.inputs['Surface'])
    params = dict(thin=density.inputs['To Min'].default_value,
                  dense=density.inputs['To Max'].default_value,
                  scatter=volume.inputs['Anisotropy'].default_value,
                  skin=surface.inputs['Alpha'].default_value)
    params = {k: round(v, 4) for k, v in params.items()}
    path = root / 'web/flora/optics.js'
    path.write_text('// Generated from scripts/leaf-volume.py in Blender.\nexport const optics = ' +
                    json.dumps(params) + ';\n', encoding='utf8')
    mat.asset_mark()
    target = root / 'docs/leaf-volume.blend'
    bpy.data.libraries.write(str(target), {mat}, fake_user=True, compress=True)
    return dict(material=mat.name, nodes=len(nodes), params=params, size=target.stat().st_size)

if __name__ == '__main__':
    result = build(Path(__file__).resolve().parents[1])
