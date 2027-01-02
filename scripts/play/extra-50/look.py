# SPDX-License-Identifier: MIT
"""Night Shift, one film stock. Linear-light rig plus a restrained blue-black print."""
from pathlib import Path
import json
import numpy as np
from PIL import Image, ImageFilter
ROOT = Path(__file__).resolve().parent
CACHE = ROOT/'cache'
OUT = ROOT.parents[2]/'public'/'play'/'extra-50'
ART = OUT/'media'
SEED = 1731
FPS = 24
GRID = json.loads((ROOT.parents[2]/'src/play/grid.json').read_text())
assert (FPS*60) % GRID['bpm'] == 0
BEAT = FPS*60 // GRID['bpm']
W,H = 1600,900
INK = '#081625'
ICE = '#b5d8dc'
PAPER = '#f6f4e8'
CALL = '#ff9355'
RAW = {'ivory':'#e5e2cc','silver':'#7b9ba7','navy':'#142638','blue':'#29647b',
       'black':'#07111e','light':'#c4fbff','call':CALL,'lit':'#64b7c0'}

def linear(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (1,3,5))+(1,)

def rig(size,span,eye,target):
    import bpy as b
    from mathutils import Vector
    assert b.app.background and b.app.version == (5,3,1)
    b.ops.wm.read_factory_settings(use_empty=True)
    s=b.context.scene
    s.render.engine='CYCLES'
    s.cycles.samples=12
    s.cycles.use_adaptive_sampling=False
    s.cycles.seed=SEED
    s.cycles.device='CPU'
    s.cycles.use_denoising=True
    s.render.threads_mode='FIXED'
    s.render.threads=8
    s.render.film_transparent=True
    s.render.resolution_x,s.render.resolution_y=size
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGBA'
    s.view_settings.view_transform='AgX'
    s.view_settings.look='AgX - Medium High Contrast'
    s.world=b.data.worlds.new('Cold sky')
    s.world.color=(.19,.32,.46)
    b.ops.object.camera_add(location=eye)
    c=s.camera=b.context.object
    c.data.type='ORTHO'
    c.data.ortho_scale=span
    c.rotation_euler=(Vector(target)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    for loc,color,energy,width in [((-5,-7,9),(1,.97,.87),1750,5),((4,3,5),(.35,.86,1),2400,4),
                                    ((-6,2,2),(.6,.87,1),740,3),((4,-4,-3),(.24,.47,.69),320,5)]:
        p=Vector(target)+Vector(loc)
        b.ops.object.light_add(type='AREA',location=p)
        l=b.context.object
        l.rotation_euler=(Vector(target)-p).to_track_quat('-Z','Y').to_euler()
        l.data.shape='DISK'
        l.data.energy=energy
        l.data.size=width
        l.data.color=color
    m={}
    for name,h in RAW.items():
        mat=m[name]=b.data.materials.new(name)
        mat.use_nodes=True
        p=mat.node_tree.nodes.get('Principled BSDF').inputs
        p['Base Color'].default_value=linear(h)
        p['Metallic'].default_value={'silver':.83,'navy':.61,'ivory':.2,'black':.55}.get(name,.32)
        p['Roughness'].default_value=.23 if name in ('silver','black') else .36
        if name in ('light','lit','call'):
            p['Emission Color'].default_value=linear(h)
            p['Emission Strength'].default_value={'light':3.6,'lit':1.2,'call':.26}[name]
    return m

def print_plate(im,name,quality=90,folder=ART):
    # One restrained edge, print black, diffuse highlight and fixed grain pass.
    im=im.convert('RGBA')
    rgb=im.convert('RGB').filter(ImageFilter.UnsharpMask(1,55,3))
    v=np.asarray(rgb,dtype='float32')
    g=np.random.default_rng(SEED).normal(0,.98,v.shape[:2])[:,:,None]
    v=np.clip(v*[.969,.985,.991]+[3,6,10]+g,0,255).astype('uint8')
    graded=Image.fromarray(v)
    graded.putalpha(im.getchannel('A'))
    graded.save(folder/(name+'.webp'),quality=quality,method=6)
