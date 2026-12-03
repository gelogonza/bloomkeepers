import bpy
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'public/models'
bpy.ops.wm.open_mainfile(filepath=str(p.parents[1]/'assets/source/grove-source.blend'))
# Procedural ground paint is already in the bake; other moss keeps its solid material.
m=bpy.data.materials.get('Fern green')
if m:
 for link in list(m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].links):m.node_tree.links.remove(link)
# Apply bevels first and batch static geometry by material to reduce draw calls.
groups={}
for o in list(bpy.context.scene.objects):
 if o.type!='MESH':continue
 bpy.context.view_layer.objects.active=o
 if o.name.startswith('Sculpted continuous canopy'):
  dec=o.modifiers.new('Canopy export reduction','DECIMATE');dec.ratio=.5
 for mod in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
 key=o.data.materials[0].name if o.data.materials else 'none';groups.setdefault(key,[]).append(o)
for name,objects in groups.items():
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True)
 bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();objects[0].name='Baked_ground' if 'Baked meadow' in name else 'Grove_'+name
bpy.ops.export_scene.gltf(filepath=str(p/'grove.glb'),export_format='GLB',export_lights=False,export_cameras=False,export_apply=True)
print('BATCHED',len(groups),'materials')
