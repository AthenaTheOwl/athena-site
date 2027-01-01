# SPDX-License-Identifier: MIT
"""Original late-shift bookkeeper. Art CC BY 4.0. Coordinates face -Y."""
from math import pi, sin, cos, radians
import bpy, bmesh
from mathutils import Matrix, Vector


def build(m, box, rod, turn=0):
    """Turn from the departing freight to the caller over one beat."""
    def rot(angle, axis):
        return Matrix.Rotation(radians(angle), 4, axis)


    def solid(label, mat, rings, smooth=True):
        n = len(rings[0])
        verts = [frame @ Vector(q) for row in rings for q in row]
        faces = [(i+j,i+(j+1)%n,i+(j+1)%n+n,i+j+n)
                 for i in range(0,len(verts)-n,n) for j in range(n)]
        faces.extend([tuple(range(n)),tuple(range(len(verts)-n,len(verts)))])
        mesh = bpy.data.meshes.new(label)
        mesh.from_pydata(verts, [], faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(m[mat])
        if smooth:
            for p in mesh.polygons:
                p.use_smooth = len(p.vertices)==4
        obj = bpy.data.objects.new(label, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


    def angles(n=64):
        return [i*2*pi/n for i in range(n)]


    def shell(color, profile, n=64):
        solid('Turned shell', color, [[(w*cos(t),offset+d*sin(t),z) for t in angles(n)]
                                     for z,w,d,offset in profile])


    def lens(x,z,color,profile):
        solid('Machined lens',color,[[(x+r*cos(t),-d,z+r*sin(t)) for t in angles()]
                                     for d,r in profile])


    def panel(s,color,points,front,thickness=.07,camber=.01,slope=0,curve=0):
        # Fold around a cylinder, then roll the hem to catch the rim lights.
        u,v = [sum(column)/len(points) for column in zip(*points)]
        rings = []
        for scale, delta in [(.925,-thickness),(1,-.7*thickness),(1,-.012),
                             (.967,0),(.8,.35*camber),(.45,.82*camber),(.1,camber)]:
            row=[]
            for x,z in points:
                a,b = u+(x-u)*scale,v+(z-v)*scale
                row.append((a*s,-front-delta+slope*a+curve*a*a,b))
            rings.append(row)
        solid('Folded plate',color,rings)


    def wire(p,q,r,c):
        rod(frame@Vector(p),frame@Vector(q),r,c,24)


    def rivet(x,d,z,r):
        lens(x,z,'silver',[(d-.042,r),(d,r),(d+.009,.82*r)])
        lens(x,z,'black',[(d+.008,.38*r),(d+.011,.38*r)])


    # Lean torso, overlap the breast shields like a folded fan.
    body = frame = Matrix.Translation((.13,0,0)) @ rot(-11,'Z') @ rot(-3,'Y')
    shell('navy',[(-.7,.26,.36,.2),(-.15,.63,.52,.15),(.85,1,.77,0),
                  (1.66,1.16,.82,0),(1.96,1.09,.76,0),(2.18,.7,.57,0),(2.27,.31,.3,0)])
    for z,w,c in [(2.02,.72,'black'),(2.15,.72,'silver'),(2.24,.69,'navy'),(2.32,.66,'silver')]:
        shell(c,[(z-.09,w-.05,.58,0),(z-.03,w,.61,0),(z+.04,w,.61,0),(z+.06,w-.02,.58,0)])
    for i in range(6):
        w = .59+i*.055
        z = .08+i*.316
        pts=[(-w,z+.27),(-.9*w,z+.44),(0,z+.31),(.9*w,z+.44),(w,z+.27),
             (.65*w,z+.07),(.13*w,z-.2),(0,z-.22),(-.13*w,z-.2),(-.65*w,z+.07)]
        panel(1,'navy',pts,.8+i*.045,.17,.035,0,.47)
        panel(1,'silver' if i<3 else 'ivory',[(x*.978,z+.031) for x,z in pts],.832+i*.045,.126,.038,0,.47)
    for s in (-1,1):
        # Tapered, overlapping flight covers with split tips.
        for i in range(6):
            z = -.2+i*.38
            w = 1.22+i*.062
            pts=[(.66,z+.47),(.84,z+.79),(1.18,z+.73),(w,z+.42),(w+.08,z-.23),
                 (w+.06,z-.51),(w-.12,z-.23),(w-.14,z-.36),(.8,z+.06)]
            if i==5:
                pts=[(.58,2.04),(.8,2.26),(1.13,2.18),(1.38,2.01),(1.53,1.64),
                     (1.5,1.3),(1.23,1.5),(1.26,1.33),(.86,1.63)]
            d=1.24+i*.068
            panel(s,'black',pts,d,.34,.08,.898)
            panel(s,'blue' if i in (5,4) else 'navy',[(x-.01,y+.046) for x,y in pts],d+.04,.22,.079,.898)
        frame = body @ Matrix.Translation((s*1.034,-.72,1.937)) @ rot(43*s,'Z')
        lens(0,0,'silver',[(-.13,.179),(.046,.179),(.066,.153)])
        lens(0,0,'black',[(.059,.12),(.074,.12)])
        rivet(0,.088,0,.073)
        if s>0:
            for i in range(3):
                z = -.264-i*.082
                panel(1,'ivory',[(-.088,z),(.29,z-.088),(.303,z-.131),(-.086,z-.043)],.042,.046)
        frame = body

    # Chest counter and a brass-free bank of four mechanical drums.
    for w,h,d,c in [(.826,.425,1.067,'black'),(.76,.372,1.103,'silver'),(.68,.298,1.133,'navy')]:
        o=box(0,-d,1.53,w,.11,h,c,.036)
        o.matrix_world = body @ Matrix.Translation(o.location)
    for i in range(4):
        x=(i-1.5)*.156
        wire((x-.062,-1.158,1.54),(x+.062,-1.158,1.54),.119,'black')
        for j in range(3):
            z=1.54+.061*(j-1)
            wire((x-.032,-1.28+abs(j-1)*.017,z),(x+.028,-1.28+abs(j-1)*.017,z),.008,'ivory' if i<3 else 'lit')

    # The wide shot includes locking feet with two forward claws and a heel.
    for side in (-1,1):
        frame = body @ Matrix.Translation((side*.46,0,0)) @ rot(side*12,'Z')
        shell('navy',[(-.97,.22,.24,0),(-.74,.176,.2,0),(-.49,.19,.22,0),(-.24,.24,.25,0)])
        shell('silver',[(-.82,.22,.225,0),(-.72,.22,.225,0),(-.68,.189,.2,0)])
        shell('black',[(-1.072,.29,.452,-.092),(-.98,.309,.46,-.102),(-.884,.227,.39,-.086)])
        lens(0,-.948,'silver',[(.426,.113),(.511,.113),(.526,.092)])
        for toe in (-1,1):
            wire((toe*.113,-.28,-.978),(toe*.212,-.583,-1.015),.089,'ivory')
            wire((toe*.212,-.583,-1.015),(toe*.224,-.67,-1.086),.064,'silver')
    head = frame = Matrix.Translation((-.093,-.15,2.934)) @ (
        rot(-37+18*turn,'Z') @ rot(-1-4*turn,'Y') @ rot(13-9*turn,'X'))
    shell('navy',[(-.71,.51,.44,0),(-.59,.81,.61,0),(-.18,1.06,.779,0),
                  (.24,1.073,.81,0),(.509,.924,.693,0),(.69,.69,.511,0),
                  (.759,.394,.334,0),(.79,.09,.159,0)])
    for s in (-1,1):
        # Crown vanes point back and up. The near ear has a bolted splice.
        vane=[(.44,.517),(.78,.78),(1.27,1.258),(1.23,.87),(1.11,.542),
              (1.218,.658),(1.13,.21),(.78,.046)]
        panel(s,'navy',vane,.39,.26,.051,.31)
        panel(s,'blue',[(.558,.554),(1.208,1.12),(1.133,.72),(.88,.304)],.44,.184,.048,.31)
        panel(s,'silver',[(.777,.645),(1.147,1.047),(1.003,.671),(.816,.507)],.49,.097,.012,.31)
        if s==1:
            panel(s,'silver',[(.753,.76),(.812,.824),(1.199,.681),(1.169,.593)],.55,.18,.014,.31)
            for x in [.864,1.095]:
                rivet(x,.594-.31*x,.767-.34*(x-.864),.032)
        # A dark facial disc under ivory feathers. Eyes recessed under a steel visor.
        shield=[(-.05,.24),(.22,.544),(.63,.53),(.965,.44),(1.083,.19),
                (.991,-.152),(.79,-.452),(.41,-.705),(.168,-.726),(-.059,-.479)]
        panel(s,'silver',shield,.94,.27,.061,0,.499)
        panel(s,'black',[(x*.975,z*.945+.025) for x,z in shield],.967,.14,.047,0,.499)
        for i in range(3):
            a=.235+i*.201
            z=-.396+.102*i
            pts=[(a-.111,z+.054),(a+.172,z+.171),(a+.287,z+.215),
                 (a+.227,z-.03),(a-.028,z-.365),(a-.067,z-.134)]
            panel(s,'ivory' if i!=1 else 'silver',pts,1.033+.022*i,.133,.043,0,.486)
        x=s*.476
        lens(x,0,'navy',[(.612,.385),(.92,.396),(.972,.36),(.991,.311)])
        lens(x,0,'silver',[(.936,.329),(.984,.329),(1.016,.303),(1.021,.27)])
        lens(x,0,'black',[(1,.282),(1.031,.274),(1.076,.202),(1.097,.124),(1.105,.036)])
        iris = x-.034+.088*turn
        lens(iris,-.026,'lit',[(1.076,.127),(1.105,.131),(1.114,.123)])
        lens(iris,-.026,'light',[(1.106,.102),(1.117,.098)])
        lens(iris,-.026,'black',[(1.11,.09),(1.129,.085),(1.138,.059),(1.142,.018)])
        lens(iris-.033,.001,'light',[(1.137,.018),(1.143,.018)])
        brow=[(.003,.346),(.239,.485),(.629,.595),(1.214,.649),(1.097,.451),(.847,.228),
              (.477,.114),(.142,.105)]
        panel(s,'navy',[(x,z-.079) for x,z in brow],1.151,.267,.046,0,.279)
        panel(s,'ivory',brow,1.19,.177,.048,0,.279)
        panel(s,'blue',[(.04,.43),(.352,.703),(.753,.712),(1.159,.687),
                         (.74,.564),(.286,.438),(.032,.303)],1.018,.4,.049,0,.331)
        for i in range(3):
            x=.697+.106*i
            z=.436+.044*i
            panel(s,'navy',[(x,z),(x+.058,z+.029),(x+.067,z-.036),(x+.011,z-.073)],1.268,.137,.005,0,.279)
        frame=head @ Matrix.Translation((1.017*s,.003,-.039)) @ rot(90*s,'Z')
        lens(0,0,'black',[(-.1,.396),(.106,.384),(.12,.332)])
        lens(0,0,'silver',[(.073,.343),(.144,.333),(.17,.296)])
        lens(0,0,'navy',[(.159,.248),(.189,.244)])
        for t in angles(6):
            rivet(.264*cos(t),.189,.264*sin(t),.026)
        lens(0,0,'blue',[(.185,.151),(.204,.137)])
        lens(0,0,'lit',[(.201,.059),(.218,.053)])
        frame=head
    # Hooked bill. Two shells meet in a fine seam.
    shell('black',[(-.709,.006,.013,-1.265),(-.509,.11,.147,-1.257),
                   (-.278,.187,.196,-1.206),(-.098,.172,.169,-1.151),
                   (.127,.085,.104,-1.079),(.182,.025,.036,-1.031)],12)
    for s in (-1,1):
        wire((.117*s,-1.306,-.192),(.08*s,-1.293,-.092),.017,'silver')
    # Swivel microphone, one exposed lead, dark windscreen.
    for a,b in [((1.216,-.011,-.117),(1.198,-.28,-.48)),
                ((1.198,-.28,-.48),(.992,-.699,-.693)),((.992,-.699,-.693),(.588,-1.05,-.663))]:
        wire(a,b,.031,'silver')
        wire((a[0]+.026,a[1],a[2]-.061),(b[0]+.026,b[1],b[2]-.061),.019,'black')
    wire((.74,-.941,-.674),(.453,-1.163,-.653),.077,'navy')
    wire((.514,-1.117,-.657),(.433,-1.178,-.651),.081,'silver')
    wire((.433,-1.178,-.651),(.387,-1.216,-.646),.074,'black')
