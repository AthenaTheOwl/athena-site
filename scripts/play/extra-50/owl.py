# SPDX-License-Identifier: MIT
# Original geometry for the overnight port. Rendered artwork CC BY 4.0.
"""The night tally clerk. Coordinates in local perch units, facing -Y."""

from math import cos, sin, pi, radians
import bpy
import bmesh
from mathutils import Matrix, Vector


def build(m, turn=0):
    """Add the freestanding clerk to the current collection using the host palette."""
    collection = bpy.context.collection
    head = Matrix.Translation((-.045, -.055, 2.165)) @ Matrix.Rotation(
        radians(-16-24*turn), 4, 'Z') @ Matrix.Rotation(radians(-9+13*turn), 4, 'Y') @ Matrix.Rotation(
        radians(17*turn), 4, 'X')
    body = Matrix.Rotation(radians(5), 4, 'Z')
    frame = body

    def solid(name, mat, rings):
        # All rings are ordered alike, including mirrored pairs. Close both ends.
        n = len(rings[0])
        vertices = [frame @ Vector(p) for ring in rings for p in ring]
        faces = [(i*n+j, i*n+(j+1) % n, (i+1)*n+(j+1) % n, (i+1)*n+j)
                 for i in range(len(rings)-1) for j in range(n)]
        faces += [tuple(range(n)), tuple(range(len(vertices)-n, len(vertices)))]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(vertices, [], faces)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(m[mat])
        for p in mesh.polygons:
            p.use_smooth = len(p.vertices) == 4
        obj = bpy.data.objects.new(name, mesh)
        collection.objects.link(obj)
        return obj

    def oval(name, mat, x, y, z, a, b, c, slope=0):
        rings = []
        for j in range(-9, 10):
            u = j * pi / 19
            rings.append([(x+a*cos(u)*cos(t), y+b*cos(u)*sin(t)+slope*sin(u),
                           z+c*sin(u)) for t in angles(40)])
        return solid(name, mat, rings)

    def angles(n):
        return [2*pi*j/n for j in range(n)]

    def roundel(name, mat, x, z, profile):
        # Cross-section given as (distance forward, radius).
        return solid(name, mat, [[(x+r*cos(t), -d, z+r*sin(t)) for t in angles(64)]
                                  for d, r in profile])

    def curve(pts):
        pts = [Vector(p) for p in pts]
        result = []
        for i, b in enumerate(pts):
            a, c, d = pts[i-1], pts[(i+1) % len(pts)], pts[(i+2) % len(pts)]
            for t in (0, .25, .5, .75):
                result.append(b + .5*t*((c-a) + t*((2*a-5*b+4*c-d) +
                                                        t*(3*b-a-3*c+d))))
        return result

    def plate(name, mat, s, pts, depth, thickness, crown=.055, bend=None):
        # Soft pressed edge with a slightly domed face.
        edge = curve(pts)
        centre = sum(edge, Vector((0, 0))) / len(edge)
        rings = []
        for scale, h in ((.8, -thickness), (.95, -thickness*.9), (1, -thickness*.45),
                         (1, -.018), (.976, 0), (.91, min(.014, crown*.37)), (.70, crown*.68),
                         (.4, crown*.92), (.12, crown)):
            ring = []
            for p in edge:
                x, z = centre.lerp(p, scale)
                ring.append((s*x, -depth-h+(bend(x, z) if bend else 0), z))
            rings.append(ring)
        solid(name, mat, rings)

    oval('Abdomen', 'navy', 0, .04, .981, .704, .57, .794)
    oval('Collar', 'silver', 0, 0, 1.485, .548, .478, .137)
    oval('Crop', 'ivory', 0, -.192, .951, .59, .379, .658)

    for s in (-1, 1):
        # Ankle bushings, three articulated gripping toes and a rear claw.
        x = s*.318
        oval('Hock', 'navy', x, 0, .26, .145, .158, .213)
        oval('Boot', 'silver', x, -.043, .176, .163, .179, .092)
        oval('Heel', 'navy', x, .113, .075, .115, .207, .075)
        for j in (-1, 0, 1):
            rings = []
            length = .442-.066*abs(j)
            for t, width, z, height in ((0, .048, .119, .047), (.16, .074, .117, .081),
                                         (.55, .082, .092, .092), (.82, .075, .074, .074),
                                         (.96, .053, .047, .047), (1, .023, .019, .019)):
                rings.append([(x+j*(.095+.085*t)+width*cos(a), -.04-length*t,
                               z+height*sin(a)) for a in angles(20)])
            solid('Talon', 'silver', rings)
            oval('Instep', 'blue', x+.127*j, -.161, .161, .072, .115, .059, .043)

        # A flipper-like stack of overlapping enamel flight covers.
        def wing(x, z):
            return 1.07*(x-.63) + .34*(z-1.1)**2
        plate('Flight case', 'navy', s, [(.405, 1.564), (.687, 1.485), (.838, 1.148),
              (.841, .732), (.754, .284), (.535, .444), (.414, .756), (.343, 1.207)],
              .309, .245, .067, wing)
        primary = [(.467, 1.36), (.775, 1.206), (.835, .79),
                   (.751, .32), (.603, .457), (.467, .835)]
        secondary = [(.426, 1.441), (.743, 1.388), (.849, 1.048),
                     (.733, .566), (.537, .703), (.433, 1.057)]
        mantle = [(.401, 1.526), (.632, 1.517), (.803, 1.325),
                  (.762, 1.075), (.601, .865), (.421, 1.01), (.333, 1.289)]
        for i, (name, edge) in enumerate((('Primary', primary), ('Secondary', secondary),
                                         ('Mantle', mantle))):
            d = .394+i*.081
            plate(name+' seal', 'navy', s, [(x, z-.023) for x, z in edge],
                  d-.022, .118, .036, wing)
            plate(name, 'blue', s, edge, d, .09, .05, wing)

        # Rounded metal fastener seated normal to the sloping wing.
        frame = body @ Matrix.Translation((s*.649, -.576, 1.265)) @ Matrix.Rotation(
            radians(49*s), 4, 'Z')
        roundel('Shoulder pivot', 'silver', 0, 0, [(-.05, .069), (.009, .069),
                                                   (.021, .057), (.024, .043)])
        roundel('Shoulder recess', 'navy', 0, 0, [(.018, .031), (.026, .027)])
        frame = body
        if s == 1:
            for h in (1.057, 1.122):
                plate('Service stripe', 'silver', s, [(.509, h), (.643, h+.053),
                      (.654, h+.025), (.52, h-.029)], .605, .054, .004, wing)

    # A stack of curved bib plates protects the counter mechanism.
    for i, (z, w) in enumerate(((.745, .346), (.961, .406), (1.18, .428))):
        pts = [(-w, z+.116), (0, z+.196), (w, z+.116), (.8*w, z-.019),
               (0, z-.163), (-.8*w, z-.019)]
        depth = .655+.048*i
        def curl(x, z):
            return .832*x*x+.691*(z-.99)**2
        plate('Bib seal', 'navy', 1, [(x, h-.016) for x, h in pts],
              depth-.019, .119, .022, curl)
        plate('Bib', 'ivory', 1, pts, depth, .101, .029, curl)
    roundel('Badge socket', 'navy', 0, 1.235, [(.715, .108), (.79, .11),
                                               (.805, .099), (.809, .086)])
    roundel('Ready light', 'light', 0, 1.235, [(.806, .052), (.82, .05), (.824, .032)])

    frame = head
    oval('Helmet', 'blue', 0, .013, .015, .983, .667, .722)
    for s in (-1, 1):
        plate('Ear vane', 'navy', s, [(.392, .486), (.787, .746), (.965, .879),
              (.934, .497), (.842, .199), (.604, .186)], .173, .235, .094)
        plate('Ear inset', 'silver', s, [(.562, .497), (.851, .733), (.894, .731),
              (.805, .366), (.668, .31)], .268, .119, .041)
        oval('Receiver', 'navy', s*.912, .038, .006, .109, .245, .253)
        oval('Receiver cap', 'silver', s*.993, .038, .006, .043, .175, .182)

        # The cheeks nest inside the tufts, tapering to the beak at centre.
        shield = [(-.043, .327), (.158, .516), (.487, .595), (.797, .504),
                  (.944, .346), (.951, .025), (.82, -.298), (.534, -.504),
                  (.217, -.567), (.017, -.456), (-.061, -.208)]
        def wrap(x, z):
            return .77*(x-.448)**2+.53*z*z
        plate('Face gasket', 'navy', s, [(x*1.046, z*1.062) for x, z in shield],
              .621, .236, .074, wrap)
        plate('Faceplate', 'ivory', s, shield, .689, .158, .072, wrap)

        x = s*.428
        roundel('Gimbal', 'navy', x, 0, [(.399, .409), (.688, .421), (.716, .411),
                                          (.731, .382)])
        roundel('Lens bezel', 'silver', x, 0, [(.681, .392), (.728, .396),
                                                (.763, .376), (.772, .356), (.771, .34)])
        roundel('Eye cup', 'blue', x, 0, [(.732, .349), (.775, .35), (.805, .337),
                                           (.824, .306), (.823, .29)])
        roundel('Lens', 'black', x, 0, [(.8, .303), (.836, .3), (.873, .249),
                                          (.897, .177), (.908, .119), (.914, .03)])
        iris = x-.039
        roundel('Iris', 'light', iris, .014, [(.872, .202), (.907, .204),
                                               (.924, .19), (.929, .177)])
        roundel('Aperture', 'black', iris, .014, [(.908, .151), (.933, .147),
                                                   (.957, .108), (.967, .031)])
        oval('Catchlight', 'light', iris-.059, -.957, .082, .039, .013, .039)
    # Short, downturned bill with a raised central ridge.
    rings = []
    for z, half, d, length in ((-.083, .045, .724, .04), (-.125, .105, .756, .1),
                                (-.186, .136, .815, .136), (-.26, .119, .845, .139),
                                (-.34, .084, .87, .105), (-.446, .016, .891, .022)):
        rings.append([(half*cos(a), -d+length*sin(a), z) for a in angles(12)])
    solid('Bill', 'navy', rings)
