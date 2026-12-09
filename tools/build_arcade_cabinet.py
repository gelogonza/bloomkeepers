"""Build the retro arcade cabinet shown on the arcade menu.
Run: blender -b -P tools/build_arcade_cabinet.py
Writes public/models/arcade-cabinet.glb and assets/source/arcade-cabinet.blend.
The browser swaps in live textures on the meshes named 'Screen' and 'Marquee'.
Front faces -Y in Blender (+Z after glTF export). Units are metres; about 1.8 m tall.
"""
import bpy, math
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/models'; OUT.mkdir(parents=True, exist_ok=True)
SOURCE = ROOT / 'assets/source'; SOURCE.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, color, rough=.55, metal=0., emit=None, strength=2.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = (*emit, 1)
        p.inputs['Emission Strength'].default_value = strength
    m.diffuse_color = (*color, 1)
    return m

PURPLE = mat('Cabinet purple', (.16, .03, .42), .45)
BLACK = mat('Gloss black', (.01, .01, .015), .25)
METAL = mat('Coin door metal', (.35, .35, .38), .35, .9)
PINK = mat('Neon pink trim', (1, .08, .45), .3, emit=(1, .08, .45), strength=4)
CYAN = mat('Neon cyan', (.1, .9, 1), .3, emit=(.1, .9, 1), strength=3)
YELLOW = mat('Retro yellow', (1, .8, .02), .4)
ORANGE = mat('Retro orange', (1, .4, .0), .4)
SCREEN = mat('Screen', (.02, .05, .06), .2, emit=(.1, .6, .55), strength=1)
MARQUEE = mat('Marquee', (1, .75, .1), .3, emit=(1, .55, .1), strength=2)
SLOT = mat('Coin slot glow', (1, .15, .1), .4, emit=(1, .15, .1), strength=5)
BLUE_BTN = mat('Button blue', (.1, .35, 1), .25, emit=(.1, .35, 1), strength=.6)
WHITE_BTN = mat('Button white', (.95, .95, .92), .25)
GREEN_BTN = mat('Button green', (.1, .85, .35), .25, emit=(.1, .85, .35), strength=.4)
STICK_BALL = mat('Joystick ball', (1, .1, .4), .2)

def obj_from(name, verts, faces, material, smooth=False):
    mesh = bpy.data.meshes.new(name); mesh.from_pydata(verts, [], faces); mesh.update()
    o = bpy.data.objects.new(name, mesh); bpy.context.collection.objects.link(o)
    o.data.materials.append(material)
    for p in mesh.polygons: p.use_smooth = smooth
    return o

def bevel(o, width=.006, segments=2):
    m = o.modifiers.new('Bevel', 'BEVEL'); m.width = width; m.segments = segments; m.limit_method = 'ANGLE'
    return o

def box(name, size, loc, material, rot=(0, 0, 0), bev=.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(material)
    return bevel(o, bev) if bev else o

def cyl(name, r, depth, loc, material, rot=(0, 0, 0), verts=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.data.materials.append(material)
    for p in o.data.polygons: p.use_smooth = True
    return o

def quad(name, a, b, c, d, material, uv=True):
    """Flat quad a-b-c-d (counter-clockwise seen from the front); UVs run 0..1."""
    o = obj_from(name, [a, b, c, d], [(0, 1, 2, 3)], material)
    if uv:
        layer = o.data.uv_layers.new()
        for li, coord in zip(o.data.polygons[0].loop_indices, [(0, 0), (1, 0), (1, 1), (0, 1)]):
            layer.data[li].uv = coord
    return o

# ---- Side panels: one classic profile, extruded for thickness. (y = depth from front, z = height)
PROFILE = [(.10, 0), (.80, 0), (.80, 1.86), (.10, 1.86), (.06, 1.84), (.10, 1.60), (.22, 1.54),
           (.10, 1.06), (-.02, 1.00), (-.03, .90), (.08, .86), (.08, .06)]
HALF_W, SIDE_T = .34, .025

def side(x0, name):
    n = len(PROFILE)
    verts = [(x0, y, z) for y, z in PROFILE] + [(x0 + SIDE_T, y, z) for y, z in PROFILE]
    faces = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = obj_from(name, verts, faces, PURPLE)
    return bevel(o, .004)

side(-HALF_W - SIDE_T, 'Side panel left')
side(HALF_W, 'Side panel right')

# Neon T-molding following each side's outline.
def trim(x, name):
    curve = bpy.data.curves.new(name, 'CURVE'); curve.dimensions = '3D'
    spline = curve.splines.new('POLY'); spline.points.add(len(PROFILE) - 1)
    for p, (y, z) in zip(spline.points, PROFILE): p.co = (x, y, z, 1)
    spline.use_cyclic_u = True; curve.bevel_depth = .009; curve.bevel_resolution = 3
    o = bpy.data.objects.new(name, curve); bpy.context.collection.objects.link(o); o.data.materials.append(PINK)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o.select_set(False)

trim(-HALF_W - SIDE_T - .002, 'T-molding left')
trim(-HALF_W + .002, 'T-molding left inner')
trim(HALF_W - .002, 'T-molding right inner')
trim(HALF_W + SIDE_T + .002, 'T-molding right')

# Side art: three bold diagonal stripes on each outer face.
for sx, sign in ((-HALF_W - SIDE_T - .003, -1), (HALF_W + SIDE_T + .003, 1)):
    for i, m in enumerate((YELLOW, ORANGE, PINK)):
        z0 = .25 + i * .09
        pts = [(sx, .78, z0), (sx, .78, z0 + .06), (sx, .12, z0 + .55), (sx, .12, z0 + .49)]
        if sign < 0: pts = pts[::-1]
        quad(f'Side stripe {i} {"L" if sign < 0 else "R"}', *pts, m, uv=False)

W = HALF_W  # inner half-width between the side panels

# ---- Front pieces between the sides, following the profile.
def front_strip(name, p0, p1, material, inset=0., uv=False):
    (y0, z0), (y1, z1) = p0, p1
    return quad(name, (-W, y0 + inset, z0), (W, y0 + inset, z0), (W, y1 + inset, z1), (-W, y1 + inset, z1), material, uv)

front_strip('Top', (.10, 1.86), (.80, 1.86), PURPLE)
quad('Back', (W, .80, 0), (-W, .80, 0), (-W, .80, 1.86), (W, .80, 1.86), PURPLE, uv=False)
front_strip('Marquee hood', (.06, 1.84), (.10, 1.86), BLACK)
front_strip('Kick plate', (.08, .0), (.08, .14), BLACK)
front_strip('Lower front', (.08, .14), (.08, .86), PURPLE)
front_strip('Panel underside', (.08, .86), (-.03, .90), BLACK)
# Front face below the control panel slab: without it the hollow cabinet showed the background through.
front_strip('Panel front', (-.03, .90), (-.02, 1.00), BLACK)
# Dark inner back wall facing forward, so any gap reads as shadow instead of see-through.
quad('Inner back', (-W, .79, 0), (W, .79, 0), (W, .79, 1.86), (-W, .79, 1.86), BLACK, uv=False)

# Back-lit marquee: a glowing panel the browser re-textures with the game's name.
front_strip('Marquee frame', (.10, 1.60), (.06, 1.84), BLACK)
quad('Marquee', (-W + .02, .088, 1.615), (W - .02, .088, 1.615), (W - .02, .056, 1.825), (-W + .02, .056, 1.825), MARQUEE)

# Monitor: bezel on the angled face, screen inset into it.
front_strip('Screen hood', (.22, 1.54), (.10, 1.60), BLACK)
front_strip('Bezel', (.10, 1.06), (.22, 1.54), BLACK)
bottom, top = Vector((0, .10, 1.06)), Vector((0, .22, 1.54))
up = (top - bottom).normalized(); normal = Vector((0, -up.z, up.y))
centre = (bottom + top) / 2 + normal * .004  # just proud of the bezel
half_h, half_w = .19, .25  # 4:3 screen
def at(x, h): p = centre + up * h + Vector((x, 0, 0)); return (p.x, p.y, p.z)
quad('Screen', at(-half_w, -half_h), at(half_w, -half_h), at(half_w, half_h), at(-half_w, half_h), SCREEN)
# Thin cyan glow ring around the screen.
for name, a, b, c, d in [('Screen glow bottom', at(-half_w - .01, -half_h - .01), at(half_w + .01, -half_h - .01), at(half_w + .01, -half_h), at(-half_w - .01, -half_h)),
                          ('Screen glow top', at(-half_w - .01, half_h), at(half_w + .01, half_h), at(half_w + .01, half_h + .01), at(-half_w - .01, half_h + .01)),
                          ('Screen glow left', at(-half_w - .01, -half_h), at(-half_w, -half_h), at(-half_w, half_h), at(-half_w - .01, half_h)),
                          ('Screen glow right', at(half_w, -half_h), at(half_w + .01, -half_h), at(half_w + .01, half_h), at(half_w, half_h))]:
    o = quad(name, a, b, c, d, CYAN, uv=False); o.location = normal * .001

# ---- Control panel: a tilted slab that overhangs the sides slightly.
panel_tilt = math.atan2(1.06 - 1.00, .10 + .02)
panel = box('Control panel', (2 * W + .09, .18, .05), (0, .04, 1.005), BLACK, rot=(panel_tilt, 0, 0), bev=.012)
deck = box('Control deck art', (2 * W + .05, .15, .004), (0, .036, 1.033), PURPLE, rot=(panel_tilt, 0, 0), bev=0)
panel_up = Vector((0, -math.sin(panel_tilt), math.cos(panel_tilt)))
def on_panel(x, y_off):
    base = Vector((x, .036 + y_off * math.cos(panel_tilt), 1.035 + y_off * math.sin(panel_tilt)))
    return base
rot = (panel_tilt, 0, 0)
# Joystick: base plate, shaft, ball top.
jb = on_panel(-.18, 0)
cyl('Joystick base', .035, .006, jb, BLACK, rot)
cyl('Joystick shaft', .007, .07, jb + panel_up * .035, METAL, rot, 16)
bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=.022, location=jb + panel_up * .075)
ball = bpy.context.object; ball.name = 'Joystick ball'; ball.data.materials.append(STICK_BALL)
for p in ball.data.polygons: p.use_smooth = True
# The controller's three buttons: blue (attack), white + green (defend).
for i, (m, name) in enumerate(((BLUE_BTN, 'Button blue'), (WHITE_BTN, 'Button white'), (GREEN_BTN, 'Button green'))):
    c = on_panel(.03 + i * .075, .01 if i != 1 else -.015)
    cyl(name + ' ring', .028, .008, c, BLACK, rot)
    cyl(name, .022, .018, c + panel_up * .008, m, rot)
# Player-start buttons at the top edge.
for i, m in enumerate((YELLOW, CYAN)):
    cyl(f'Start button {i + 1}', .011, .01, on_panel(-.04 + i * .05, .055), m, rot, 20)

# ---- Coin door with glowing slots and return buttons.
box('Coin door', (.26, .012, .30), (0, .074, .45), METAL, bev=.006)
for i in (-1, 1):
    x = i * .06
    box(f'Coin slot plate {i}', (.07, .008, .1), (x, .066, .5), BLACK, bev=.003)
    box(f'Coin slot {i}', (.008, .004, .04), (x, .062, .51), SLOT, bev=0)
    box(f'Coin return {i}', (.03, .006, .02), (x, .064, .455), SLOT, bev=.002)
cyl('Coin door lock', .012, .01, (0, .066, .36), BLACK, (math.pi / 2, 0, 0), 20)
# Speaker grille slots under the marquee hood (on the screen hood).
for i in range(7):
    x = -.15 + i * .05
    box(f'Speaker slot {i}', (.028, .004, .006), (x, .158, 1.566), BLACK, rot=(math.atan2(.06, -.12), 0, 0), bev=0)

# Small feet.
for x in (-W, W):
    for y in (.14, .74):
        box('Foot', (.06, .06, .02), (x, y, .01), BLACK, bev=.004)

# Centre on the origin with feet on the floor.
for o in bpy.context.scene.objects: o.location.y -= .40

bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE / 'arcade-cabinet.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT / 'arcade-cabinet.glb'), export_format='GLB',
                          export_apply=True, export_lights=False, export_cameras=False)
print('Wrote', OUT / 'arcade-cabinet.glb')
