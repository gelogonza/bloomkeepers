"""Original sculpted keepers and woodland guardian, exported as reusable GLBs."""
import bpy,math,random,bmesh
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parents[1];OUT=P/'public/models';SRC=P/'assets/source';random.seed(9)
def material(name,c):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;n=m.node_tree.nodes.get('Principled BSDF');n.inputs['Base Color'].default_value=(*c,1);n.inputs['Roughness'].default_value=.8;return m
cream=material('Warm ivory',(.92,.79,.57));ink=material('Deep plum eyes',(.028,.032,.047));shine=material('Eye catchlight',(1,.95,.8));rose=material('Rosy cheeks',(.76,.26,.21));leather=material('Chocolate leather',(.18,.085,.04));gold=material('Brass buttons',(.77,.43,.09));leaf=material('Leaf green',(.13,.33,.14));vein=material('Leaf veins',(.39,.57,.2));pink=material('Petal pink',(.75,.32,.43));wood=material('Warm carved wood',(.31,.17,.065));moss=material('Soft moss',(.21,.4,.13))
def clear():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def ell(name,pos,scale,mat):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=(pos[0],-pos[2],pos[1]));o=bpy.context.object;o.name=name;o.scale=(scale[0],scale[2],scale[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
 for f in o.data.polygons:f.use_smooth=True
 return o
def tube(name,points,radius,mat):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=16;c.bevel_depth=radius;c.bevel_resolution=3;sp=c.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
 for b,p in zip(sp.bezier_points,points):b.co=(p[0],-p[2],p[1]);b.handle_left_type='AUTO';b.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(mat);return o
def cloth(name,rings,mat,scallop=0):
 vs=[];fs=[];N=48
 for j,(y,r,depth,cx,cz) in enumerate(rings):
  for i in range(N):
   a=i/N*math.tau;wave=1+.035*math.cos(a*8);yy=y+(scallop*(.5+.5*math.cos(a*8)) if j==0 else 0);vs.append((cx+math.cos(a)*r*wave,-cz-math.sin(a)*depth*wave,yy))
 for j in range(len(rings)-1):
  for i in range(N):a=j*N+i;b=j*N+(i+1)%N;fs.append((a,b,b+N,a+N))
 fs.append(tuple(reversed(range(N))));fs.append(tuple((len(rings)-1)*N+i for i in range(N)))
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
 for f in me.polygons:f.use_smooth=True
 sub=o.modifiers.new('Tailored smooth surface','SUBSURF');sub.levels=2;sub.render_levels=2;return o
def leafmesh(name,pos,scale,rot,mat):
 vs=[];fs=[]
 for j in range(13):
  t=j/12;w=math.sin(math.pi*t)*.34
  for k in range(5):
   u=k/4*2-1;vs.append((u*w,-t*.65,.13*(1-u*u)*math.sin(t*math.pi)+t*t*.17))
 for j in range(12):
  for k in range(4):a=j*5+k;fs.append((a,a+1,a+6,a+5))
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.location=(pos[0],-pos[2],pos[1]);o.scale=(scale,scale,scale);o.rotation_euler=rot;o.data.materials.append(mat);sol=o.modifiers.new('Leaf thickness','SOLIDIFY');sol.thickness=.018
 for f in me.polygons:f.use_smooth=True
 return o
def export(name):
 # Keep source parts named for subsequent animation/rigging.
 bpy.ops.wm.save_as_mainfile(filepath=str(SRC/(name+'.blend')))
 for o in list(bpy.context.scene.objects):
  if o.type=='CURVE':bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False)
 # Add authored vertical shading; true contact lighting comes from runtime shadows.
 for o in bpy.context.scene.objects:
  if o.type!='MESH':continue
  bpy.context.view_layer.objects.active=o
  for mod in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
  bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(o.data);bm.free()
 bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_apply=True,export_lights=False,export_cameras=False)
for kind in [0,1]:
 clear();fur=material('Ember fur' if kind==0 else 'Dew fur',(.76,.29,.075) if kind==0 else (.72,.84,.79));cloak=material('Terracotta coat' if kind==0 else 'Teal cloak',(.48,.17,.055) if kind==0 else (.055,.32,.34));trim=material('Golden scarf' if kind==0 else 'Lilac scarf',(.95,.58,.12) if kind==0 else (.48,.36,.65))
 # Large face, small body, real limbs, tailored layered cloak.
 ell('Torso',(0,.7,0),(.32,.43,.22),cloak)
 for side in [-1,1]:
  ell('Thigh_'+str(side),(side*.19,.49,0),(.11,.2,.11),leather)
  ell('Shin_'+str(side),(side*.19,.29,.04),(.09,.18,.09),leather)
  ell('Boot_'+str(side),(side*.19,.16,.08),(.16,.16,.23),leather)
  ell('Sleeve_'+str(side),(side*.35,.72,.02),(.14,.26,.15),cloak)
  ell('Paw_'+str(side),(side*.4,.49,.11),(.13,.14,.13),fur)
 cloth('Scalloped travel cloak',[(.38,.42,.3,0,-.05),(.5,.42,.3,0,-.06),(.85,.32,.26,0,-.06),(1.08,.24,.2,0,-.04)],cloak,.045)
 ell('Head',(0,1.39,.02),(.46,.43,.36),fur)
 if kind==0:
  for side in [-1,1]:
   cloth('Fox ear',[(1.58,.16,.10,side*.32,.02),(1.84,.13,.08,side*.37,.015),(2.04,.018,.02,side*.42,0)],fur)
   ell('Ear lining',(side*.365,1.82,.082),(.065,.13,.023),leather)
  ell('Muzzle left',(-.12,1.27,.31),(.21,.16,.13),cream);ell('Muzzle right',(.12,1.27,.31),(.21,.16,.13),cream)
  # Curved bushy tail, with a pale tip.
  tube('Fox tail',[(0,.45,-.2),(.35,.45,-.5),(.6,.8,-.5),(.55,1,-.45)],.16,fur);ell('Tail tip',(.55,1,-.45),(.15,.2,.14),cream)
 else:
  for side in [-1,1]:
   ell('Rabbit ear',(side*.2,1.94,.0),(.12,.46,.10),fur);ell('Ear lining',(side*.2,1.98,.092),(.055,.29,.018),pink)
  ell('Muzzle',(0,1.22,.32),(.23,.16,.12),cream)
 for side in [-1,1]:
  ell('Eye_'+str(side),(side*.19,1.46,.327),(.075,.106,.035),ink)
  ell('Eye sparkle',(side*.19-.018,1.496,.361),(.022,.029,.012),shine)
  ell('Cheek',(side*.32,1.3,.28),(.07,.035,.018),rose)
 ell('Nose',(0,1.28,.445),(.055,.04,.025),ink)
 tube('Smile',[(-.07,1.21,.429),(0,1.19,.447),(.07,1.21,.429)],.009,ink)
 # Thick scarf, trailing fabric, coat buttons and satchel strap.
 tube('Scarf collar',[(-.26,1.05,.04),(-.22,1.02,.26),(0,1,.29),(.23,1.04,.22),(.26,1.07,-.03)],.08,trim)
 cloth('Scarf tail',[(.59,.09,.035,-.18,.3),(.82,.075,.03,-.12,.3),(1.03,.08,.03,-.12,.25)],trim)
 for y in [.68,.84]:ell('Brass button',(.08,y,.285),(.035,.035,.02),gold)
 tube('Satchel strap',[(-.26,1.02,.17),(0,.75,.33),(.28,.5,.2)],.035,leather);ell('Satchel',(.33,.46,-.08),(.18,.19,.10),leather)
 for i in range(3):leafmesh('Cap leaf',(-.15+i*.15,1.74,.08),.5,(.2,0,(i-1)*.6),leaf)
 tube('Walking staff',[(.54,.09,.13),(.57,.8,.12),(.62,1.35,.11),(.76,1.57,.1)],.035,wood)
 if kind==0:
  ell('Seed lantern',(.75,1.5,.1),(.12,.15,.12),gold)
 else:
  for i in range(5):a=i/5*math.tau;ell('Staff blossom',(.74+math.cos(a)*.1,1.5+math.sin(a)*.1,.12),(.075,.075,.035),pink)
  ell('Blossom center',(.74,1.5,.16),(.04,.04,.02),gold)
 export('ember' if kind==0 else 'dew')
# Guardian: a sleepy ancient tree spirit with a mask, branch antlers and moss mantle.
clear();body=material('Guardian bark',(.22,.31,.24));mask=material('Carved cream mask',(.69,.72,.5));deep=material('Carved grooves',(.075,.16,.14))
cloth('Guardian sculpted trunk',[(.1,.85,.6,0,0),(.35,1.08,.73,0,0),(1.05,1.1,.7,0,0),(1.7,.8,.57,0,0),(2.1,.57,.42,0,0)],body,.13)
for side in [-1,1]:
 ell('Guardian foot',(side*.65,.2,.35),(.43,.23,.6),body)
 tube('Guardian arm',[(side*.7,1.62,0),(side*1.28,1.15,.05),(side*1.4,.55,.23)],.27,body)
 ell('Moss shoulder',(side*.85,1.58,-.1),(.48,.25,.4),moss)
 tube('Branch antler',[(side*.35,2.2,0),(side*.5,2.7,0),(side*.95,3.1,-.04),(side*1.1,3.65,.0)],.105,wood)
 tube('Antler fork',[(side*.65,2.85,0),(side*.35,3.2,0),(side*.4,3.5,.02)],.065,wood)
 for k in range(3):leafmesh('Antler leaf',(side*(.9+k*.08),3.2+k*.15,0),.7,(.6,side*.4,side*.6),moss)
 ell('Mask half',(side*.24,2,.35),(.43,.53,.23),mask)
 ell('Recessed eye',(side*.28,2.06,.559),(.12,.095,.018),deep)
 ell('Eye glow',(side*.28,2.07,.58),(.06,.025,.013),gold)
 for j in range(2):tube('Mask marking',[(side*(.4+j*.1),1.94,.54),(side*(.37+j*.1),1.78,.54)],.017,deep)
ell('Nose',(0,1.87,.59),(.13,.16,.08),body)
for j in range(7):
 x=(j-3)*.24;tube('Trunk groove',[(x,.35,.67),(x+.03,.8,.72),(x*.8,1.35,.6)],.015,deep)
for i in range(9):leafmesh('Leaf mantle',((i-4)*.19,1.58,-.27),.8,(.6,0,i*.6),moss)
export('guardian')
print('CHARACTER_ASSETS_COMPLETE')
