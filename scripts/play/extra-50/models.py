# SPDX-License-Identifier: MIT
"""Orthographic miniature negatives. All dimensions in station units."""
import math, random, sys
from math import pi,cos,sin
import bpy as b
import bmesh
from mathutils import Vector
from PIL import Image
import look as L
from look import CACHE,ART

def mesh(v,f,k,r=0,smooth=False):
    d=b.data.meshes.new(k)
    d.from_pydata(v,[],f)
    d.update()
    d.materials.append(m[k])
    o=b.data.objects.new(k,d)
    b.context.collection.objects.link(o)
    if smooth:
        for p in d.polygons: p.use_smooth=True
    if r:
        be=o.modifiers.new('Single chamfer','BEVEL')
        be.width=r
        be.segments=3
        be.harden_normals=True
        be.limit_method='ANGLE'
        o.modifiers.new('Face weights','WEIGHTED_NORMAL')
    return o

cube=[(x,y,z) for z in (-1,1) for y in (-1,1) for x in (-1,1)]
faces=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)]
def box(x,y,z,w,d,h,k,r=0,a=0):
    o=mesh([(i*w/2,j*d/2,l*h/2) for i,j,l in cube],faces,k,r)
    o.location=(x,y,z)
    o.rotation_euler[1]=a
    return o

def rod(p,q,r,k,n=16):
    v=Vector(q)-Vector(p)
    d=b.data.meshes.new('Lathe')
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=n,radius1=r,radius2=r,depth=v.length)
    bm.to_mesh(d)
    bm.free()
    for poly in d.polygons: poly.use_smooth=len(poly.vertices)==4
    d.materials.append(m[k])
    o=b.data.objects.new(k,d)
    b.context.collection.objects.link(o)
    o.location=(Vector(q)+Vector(p))*.5
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return o

def disc(x,y,z,r,t,k,n=48):
    return rod((x,y+t*.5,z),(x,y-t*.5,z),r,k,n)

def ring(radius,width,y,depth,k,teeth=0):
    n=teeth*4 if teeth else 192
    v=[]; f=[]
    for i in range(n):
        a=i*2*pi/n
        outer=radius+(.15 if teeth and i%4 in (1,2) else 0)
        for r,t in [(radius-width,-1),(outer,-1),(outer,1),(radius-width,1)]:
            v.append((cos(a)*r,y+t*depth/2,sin(a)*r))
        for j in range(4):
            h=(j+1)%4
            f.append((i*4+j,(i*4+h),((i+1)%n)*4+h,((i+1)%n)*4+j))
    mesh(v,f,k,.009)

def clock():
    ring(4,.15,0,.42,'navy')
    ring(3.93,.036,-.225,.05,'light')
    ring(3.79,.055,-.1,.18,'ivory')
    ring(3.55,.14,0,.19,'silver',60)
    ring(3.38,.04,-.1,.12,'lit')
    ring(2.96,.045,.02,.11,'silver')
    ring(1.36,.15,.1,.18,'navy',24)
    ring(1.27,.036,-.04,.08,'light')
    for i in range(60):
        a=i*2*pi/60
        x,z=cos(a),sin(a)
        big=(i%5==0)
        box(x*3.18,-.08,z*3.18,.36 if big else .17,.12,.076 if big else .036,
            'light' if big else 'ivory',.01,-a)
        if big:
            box(2.18*x,.12,2.18*z,1.92,.16,.11,'silver',.027,-a)
            box(2.25*x,.02,2.25*z,1.5,.025,.034,'ivory',0,-a)
            disc(3.85*x,-.27,3.85*z,.077,.09,'navy')
            disc(3.85*x,-.325,3.85*z,.035,.035,'light')
    for i in range(6):
        a=i*pi/3
        box(cos(a)*.81,.12,sin(a)*.81,1.04,.2,.18,'ivory',.02,-a)
    for y,r,k in [(0,.52,'navy'),(-.2,.44,'ivory'),(-.29,.32,'silver'),(-.33,.21,'light')]:
        disc(0,y,0,r,.17,k)

def pier():
    # View centre at z=0. The rim turns above two hydraulic shoulders.
    for i in [-1,1]:
        box(i*.87,0,-3.37,.53,.55,7.15,'navy',.05,-i*.16)
        box(i*.88,-.31,-3.37,.08,.14,6.95,'lit',.01,-i*.16)
        rod((i*2.35,0,-6.2),(i*.46,0,-.04),.14,'silver')
        rod((i*2.35,0,-6.2),(i*1.46,0,-3.4),.26,'navy')
        rod((i*2.61,0,-6.0),(i*2.61,0,1.31),.042,'silver')
        disc(i*2.61,0,1.35,.052,.08,'light')
        rod((i*.18,0,-1.0),(i*3.75,0,-.4),.085,'silver')
        rod((i*2.6,0,-2.5),(i*3.75,0,-.4),.08,'navy')
    box(0,.1,-5.5,5.8,.95,1.5,'navy',.18)
    for z,k in [(-4.7,'silver'),(-4.92,'lit'),(-5.12,'blue')]:
        box(0,-.02,z,6.6,1.3,.1,k,.035)
    for i in range(-10,11):
        box(i*.26,-.425,-5.7,.115,.22,.95,'blue',.014)
    disc(0,0,0,.62,.67,'silver')
    for i in range(4):
        a=.6+i*pi/2
        if sin(a)<0: rod((0,0,0),(cos(a)*3.83,0,sin(a)*3.83),.08,'navy')

def car():
    # Curved ivory cab and observation glass in welded bands.
    box(0,0,.15,8.65,2.12,.96,'navy',.39)
    box(-.05,0,.04,8.8,2.25,.63,'silver',.24)
    box(0,0,.25,8.92,2.32,.42,'ivory',.2)
    box(.1,0,.73,8.52,2.18,.9,'black',.34)
    box(.13,0,1.105,8.4,2.26,.18,'lit',.08)
    box(.19,0,1.23,8.51,2.32,.34,'ivory',.16)
    box(.25,0,1.406,6.9,1.83,.12,'silver',.055)
    for x in (-3.29,-2.98,1.32,2.15,3.42):
        box(x,0,.78,.11,2.23,.77,'silver',.04)
    for x in (-2.7,1.94,3.17):
        box(x,-1.124,.785,.2,.04,.59,'navy',.017)
    for x in (-3.26,-2.96,1.3,2.14):
        box(x,-1.123,.79,.05,.025,.51,'lit')
    for i in range(12):
        box(i*.267-2.11,-1.116,.77,.137,.05,.3,'blue',.022)
        box(i*.267-2.11,-1.148,.84,.1,.01,.04,'lit')
    box(-.58,-1.16,.26,4.33,.038,.135,'navy',.016)
    for x in [-3.79,-3.54,3.71]:
        box(x,-1.138,.26,.16,.045,.1,'light',.025)
    for y in [-.65,.65]:
        box(-4.43,y,.23,.115,.48,.14,'light',.04)
        box(-4.115,y,.76,.12,.21,.41,'blue',.056)
        box(-3.7,y,-.255,1.56,.45,.45,'navy',.14)
        box(3.56,y,-.255,1.56,.45,.45,'navy',.14)
        for z in (.48,.55):
            rod((-4.15,y,z),(-4.15,-y,z),.026,'silver')
        for x in (-3.93,3.97):
            rod((x,y,-.28),(x+.43,y,-.28),.134,'silver')
    # Roof collector and two trolley trucks, with spoked cable sheaves.
    for i in (-1,1):
        x=i*2.45
        box(x,0,1.56,1.75,1.7,.3,'navy',.088)
        for y in (-.58,.58):
            rod((x-.68,y,1.6),(x-.14,0,2.5),.092,'silver')
            rod((x+.68,y,1.6),(x+.14,0,2.5),.092,'silver')
        box(x,0,2.49,1.23,.47,.22,'blue',.066)
        for a in (-.38,.38):
            disc(x+a,0,2.62,.286,.5,'black')
            disc(x+a,-.27,2.62,.198,.085,'silver')
            disc(x+a,-.32,2.62,.09,.045,'navy')
        for p in range(6):
            box(x+p*.21-.52,-.852,1.56,.094,.07,.12,'ivory',.015)
        box(x,-.02,-.375,.63,1.27,.36,'navy',.07)
        disc(x,-.67,-.38,.178,.08,'silver')
        disc(x,-.72,-.38,.109,.04,'lit')
    for j in range(8):
        box(-.72+j*.21,0,1.55,.1,1.25,.21,'navy',.04)
    for y in (-.8,.8):
        rod((-2.4,y,1.54),(2.4,y,1.54),.04,'silver')

def freight():
    box(0,0,0,5.64,1.65,1.47,'navy',.105)
    for i in range(5):
        x=(i-2)*1.08
        box(x,0,0,1.01,1.72,1.29,'call',.065)
        for j in (-1,1):
            box(x+j*.39,-.875,0,.06,.066,1.21,'silver',.012)
            box(x+j*.39,0,.66,.06,1.73,.055,'silver',.012)
        for j in range(3):
            box(x-.19+j*.19,-.865,-.31,.074,.027,.389,'navy',.012)
        box(x,-.87,.295,.5,.035,.115,'ivory',.012)
    for z in (-.73,.73):
        box(0,0,z,5.84,1.9,.14,'silver',.035)
        box(0,-.965,z,5.57,.036,.07,'black')
    for i in (-1,1):
        box(2.45*i,0,.857,.49,1.13,.17,'navy',.04)
        for j in (-1,1):
            box(i*2.814,j*.802,0,.156,.26,1.62,'ivory',.036)
        for j in range(-2,3):
            box(i*2.843,j*.239,0,.036,.116,.91,'silver',.012)

def dock():
    box(0,0,0,11,2.6,1.55,'navy',.13)
    box(0,0,.84,11.4,2.86,.21,'silver',.07)
    for i in range(-10,11):
        box(i*.516,0,.98,.48,2.66,.074,'blue',.025)
        box(i*.516,-1.34,.46,.26,.15,.088,'lit' if i%4==0 else 'black',.02)
        box(i*.516,-1.316,-.13,.18,.24,.55,'black',.012)
    for i in [-1,1]:
        for x in [-4.75,-2.35,0,2.35,4.75]:
            rod((x,1.2,.98),(x,1.2,1.58),.041,'silver')
        rod((-5.28,1.2,1.31+i*.25),(5.28,1.2,1.31+i*.25),.039,'silver')

if __name__=='__main__':
    import owl
    ART.mkdir(parents=True,exist_ok=True)
    CACHE.mkdir(exist_ok=True)
    layouts={
     'clock':(clock,(840,840),8.22,(0,-23,0),(0,0,0)),
     'pier':(pier,(800,880),9.04,(0,-23,-2.44),(0,0,-2.44)),
     'tram':(car,(1000,460),9.75,(-8,-24,5.6),(0,0,1.15)),
     'load':(freight,(680,286),6.48,(-8,-24,4.45),(0,0,0)),
     'landing':(dock,(1260,366),11.9,(0,-24,4.91),(0,0,.46)),
     'clerk':(lambda:owl.build(m,box,rod),(384,552),5.8,(0,-16,2.47),(0,0,1.56))}
    for i in range(1,6):
        layouts[f'look-{i}']=(lambda i=i:owl.build(m,box,rod,(i-1)/4),
                              (800,980),4.32,(0,-16,3.17),(0,0,2.26))
    for name in sys.argv[1:] or layouts:
        fn,sz,sp,eye,focus=layouts[name]
        m=L.rig(sz,sp,eye,focus)
        fn()
        s=b.context.scene
        s.render.filepath=str(CACHE/(name+'.png'))
        b.ops.render.render(write_still=True)
        L.print_plate(Image.open(s.render.filepath),name)
