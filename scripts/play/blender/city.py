# SPDX-License-Identifier: MIT
"""Build the clock tower's three independent sprites. Python with bpy 5.3 and Pillow.
Run from anywhere, passing an optional working directory for the editable .blend.
"""
import math
import sys
import tempfile
from pathlib import Path

import bpy
from PIL import Image

TAU = math.tau
out = Path(__file__).resolve().parents[3] / "src/play/worlds/city/art"
work = Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()).resolve()
work.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 12
scene.cycles.use_denoising = True
scene.render.threads_mode = "FIXED"
scene.render.threads = 3
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Reflected sky")
scene.world.color = (0.59, 0.53, 0.51)
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.use_file_extension = True
scene.render.use_persistent_data = False
bpy.ops.object.camera_add(location=(0, 0, 12))
scene.camera = bpy.context.object
scene.camera.data.type = "ORTHO"
scene.camera.data.ortho_scale = 2.42
for pos, energy, size, tint in [
    ((-3, 4, 5), 620, 3, (1, .83, .58)),
    ((3, 1, 2), 220, 2, (.51, .84, 1)),
    ((0, -4, 3), 280, 2, (1, .5, .22)),
]:
    bpy.ops.object.light_add(type="AREA", location=pos)
    light = bpy.context.object
    light.rotation_euler = (-light.location).to_track_quat("-Z", "Y").to_euler()
    light.data.energy, light.data.size, light.data.color = energy, size, tint


def finish(name, rgb, metallic, roughness):
    mat = bpy.data.materials.new(name)
    ins = mat.node_tree.nodes["Principled BSDF"].inputs
    ins["Base Color"].default_value = (*rgb, 1)
    ins["Metallic"].default_value = metallic
    ins["Roughness"].default_value = roughness
    mat.diffuse_color = (*rgb, 1)
    return mat


brass = finish("Machined brass", (.9, .43, .095), .79, .3)
honey = finish("Polished edges", (1, .65, .18), .55, .27)
bronze = finish("Antique bronze", (.26, .062, .022), .68, .41)
ink = finish("Petrol enamel", (.008, .026, .041), .25, .35)
ivory = finish("Porcelain", (1, .825, .48), .08, .35)
blue = finish("Verdigris", (.008, .21, .18), .4, .27)
parts = {name: bpy.data.collections.new(name) for name in ("escapement", "dial", "pinion")}
for collection in parts.values():
    scene.collection.children.link(collection)


def model(name, data, mat, bevel=0):
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    data.materials.append(mat)
    if bevel:
        fillet = obj.modifiers.new("Catch the light", "BEVEL")
        fillet.width, fillet.segments = bevel, 3
        obj.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
    return obj


def rim(name, inside, radius, z, depth, mat, bevel=.005, teeth=0, root=0, center=(0, 0)):
    # Four vertices per station around the ring, with sloped sides on each tooth.
    profile = [(0, radius), (.2, radius), (.32, root), (.68, root), (.8, radius)] if teeth else [(0, radius)]
    stations = teeth or 144
    verts, faces = [], []
    count = stations * len(profile)
    for i in range(count):
        k, r = profile[i % len(profile)]
        a = TAU * (i // len(profile) + k) / stations
        for d, h in ((inside, z), (r, z), (r, z + depth), (inside, z + depth)):
            verts.append((center[0] + d * math.sin(a), center[1] + d * math.cos(a), h))
        j = (i + 1) % count
        for e in range(4):
            f = (e + 1) % 4
            faces.append((4*i+e, 4*j+e, 4*j+f, 4*i+f))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    model(name, mesh, mat, bevel)


def radial(name, n, distance, w, length, z, depth, mat, bevel=.003, shift=0, skip=0):
    verts, faces = [], []
    for i in range(n):
        if skip and not i % skip:
            continue
        a = (i + shift) * TAU / n
        base = len(verts)
        for h in [z, z + depth]:
            for x, y in [(-w, -length), (w, -length), (w, length), (-w, length)]:
                u, v = x / 2, distance + y / 2
                verts.append((u * math.cos(a) + v * math.sin(a), v * math.cos(a) - u * math.sin(a), h))
        for face in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            faces.append([base + v for v in face])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    model(name, mesh, mat, bevel)


group = parts["escapement"]
rim("Forty tooth crown", .92, 1.17, -.15, .11, bronze, .012, 40, 1.065)
rim("Gilt teeth", .98, 1.16, -.04, .035, brass, .009, 40, 1.054)
radial("Inlaid indicators", 10, 1.1, .029, .074, -.004, .012, honey)
group = parts["dial"]
rim("Outer bezel", .01, 1.015, 0, .08, bronze, .016)
rim("Reeded brass", .929, 1, .075, .05, brass, .011)
rim("Bezel shadow", .849, .948, .08, .034, ink)
radial("Bezel studs", 48, .903, .02, .029, .115, .012, honey)
rim("Chapter ring", .835, .87, .1, .04, honey)
rim("Ivory dial", .004, .842, .08, .03, ivory)
rim("Center pinstripe", .51, .523, .111, .004, bronze, 0)
rim("Inner pinstripe", .488, .496, .111, .004, brass, 0)
radial("Minute indices", 60, .8, .009, .037, .111, .005, bronze, 0, skip=5)
radial("Hour indices", 12, .79, .025, .071, .111, .008, ink)
radial("Sun", 12, .334, .018, .27, .111, .008, brass)
rim("Counterweight", .065, .23, .115, .02, brass)
rim("Green inlay", .124, .2, .132, .02, blue)
for i, hour in enumerate("XII I II III IV V VI VII VIII IX X XI".split()):
    a = i * TAU / 12
    font = bpy.data.curves.new("Hour", "FONT")
    font.body, font.align_x, font.align_y = hour, "CENTER", "CENTER"
    font.size, font.extrude = .183, .003
    num = model(hour, font, ink)
    num.scale.x = .82 if len(hour) >= 3 else .95
    num.location = (.67 * math.sin(a), .67 * math.cos(a), .114)

group = parts["pinion"]
rim("Cast outer wheel", .66, 1.16, 0, .14, brass, .023, 16, .928)
rim("Polished lip", .7, .766, .128, .062, honey, .012)
rim("Blue annulus", .8, .86, .14, .009, ink, .003)
radial("Spokes", 6, .464, .135, .54, .01, .108, brass, .022)
radial("Fluting", 6, .45, .028, .27, .115, .012, bronze)
rim("Boss", .04, .31, 0, .16, bronze, .015)
rim("Raised hub", .07, .244, .138, .065, honey, .019)
rim("Steel axle", .001, .149, .19, .062, ink, .014)
radial("Key", 1, 0, .028, .185, .25, .01, honey)
parts["pinion"].hide_render = parts["pinion"].hide_viewport = True
bpy.ops.wm.save_as_mainfile(filepath=str(work / "City.blend"))
for name, target in parts.items():
    for other in parts.values():
        other.hide_render = other.hide_viewport = other != target
    size = 384 if name == "pinion" else 768
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.filepath = str(work / (name + ".png"))
    bpy.ops.render.render(write_still=True)
    with Image.open(scene.render.filepath) as sprite:
        sprite.save(out / ("clock-" + name + ".webp"), quality=94, method=6)
