"""Render the original keeper meshes as transparent HUD portraits."""
import bpy
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parents[1]
for name in ['ember','dew']:
 bpy.ops.wm.open_mainfile(filepath=str(P/'assets/source'/f'{name}.blend'))
 s=bpy.context.scene
 s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=True
 s.render.resolution_x=256;s.render.resolution_y=256;s.render.resolution_percentage=100
 s.render.film_transparent=True
 s.world.color=(.25,.25,.25)
 bpy.ops.object.camera_add(location=(.3,-5,1.85))
 cam=bpy.context.object;target=Vector((0,0,1.53 if name=='ember' else 1.66));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=1.65 if name=='ember' else 1.95;s.camera=cam
 for pos,power,size in [((-3,-4,5),400,4),((3,-2,3),180,3),((0,2,4),350,3)]:
  bpy.ops.object.light_add(type='AREA',location=pos);light=bpy.context.object;light.data.energy=power;light.data.shape='DISK';light.data.size=size;light.rotation_euler=(target-light.location).to_track_quat('-Z','Y').to_euler()
 s.view_settings.view_transform='Standard';s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA'
 out=P/'public/portraits';out.mkdir(exist_ok=True);s.render.filepath=str(out/f'{name}.png');bpy.ops.render.render(write_still=True)
