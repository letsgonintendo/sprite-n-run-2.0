import bpy, math, random, os
from mathutils import Vector
random.seed(36)
OUT=os.path.expanduser('~/workspace/your_files/star-battle/assets-v36'); os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
# materials
def mat(name,color,rough=.55,metal=0,emit=None,es=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
 b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
 if emit: b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=es
 # procedural bump/fabric noise
 nt=m.node_tree;tex=nt.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=18;tex.inputs['Detail'].default_value=4
 bump=nt.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.12;bump.inputs['Distance'].default_value=.01
 nt.links.new(tex.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs['Normal'],b.inputs['Normal'])
 return m
SKIN=mat('skin',(.93,.68,.50),.48); HAIR=mat('hair',(.82,.52,.08),.42); HAIR2=mat('hair2',(.78,.48,.10),.5)
COAT=mat('coat',(.78,.84,.88),.42); COATSH=mat('coatsh',(.72,.80,.86),.45); GOLD=mat('gold',(.85,.58,.12),.25,.9)
PURPLE=mat('purple',(.34,.10,.72),.6); DARK=mat('dark',(.03,.06,.12),.5); CYAN=mat('cyan',(.05,.8,.95),.3,0,(.05,.8,.95),2.2)
ORANGE=mat('orange',(.98,.42,.02),.5); WHITE=mat('white',(.96,.97,.98),.35); BLUE=mat('blue',(.02,.35,.95),.2,0,(.02,.35,.95),.7)
BLACK=mat('black',(.01,.01,.02),.35); LIP=mat('lip',(.62,.30,.28),.55); VISOR=mat('visor',(.02,.25,.55),.15,.6,(.05,.7,1),1.2)
objs=[]
def finish(o,m=None,smooth=True):
 if m:o.data.materials.append(m)
 if smooth and o.type=='MESH':
  for p in o.data.polygons:p.use_smooth=True
 objs.append(o);return o
def sphere(name,loc,scale,m,seg=32):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=max(12,seg//2),location=loc);o=bpy.context.object;o.name=name;o.scale=scale;return finish(o,m)
def cube(name,loc,scale,m,rot=(0,0,0),bev=.02):
 bpy.ops.mesh.primitive_cube_add(location=loc);o=bpy.context.object;o.name=name;o.scale=scale;o.rotation_euler=rot
 mod=o.modifiers.new('bev','BEVEL');mod.width=bev;mod.segments=3
 sub=o.modifiers.new('sub','SUBSURF');sub.levels=2;sub.render_levels=2
 return finish(o,m)
def cyl(name,loc,r1,r2,depth,m,rot=(0,0,0),verts=24):
 bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r1,radius2=r2,depth=depth,location=loc);o=bpy.context.object;o.name=name;o.rotation_euler=rot;return finish(o,m)
def torus(name,loc,maj,minr,m,rot=(0,0,0),scale=(1,1,1)):
 bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=12,major_radius=maj,minor_radius=minr,location=loc);o=bpy.context.object;o.name=name;o.rotation_euler=rot;o.scale=scale;return finish(o,m)
def tube(name,pts,r,m,bev=.01):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=3;cu.resolution_u=8
 sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
 for bp,p in zip(sp.bezier_points,pts):bp.co=p;bp.handle_left_type='AUTO';bp.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,cu);sc.collection.objects.link(o);cu.materials.append(m);objs.append(o);return o
def panel(name,pts,m,thick=.018,folds=0):
 # grid panel from 4 corners (tl,tr,br,bl), subdivided with fold waves
 import bmesh
 verts=[];faces=[];N=18;M=22
 for j in range(M+1):
  v=j/M
  for i in range(N+1):
   u=i/N
   top=Vector(pts[0])*(1-u)+Vector(pts[1])*u;bot=Vector(pts[3])*(1-u)+Vector(pts[2])*u;p=top*(1-v)+bot*v
   p.y+=math.sin(u*math.pi*folds)*.025*v if folds else 0
   p.y-=math.sin(v*math.pi)*.03
   verts.append(tuple(p))
 for j in range(M):
  for i in range(N):
   a=j*(N+1)+i;faces.append((a,a+1,a+N+2,a+N+1))
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
 sol=o.modifiers.new('solid','SOLIDIFY');sol.thickness=thick
 sub=o.modifiers.new('sub','SUBSURF');sub.levels=1;sub.render_levels=1
 return finish(o,m)
# BODY proportions ~1.85m, front = -Y? Use +Y front for camera at -Y? Camera y=-5 looking +Y, front faces -Y.
# legs dark pants tapered, shoes
for s in (-1,1):
 cyl(f'thigh{s}',(s*.14,0,.78),.105,.135,.62,DARK)
 cyl(f'shin{s}',(s*.15,0,.34),.065,.095,.5,DARK)
 sphere(f'knee{s}',(s*.145,-.03,.55),(.09,.09,.11),DARK)
 cube(f'shoe{s}',(s*.16,-.08,.07),(.09,.17,.06),DARK,bev=.035)
 cube(f'sole{s}',(s*.16,-.09,.018),(.12,.22,.025),WHITE,bev=.02)
 cube(f'shoeCyan{s}',(s*.16,-.20,.09),(.07,.03,.025),CYAN,bev=.01)
 tube(f'pantCircuit{s}',[(s*.20,-.09,.95),(s*.23,-.10,.65),(s*.20,-.08,.35),(s*.18,-.10,.15)],.008,CYAN)
# torso shirt + chest
sphere('hips',(0,0,1.08),(.24,.15,.16),DARK)
cyl('torso',(0,0,1.32),.20,.25,.48,DARK)
sphere('chest',(0,-.02,1.48),(.27,.17,.22),DARK)
for i in range(5):tube(f'shirtCircuit{i}',[(-.12+i*.06,-.17,1.58),(-.10+i*.05,-.19,1.38),(-.12+i*.06,-.16,1.20)],.006,CYAN)
# coat back + side tails with folds, orange underside panels slightly behind
panel('coatBack',[(-.30,.10,1.62),(.30,.10,1.62),(.42,.16,.28),(-.42,.16,.28)],COAT,.02,7)
panel('coatBackOrange',[(-.40,.19,.42),(.40,.19,.42),(.43,.20,.26),(-.43,.20,.26)],ORANGE,.012,5)
for s in (-1,1):
 panel(f'coatFront{s}',[(s*.17,-.14,1.62),(s*.33,-.08,1.58),(s*.40,-.02,.34),(s*.20,-.12,.48)],COAT,.02,6)
 panel(f'coatOrange{s}',[(s*.36,-.005,.52),(s*.41,-.01,.40),(s*.40,-.02,.32),(s*.34,-.03,.42)],ORANGE,.01,3)
 tube(f'coatGoldEdge{s}',[(s*.11,-.19,1.62),(s*.22,-.17,1.15),(s*.30,-.13,.65),(s*.39,-.05,.35)],.012,GOLD)
 tube(f'coatCircuit{s}',[(s*.24,-.15,1.55),(s*.28,-.14,1.1),(s*.32,-.10,.6)],.007,CYAN)
 # wing shoulder: layered feathers
 for k in range(5):
  cube(f'wing{s}_{k}',(s*(.34+k*.045),.03,1.60-k*.035),(.16-k*.012,.025,.045),COAT if k%2==0 else COATSH,rot=(0,s*(-.45+k*.12),s*.25),bev=.015)
 # arms coat sleeves, hands fingers
 cyl(f'upperArm{s}',(s*.36,0,1.36),.085,.105,.42,COAT,rot=(0,s*.12,0))
 cyl(f'foreArm{s}',(s*.40,-.01,1.02),.065,.085,.40,COAT,rot=(0,s*.06,0))
 torus(f'cuff{s}',(s*.41,-.01,.84),.075,.018,GOLD,rot=(math.pi/2,0,0))
 sphere(f'hand{s}',(s*.42,-.02,.74),(.055,.035,.09),SKIN)
 for f in range(4):cyl(f'finger{s}_{f}',(s*.42+(f-1.5)*.022,-.03,.645),.010,.013,.09,SKIN)
 tube(f'sleeveCircuit{s}',[(s*.44,-.07,1.45),(s*.47,-.07,1.1),(s*.45,-.07,.88)],.007,CYAN)
# sash diagonal + waist + hanging end with folds (tubes flattened + panel)
tube('sashDiag',[(.24,-.34,1.56),(.05,-.37,1.34),(-.18,-.34,1.12)],.09,PURPLE)
# flatten sash by scaling object
objs[-1].scale=(1,.45,1)
tube('sashWaist',[(-.24,-.12,1.10),(0,-.22,1.04),(.24,-.12,1.10)],.07,PURPLE);objs[-1].scale=(1,.5,1)
panel('sashHang',[(-.22,-.18,1.08),(-.10,-.20,1.06),(-.12,-.19,.62),(-.24,-.17,.66)],PURPLE,.015,4)
cube('sashTip',(-.18,-.20,.60),(.07,.015,.05),GOLD,bev=.01)
# neck/head sculpted sphere vertex taper
bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=48,location=(0,0,1.82));head=bpy.context.object;head.name='head';head.scale=(.145,.155,.19)
for v in head.data.vertices:
 z=v.co.z
 if z<-.2: v.co.x*= (1+z*.35); v.co.y*= (1+z*.18)  # jaw taper
 if z<-.75: v.co.z*=1.08 # chin
finish(head,SKIN)
cyl('neck',(0,0,1.64),.065,.075,.16,SKIN)
for s in (-1,1):
 sphere(f'ear{s}',(s*.145,0,1.82),(.025,.035,.05),SKIN)
 sphere(f'eyeWhite{s}',(s*.055,-.145,1.86),(.028,.012,.020),WHITE)
 sphere(f'iris{s}',(s*.055,-.156,1.86),(.016,.007,.016),BLUE)
 sphere(f'pupil{s}',(s*.055,-.162,1.86),(.007,.004,.008),BLACK)
 tube(f'brow{s}',[(s*.025,-.15,1.915),(s*.055,-.158,1.925),(s*.09,-.15,1.91)],.008,HAIR2)
 tube(f'lash{s}',[(s*.028,-.152,1.878),(s*.055,-.16,1.885),(s*.085,-.152,1.878)],.004,BLACK)
 sphere(f'cheek{s}',(s*.085,-.125,1.80),(.045,.03,.04),SKIN)
cyl('nose',(0,-.155,1.82),.012,.022,.07,SKIN,rot=(math.pi/2.3,0,0))
sphere('noseTip',(0,-.175,1.795),(.02,.018,.018),SKIN)
torus('lips',(0,-.148,1.735),.032,.009,LIP,rot=(math.pi/2,0,0),scale=(1,1,.55))
# beard: many small curls along jaw
for i in range(90):
 a=math.radians(-70+i*(140/89));x=math.sin(a)*.115;y=-math.cos(a)*.125;z=1.70+abs(math.sin(a))*.055+random.uniform(-.008,.008)
 torus(f'beard{i}',(x,y,z),.016,.007,HAIR if i%3 else HAIR2,rot=(random.uniform(0,3),random.uniform(0,3),0))
# hair curls: dense spirals covering top/sides/back, forehead open
for i in range(260):
 th=random.uniform(0,math.tau);ph=random.uniform(-.15,1.25) # from top
 # skip front lower forehead
 x=math.sin(ph)*math.cos(th)*.16;y=math.sin(ph)*math.sin(th)*.165;z=1.90+math.cos(ph)*.16
 if y<-.10 and z<1.94: continue
 r=random.uniform(.022,.04)
 torus(f'curl{i}',(x,y,z),r,r*.42,HAIR if i%4 else HAIR2,rot=(random.uniform(0,3),random.uniform(0,3),random.uniform(0,3)))
# visor band across forehead
torus('visor',(0,-.01,1.96),.155,.028,VISOR,rot=(math.pi/2-.18,0,0),scale=(1,1,.55))
cube('visorGlass',(0,-.155,1.955),(.11,.018,.035),VISOR,bev=.015)
# halo disc + rings emission
torus('haloGold',(0,0,2.22),.24,.018,GOLD,rot=(.18,0,0))
torus('haloCyan',(0,0,2.215),.20,.010,CYAN,rot=(.18,0,0))
cyl('haloDisc',(0,0,2.21),.235,.235,.008,mat('haloGlass',(.75,.95,1),.15,0,(.6,.9,1),.8),rot=(.18,0,0),verts=48)
# armature rig (bone-parent main parts by name groups)
bpy.ops.object.armature_add(location=(0,0,0));arm=bpy.context.object;arm.name='LeonRig'
bpy.ops.object.mode_set(mode='EDIT');eb=arm.data.edit_bones;eb.remove(eb[0])
bones={'hips':((0,0,.95),(0,0,1.15)),'spine':((0,0,1.15),(0,0,1.45)),'head':((0,0,1.60),(0,0,1.95)),
'armL':((-.3,0,1.55),(-.42,0,.85)),'armR':((.3,0,1.55),(.42,0,.85)),'legL':((-.14,0,1.05),(-.16,0,.05)),'legR':((.14,0,1.05),(.16,0,.05))}
for n,(a,b) in bones.items():
 bn=eb.new(n);bn.head=a;bn.tail=b
bpy.ops.object.mode_set(mode='OBJECT')
# lights/camera/world
world=bpy.data.worlds.new('W');sc.world=world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);world.node_tree.nodes['Background'].inputs[1].default_value=.22
def light(name,loc,energy,color=(1,1,1)):
 ld=bpy.data.lights.new(name,'AREA');ld.energy=energy;ld.color=color;ld.shape='DISK';ld.size=2
 o=bpy.data.objects.new(name,ld);o.location=loc;sc.collection.objects.link(o)
 o.rotation_euler=((Vector((0,0,1.1))-Vector(loc)).to_track_quat('-Z','Y')).to_euler();return o
light('key',(-3,-4,4),380,(1,.92,.82));light('fill',(3,-3,2),140,(.8,.9,1));light('rim',(0,4,3.5),300,(.7,.9,1))
camd=bpy.data.cameras.new('cam');cam=bpy.data.objects.new('cam',camd);sc.collection.objects.link(cam);sc.camera=cam;camd.lens=55
sc.render.engine='CYCLES';sc.cycles.samples=20;sc.cycles.device='CPU';sc.cycles.use_denoising=True
sc.render.resolution_x=512;sc.render.resolution_y=640;sc.render.film_transparent=True
sc.view_settings.view_transform='Standard'
# parent all to empty for turntable
empty=bpy.data.objects.new('Turntable',None);sc.collection.objects.link(empty)
for o in objs+[arm]:o.parent=empty
def render(angle,path):
 if os.path.exists(path): return
 empty.rotation_euler=(0,0,angle)
 cam.location=(0,-5.2,1.25);cam.rotation_euler=(math.radians(88),0,0)
 sc.render.filepath=path;bpy.ops.render.render(write_still=True)
for i,ang in enumerate([0,math.pi/4,math.pi/2,math.pi]):
 render(ang,os.path.join(OUT,f'frame_{i}.png'))
# turntable frames
for i in range(16):
 render(i/16*math.tau,os.path.join(OUT,f'tt_{i:02d}.png'))
empty.rotation_euler=(0,0,0)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'leon-v36.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'leon-v36.glb'),export_format='GLB')
print('LEON_V36_DONE objects',len(objs))
