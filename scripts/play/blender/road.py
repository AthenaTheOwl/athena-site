"""Bake the Road's own celestial procession. Requires bpy 5.3 and Pillow.
Run: python scripts/play/blender/road.py --work <folder outside the site>
--draft makes small proofs only. Full runs also write the deployable WebPs.
"""
import argparse
from math import sin, cos, pi, sqrt, exp
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector
from PIL import Image

cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument("--work", type=Path, required=True)
cli.add_argument("--draft", action="store_true")
cli.add_argument("--only", choices=["ferry", "arch"])
args = cli.parse_args()
work = args.work.resolve()
work.mkdir(parents=True, exist_ok=True)
art = Path(__file__).resolve().parents[3] / "src/play/worlds/road/art"
tau = 2 * pi


def material(name, color, metal=0, glow=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get("Principled BSDF")
    rgba = [pow(v / 255, 2.2) for v in bytes.fromhex(color)] + [1]
    mat.diffuse_color = bs.inputs["Base Color"].default_value = rgba
    bs.inputs["Metallic"].default_value = metal
    bs.inputs["Roughness"].default_value = .29 if metal else .43
    if glow:
        bs.inputs["Emission Color"].default_value = rgba
        bs.inputs["Emission Strength"].default_value = glow
    return mat


def mesh(name, vertices, faces, mat, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    data.materials.append(mat)
    if smooth:
        data.polygons.foreach_set("use_smooth", [True] * len(faces))
    return obj


def loft(name, rings, mat):
    n = len(rings[0])
    faces = [(i*n+j, i*n+(j+1)%n, (i+1)*n+(j+1)%n, (i+1)*n+j)
             for i in range(len(rings)-1) for j in range(n)]
    return mesh(name, [v for ring in rings for v in ring], faces, mat)


def curve(name, pts, r, mat):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth, c.bevel_resolution = r, 2
    s = c.splines.new("POLY")
    s.points.add(len(pts)-1)
    for p, co in zip(s.points, pts):
        p.co = (*co, 1)
    c.materials.append(mat)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, c))


def arc(x, y, z, r, tube, mat, a=0, b=tau):
    curve("Orbit", [(x+r*cos(t), y, z+r*sin(t)) for t in (a+(b-a)*i/128 for i in range(129))], tube, mat)


def turn(name, x, y, z, profile, mat, n=32):
    return loft(name, [[(x+r*cos(tau*i/n), y+r*sin(tau*i/n), z+h) for i in range(n)] for h, r in profile], mat)


def bead(p, r, mat):
    turn("Pearl", *p, [(r*sin(i*pi/8), r*cos(i*pi/8)) for i in range(-4, 5)], mat, 16)


def star(p, r, mat):
    x, y, z = p
    verts = [(x, y-r*.27, z)]
    for i in range(8):
        a, l = pi*i/4, r*(.31 if i%2 else 1)
        verts.append((x+.77*l*cos(a), y, z+l*sin(a)))
    mesh("Compass", verts, [(0, i+1, (i+1)%8+1) for i in range(8)], mat, False)


def light(name, point, target, color, power, size):
    data = bpy.data.lights.new(name, "AREA")
    data.color, data.energy, data.size = color, power, size
    lamp = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(lamp)
    lamp.location = point
    lamp.rotation_euler = (Vector(target)-Vector(point)).to_track_quat("-Z", "Y").to_euler()


def begin(width, height, span, centre):
    global gold, pearl, sea, plum, sky, blue, coral, mint, amber, white, eye
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.threads_mode, scene.render.threads = "FIXED", 3
    scene.cycles.device = "CPU"
    scene.cycles.samples = 4 if args.draft else 12
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.render.resolution_percentage = 65 if args.draft else 100
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.world = bpy.data.worlds.new("Violet dusk")
    scene.world.color = (.28, .18, .56)
    camera = bpy.data.cameras.new("Road elevation")
    camera.type, camera.ortho_scale = "ORTHO", span
    cam = bpy.data.objects.new("Camera", camera)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location, cam.rotation_euler = (0, -20, centre), (pi/2, 0, 0)
    light("Moonglow", (4, -5, 7), (0, 0, centre), (1, .8, .64), 800, 5)
    light("Aurora", (-5, -2, 3), (0, 0, centre), (.18, .65, 1), 410, 4)
    light("Rim", (1, 3, 5), (0, 0, centre), (1, .36, .58), 1350, 3)
    light("Bounce", (2, -3, -3), (0, 0, centre), (.52, .34, 1), 220, 4)
    gold = material("Gilt bronze", "ffac43", .67)
    pearl = material("Mother of pearl", "f0c5ff", .19)
    sea = material("Deep indigo", "2c278f", .25)
    plum = material("Damson", "371550", .32)
    sky = material("Turquoise", "35c9e8", .24)
    blue = material("Glazed cobalt", "3446cc", .48)
    coral = material("Ceramic rose", "e5437a", .35)
    mint = material("Northern lights", "53fffe", .12, 1.9)
    amber = material("Lamplight", "ffb441", .25, 2)
    white = material("Starlight", "fff5be", .1, 2)
    eye = material("Obsidian", "120921", .18)


def bake(name):
    scene = bpy.context.scene
    scene.render.filepath = str(work / (name + ".png"))
    if not args.draft:
        bpy.ops.wm.save_as_mainfile(filepath=str(work / (name + ".blend")))
    bpy.ops.render.render(write_still=True)
    if not args.draft:
        with Image.open(scene.render.filepath) as image:
            image.save(art / (name + ".webp"), quality=90, method=6)

# Stations run from the narrow tail stock to the whale's rounded brow.
BODY = [
    (-2.96,.38,.64,.09,.09), (-2.66,.4,.24,.17,.18), (-2.14,.35,-.02,.32,.32),
    (-1.54,.24,-.13,.48,.50), (-.74,.12,-.13,.72,.72), (.1,0,-.1,.89,.87),
    (1,-.15,-.04,1.01,.98), (2,-.24,.08,.98,1.01), (2.85,-.33,.25,.83,.89),
    (3.48,-.42,.39,.56,.61), (3.78,-.48,.46,.29,.31), (3.86,-.5,.48,0,0),
]


def section(t):
    i = min(int(t), len(BODY)-2)
    q = t-i
    return [.5*(2*b+(c-a)*q+(2*a-5*b+4*c-d)*q*q+(3*b-a-3*c+d)*q*q*q)
            for a,b,c,d in zip(BODY[max(i-1,0)], BODY[i], BODY[i+1], BODY[min(i+2,len(BODY)-1)])]


def skin(t, angle, lift=0):
    x,y,z,w,h = section(t)
    return (x, y-(w+lift)*cos(angle), z+(h+lift)*sin(angle))


def fin(name, control, width, mat, trim):
    def rim(t, a):
        p, q, u, v = map(Vector, control)
        l = 1-t
        c = p*l**3 + 3*q*l*l*t + 3*u*l*t*t + v*t**3
        slope = (q-p)*l*l + 2*(u-q)*l*t + (v-u)*t*t
        side = Vector((-slope.z,0,slope.x)).normalized()
        r = width * sin(pi*t)**.78 * (1.3-.8*t)
        return tuple(c + side*r*cos(a) + Vector((0,r*.29*sin(a),0)))
    loft(name, [[rim(i/40, -tau*j/28) for j in range(28)] for i in range(41)], mat)
    for a, size, color in [(0,.022,trim),(-.52,.012,mint),(-1.0,.01,trim),(-1.48,.01,trim),(pi,.015,gold)]:
        curve("Fin ray", [rim(i/40,a) for i in range(2,41)], size, color)


def tower(x,y,z,r,h,roof):
    turn("Lighthouse", x,y,z, [(-.26,r), (0,r), (h,r*.89),(h,r*1.08),(h+.055,r*1.08),
                               (h+.055,.01)], pearl)
    for a in range(10):
        t = tau*a/10
        turn("Window",x+r*.9*cos(t),y+r*.9*sin(t),z,
             [(.07,r*.15),(h*.73,r*.15),(h*.73+.045,0)], amber, 7)
    turn("Lantern dome",x,y,z+h,[(0,1.08*r),(.055,1.08*r),(.06,r),(.09,r),(r,1.08*r),
                                  (r*1.48,.83*r),(r*2.35,.1*r),(r*3.3,0)],roof)
    turn("Rim",x,y,z+h, [(0,1.14*r),(.07,1.14*r)],gold)
    bead((x,y,z+h+r*2.48),.045,amber)


def ferry():
    begin(1120, 700, 8.8, .36)
    whale = loft("Star ferry", [[skin(i/10,-tau*j/96) for j in range(96)] for i in range(111)], sea)
    for mat in [sky, pearl, blue, mint]:
        whale.data.materials.append(mat)
    for face in whale.data.polygons:
        theta = sin(-tau*((face.index%96)+.5)/96)
        face.material_index = 2 if theta < -.47 else 1 if theta < -.33 else 3 if theta < .42 else 0
    for angle, size, mat in [(-.48,.017,gold),(-.32,.013,mint),(.66,.014,sky)]:
        curve("Lateral line",[skin(i/10,angle,.01) for i in range(1,111)], size, mat)
    for a in [.59,.74,.9,1.08,1.29]:
        curve("Throat pleat",[skin(i/10,-a,.008) for i in range(round(3+33*a),109)],.012,sea)
    # Flukes, near and far flippers. Their profiles are swept in depth.
    fin("Far fluke",[(-2.8,.5,.45),(-2.65,.68,1.37),(-2.99,.96,1.51),(-2.69,1.25,2.18)],.39,blue,sky)
    fin("Near fluke",[(-2.73,.35,.6),(-3.16,.1,1.06),(-3.8,.06,.43),(-4.22,-.6,1.17)],.43,sea,sky)
    fin("Far flipper",[(2.2,.34,-.22),(2.16,.38,-.85),(2.2,.52,-1.45),(1.4,.46,-1.63)],.28,sea,sky)
    fin("Near flipper",[(1.24,-.95,-.21),(.64,-1.8,-.67),(.3,-2.1,-1.69),(-1.06,-2,-1.8)],.41,blue,gold)
    rng = Random(730)
    for i in range(92):
        t = rng.uniform(1,9.4)
        a = rng.uniform(.28,1.18)
        bead(skin(t,a,.014), rng.uniform(.012,.032), mint if i%3 else white)
    for i,t in enumerate([1.3,2.8,3.8,4.5,5.25,6,6.6,7.2,8.3,9.45]):
        star(skin(t,.21+.26*sin(t*2),.035), .14 if i%3==0 else .078, white)
    # Inlaid eye, rim and a pair of reflections.
    p = Vector(skin(7.8,-.075,.014))
    bead(p,.16,gold)
    bead(p+Vector((.008,-.056,0)),.145,eye)
    bead(p+Vector((.067,-.196,.055)),.039,white)
    bead(p+Vector((-.053,-.19,-.052)),.021,mint)
    curve("Smile",[skin(8.15+i*.069,-.32-.14*sin(i*pi/40),.02) for i in range(41)],.023,eye)
    for x,z,size in [(-3.76,1.54,.096),(-3.95,1.47,.048),(-3.74,1.8,.05),(-2.08,1.14,.087)]:
        star((x,0,z),size,white)
    # An observatory riding on the whale's back.
    arc(.58,.85,1.59,1.21,.034,gold)
    arc(.58,.84,1.59,1.09,.012,amber)
    for i in range(24):
        a = tau*i/24
        p = (.58+1.21*cos(a),.83,1.59+1.21*sin(a))
        if i%3==0:
            star(p,.15,white)
        else:
            bead(p,.047,gold)
    for x,y,z,r,h,mat in [(-.64,.07,.6,.15,.26,coral),(-.23,.31,.72,.19,.49,blue),
                          (.25,.1,.8,.235,.63,gold),(.74,-.05,.87,.14,.34,coral),
                          (1.14,.08,.92,.21,.51,sky),(1.59,.08,1,.115,.2,gold)]:
        tower(x,y,z,r,h,mat)
    curve("Promenade", [skin(i/10,1.34,.025) for i in range(36,69)],.029,gold)
    for i in range(37,68,3):
        bead(skin(i/10,1.34,.044),.034,white)
    star((.25,.05,2.34),.18,white)
    for t,drop in [(2.25,.31),(3.2,.52),(3.8,.27)]:
        x,y,z = skin(t,-1.19)
        curve("Chain",[(x,y,z),(x,y-.08,z-drop)],.011,gold)
        star((x,y-.08,z-drop),.095,amber)
    bake("ferry")


if args.only in (None,"ferry"):
    ferry()


def arch():
    # One unit here equals 88 units on the Road. The opening follows mark 11.
    begin(704, 704, 6.4, 2.78)
    stone = material("Porphyry", "5743b0", .2)

    def point(q,h,y):
        return ((1.9+.72*h)*q, y, 2.23+.97*(1-q*q)+h*(1-.22*q*q))

    def band(a,b,h0,h1,y,mat):
        rows = []
        for i in range(13):
            q = a+(b-a)*i/12
            rows.append([point(q,h0,.22),point(q,h0,y+.028),point(q,h0+.026,y),
                         point(q,h1-.026,y),point(q,h1,y+.028),point(q,h1,.22)])
        loft("Vault",rows,mat)

    band(-1,1,0,.81,-.12,sea)
    for i in range(21):
        a = -1+2*i/21
        b = a+2/21
        band(a+.003,b-.003,.08,.69,-.28,stone if i%2 else blue)
        q = (a+b)*.5
        if i%2:
            star(point(q,.39,-.305),.15,white)
        else:
            bead(point(q,.39,-.31),.069,sky)
    for h,y,r,mat in [(0,-.24,.047,mint),(.09,-.27,.054,gold),(.2,-.28,.016,pearl),
                     (.6,-.28,.022,gold),(.71,-.29,.058,gold),(.8,-.17,.02,mint)]:
        curve("Inlay",[point(i/64,h,y) for i in range(-64,65)],r,mat)

    for side in [-1,1]:
        x = side*2.17
        turn("Column",x,0,0,[(.22,.29),(.54,.26),(1.92,.25),(2.32,.3)],stone)
        for k in range(14):
            a = k*tau/14
            curve("Fluting",[(x+cos(a)*r, sin(a)*r,z) for r,z in [(.27,.39),(.25,1.91)]],.029,gold if k%2 else sky)
        for z,r in [(.12,.43),(.32,.37),(2.13,.37),(2.33,.46)]:
            turn("Capital",x,0,z,[(-.14,.27),(-.13,r-.05),(-.08,r),(.09,r),(.13,r-.04),(.15,.24)],sea)
            for dz in [-.08,.08]:
                turn("Gold leaf",x,0,z+dz,[(-.04,r),(-.01,r+.022),(.03,r+.022),(.05,r)],gold)
        tower(x,.18,2.45,.245,.53,sky)
        star((x,-.49,2.29),.225,amber)
        star((x,.11,3.68),.126,white)
        for j in range(3):
            z = 1.66-j*.48
            bead((x,-.28,z),.099,gold)
            bead((x,-.336,z),.073,mint)
        x = side*2.74
        curve("Crook",[(side*2.4,0,2.29),(x,0,2.29),(x,0,1.72)],.029,gold)
        bead((x,0,2.29),.063,amber)
        turn("Lantern",x,0,1.52,[(-.42,0),(-.2,.096),(.03,.17),(.15,.14),(.24,0)],gold)
        turn("Fire",x,0,1.52,[(-.25,0),(.03,.158),(.12,.17)],amber)
        star((x,-.16,1.48),.127,white)
    # The North Star, with a raised compass rose and eight rivets.
    bead((0,-.23,3.68),.5,sea)
    arc(0,-.5,3.68,.42,.071,gold)
    arc(0,-.59,3.68,.38,.017,mint)
    star((0,-.78,3.68),.64,gold)
    star((0,-.92,3.68),.378,white)
    bead((0,-1.03,3.68),.113,mint)
    for k in range(8):
        a = tau*k/8
        bead((.43*cos(a),-.56,3.68+.43*sin(a)),.04,white)
    for k in range(-4,5):
        x = k*.2
        star((x,0,4.43-.2*abs(k)), .2 if not k else .078, amber)
    bake("arch")


if args.only in (None,"arch"):
    arch()
