"""Rebuild original grove geometry + actual Cycles ground-light bake. Run with Blender -b -t 6 -P tools/build_grove.py."""
import bpy, math, random
from pathlib import Path
from mathutils import Vector
random.seed(24)
OUT=Path(__file__).resolve().parents[1]/'public/models';OUT.mkdir(parents=True,exist_ok=True)
SOURCE=OUT.parents[1]/'assets/source';SOURCE.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,color):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*color,1);m.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.88;return m
moss=mat('Fern green',(.13,.29,.085));stone=mat('Warm limestone',(.52,.49,.34));dark=mat('Stone crevices',(.19,.28,.24));bark=mat('Honey bark',(.24,.14,.065));leaves=[mat('Leaf shade '+str(i),c) for i,c in enumerate([(.055,.20,.09),(.085,.29,.10),(.15,.36,.11),(.22,.41,.12)])];sand=mat('Ochre path',(.47,.40,.24));wood=mat('Warm cedar',(.38,.23,.11));roof=mat('Sage roof',(.17,.33,.29))
def finish(o,name,m,scale=None):
 o.name=name;o.data.materials.append(m)
 if scale:o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 return o
def box(name,x,z,h,s,m,bevel=.08):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,h));o=finish(bpy.context.object,name,m,(s[0],s[1],s[2]));
 if bevel:mod=o.modifiers.new('Soft worn edges','BEVEL');mod.width=bevel;mod.segments=2;o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
 return o
def ball(name,x,z,h,s,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=(x,-z,h));o=finish(bpy.context.object,name,m,s)
 for f in o.data.polygons:f.use_smooth=True
 return o
def branch(a,b,r,m):
 av=Vector((a[0],-a[1],a[2]));bv=Vector((b[0],-b[1],b[2]));d=bv-av;bpy.ops.mesh.primitive_cone_add(vertices=9,radius1=r,radius2=r*.65,depth=d.length,location=(av+bv)/2);o=finish(bpy.context.object,'Branch',m);o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
# Terrain has a flat playable clearing, sculpted rises beyond it.
verts=[];faces=[];N=65
for j in range(N):
 for i in range(N):
  x=(i/(N-1)-.5)*34;z=(j/(N-1)-.5)*30;edge=max(0,abs(x)-7,abs(z)-6);h=-.08+min(edge*.22,1.7)*( .55+.35*math.sin(x*.6)*math.cos(z*.7));verts.append((x,-z,h))
for j in range(N-1):
 for i in range(N-1):
  a=j*N+i;faces.append((a,a+N,a+N+1,a+1))
mesh=bpy.data.meshes.new('Sculpted meadow');mesh.from_pydata(verts,[],faces);mesh.update();ground=bpy.data.objects.new('Grove floor · baked sunlight',mesh);bpy.context.collection.objects.link(ground);ground.data.materials.append(moss)
uv=mesh.uv_layers.new()
for poly in mesh.polygons:
 for li in poly.loop_indices:
  v=mesh.vertices[mesh.loops[li].vertex_index].co;uv.data[li].uv=(v.x/34+.5,-v.y/30+.5)
# Meandering stepping stones guide players to the shrine.
for i in range(22):
 z=5.4-i*.46;x=math.sin(i*.39)*.6
 for side in [-1,1]:
  o=ball('Path / river stone',x+side*.4+random.uniform(-.1,.1),z,.015,(random.uniform(.32,.48),.3,.08),sand if i%4==0 else stone)
# Shrine beyond arena, monumental but approachable.
for i in range(3):box('Shrine steps',0,-6.3-i*.35,.1+i*.14,(4.8-i*.4,1.2,.22),stone)
for x in [-2,2]:
 box('Pillar foot',x,-7.1,.4,(.95,1,.6),dark)
 for j in range(5):box('Carved pillar block',x,-7.1,.85+j*.58,(.72,.8,.54),stone)
 box('Pillar capital',x,-7.1,3.55,(1.05,1,.3),stone)
# Individually cut arch voussoirs, rather than a stacked triangular roof.
for j in range(13):
 a=j/12*math.pi;x=math.cos(a)*2;h=3.45+math.sin(a)*1.35
 o=box('Arch keystone' if j==6 else 'Curved arch stone',x,-7.1,h,(.52,1.02,.58),stone,.10);o.rotation_euler[1]=-(a-math.pi/2)
 ball('Arch moss',x,-7.13,h+.27,(.3,.5,.08),moss)
# Creepers soften the stone edge.
for side in [-1,1]:
 for j in range(12):
  z=-6.6;x=side*(2.04+math.sin(j*.8)*.12);h=3.8-j*.23
  branch((x,z,h),(x+.06,z,h-.25),.025,bark)
  ball('Heart ivy leaf',x+side*.1,z-.025,h,(.16,.06,.12),leaves[2])
for x in [-3.2,3.2]:
 for j in range(3):box('Broken sanctuary wall',x,-7.4,.32+j*.55,(1.3,.65,.5),stone)
# Forest backdrop: trunks, roots, branches and broad clustered canopies.
for i in range(26):
 t=i/26*math.tau;x=math.cos(t)*random.uniform(10,14);z=math.sin(t)*random.uniform(8,12)
 if z>4:continue
 h=random.uniform(4,6);branch((x,z,.1),(x+.2,z,h),.38,bark)
 for k in range(4):
  a=k*math.tau/4;branch((x,z,.3),(x+math.cos(a)*1,z+math.sin(a)*1,.05),.22,bark)
 canopies=[]
 for k in range(7):
  a=k*2.4;cx=x+math.cos(a)*1.25;cz=z+math.sin(a)*1.25;ch=h+random.uniform(-.5,.8)
  branch((x,z,h*.65),(cx,cz,ch),.15,bark);canopies.append(ball('Canopy lobe',cx,cz,ch,(1.55,1.3,1.2),leaves[i%4]))
 bpy.ops.object.select_all(action='DESELECT')
 for o in canopies:o.select_set(True)
 bpy.context.view_layer.objects.active=canopies[0];bpy.ops.object.join();canopy=bpy.context.object;canopy.name='Sculpted continuous canopy'
 remesh=canopy.modifiers.new('Fuse canopy silhouette','REMESH');remesh.mode='VOXEL';remesh.voxel_size=.18;bpy.ops.object.modifier_apply(modifier=remesh.name)
 smooth=canopy.modifiers.new('Soft sculpted lobes','SMOOTH');smooth.factor=1.2;smooth.iterations=4;bpy.ops.object.modifier_apply(modifier=smooth.name)
 for f in canopy.data.polygons:f.use_smooth=True
# Rock boundary and bushes, leaving front sightlines open.
for i in range(40):
 t=i/40*math.tau;x=math.cos(t)*8.5;z=math.sin(t)*7
 if z<-5 or x+z<3:
  ball('Boundary moss rock',x,z,.3,(random.uniform(.4,.9),.5,.5),dark)
  ball('Rock moss cap',x,z,.65,(.5,.42,.18),moss)
for x,z in [(-5,-1),(5,0),(0,4.8)]:
 ball('Gameplay collision rock',x,z,.35,(.75,.65,.55),stone);ball('Moss on boulder',x-.1,z,.74,(.6,.4,.1),moss)
# Wooden lanterns frame the two root pads.
for x in [-4.3,4.3]:
 branch((x,2,0),(x,2,1.7),.09,wood);box('Lantern housing',x,2,1.8,(.4,.4,.5),wood)
 glow=mat('Lantern amber '+str(x),(1,.65,.17));n=glow.node_tree.nodes.get('Principled BSDF');n.inputs['Emission Color'].default_value=(1,.42,.04,1);n.inputs['Emission Strength'].default_value=2
 ball('Lantern light',x,1.78,1.8,(.13,.05,.17),glow)
# Small mushroom clusters placed outside the playable center.
cap=mat('Mushroom terracotta',(.65,.19,.10));stalk=mat('Mushroom cream',(.8,.69,.44))
for x,z in [(-6.5,4.4),(6.4,-1.5),(-4.5,-5.5)]:
 for k in range(3):
  xx=x+k*.22;zz=z+math.sin(k*3)*.2;h=.25+k*.1
  branch((xx,zz,0),(xx,zz,h),.06,stalk);ball('Mushroom cap',xx,zz,h,(.24,.24,.13),cap)
# Ground mottling is part of the baked texture, not extra geometry.
ns=moss.node_tree.nodes;noise=ns.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=3.8;noise.inputs['Detail'].default_value=2
ramp=ns.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].color=(.09,.22,.06,1);ramp.color_ramp.elements[1].color=(.21,.36,.11,1)
moss.node_tree.links.new(noise.outputs['Fac'],ramp.inputs[0]);moss.node_tree.links.new(ramp.outputs['Color'],ns.get('Principled BSDF').inputs['Base Color'])
# Cycles lighting is baked into the ground; no runtime accumulation trick.
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=True
scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.43,.65,.75,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.20
bpy.ops.object.light_add(type='AREA',location=(-6,-5,9));light=bpy.context.object;light.data.energy=2400;light.data.shape='DISK';light.data.size=3;light.rotation_euler=(Vector((0,0,0))-light.location).to_track_quat('-Z','Y').to_euler()
image=bpy.data.images.new('Grove sunlight / Cycles combined',width=1024,height=1024)
nodes=moss.node_tree.nodes;tex=nodes.new('ShaderNodeTexImage');tex.image=image;nodes.active=tex
bpy.ops.object.select_all(action='DESELECT');ground.select_set(True);bpy.context.view_layer.objects.active=ground
scene.render.bake.use_pass_direct=True;scene.render.bake.use_pass_indirect=True;scene.render.bake.use_pass_color=True;scene.render.bake.margin=8
bpy.ops.object.bake(type='DIFFUSE');image.filepath_raw=str(SOURCE/'grove-lightmap.png');image.file_format='PNG';image.save()
# Ground's unique material uses baked color as emission; other meshes retain live lighting.
baked=bpy.data.materials.new('Baked meadow irradiance');baked.use_nodes=True;ns=baked.node_tree.nodes;ns.clear();out=ns.new('ShaderNodeOutputMaterial');em=ns.new('ShaderNodeEmission');tx=ns.new('ShaderNodeTexImage');tx.image=image;baked.node_tree.links.new(tx.outputs['Color'],em.inputs['Color']);baked.node_tree.links.new(em.outputs[0],out.inputs['Surface']);ground.data.materials.clear();ground.data.materials.append(baked)
# glTF cannot export procedural noise; only the ground keeps it via the baked image.
for link in list(moss.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].links):moss.node_tree.links.remove(link)
image.pack();bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'grove-source.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'grove.glb'),export_format='GLB',export_lights=False,export_cameras=False,export_apply=True)
print('GROVE_BAKE_COMPLETE')
