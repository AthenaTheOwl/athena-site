# SPDX-License-Identifier: MIT
"""Build a port across a tidal basin. Work in projected pixel coordinates."""
import random
import sys
from math import pi, sin, cos
import numpy as np
import bpy as b
from PIL import Image, ImageDraw, ImageFilter
import models as geo
import look as L
from look import CACHE, ART, W,H,SEED
SEA=663

def quays():
    rng=random.Random(SEED)
    geo.m=L.rig((W,400),32,(0,-36,3.68),(0,0,3.68))
    box=geo.box
    for i in range(2):
        x=495
        while x<1670:
            w=rng.randint(25,85)
            h=rng.randint(43,204) if i==0 else rng.randint(28,96)
            if 907<x<1390: h*=.46
            z=h*.01
            q=x/50-16
            y=2.9-i*2.8
            k=rng.choice(('navy','silver','blue'))
            box(q,y,z,w/52,1.01,z*2,k,.033)
            box(q-.05,y,2*z+.12,w/69,.85,.27,'navy',.022)
            if rng.random()<.6:
                geo.rod((q,y,2*z+.1),(q,y,2*z+rng.uniform(.45,1.56)),.03,'silver')
                box(q,y,2*z+.42,w/96,.49,.51,'silver',.012)
            for j in range(int(h//12)):
                if rng.random()<.3:
                    box(q,y-.53,.17+j*.23,w/72,.03,.052,'lit')
                else:
                    for l in range(1,w//10):
                        if rng.random()<.39:
                            box(q-w/100+l/5,y-.53,.17+j*.23,.085,.03,.069,'light')
            x+=w+rng.randint(-3,5)
    for x in (-1.2,1.4,13.96,15.54):
        for j in (-1,1):
            box(x+j*.28,-.87,2.39,.14,.46,4.8,'navy',.02,-j*.049)
            geo.rod((x+j*.17,-.87,4.53),(x+j*.17,-.87,5.52),.028,'silver')
            geo.disc(x+j*.17,-.86,5.49,.054,.034,'light')
        for z in (3.12,3.9,4.48):
            box(x,-.87,z,.72,.39,.08,'blue')
        geo.rod((x,-.87,4.24),(x+2,-.87,4.94),.051,'navy')
        geo.rod((x,-.87,5.43),(x+2,-.87,4.94),.014,'black')
        geo.rod((x+1.77,-.87,4.89),(x+1.77,-.87,2.24),.014,'black')
    for start,end in [(-4,-1.2),(-1.2,1.4),(1.4,13.96),(13.96,15.54)]:
        for j in range(26):
            def point(t):
                return (start+(end-start)*t,-1.22,4.32-6.8*t*(1-t))
            geo.rod(point(j/26),point((j+1)/26),.025,'navy',6)
            x,y,z=point(j/26)
            geo.rod((x,y,z),(x,y,2.53),.012,'navy',6)
            if j%2==0: geo.disc(x,y-.05,z,.027,.02,'light',8)
    box(4,-1.19,2.53,26,.56,.14,'navy')
    box(4,-1.51,2.48,26,.05,.023,'light')
    box(4,-2,.12,26,.63,.25,'black')
    s=b.context.scene
    s.cycles.samples=4
    s.render.filepath=str(CACHE/'quays.png')
    b.ops.render.render(write_still=True)

def sky():
    rng=np.random.default_rng(SEED)
    y,x=np.mgrid[:H,:W].astype(np.float32)
    def col(a): return np.asarray(a,dtype=np.float32)[None,None,:]
    def cloud(w,h):
        return np.asarray(Image.fromarray(rng.normal(0,1,(h,w)).astype(np.float32))
                         .resize((W,H),Image.Resampling.BICUBIC))
    n=cloud(9,14)*.4+cloud(13,39)*.31+cloud(26,95)*.17+cloud(73,150)*.1
    l=np.sqrt(((x-1138)/663)**2+((y-454)/465)**2)
    rad=np.clip(1-l,0,1)
    haze=np.clip((y/SEA)**2,0,1)
    v=col([5,16,30])+col([15,46,52])*haze[:,:,None]+col([61,130,131])*rad[:,:,None]
    v+=col([16,24,21])*(n*(.25+haze))[:,:,None]
    v+=col([56,62,56])*np.exp(-((y-487+23*n)/67)**2)[:,:,None]
    sky=Image.fromarray(np.clip(v,0,255).astype('uint8')).convert('RGBA')
    d=ImageDraw.Draw(sky)
    rand=random.Random(SEED)
    for i in range(650):
        xx,yy=rand.randint(390,W),rand.randrange(470)
        lum=rand.randrange(58,158)
        d.point((xx,yy),(lum,lum+19,lum+28))
        if i%22==0: d.ellipse((xx-1,yy-1,xx+1,yy+1),(lum,lum+19,lum+28))
    # Far shore, then physical foreground quays through a veil of sea haze.
    for j in range(140):
        x1=rand.randint(480,1600)
        w=rand.randint(10,43)
        h=rand.randrange(45,155)+int(abs(x1-1160)*.31)
        y1=SEA-h
        fill=tuple(int(a*.73) for a in sky.getpixel((x1%W,502))[:3])
        d.rectangle((x1,y1,x1+w,SEA),fill)
        d.rectangle((x1+w//3,y1-12,x1+w//2,y1),fill)
        d.line((x1+w//2,y1-24,x1+w//2,y1),fill,1)
    layer=Image.open(CACHE/'quays.png').convert('RGBA')
    silhouette=Image.blend(layer,Image.new('RGBA',layer.size,(25,58,74,255)),.36)
    silhouette.putalpha(layer.getchannel('A').point(lambda x:int(x*.88)))
    sky.alpha_composite(silhouette,(0,SEA-384))
    v=np.asarray(sky.convert('RGB')).astype(np.float32)
    depth=y[SEA:]-SEA
    sx=(x[SEA:]+rng.normal(0,5,(H-SEA,1))+cloud(20,440)[SEA:]*6).astype(int)%W
    sy=(SEA-2-depth*.96+cloud(18,470)[SEA:]*6).astype(int).clip(0,SEA-2)
    reflection=v[sy,sx]
    v[SEA:]=reflection*.63+col([1,11,19])+col([12,19,24])*cloud(53,630)[SEA:,:,None]
    # Legibility is baked into the exposure of the sky and quay, never a text panel.
    a=np.clip((x-527)/476,0,1)
    a=a*a*(3-2*a)
    a*=np.clip((H-y)/223,0,1)**.66
    v=v*a[:,:,None]+col([4,15,27])*(1-a[:,:,None])
    L.print_plate(Image.fromarray(np.clip(v,0,255).astype('uint8')),'harbour',84)

if __name__=='__main__':
    if 'grade' not in sys.argv: quays()
    sky()
