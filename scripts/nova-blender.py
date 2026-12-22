"""Blender 4.x headless procedural 3D character prototype.
blender -b -t 2 -P scripts/nova-blender.py -- timeline.json frames-dir
Requires Blender; this is a primitive rig, not a trained image/video model.
"""
import bpy, math, json, sys
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index("--")+1:]
scenes=json.loads(Path(args[0]).read_text(encoding="utf8"));out=Path(args[1]).resolve()
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="BLENDER_EEVEE_NEXT" if bpy.app.version >= (4,2,0) else "BLENDER_EEVEE"
scene.render.resolution_x=540;scene.render.resolution_y=960;scene.render.resolution_percentage=100
scene.render.fps=30;scene.frame_start=1;scene.frame_end=round(scenes[-1]["end"]*30)
scene.render.image_settings.file_format="PNG";scene.render.filepath=str(out/"frame-")
scene.world=bpy.data.worlds.new("Studio World");scene.world.use_nodes=True
scene.world.node_tree.nodes.get("Background").inputs[0].default_value=(.09,.11,.17,1)
scene.world.node_tree.nodes.get("Background").inputs[1].default_value=.4
def material(name,color,rough=.45):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 p=m.node_tree.nodes.get("Principled BSDF");p.inputs["Base Color"].default_value=(*color,1);p.inputs["Roughness"].default_value=rough
 return m
def sphere(name,loc,scale,mat,parent=None):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=loc)
 o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 if parent:o.parent=parent
 return o
def limb(name,a,b,r,mat,parent):
 mid=(Vector(a)+Vector(b))/2;length=(Vector(b)-Vector(a)).length
 o=sphere(name,mid,(r,r,length/2+r*.4),mat,parent)
 o.rotation_mode="QUATERNION";o.rotation_quaternion=(Vector(b)-Vector(a)).to_track_quat("Z","Y")
 return o
def figure(name,x,mat):
 root=bpy.data.objects.new(name,None);scene.collection.objects.link(root)
 dark=material(name+" eyes",(.028,.038,.05))
 sphere(name+" head",(0,0,2.7),(.41,.37,.43),mat,root)
 sphere(name+" body",(0,0,1.83),(.35,.23,.57),mat,root)
 for s in [-1,1]:
  sphere("eye",(s*.145,-.335,2.75),(.045,.025,.056),dark,root)
  limb("leg",(s*.14,0,1.45),(s*.21,0,.42),.135,mat,root)
  sphere("foot",(s*.22,-.11,.31),(.15,.27,.13),mat,root)
  limb("upper arm",(s*.27,0,2.16),(s*.53,0,1.74),.11,mat,root)
  limb("forearm",(s*.53,0,1.74),(s*.47,-.29,1.93),.1,mat,root)
 root.location=(x,0,0);return root
left=figure("Pearl",-0.87,material("Pearl",(.76,.81,.83)))
right=figure("Warm",.87,material("Warm",(.79,.38,.25)))
floor=material("Floor",(.12,.15,.20))
bpy.ops.mesh.primitive_plane_add(size=200);bpy.context.object.data.materials.append(floor)
def area(name,loc,power,color,size):
 bpy.ops.object.light_add(type="AREA",location=loc)
 l=bpy.context.object;l.name=name;l.data.energy=power;l.data.color=color;l.data.shape="DISK";l.data.size=size
 l.rotation_euler=(Vector((0,0,1.8))-l.location).to_track_quat("-Z","Y").to_euler()
area("key",(-3,-4,6),750,(1,.84,.7),5)
area("fill",(4,-2,4),550,(.65,.78,1),4)
area("rim",(0,3,5),900,(1,.7,.45),3)
bpy.ops.object.camera_add(location=(0,-8,3.1))
cam=bpy.context.object;scene.camera=cam;cam.data.type="ORTHO";cam.data.ortho_scale=5.7
def aim(o,at):o.rotation_euler=(Vector(at)-o.location).to_track_quat("-Z","Y").to_euler()
for i,s in enumerate(scenes):
 for t,k in [(s["start"],0),((s["start"]+s["end"])/2,1),(s["end"],2)]:
  f=max(1,round(t*30)+1)
  left.rotation_euler=(0,math.radians(-8 if i==0 else 3),math.radians(-10+4*k))
  right.rotation_euler=(0,math.radians(8 if i==0 else -3),math.radians(10-4*k))
  left.location=(-.87,0,.025*math.sin(k*math.pi/2));right.location=(.87,0,.025*math.sin(k*math.pi/2))
  for o in (left,right):o.keyframe_insert("rotation_euler",frame=f);o.keyframe_insert("location",frame=f)
  cam.location=(.35*math.sin(t*.45),-8,3.15);aim(cam,(0,0,1.9));cam.keyframe_insert("location",frame=f);cam.keyframe_insert("rotation_euler",frame=f)
  cam.data.ortho_scale=5.7-.14*math.sin(t*.4);cam.data.keyframe_insert("ortho_scale",frame=f)
bpy.ops.render.render(animation=True)
