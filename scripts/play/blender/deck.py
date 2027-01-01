# SPDX-License-Identifier: MIT
"""Original rooftop machinery. From the project root, with bpy 5.3 + Pillow:
python scripts/play/blender/deck.py --out /path/to/private/art
Pass one or more object names last to rebuild just those layers.
"""
import os

os.environ["OMP_NUM_THREADS"] = "3"
import argparse
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector
from PIL import Image, ImageChops, ImageFilter

ART = Path(__file__).resolve().parents[3] / "src/play/worlds/deck/art"
V = Vector


def metal(name, hex_color, metallic=0.46, roughness=0.31, power=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    rgb = tuple((v / 255) ** 2.2 for v in bytes.fromhex(hex_color)) + (1,)
    mat.diffuse_color = rgb
    shader = mat.node_tree.nodes.get("Principled BSDF")
    for key, value in [("Base Color", rgb), ("Metallic", metallic), ("Roughness", roughness),
                       ("Emission Color", rgb), ("Emission Strength", power)]:
        shader.inputs[key].default_value = value
    return mat


def finish(obj, mat, bevel=0):
    obj.name = mat.name
    obj.data.materials.append(mat)
    if bevel:
        edge = obj.modifiers.new("Machined edge", "BEVEL")
        edge.width = bevel
        edge.segments = 2
        edge.harden_normals = True
    return obj


def box(c, size, mat, bevel=0.035):
    x, y, z = [s / 2 for s in size]
    points = [(a * x, b * y, h * z) for h in (-1, 1) for a, b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    mesh = bpy.data.meshes.new("Plate")
    mesh.from_pydata(points, [], [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    obj = bpy.data.objects.new("Plate", mesh)
    obj.location = c
    bpy.context.collection.objects.link(obj)
    return finish(obj, mat, bevel)


def rod(a, b, r, mat, count=32):
    direction = V(b) - V(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=count, radius=r, depth=direction.length,
                                       location=(V(a) + V(b)) / 2)
    obj = bpy.context.object
    obj.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    return finish(obj, mat, min(0.028, r / 5, direction.length / 6))


def drum(x, y, z, r, length, mat):
    return rod((x, y, z), (x, y, z + length), r, mat, 48)


def wire(points, radius, mat, loop=False):
    shape = bpy.data.curves.new(mat.name, "CURVE")
    shape.dimensions = "3D"
    shape.bevel_depth = radius
    shape.bevel_resolution = 2
    shape.use_fill_caps = True
    path = shape.splines.new("POLY")
    path.points.add(len(points) - 1)
    for p, value in zip(path.points, points):
        p.co = (*value, 1)
    path.use_cyclic_u = loop
    item = bpy.data.objects.new("Conduit", shape)
    bpy.context.collection.objects.link(item)
    return finish(item, mat)


def footing(width, depth):
    box((0, 0, 0.13), (width, depth, 0.26), dark)
    box((0, 0, 0.33), (width - 0.05, depth - 0.05, 0.18), steel)
    for x in [-1, 1]:
        box((x * (width / 2 - 0.26), 0, 0.21), (0.38, depth + 0.13, 0.41), navy)
        box((x * (width / 2 - 0.26), -depth / 2 - 0.07, 0.27), (0.22, 0.035, 0.09), amber, 0)
    box((0, -depth / 2, 0.33), (width * 0.6, 0.05, 0.05), ice)


def lantern(x, y, z):
    drum(x, y, z, .19, .11, brass)
    drum(x, y, z+.11, .13, .34, amber)
    drum(x, y, z+.45, .155, .06, rim)
    for side in [-1, 1]:
        drum(x+side*.13, y, z+.11, .016, .34, navy)


def coil():
    """An oil-cooled rooftop transformer with paired insulators and inspection tube."""
    footing(4.35, 2.6)
    drum(0, 0, .42, 1.74, .29, dark)
    drum(0, 0, .7, 1.67, .13, brass)
    drum(0, 0, .85, 1.51, 3.12, navy)
    # A wraparound radiator with space behind the front inspection window.
    for i in range(25):
        a = tau * i / 25
        x, y = sin(a) * 1.55, -cos(a) * 1.55
        if y < 0 and abs(x) < 0.75:
            continue
        fin = box((x, y, 2.32), (.125,.41,2.48), steel)
        fin.rotation_euler.z = a
    for z, h, r, mat in [(.83,.15,1.8,steel),(1.01,.09,1.72,ice),
                         (3.61,.25,1.77,dark),(3.85,.22,1.83,steel),
                         (4.08,.08,1.73,ice),(4.17,.15,1.66,navy),
                         (4.33,.18,1.5,steel),(4.52,.12,1.23,brass)]:
        drum(0,0,z,r,h,mat)
    for i in range(12):
        a = i * tau / 12
        drum(1.55*sin(a),1.55*cos(a),4.06,.075,.125,dark)
    box((0,-1.56,2.31),(1.5,.34,2.38),navy,.09)
    box((0,-1.76,2.32),(1.29,.1,1.9),rim)
    box((0,-1.82,2.32),(1.13,.11,1.73),dark)
    for i in range(4):
        for j in range(5):
            box(((i-1.5)*.24,-1.89,1.72+.3*j),(.15,.08,.19),amber if j<4 else copper,.025)
    # An insulated copper riser emerges from behind the tank.
    for side in [-1,1]:
        x=side*1.84
        wire([(x,-.65,.47),(x,-.65,3.93),(x,-.65,4.53),(x-.14*side,-.65,4.71),
              (side*.51,-.65,4.71)],.124,copper)
        for z in [1.23,3.42,4.27]:
            drum(x,-.65,z,.182,.13,steel)
        drum(x,-.65,4.73,.09,1.25,brass)
        for i in range(6):
            drum(x,-.65,4.91+i*.14,.16,.065,rim)
        lantern(x,-.65,5.95)
    # A helical copper winding and high voltage crown.
    drum(0,0,4.60,.88,2.22,dark)
    for k in range(8):
        drum(0,0,4.68+.272*k,.935,.115,ice if k in (1,6) else blue)
    winding=[]
    for n in range(273):
        a=n*tau/34
        winding.append((1.02*sin(a),-1.02*cos(a),4.64+n*.0078))
    wire(winding,.074,copper)
    for z,h,r,mat in [(6.78,.23,1.22,steel),(7.01,.12,1.13,ice),(7.12,.23,1.01,navy),
                       (7.35,.13,.87,brass),(7.48,.25,.46,steel),(7.73,.11,.56,dark)]:
        drum(0,0,z,r,h,mat)
    for j in range(2):
        x=(j-.5)*1.16
        drum(x,0,7.41,.207,1.47,steel)
        for i in range(6):
            drum(x,0,7.7+.17*i,.34,.085,rim)
        drum(x,0,8.68,.19,.26,brass)
    wire([(-.58,0,8.92),(-.58,0,9.2),(-.37,0,9.4),(.37,0,9.4),(.58,0,9.2),(.58,0,8.92)],.095,copper)
    lantern(0,0,9.38)
    for x in [-1.84,1.84]:
        path=[(x*(1-i/33)+(.58 if x>0 else -.58)*i/33,.15,6.2+2.6*i/33-1.22*sin(i*.095)) for i in range(34)]
        wire(path,.044,dark)
    for x in [-1,1]:
        for z in [1.25,3.46]: box((x*.58,-1.827,z),(.105,.06,.11),brass)


def dish():
    """A steerable microwave link on a braced pedestal."""
    footing(5.8,3.45)
    drum(0,.06,.4,2.12,.2,navy)
    drum(0,.06,.6,1.95,.16,brass)
    drum(0,.06,.76,1.93,.085,ice)
    drum(0,.06,.85,1.8,.35,steel)
    drum(0,.06,1.2,1.66,.12,dark)
    drum(0,.06,1.32,1.43,.19,steel)
    # Steel yoke and hydraulic braces.
    for side in [-1,1]:
        for y in [-.69,.88]:
            rod((side*1.2,y,1.48),(side*.47,.28,4.21),.148,navy,8)
            rod((side*1.2,y,1.58),(-side*.38,.28,3.3),.06,rim,12)
        rod((side*1.54,.18,1.44),(side*1.98,.12,4.46),.125,brass)
        rod((side*1.98,.12,4.46),(.3,.44,4.47),.147,navy)
        rod((side*1.54,.18,1.44),(side*1.78,.14,3.1),.22,steel)
        for y in [.53,.78,1.03]:
            box((side*2.45,-1.33,y),(.54,.26,.13),navy)
        lantern(side*2.38,-1.28,1.1)
    for z in [1.8,2.46,3.20,3.62]:
        box((0,.16,z),(1.9-(z-1.8)*.31,1.25,.21),steel)
    # Control box, vents, service handle and cable conduit.
    box((0,-1.09,1.72),(1.68,.91,1.49),navy,.10)
    box((0,-1.565,1.71),(1.41,.12,1.22),dark)
    for i in range(5):box((-.18,-1.67,1.26+i*.202),(.79,.1,.062),steel)
    for i in range(3):box((.44,-1.669,1.54+i*.26),(.16,.12,.14),amber if i<2 else ice)
    for j in range(2):
        wire([(-.47+j*.24,-1.14,2.3),(-.47+j*.24,-1.15,2.69),
              (.4+j*.14,-.91,3.23),(.4+j*.14,-.86,3.79)],.058,brass if j else dark)
    point=V((.3,.44,4.47))
    axis=V((-.57,-.6,.73)).normalized()
    across=V((-axis.y,axis.x,0)).normalized()
    high=axis.cross(across)
    def polar(r,angle,depth=0):
        return point+axis*(.85*(r/3.32)**2+depth)+(across*cos(angle)+high*sin(angle))*r
    for b in range(12):
        a=b*tau/12
        vertices=[polar(3.32*j/10,a+k*tau/96) for j in range(1,11) for k in range(9)]
        faces=[(i,i+9,i+10,i+1) for j in range(9) for k in range(8) for i in [j*9+k]]
        mesh=bpy.data.meshes.new("Aluminium reflector")
        mesh.from_pydata(vertices,[],faces)
        shell=bpy.data.objects.new("Petal",mesh)
        bpy.context.collection.objects.link(shell)
        finish(shell,steel if b%2 else navy)
        for face in mesh.polygons: face.use_smooth=True
        wire([polar(.43+i*.29,a,.02) for i in range(11)],.034,rim)
        wire([polar(3.32,a+k*tau/96) for k in range(9)],.08,copper if b%3!=1 else brass)
        wire([polar(3.05,a+k*tau/96,.03) for k in range(9)],.036,ice)
        rod(polar(3.32,a,-.09),point-axis*.22,.048,dark)
    for r in [.7,1.3,2.45,3.2]:
        wire([polar(r,i*tau/96,.024) for i in range(96)],.022,rim,True)
    def barrel(near,far,r,mat):
        rod(point+axis*near,point+axis*far,r,mat,48)
    barrel(-.32,.38,.61,navy)
    barrel(.38,.47,.49,brass)
    barrel(.47,.53,.41,ice)
    barrel(.53,.82,.27,dark)
    for a in [.48,2.51,4.67]:
        for shift in [-.08,.08]:
            rod(polar(2.96,a+shift,.08),point+axis*3.23,.044,rim)
        rod(polar(3.05,a,.045),polar(3.05,a,.22),.113,brass)
    barrel(2.85,3.4,.24,brass)
    barrel(3.39,3.6,.31,amber)
    barrel(3.61,3.75,.33,dark)
    barrel(3.75,3.81,.196,amber)
    wire([point+axis*(3.55*t)+high*(-.46*sin(t*3.14159)) for t in [i/28 for i in range(29)]],.045,dark)
    drum(2.38,1.18,.43,.072,3.63,steel)
    lantern(2.38,1.18,4.06)


def cooling():
    """An induction fan with a protective mesh, bent blades and warm inspection lights."""
    footing(5.0,2.5)
    box((0,.24,2.39),(4.52,1.92,3.97),navy,.18)
    box((0,.16,4.36),(4.62,2.13,.22),steel)
    box((0,.08,4.51),(4.33,1.91,.11),brass)
    for i in range(12):
        box((-.15*i+.85,.18,4.61),(.091,1.64,.1),steel)
    for side in [-1,1]:
        x=side*2.1
        box((x,-.78,2.35),(.21,.33,3.64),steel)
        for i in range(6):
            box((side*2.28,.07,1.3+.46*i),(.17,1.64,.24),navy)
        for h in [.56,3.84]:
            box((x,-.967,h),(.146,.04,.29),amber)
        for k in range(7):
            box((x,-.968,1.11+.37*k),(.14,.033,.062),brass)
        lantern(x,-.57,4.44)
    def ring(r,y,mat,width):
        wire([(r*cos(i*tau/64),y,2.38+r*sin(i*tau/64)) for i in range(64)],width,mat,True)
    for r,y,depth,mat in [(1.95,-.72,.29,steel),(1.79,-.95,.21,navy),(1.73,-1.11,.14,dark)]:
        rod((0,y,2.38),(0,y-depth,2.38),r,mat,64)
    ring(1.82,-1.15,copper,.074)
    ring(1.65,-1.26,amber,.042)
    ring(1.94,-.94,ice,.035)
    for i in range(8):
        a=i*tau/8
        v=[]
        for t,w in [(.32,-.32),(.83,-.13),(1.26,-.23),(1.6,-.49),(1.55,-.1),(1.32,.11),
                    (.98,.22),(.61,.23),(.32,.16)]:
            v.append((t*cos(a+w),-1.36-.065*sin(w*7),2.38+t*sin(a+w)))
        spec=bpy.data.meshes.new("Pressed fan blade")
        spec.from_pydata(v,[],[(0,1,6,7,8),(1,2,5,6),(2,3,4,5)])
        blade=bpy.data.objects.new("Blade",spec)
        bpy.context.collection.objects.link(blade)
        finish(blade,rim)
        blade.modifiers.new("Sheet steel","SOLIDIFY").thickness=.07
        wire(v[1:4],.027,steel)
        rod((1.88*cos(a),-.89,2.38+1.88*sin(a)),(1.88*cos(a),-1.06,2.38+1.88*sin(a)),.058,brass)
    for r in [.73,1.13,1.55]:ring(r,-1.57,dark,.027)
    for i in range(6):
        a=i*tau/6
        rod((0,-1.57,2.38),(1.75*cos(a),-1.57,2.38+1.75*sin(a)),.031,navy)
    def hub(r,a,b,mat):
        rod((0,a,2.38),(0,b,2.38),r,mat,48)
    hub(.51,-1.6,-1.35,steel)
    hub(.415,-1.7,-1.58,copper)
    hub(.27,-1.74,-1.69,ice)
    hub(.17,-1.8,-1.74,navy)
    for k in range(2):
        wire([(-1.77+k*.62,0,4.52),(-1.77+k*.62,0,5.24),(-1.62+k*.62,0,5.44),
              (-1.44+k*.62,0,5.49),(-.19+k*.62,0,5.49),(.11+k*.62,0,5.23),(.11+k*.62,0,4.52)],
             .16, copper if k==0 else steel)
        drum(-1.77+k*.62,0,4.62,.23,.27,dark)


def rig():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global dark,navy,steel,rim,brass,copper,ice,amber,red,blue
    dark=metal("Gunmetal","071326",.38)
    navy=metal("Enamel","174962",.40)
    steel=metal("Oil blue steel","39758a",.65)
    rim=metal("Silvered edge","89b8b9",.63)
    brass=metal("Anodized gold","bf7340",.6)
    copper=metal("Copper bus","e37845",.4)
    ice=metal("Pilot cyan","37d7e2",.15,.27,2.8)
    blue=metal("Coil enamel","166b99",.30,.26,.22)
    amber=metal("Sodium lamp","ffae46",0,.3,5)
    red=metal("Aviation red","ff6641",0,.3,3.5)
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.render.threads_mode="FIXED"
    scene.render.threads=3
    scene.cycles.device="CPU"
    scene.cycles.samples=6
    scene.cycles.max_bounces=3
    scene.cycles.use_denoising=True
    scene.render.film_transparent=True
    scene.render.image_settings.file_format="PNG"
    scene.render.image_settings.color_mode="RGBA"
    scene.world=bpy.data.worlds.new("Blue hour")
    scene.world.color=(.044,.073,.15)
    def area(position,watts,color,size):
        light=bpy.data.lights.new("Softbox",type="AREA")
        light.energy=watts
        light.color=color
        light.shape="DISK"
        light.size=size
        obj=bpy.data.objects.new("Softbox",light)
        scene.collection.objects.link(obj)
        obj.location=position
        obj.rotation_euler=(V((0,0,3))-V(position)).to_track_quat("-Z","Y").to_euler()
    area((-6,-5,10),1120,(.35,.84,1),5)
    area((4,3,7),1510,(.28,.67,1),4)
    area((4,-5,5),530,(1,.41,.19),4)
    return scene


def render(name, build, out):
    scene=rig()
    build()
    direction=V((5,-17,4.2)).normalized()
    rotation=(-direction).to_track_quat("-Z","Y")
    right=rotation@V((1,0,0))
    up=rotation@V((0,1,0))
    bpy.context.view_layer.update()
    coords=[obj.matrix_world@V(pt) for obj in scene.objects for pt in obj.bound_box]
    xs=[p.dot(right) for p in coords]
    ys=[p.dot(up) for p in coords]
    w,h=max(xs)-min(xs)+.16,max(ys)-min(ys)+.15
    centre=right*((max(xs)+min(xs))/2)+up*((max(ys)+min(ys))/2)
    camera=bpy.data.cameras.new("Orthographic cutout")
    camera.type="ORTHO"
    camera.ortho_scale=max(w,h)
    obj=bpy.data.objects.new("Camera",camera)
    scene.collection.objects.link(obj)
    obj.rotation_euler=rotation.to_euler()
    obj.location=centre+direction*40
    scene.camera=obj
    scene.render.resolution_x=round(w*116)
    scene.render.resolution_y=round(h*116)
    scene.render.resolution_percentage=100
    scene.render.filepath=str(out/(name+".png"))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/(name+".blend")),compress=True)
    bpy.ops.render.render(write_still=True)
    img=Image.open(out/(name+".png")).convert("RGBA")
    img=img.crop(img.getchannel("A").getbbox())
    img.thumbnail((920,1100),Image.Resampling.LANCZOS)
    # A restrained halo survives at the small size of the phone canvas.
    lights=img.convert("L").point(lambda v:max(0,(v-192)*4))
    lights=ImageChops.multiply(lights,img.getchannel("A"))
    result=Image.new("RGBA",(img.width+40,img.height+40))
    for radius,color,amount in [(12,(255,148,80),.42),(5,(255,209,121),.40)]:
        halo=Image.new("RGBA",result.size,color)
        mask=Image.new("L",result.size)
        mask.paste(lights,(20,20))
        halo.putalpha(mask.filter(ImageFilter.GaussianBlur(radius)).point(lambda v:int(v*amount)))
        result=Image.alpha_composite(result,halo)
    result.alpha_composite(img,(20,20))
    asset=ART/(name+".webp")
    result.save(asset,quality=89,method=6)
    print(name,result.size,asset.stat().st_size)


if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--out",type=Path,required=True)
    cli.add_argument("objects",nargs="*")
    args=cli.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    models={"relay":coil, "uplink":dish, "cooler":cooling}
    for key in args.objects or models:
        render(key,models[key],args.out.resolve())
