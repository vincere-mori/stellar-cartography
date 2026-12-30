"""Generate the Strizh survey frigate with Blender 4.5 after running hull.py."""

import math
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
work = root / "artifacts"
scene = bpy.context.scene
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (.08, .11, .17, 1)

texture = bpy.data.images.load(str(work / "hull.jpg"))
texture.pack()


def paint(name, color=None, metal=.33, rough=.48, emission=0):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if color is None:
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = texture
        tex.location = (-520, 240)
        material.node_tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    else:
        shader.inputs["Base Color"].default_value = (*color,1)
        if emission:
            shader.inputs["Emission Color"].default_value = (*color,1)
            shader.inputs["Emission Strength"].default_value = emission
    return material


painted = paint("Painted ceramic")
steel = paint("Steel", metal=.69, rough=.39)
glass = paint("Polarized glass", (.012,.039,.052), .46,.15)
ice = paint("Instrument lights", (.22,.73,1), emission=3)
amber = paint("Bridge", (1,.56,.21), emission=2.5)
red = paint("Port", (1,.028,.006), emission=5)
teal = paint("Starboard", (.026,1,.56), emission=4)
core = paint("Chamber", (.17,.52,1), emission=4)
rim = paint("Machined edges", (.32,.335,.34),.66,.31)
parts = []


def piece(name, vertices, faces, tile, edge=0, mark=None, axis=2):
    mesh = bpy.data.meshes.new(name)
    center = sum((Vector(v) for v in vertices),Vector())/len(vertices)
    mesh.from_pydata([Vector(v)-center for v in vertices], [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    parts.append(obj)
    obj.location = center
    if isinstance(tile, int):
        mesh.materials.append(steel if tile in (0,1,5,6,7) else painted)
    else:
        mesh.materials.append(tile)
    uv = mesh.uv_layers.new()
    for face in mesh.polygons:
        n = face.normal
        normal = max(range(3), key=lambda i: abs(n[i]))
        stamp = mark is not None and normal == axis and (abs(n.y) > .94 if axis == 1 else n.z > .97)
        idx = mark if stamp else tile if isinstance(tile,int) else 0
        u = 1 if normal == 0 else 0
        v = 1 if normal == 2 else 2
        points = [vertices[i] for i in face.vertices]
        lo = [min(p[i] for p in points) for i in range(3)]
        hi = [max(p[i] for p in points) for i in range(3)]
        for j in face.loop_indices:
            p = vertices[mesh.loops[j].vertex_index]
            a = (p[u]-lo[u])/max(.0001,hi[u]-lo[u])
            b = (p[v]-lo[v])/max(.0001,hi[v]-lo[v])
            if normal == 1 and n.y > 0:
                a = 1-a
            uv.data[j].uv = ((idx%4+.009+.982*a)/4, 1-(idx//4+.991-.982*b)/4)
    if edge:
        mesh.materials.append(rim)
        bevel = obj.modifiers.new("Lip", "BEVEL")
        bevel.width = edge
        bevel.segments = 1
        bevel.material = 1
        bevel.harden_normals = True
        obj.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return obj


def skin(name, sections, tile, edge=0, mark=None, axis=2):
    vertices = [v for section in sections for v in section]
    n, m = len(sections[0]), len(vertices)
    faces = [tuple(reversed(range(n))), tuple(range(m-n,m))]
    for k in range(0,m-n,n):
        for i in range(n):
            j = (i+1)%n
            faces.append((k+i,k+j,k+n+j,k+n+i))
    return piece(name, vertices, faces, tile, edge, mark, axis)


def hull(name, rows, tile, edge=.016, mark=None, axis=2):
    sections = []
    for x,y,z,w,h,c in rows:
        profile = [(-w+c,-h),(w-c,-h),(w,-h+c),(w,h-c),
                   (w-c,h),(-w+c,h),(-w,h-c),(-w,-h+c)]
        sections.append([(x,y+a,z+b) for a,b in profile])
    return skin(name, sections, tile, edge, mark, axis)


def box(name, x,y,z, length,width,height, tile, edge=0, mark=None, axis=2):
    return skin(name, [[(x+d, y+i*width/2, z+j*height/2)
                       for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
                       for d in (-length/2,length/2)],tile,edge,mark,axis)


def tube(name, a, b, radius, tile, r2=None, steps=10):
    normal = (Vector(b)-Vector(a)).normalized()
    u = normal.orthogonal().normalized()
    v = normal.cross(u)
    circle = [u*math.cos(i*math.tau/steps)+v*math.sin(i*math.tau/steps) for i in range(steps)]
    return skin(name, [[Vector(p)+vec*r for vec in circle]
                       for p,r in [(a,radius),(b,r2 or radius)]],tile)


def drum(name, x,y,z, length,r,tile,steps=20):
    return tube(name,(x-length/2,y,z),(x+length/2,y,z),r,tile,steps=steps)


def drive(x,y,z,r):
    def ring(offset,length,radius,tile):
        return drum("Drive collar",x+offset*r,y,z,length*r,radius*r,tile,32)
    ring(1.28,1.38,.71,5)
    ring(1.37,.64,.89,6)
    for i in range(8):
        ring(.94+i*.1,.036,.93,1)
    ring(.7,.16,.86,0)
    for i in range(32):
        a, b = (i+.035)*math.tau/32, (i+.965)*math.tau/32
        def petal(distance, outer, inner):
            return [(x+distance*r, y+r*rad*math.cos(t), z+r*rad*math.sin(t))
                    for t,rad in [(a,outer),(b,outer),(b,inner),(a,inner)]]
        skin("Nozzle petal",[petal(-.075,1.02,.93),petal(.13,.953,.83),
                              petal(.66,.738,.54)],6 if i%3 else 0)
    ring(.54,.06,.66,5)
    ring(.49,.055,.47,core)
    ring(.45,.032,.39,0)
    ring(.422,.03,.31,ice)
    for i in range(16):
        a = i*math.tau/16
        def at(d,rad):
            return (x+d*r,y+math.cos(a)*r*rad,z+math.sin(a)*r*rad)
        tube("Nozzle rib",at(0,.99),at(.67,.76),r*.046,0,steps=6)
        tube("Actuator",at(1.69,.875),at(.83,.864),r*.043,7,steps=6)
        tube("Injector",at(.475,.546),at(.305,.666),r*.036,ice,steps=6)
        tube("Coolant rail",at(.16,.949),at(.149,.952),r*.041,7,steps=6)


hull("Keel",[(-5.15,0,0,1.44,1.03,.32),(-2.3,0,.1,1.4,1.16,.34),
             (1.9,0,.05,1.21,.83,.32),(5.78,0,-.28,.82,.54,.21)],0,.05)
hull("Underbody",[(-4.7,0,-.72,1.31,.54,.18),(.3,0,-.8,1.02,.48,.12),
                  (4.12,0,-.53,.84,.34,.13)],1,.036)
for i in range(6):
    box("Belly shield",-4.1+i*.73,0,-1.27,.69,1.58,.11,0 if i%3 else 1,.02)
for x,span,mat in [(-4.6,.65,1),(-3.7,1.04,2),(-2.9,.41,4),(-2.13,1.05,3)]:
    hull("Reactor housing",[(x+d,0,1.03,1.28,.38,.26) for d in (-span/2,span/2)],mat,.025)
box("Cooling trench",-3.31,0,1.398,3.26,.87,.08,5)
for i in range(19):
    box("Fins",-4.8+i*.167,0,1.48,.069,.78,.16,1 if i%4 else 0,.006)
for j in range(2):
    drive(-6.5,0,-.5+j*1.08,.52)

hull("Bridge foundation",[(-1.57,0,1,1.19,.47,.22),(.6,0,1.08,1.03,.53,.17),
                          (2.78,0,.75,.89,.37,.18)],1,.026)
hull("Flight deck",[(-.94,0,1.52,.93,.41,.17),(.51,0,1.48,.89,.45,.17),
                    (1.63,0,1.22,.74,.33,.15)],3,.025)
hull("Bridge windows",[(.19,0,1.71,.884,.181,.06),(.91,0,1.652,.87,.16,.053),
                       (1.64,0,1.42,.764,.14,.048)],glass,.009)
hull("Sunshade",[(.04,0,1.961,.95,.121,.062),(.8,0,1.884,.96,.1,.053),
                (1.55,0,1.668,.841,.074,.04)],2,.011)
for j in range(6):
    box("Windshield",1.644,-.56+j*.224,1.425,.016,.175,.081,amber if j in (0,2,3,5) else glass)
box("Roof hatch",-.55,0,1.96,.63,1.09,.13,0,.02,14)
for j in range(4):
    box("Comm bank",-.89+j*.182,.66,2.01,.092,.16,.14,5)
box("Star tracker",2.57,0,.967,1.48,.91,.26,5,.027,13)
box("Dorsal spine",4.12,0,.45,2.98,.95,.47,0,.024)
for j in range(3):
    box("Shield",3.52+j*.82,0,.7,.77,.87,.09,3 if j!=1 else 4,.012)
box("Sensor housing",5.8,0,-.01,.59,1.12,.71,1,.033)
for y, radius in [(-.29,.19),(.16,.12),(.4,.069)]:
    drum("Sensor",6.13,y,0,.2,radius,5)
    drum("Objective",6.242,y,0,.045,radius*.8,glass)
    drum("Optical return",6.27,y,.03,.015,radius*.22,ice)

for side in (-1,1):
    s = side
    y = 3.21*s
    signal = red if s < 0 else teal
    for j in range(4):
        box("Bridge lights",.41+.218*j,s*(.89-j*.017),1.706-j*.039,.14,.022,.068,amber)
    for j in range(3):
        box("Cabin ports",-1.22+j*.254,s*1.17,1.16,.145,.05,.068,ice)
    box("Connecting girder",-2.83,s*1.95,.05,3.83,1.70,.74,0,.055)
    for j in range(6):
        x = -4.53+j*.61
        box("Ribs",x,1.84*s,.04,.117,1.97,1.12,1,.013)
        for z in (.55,-.49):
            tube("Brace",(x,1.35*s,z),(x+.59,2.58*s,z),.051,1,steps=6)
    for j in range(3):
        tube("Deuterium feed",(-4.82, s*(1.51+.18*j),.69),(-.85,s*(1.51+.18*j),.69),
             .078,7 if j==1 else 5,steps=8)
    for x in (-4.5,-3.73,-2.34,-1.46):
        box("Line clamps",x,1.71*s,.69,.13,.59,.23,1,.01)
    for j in range(3):
        drum("Accumulator",-3.11,s*1.896,-.8+j*.27,2.06,.248,6)
    tube("Front strut",(-1.27,y,-.28),(1.36,s*1.38,-.28),.19,1,steps=8)
    tube("Control link",(-1.76,y,.16),(1.25,s*1.19,.37),.079,7,steps=8)
    drive(-6.94,y,0,.96)
    drum("Compressor",-3.74,y,0,3.41,.922,5)
    for i in range(8):
        a = i*math.tau/8
        drum("Manifold",-4.19,y+math.cos(a)*.933,math.sin(a)*.933,2.22,.073,1,8)
    for x in (-5.19,-4.66,-3.58):
        drum("Retaining ring",x,y,0,.108,1.025,1,16)
    for x1,x2,w,h,mat,stamp in [
        (-4.61,-3.89,1.02,1.03,0,13),(-3.85,-3.31,1.04,1.06,4,9),
        (-3.27,-1.36,1.06,1.08,2,12 if s<0 else 10),(-1.32,-.86,1,1.01,1,13)
    ]:
        hull("Nacelle",[(x,y,0,w,h,.38) for x in (x1,x2)],mat,.025,stamp)
    hull("Nacelle fairing",[(-.805,y,0,.95,.96,.34),(.2,y,-.105,.79,.71,.21),
                             (.84,y,-.21,.5,.46,.14)],3,.017)
    hull("Nacelle cap",[(.88,y,-.21,.49,.45,.13),(1.19,y,-.25,.38,.36,.11)],4,.018)
    box("Thruster plate",1.214,y,-.25,.084,.49,.38,5,.015)
    for j in (-1,1):
        drum("Vernier port",1.269,y+j*.115,-.25,.042,.091,1)
        drum("Port throat",1.301,y+j*.115,-.25,.029,.058,5)
    box("Radiator",-2.24,y+s*1.063,0,1.66,.18,.782,5,.02)
    for i in range(11):
        box("Radiator vane",-2.94+i*.14,y+s*1.16,0,.055,.11,.67,1)
    box("Tip light",-1.56,y+s*1.12,.536,.27,.085,.081,signal)
    for i in range(3):
        box("Fin root",-4.93+i*.47,y,.99,.41,.45,.21,0,.017)
    hull("Stabilizer",[(-5.53,y,1.73,.089,.15,.042),
        (-4.61,y,1.37,.112,.693,.046),(-4.13,y,1.526,.111,.564,.042),
        (-3.18,y,1.059,.094,.123,.044)],1,.012)
    box("Position lamp",-4.34,y,2.075,.41,.16,.05,signal)
    for z in (-.27,.29):
        drum("Trim jack",-.27,1.25*s,z,3.74,.149,5)
        for x in (-1,.04,.93):
            drum("Jack collar",x,1.25*s,z,.117,.19,7)
    hull("Boom",[(.12,s*1.42,-.1,.529,.58,.16),(3,s*1.33,-.18,.486,.593,.169),
                 (6.75,s*1.06,-.21,.36,.35,.09)],5,.019)
    for x1,x2,m,stamp in [(.27,1.12,1,13),(1.18,3.25,2,8),(3.295,3.82,4,9),
                           (3.873,5.23,3,2),(5.28,6.54,1,13)]:
        def section(x):
            return (x,s*(1.584-.075*x),-.093-x*.018,.657-.039*x,.82-.054*x,.204-.012*x)
        hull("Boom casing",[section(x1),section(x2)],m,.017,stamp,1)
    box("Port baffle",2.11,1.393*s,.69,1.63,.603,.16,0,.017,13)
    for j in range(7):
        box("Baffle vane",1.51+j*.209,1.39*s,.799,.065,.57,.101,1)
    for i in range(3):
        x=4.03+i*.484
        base = .72-x*.072
        box("Antenna bed",x,1.268*s,base,.303,.496,.121,0,.014)
        tube("Receiver post",(x,1.269*s,base+.02),(x,1.269*s,base+.13),.105,1,steps=8)
        tube("Bolt",(x,1.269*s,base+.1),(x,1.269*s,base+.145),.053,0,steps=6)
    hull("Optical mount",[(6.57,1.09*s,-.208,.379,.429,.121),
                          (7.15,1.07*s,-.26,.31,.276,.1)],2,.014)
    drum("Lidar",7.23,s*1.071,-.28,.25,.204,5)
    drum("Lens",7.366,s*1.071,-.28,.04,.141,glass)
    drum("Laser",7.388,s*1.071,-.28,.019,.06,ice)
    for j in range(2):
        drum("Probe",6.77,s*(1.11+.25*j),.198,1.238,.052,1,8)
        drum("Probe end",7.49,s*(1.11+.25*j),.198,.36,.028,7,8)
    box("Walkway",-.254,1.203*s,.921,1.972,.436,.145,0,.021,11)
    for j in range(6):
        x = -1.11+j*.334
        box("Fuse",x,1.3*s,1.05,.106,.13,.102,1)

    # service lines and locks
    for j in range(2):
        k = 1.55 + j*.142
        route = [(1.45,s*k,.38),(1.53,s*k,.864),(1.83,s*k,.97),
                 (2.72,s*k,.97),(3.04,s*k,.78),(3.04,s*k,.41)]
        for a,b in zip(route,route[1:]):
            tube("Coolant hose",a,b,.041,7 if j==0 else 5,steps=8)
        for x in (1.93,2.64):
            drum("Band clamp",x,s*k,.97,.081,.059,1,8)
    for j in range(4):
        x = -2.927+j*.409
        for z in (.48,-.48):
            tube("Lock",(x,y+s*1.046,z),(x,y+s*1.10,z),.046,0,steps=6)
            tube("Stud",(x,y+s*1.10,z),(x,y+s*1.12,z),.027,rim,steps=6)
    for dx in (-.74,.74):
        for dz in (-.34,.34):
            tube("Lock",(2.2+dx,s*(2.06-dx*.114),dz-.14),
                 (2.2+dx,s*(2.092-dx*.114),dz-.14),.035,0,steps=6)
    box("Aft feed",-5.141,s*.948,.14,.174,.39,1.363,5,.012)
    for i in range(4):
        z = -.45+i*.296
        drum("RCS port",-5.262,s*.98,z,.11,.107,1,10)
        drum("RCS nozzle",-5.328,s*.98,z,.026,.074,5,10)
    for j in range(4):
        x = -1+j*.432
        box("Footstep",x,1.18*s,1.115,.144,.213,.035,1,.006)
    for i in range(2):
        drum("Instrument tube",4.64,s*(.65+i*.18),.401,2.91,.055,7 if i==0 else 1)
        for x in (3.49,4.24,5.35,5.93):
            box("Brace",x,s*(.65+i*.18),.316,.092,.14,.342,0,.009)

# asymmetric antenna tower and equipment pods
tube("Mast",(-1.9,.672,1.26),(-2.21,.674,2.9),.103,0,.047,8)
tube("Truss",(-2.66,.67,1.345),(-2.21,.674,2.4),.058,1,steps=6)
box("Array",-2.14,.672,2.44,.19,1.178,.293,1,.015)
box("Aperture",-2.03,.672,2.44,.052,1.016,.181,5)
for i in range(6):
    box("Array cell",-1.999,.265+i*.164,2.435,.021,.074,.081,7)
box("Warning light",-2.21,.674,2.94,.084,.082,.082,red)
for i in range(3):
    x = -3.014-i*.57
    box("Battery",x,-.862,1.515,.486,.53,.244,0,.018,13)
for i in range(7):
    box("Cooling duct",-3.34-i*.198,.832,1.487,.11,.428,.155,1,.009)
for s in (-1,1):
    for i in range(3):
        y = 3.21*s +.37*s
        tube("Pitot",(-1.94-.15*i,y,1),(-2.13-.19*i,y,1.31+.113*i),.024,0,steps=6)


def aim(obj, pos):
    obj.location = pos
    obj.rotation_euler = (Vector((0, 0, .43)) - obj.location).to_track_quat("-Z", "Y").to_euler()


for pos,power,size,color in [
    ((8,-7,14),4600,6,(1,.9,.78)),((-6,7,6),4700,4,(.51,.74,1)),
    ((-10,-5,2),680,3,(.32,.58,1))
]:
    bpy.ops.object.light_add(type="AREA")
    light = bpy.context.object
    aim(light,pos)
    light.data.energy = power
    light.data.size = size
    light.data.color = color

bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = "ORTHO"
camera.data.ortho_scale = 17.85
aim(camera,(9,-16,9))
scene.render.resolution_x, scene.render.resolution_y = 940, 580
scene.render.filepath = str(root / "assets/strizh.png")
scene.render.image_settings.color_mode = "RGBA"
bpy.ops.object.select_all(action="DESELECT")
for obj in parts:
    obj.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(work / "Strizh.blend"),compress=True)
bpy.ops.render.render(write_still=True)
aim(camera,(-16,8,7))
scene.render.filepath = str(work / "aft.png")
bpy.ops.render.render(write_still=True)

bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.context.object.name = "Strizh"
bpy.ops.export_scene.gltf(filepath=str(root/"assets/strizh.glb"),use_selection=True,
                          export_animations=False,export_format="GLB")
